import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'
import { revokeApiKeys } from '@/lib/account-proof'
import { passwordResetSubmitRateLimit } from '@/lib/rate-limit'
import { resetTokenMatches } from '@/lib/reset-token'
import { sanitizeEmail, validatePassword } from '@/lib/sanitize'
import { knownBrowserCookie } from '@/lib/sign-in-limit'

function getSupabase() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  )
}

export async function POST(request: NextRequest) {
  try {
    const { token, email, password } = await request.json()

    if (!token || typeof token !== 'string' || token.length > 128) {
      return NextResponse.json({ error: 'Reset token is required' }, { status: 400 })
    }

    const cleanEmail = sanitizeEmail(typeof email === 'string' ? email : '')
    if (!cleanEmail) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 })
    }

    const passwordCheck = validatePassword(password)
    if (!passwordCheck.valid) {
      return NextResponse.json({ error: passwordCheck.errors[0] }, { status: 400 })
    }

    // Rate-limit AFTER input validation so a user's own password typo (400)
    // doesn't consume an attempt. Uses a dedicated bucket so requesting reset
    // emails never blocks the actual submit.
    const rateLimitResult = await passwordResetSubmitRateLimit.check(request)
    if (!rateLimitResult.allowed) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      )
    }

    const supabase = getSupabase()

    // Look up user by email, then verify token with timing-safe comparison
    const { data: user, error: userError } = await supabase
      .from('User')
      .select('id, password, emailVerified, resetToken, resetTokenExpiresAt')
      .eq('email', cleanEmail)
      .single()

    if (userError || !user) {
      return NextResponse.json({ error: 'Invalid or expired reset link' }, { status: 400 })
    }

    if (!resetTokenMatches(user.resetToken, token)) {
      return NextResponse.json({ error: 'Invalid or expired reset link' }, { status: 400 })
    }

    // Check expiry
    if (!user.resetTokenExpiresAt || new Date(user.resetTokenExpiresAt) < new Date()) {
      // Clear expired token
      await supabase
        .from('User')
        .update({ resetToken: null, resetTokenExpiresAt: null })
        .eq('id', user.id)
      return NextResponse.json({ error: 'This reset link has expired. Please request a new one.' }, { status: 400 })
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(password, 12)

    // Update password and clear the token. Every session made with the old password ends here (see passwordMark).
    const { error: updateError } = await supabase
      .from('User')
      .update({
        password: hashedPassword,
        resetToken: null,
        resetTokenExpiresAt: null,
      })
      .eq('id', user.id)

    if (updateError) {
      console.error('[RESET-PASSWORD] Update failed:', updateError)
      return NextResponse.json({ error: 'Failed to update password' }, { status: 500 })
    }

    // The link came from the inbox, so the address is proven now. If it never was before, a password on the account may
    // have been somebody else's, and so may its API keys. If that fails, the address stays unproven and the next proof
    // tries again.
    if (!user.emailVerified && (!user.password || (await revokeApiKeys(supabase, user.id)))) {
      const { error: verifiedError } = await supabase
        .from('User')
        .update({ emailVerified: new Date().toISOString() })
        .eq('id', user.id)
      if (verifiedError) console.error('[RESET-PASSWORD] Could not mark the email as proven:', verifiedError)
      // Again, for a key that was being made while the password changed.
      if (user.password) await revokeApiKeys(supabase, user.id)
    }

    const response = NextResponse.json({ message: 'Password updated successfully' })
    const knownBrowser = knownBrowserCookie(cleanEmail, hashedPassword)
    if (knownBrowser) response.cookies.set(knownBrowser)
    return response
  } catch (error) {
    console.error('[RESET-PASSWORD] Error:', error)
    return NextResponse.json({ error: 'Something went wrong' }, { status: 500 })
  }
}
