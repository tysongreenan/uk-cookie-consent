/**
 * Authentication Configuration
 * 
 * Workspace Creation Flow:
 * 1. Personal workspace is created during user registration (/api/auth/register) - SINGLE SOURCE OF TRUTH
 * 2. Auth flow retrieves existing workspace - DOES NOT CREATE new workspaces
 * 3. Banners route retrieves existing workspace - DOES NOT CREATE new workspaces  
 * 4. Users can be invited to additional workspaces via invitation system
 * 5. Users can switch between workspaces using workspace switcher
 * 
 * IMPORTANT: Only registration endpoint creates workspaces. All other endpoints only retrieve.
 */

import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'
import { cookies } from 'next/headers'
import { claimForEmailOwner, passwordMark } from '@/lib/account-proof'
import { logActivity, AuditAction } from '@/lib/audit-log'
import { resolveEffectivePlan } from '@/lib/team-permissions'
import { sanitizeEmail } from '@/lib/sanitize'
import { knownBrowserCookie, signInAllowed, TOO_MANY_TRIES } from '@/lib/sign-in-limit'
import { capturePlanned, identityForUser } from '@/lib/posthog-server'
import { planServerCapture, planSignupFunnelCaptures } from '@/lib/posthog-identity'

async function captureAuthEvent(
  userId: string,
  event: string,
  properties: Record<string, unknown>
) {
  const identity = await identityForUser(userId)
  await capturePlanned(
    planServerCapture({
      distinctId: identity.distinctId,
      event,
      properties,
      sessionId: identity.sessionId,
      anonDistinctId: identity.anonDistinctId,
    })
  )
}

// Lazy initialization to avoid build-time errors
// Use service role key for server-side operations (bypasses RLS)
// This is safe because we authenticate via password verification before using it
function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  
  if (!url || !key) {
    throw new Error('Supabase configuration is missing. Please set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables.')
  }
  
  return createClient(url, key)
}

// Enterprise-level session configuration
const SESSION_DURATION = {
  default: 24 * 60 * 60, // 24 hours
  rememberMe: 30 * 24 * 60 * 60, // 30 days
  updateAge: 60 * 60, // Update session every hour
}

