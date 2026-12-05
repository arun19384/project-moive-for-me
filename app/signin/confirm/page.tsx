'use client'

import { useActionState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import BrandLogo from '@/components/BrandLogo'
import { confirmEmailSignIn } from '../actions'

function subscribeToFragment(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

function readFragment() {
  return window.location.hash.slice(1)
}

function readDestination() {
  return new URLSearchParams(window.location.search).get('callbackUrl') ?? ''
}

export default function ConfirmEmailSignInPage() {
  const fragment = useSyncExternalStore(subscribeToFragment, readFragment, () => null)
  const destination = useSyncExternalStore(subscribeToFragment, readDestination, () => '')
  const params = new URLSearchParams(fragment ?? '')
  const email = params.get('email') ?? ''
  const token = params.get('token') ?? ''
  const [status, action, pending] = useActionState(confirmEmailSignIn, '')
  const valid = email.length <= 254 && email.includes('@') && /^[a-f0-9]{64}$/.test(token) && !status

  return (
    <div className="mx-auto min-h-dvh max-w-xs px-4 flex flex-col justify-center">
      <BrandLogo subtitle="ยืนยันการเข้าใช้งาน" />
      {fragment === null ? (
        <p role="status" className="text-center text-sm">กำลังเปิดลิงก์…</p>
      ) : valid ? (
        <form action={action} className="space-y-4">
          <p className="break-all text-center text-sm">เข้าใช้งานด้วย <strong>{email}</strong></p>
          <input type="hidden" name="email" value={email} />
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="callbackUrl" value={destination} />
          <button type="submit" disabled={pending}
            className="w-full min-h-11 bg-[#C9A84C] text-black font-semibold px-4 py-3 rounded-xl disabled:opacity-60">
            {pending ? 'กำลังเข้าใช้งาน…' : 'ยืนยันและเข้า Do Young'}
          </button>
        </form>
      ) : (
        <div className="text-center">
          <p role="alert" className="text-sm">ลิงก์หมดอายุ ถูกใช้ไปแล้ว หรือไม่ถูกต้อง</p>
          <Link href="/signin" className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--gold)]">ขอลิงก์ใหม่</Link>
        </div>
      )}
    </div>
  )
}
