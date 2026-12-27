import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'
import { authOptions } from '@/lib/auth'
import { invalidateBannerCache } from '@/lib/banner-cache'
import { deleteAccount } from '@/lib/delete-account'

// Has to be here. In vercel.json the 30 seconds for all of app/api come first, and Vercel
// takes the first rule that matches.
export const maxDuration = 60

// Never the public key as a fallback here: it can't see the account, which looks the
// same as an account that's already deleted.
const supabase = createClient(
  (process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co"),
  (process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder-key")
)

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error('Stripe secret key not configured')
  }
  return new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: '2025-09-30.clover',
    // Two calls with one retry each, plus the deletes, have to fit in this route's time
    // limit. Otherwise the person gets a timeout and can't tell what was deleted.
    timeout: 5000,
    maxNetworkRetries: 1,
  })
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const result = await deleteAccount(supabase, session.user.id, {
      getStripe,
      clearBannerCache: invalidateBannerCache,
    })
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status })
    }

    return NextResponse.json({ 
      message: 'Account and all associated data deleted successfully' 
    })

  } catch (error) {
    console.error('Error in delete account:', error)
    return NextResponse.json({ 
      error: 'Internal server error' 
    }, { status: 500 })
  }
}
