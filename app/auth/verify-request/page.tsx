'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Mail, ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function VerifyRequestPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/60 px-4">
      <Card className="w-full max-w-md rounded-2xl bg-white shadow-[0_10px_30px_-15px_rgba(15,23,60,0.25)]">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <Mail className="h-12 w-12 text-primary" />
          </div>
          <CardTitle className="text-2xl font-semibold tracking-[-0.025em]">Check your email</CardTitle>
          <CardDescription>
            We've sent you a sign-in link
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-muted-foreground">
            Please check your email and click the link to sign in to your account.
          </p>
          <p className="text-sm text-muted-foreground">
            The link will expire in 24 hours for security reasons.
          </p>
          <div className="pt-4">
            <Button variant="outline" asChild>
              <Link href="/auth/signin">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to sign in
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
