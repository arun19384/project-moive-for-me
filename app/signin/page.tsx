import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import CinemaBackground from '@/components/CinemaBackground'
import BrandLogo from '@/components/BrandLogo'
import { signInDestination } from '@/lib/email-sign-in'
import EmailSignInForm from './EmailSignInForm'

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string | string[] }> }) {
  const [session, { callbackUrl }] = await Promise.all([auth(), searchParams])
  const destination = signInDestination(callbackUrl)
  if (session?.userId) redirect(destination)

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 -mt-20 relative">
      <CinemaBackground />
      <BrandLogo subtitle="ดูยัง? — your watched shelf" />
      <EmailSignInForm destination={destination} />

      <Link href="/shelf" className="relative z-10 mt-4 inline-flex min-h-11 items-center text-sm text-[#aaa] hover:text-white">
        ลองใช้แบบ Guest
      </Link>
    </div>
  )
}