export const authOptions: NextAuthOptions = {
  providers: [
    // Only add Google provider if credentials are configured
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? [
    GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
        ]
      : []),
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
        rememberMe: { label: 'Remember Me', type: 'checkbox' }
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        // Validate and sanitize email before querying
        const email = sanitizeEmail(credentials.email)
        if (!email) {
          return null
        }

        let tooManyTries = false
        try {
          // Get Supabase client
          const supabase = getSupabaseClient()

          // Basic user query (only existing fields)
          const { data: user, error } = await supabase
            .from('User')
            .select('id, email, name, password, emailVerified, planTier, userType, consumerTier, hasConsentBanner, hasPrivacyConsumer, hasCommentTool, currentTeamId')
            .eq('email', email)
            .single()

          const cookieStore = await cookies()
          tooManyTries = !(await signInAllowed({
            email,
            password: user?.password ?? null,
            header: (name) => req.headers?.[name],
            cookie: (name) => cookieStore.get(name)?.value,
          }))
          if (tooManyTries) throw new Error(TOO_MANY_TRIES)

          if (error || !user) {
            console.warn(`Failed login attempt for email: ${credentials.email} - user not found`)
            return null
          }

          if (!user.password) {
            // User exists but signed up via Google OAuth — no password set
            console.warn(`Login attempt with password for OAuth-only account: ${credentials.email}`)
            throw new Error('This account uses Google Sign-In. Please click "Sign in with Google" instead.')
          }

          // Verify password
          const isPasswordValid = await bcrypt.compare(
            credentials.password,
            user.password
          )

          if (!isPasswordValid) {
            console.warn(`Invalid password for email: ${credentials.email}`)
            logActivity(user.id, AuditAction.LOGIN_FAILED, null, { email: credentials.email })
            return null
          }

          const knownBrowser = knownBrowserCookie(email, user.password)
          if (knownBrowser) cookieStore.set(knownBrowser)

          // Get user's current team and role
          // Prefer the workspace stored in currentTeamId so team switches persist across logins
          console.log('🔍 Auth: Looking up team for user:', user.id)
          let { data: teamMember } = user.currentTeamId
            ? await supabase
                .from('TeamMember')
                .select('role, team_id')
                .eq('user_id', user.id)
                .eq('team_id', user.currentTeamId)
                .maybeSingle()
            : { data: null }

          if (!teamMember) {
            const { data: fallbackMember } = await supabase
              .from('TeamMember')
              .select('role, team_id')
              .eq('user_id', user.id)
              .order('joined_at', { ascending: true })
              .limit(1)
              .maybeSingle()
            teamMember = fallbackMember
          }
          
          console.log('🔍 Auth: TeamMember query result:', teamMember)

          if (!teamMember) {
            console.error('❌ Auth: No workspace found for user:', user.id)
          }

          // Update last login time (only update existing fields)
          await supabase
            .from('User')
            .update({
              updatedAt: new Date().toISOString()
            })
            .eq('id', user.id)

          // Log successful login (no request object available in authorize callback)
          logActivity(user.id, AuditAction.LOGIN, null, { email: user.email, provider: 'credentials' })
          void captureAuthEvent(user.id, 'login_completed', {
            method: 'credentials',
            email: user.email,
          })

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            rememberMe: credentials.rememberMe === 'true',
            passwordMark: passwordMark(user.password),
            currentTeamId: teamMember?.team_id || null,
            userRole: teamMember?.role || 'owner',
            planTier: user.planTier || 'free',
            userType: user.userType || 'business',
            consumerTier: user.consumerTier || 'free',
            hasConsentBanner: user.hasConsentBanner ?? true,
            hasPrivacyConsumer: user.hasPrivacyConsumer ?? false,
            hasCommentTool: user.hasCommentTool ?? false,
          }
        } catch (error) {
          // Thrown again so the sign-in page can say why. Everything else reads as a wrong password.
          if (tooManyTries) throw error
          console.error('Auth error:', error)
          return null
        }
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: SESSION_DURATION.default,
    updateAge: SESSION_DURATION.updateAge,
  },
  jwt: {
    maxAge: SESSION_DURATION.default,
  },
  callbacks: {
    signIn: async ({ user, account, profile }) => {
      // Only handle OAuth providers (credentials are handled in authorize())
      if (account?.provider !== 'google') return true

      // Accounts are matched by email, so Google has to have checked it.
      if ((profile as { email_verified?: boolean } | undefined)?.email_verified !== true) return false

      try {
        const supabase = getSupabaseClient()
        const email = user.email?.toLowerCase().trim()
        if (!email) return false

        // Check if user already exists
        const { data: existingUser } = await supabase
          .from('User')
          .select('id, name, password, emailVerified, planTier, userType, consumerTier, hasConsentBanner, hasPrivacyConsumer, hasCommentTool, currentTeamId')
          .eq('email', email)
          .single()

        if (existingUser) {
          const password = await claimForEmailOwner(supabase, existingUser)
          ;(user as any).passwordMark = passwordMark(password)

          // Existing user — link account by updating profile with Google info if missing
          const updates: Record<string, any> = { updatedAt: new Date().toISOString() }
          if (!existingUser.name && user.name) updates.name = user.name
          if (user.image) updates.image = user.image

          await supabase
            .from('User')
            .update(updates)
            .eq('id', existingUser.id)

          // Look up their workspace, preferring the persisted currentTeamId
          let { data: teamMember } = existingUser.currentTeamId
            ? await supabase
                .from('TeamMember')
                .select('role, team_id')
                .eq('user_id', existingUser.id)
                .eq('team_id', existingUser.currentTeamId)
                .maybeSingle()
            : { data: null }

          if (!teamMember) {
            const { data: fallbackMember } = await supabase
              .from('TeamMember')
              .select('role, team_id')
              .eq('user_id', existingUser.id)
              .order('joined_at', { ascending: false })
              .limit(1)
              .maybeSingle()
            teamMember = fallbackMember
          }

          // If user has no workspace (e.g., created via credentials but workspace creation failed), create one
          if (!teamMember) {
            console.log('Google OAuth: Existing user has no workspace, creating one:', existingUser.id)
            const teamId = crypto.randomUUID()
            const memberId = crypto.randomUUID()
            const firstName = (user.name || email.split('@')[0]).split(' ')[0]

            await supabase.from('Team').insert({
              id: teamId,
              name: `${firstName}'s Workspace`,
              owner_id: existingUser.id,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })

            await supabase.from('TeamMember').insert({
              id: memberId,
              team_id: teamId,
              user_id: existingUser.id,
              role: 'owner',
              invited_by: existingUser.id,
              joined_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })

            ;(user as any).currentTeamId = teamId
            ;(user as any).userRole = 'owner'
          } else {
            ;(user as any).currentTeamId = teamMember.team_id
            ;(user as any).userRole = teamMember.role || 'owner'
          }

          // Attach workspace info so the jwt callback can read it
          ;(user as any).id = existingUser.id
          ;(user as any).planTier = existingUser.planTier || 'free'
          ;(user as any).userType = existingUser.userType || 'business'
          ;(user as any).consumerTier = existingUser.consumerTier || 'free'
          ;(user as any).hasConsentBanner = existingUser.hasConsentBanner ?? true
          ;(user as any).hasPrivacyConsumer = existingUser.hasPrivacyConsumer ?? false
          ;(user as any).hasCommentTool = existingUser.hasCommentTool ?? false

          logActivity(existingUser.id, AuditAction.LOGIN, null, {
            email,
            provider: 'google',
            ...(password !== existingUser.password && { oldPasswordRemoved: true }),
          })
          void captureAuthEvent(existingUser.id, 'login_completed', {
            method: 'google',
            email,
          })
          console.log('✅ Google OAuth: Linked to existing account:', email)
          return true
        }

        // New user — create account + personal workspace
        const userId = crypto.randomUUID()
        const teamId = crypto.randomUUID()
        const memberId = crypto.randomUUID()
        const displayName = user.name || email.split('@')[0]
        const firstName = displayName.split(' ')[0]

        // Create user
        const { error: insertError } = await supabase
          .from('User')
          .insert({
            id: userId,
            email,
            name: displayName,
            image: user.image || null,
            emailVerified: new Date().toISOString(),
            hasConsentBanner: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })

        if (insertError) {
          console.error('Google OAuth: Failed to create user:', insertError)
          return false
        }

        // Create personal workspace
        const { error: teamError } = await supabase
          .from('Team')
          .insert({
            id: teamId,
            name: `${firstName}'s Workspace`,
            owner_id: userId,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })

        if (!teamError) {
          // Add user as owner
          await supabase
            .from('TeamMember')
            .insert({
              id: memberId,
              team_id: teamId,
              user_id: userId,
              role: 'owner',
              invited_by: userId,
              joined_at: new Date().toISOString(),
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })

          // Set current team
          await supabase
            .from('User')
            .update({ currentTeamId: teamId })
            .eq('id', userId)
        } else {
          console.error('Google OAuth: Failed to create workspace:', teamError)
        }

        // Attach info for jwt callback
        ;(user as any).id = userId
        ;(user as any).currentTeamId = teamId
        ;(user as any).userRole = 'owner'
        ;(user as any).planTier = 'free'
        ;(user as any).passwordMark = passwordMark(null)

        logActivity(userId, AuditAction.REGISTER, null, { email, provider: 'google' })
        void capturePlanned(
          planSignupFunnelCaptures({
            identity: await identityForUser(userId),
            method: 'google',
            product: 'banner',
            userId,
            completedProperties: { email },
          })
        )
        console.log('✅ Google OAuth: Created user + workspace for:', email)
        return true
      } catch (error) {
        console.error('Google OAuth signIn error:', error)
        return false
      }
    },
    jwt: async ({ token, user }) => {
      if (user) {
        token.id = user.id
        token.iat = Math.floor(Date.now() / 1000) // Issued at
        token.passwordMark = (user as any).passwordMark
        token.rememberMe = (user as any).rememberMe || false
        token.currentTeamId = (user as any).currentTeamId || null
        token.userRole = (user as any).userRole || 'owner'
        token.planTier = (user as any).planTier || 'free'
        token.userType = (user as any).userType || 'business'
        token.consumerTier = (user as any).consumerTier || 'free'
        token.hasConsentBanner = (user as any).hasConsentBanner ?? true
        token.hasPrivacyConsumer = (user as any).hasPrivacyConsumer ?? false
        token.hasCommentTool = (user as any).hasCommentTool ?? false

        // Resolve the team owner's plan immediately on login so invited
        // workspace members see Pro features without waiting for token refresh.
        if (token.id) {
          try {
            const effective = await resolveEffectivePlan(
              token.id as string,
              token.currentTeamId as string | null | undefined
            )
            token.planTier = effective.planTier
          } catch (err) {
            console.error('[AUTH] Failed to resolve effective plan on login:', err)
          }
        }
      } else if (token.id) {
        // Refresh plan data and team role from database on token rotation
        // so upgrades and team switches take effect without re-login.
        // A session without a mark is from before sessions carried one: that person signs in once more.
        let passwordChanged = !token.passwordMark
        try {
          const supabase = getSupabaseClient()
          const { data } = await supabase
            .from('User')
            .select('password, planTier, userType, consumerTier, hasConsentBanner, hasPrivacyConsumer, hasCommentTool, currentTeamId')
            .eq('id', token.id)
            .single()
          if (data && passwordMark(data.password) !== token.passwordMark) passwordChanged = true
          if (data?.planTier) token.planTier = data.planTier
          if (data?.userType) token.userType = data.userType
          if (data?.consumerTier) token.consumerTier = data.consumerTier
          if (data?.currentTeamId) token.currentTeamId = data.currentTeamId

          // Resolve team owner's plan when user is in someone else's workspace
          const effectiveTeamId = data?.currentTeamId || (token.currentTeamId as string)
          if (effectiveTeamId) {
            const effective = await resolveEffectivePlan(token.id as string, effectiveTeamId)
            token.planTier = effective.planTier
          }
          if (data) {
            token.hasConsentBanner = data.hasConsentBanner ?? true
            token.hasPrivacyConsumer = data.hasPrivacyConsumer ?? false
            token.hasCommentTool = data.hasCommentTool ?? false
          }

          // Re-fetch user's role for their current team so it stays in sync after team switches
          if (data?.currentTeamId) {
            const { data: member } = await supabase
              .from('TeamMember')
              .select('role')
              .eq('user_id', token.id)
              .eq('team_id', data.currentTeamId)
              .single()
            if (member?.role) token.userRole = member.role
          }
        } catch (err) {
          console.error('[AUTH] Failed to refresh plan data from database:', err)
        }
        // NextAuth answers an error here with no session, and clears the cookie.
        if (passwordChanged) throw new Error('Signed out: the password changed after this session started')
      }
      return token
    },
    session: async ({ session, token }) => {
      // Check if session is expired based on remember me setting
      const now = Math.floor(Date.now() / 1000);
      const tokenAge = now - (token.iat as number);
      const maxAge = (token.rememberMe as boolean) ? SESSION_DURATION.rememberMe : SESSION_DURATION.default;
      
      if (tokenAge > maxAge) {
        // Return a minimal session to avoid null return
        return {
          user: { id: '', email: '', name: '', image: null },
          expires: new Date().toISOString(),
        };
      }

      let planTier = (token.planTier || 'free') as string

      if (token.id && token.currentTeamId) {
        try {
          const effective = await resolveEffectivePlan(
            token.id as string,
            token.currentTeamId as string
          )
          planTier = effective.planTier || planTier
        } catch (err) {
          console.error('[AUTH] Failed to resolve effective plan in session:', err)
        }
      }
      
      return {
        ...session,
        user: {
          ...session.user,
          id: token.id,
          currentTeamId: token.currentTeamId,
          userRole: token.userRole,
          planTier,
          userType: token.userType || 'business',
          consumerTier: token.consumerTier || 'free',
          hasConsentBanner: token.hasConsentBanner ?? true,
          hasPrivacyConsumer: token.hasPrivacyConsumer ?? false,
          hasCommentTool: token.hasCommentTool ?? false,
        },
        expires: new Date(Date.now() + maxAge * 1000).toISOString(),
      };
    },
  },
  pages: {
    signIn: '/auth/signin',
    // No dedicated error page: NextAuth appends ?error=<code> and the sign-in page shows it.
    error: '/auth/signin',
  },
}
