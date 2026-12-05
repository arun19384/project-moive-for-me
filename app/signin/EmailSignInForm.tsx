'use client'

import { useActionState } from 'react'
import { requestEmailSignIn } from './actions'

const messages: Record<string, string> = {
  invalid: 'ตรวจสอบว่าอีเมลถูกต้องแล้วลองใหม่',
  'rate-limited': 'ขอลิงก์บ่อยเกินไป ลองอีกครั้งในภายหลัง',
  unavailable: 'ส่งลิงก์ไม่ได้ในตอนนี้ กรุณาลองใหม่ภายหลัง',
}

export default function EmailSignInForm({ destination }: { destination: string }) {
  const [status, action, pending] = useActionState(requestEmailSignIn, '')

  return (
    <form action={action} className="w-full max-w-xs space-y-3 relative z-10">
      <input type="hidden" name="callbackUrl" value={destination} />
      <label htmlFor="sign-in-email" className="block text-sm font-semibold text-[#ddd]">อีเมล</label>
      <input
        id="sign-in-email"
        name="email"
        type="email"
        required
        maxLength={254}
        autoComplete="email"
        aria-describedby="sign-in-help"
        className="w-full min-h-11 bg-[#1A1A1A] border border-[#484848] rounded-xl px-4 py-3 text-white outline-none focus:border-[#C9A84C]"
      />
      <p id="sign-in-help" className="text-sm text-[#aaa]">ใช้อีเมลเดิมเพื่อเข้า Shelf ของคุณ หรือใช้อีเมลใหม่เพื่อเริ่มบัญชี</p>
      <button type="submit" disabled={pending}
        className="w-full min-h-11 bg-[#C9A84C] text-black font-semibold py-3 px-4 rounded-xl hover:bg-[#d4b35a] disabled:opacity-60">
        {pending ? 'กำลังส่งลิงก์…' : 'ส่งลิงก์เข้าใช้งาน'}
      </button>
      {status === 'sent' && (
        <p role="status" className="text-sm text-[#e6d098]">ส่งลิงก์แล้ว เช็กกล่องขาเข้าหรือสแปม ลิงก์หมดอายุใน 15 นาที</p>
      )}
      {messages[status] && <p role="alert" className="text-sm text-red-300">{messages[status]}</p>}
    </form>
  )
}
