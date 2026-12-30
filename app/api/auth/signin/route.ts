import { NextRequest, NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { createClient } from '@supabase/supabase-js'
import { sanitizeEmail } from '@/lib/sanitize'
import { signInAllowed } from '@/lib/sign-in-limit'
import { logLoginAttempt, securityMonitor } from '@/lib/security-monitor'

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

// Force dynamic rendering to prevent build-time execution
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  try {
    // Get client IP and user agent for security monitoring
    const forwarded = request.headers.get('x-forwarded-for');
    const realIp = request.headers.get('x-real-ip');
    const cfConnectingIp = request.headers.get('cf-connecting-ip');
    const ip = forwarded?.split(',')[0] || realIp || cfConnectingIp || 'unknown';
    const userAgent = request.headers.get('user-agent') || 'unknown';

    const { email, password } = await request.json()

    // Sanitize input
    const sanitizedEmail = sanitizeEmail(email);

    if (!sanitizedEmail) {
      logLoginAttempt(email || 'invalid', ip, userAgent, false);
      return NextResponse.json(
        { error: 'Valid email is required' },
        { status: 400 }
      )
    }

    if (!password) {
      logLoginAttempt(sanitizedEmail, ip, userAgent, false);
      return NextResponse.json(
        { error: 'Password is required' },
        { status: 400 }
      )
    }

    // Get Supabase client
    const supabase = getSupabaseClient()

    // Get user from database
    const { data: user, error } = await supabase
      .from('User')
      .select('id, email, name, password')
      .eq('email', sanitizedEmail)
      .single()

    // The same limit as the sign-in the site uses (lib/auth.ts)
    const allowed = await signInAllowed({
      email: sanitizedEmail,
      password: user?.password ?? null,
      header: (name) => request.headers.get(name),
      cookie: (name) => request.cookies.get(name)?.value,
    })
    if (!allowed) {
      securityMonitor.logEvent({
        type: 'suspicious_activity',
        ip,
        userAgent,
        details: { reason: 'rate_limit_exceeded' },
        severity: 'medium'
      });

      return NextResponse.json(
        { error: 'Too many login attempts. Please try again later.' },
        { status: 429 }
      );
    }

    if (error || !user?.password) {
      logLoginAttempt(sanitizedEmail, ip, userAgent, false);
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password)

    if (!isPasswordValid) {
      logLoginAttempt(sanitizedEmail, ip, userAgent, false);
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      )
    }

    // Log successful login
    logLoginAttempt(sanitizedEmail, ip, userAgent, true);

    // Return user data (without password)
    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name
      },
      message: 'Login successful - use NextAuth for authenticated requests'
    })

  } catch (error) {
    console.error('Login error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
