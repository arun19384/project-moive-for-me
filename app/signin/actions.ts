'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import nodemailer from 'nodemailer'
import { signIn } from '@/auth'
import { getSignInOrigin, normalizeSignInEmail, signInDestination } from '@/lib/email-sign-in'
import { discardSignInLink, issueSignInLink } from '@/lib/email-sign-in.server'

const defaultOrigin = 'https://project-doyoung-service.vercel.app'

export async function requestEmailSignIn(_: string, formData: FormData) {
  const email = normalizeSignInEmail(formData.get('email'))
  if (!email) return 'invalid'

  const sender = process.env.GMAIL_USER
  const appPassword = process.env.GMAIL_APP_PASSWORD
  if (!sender || !appPassword) return 'unavailable'

  let issued: Awaited<ReturnType<typeof issueSignInLink>> = null
  try {
    const request = await headers()
    const source = request.get('x-vercel-forwarded-for') ?? 'direct'
    issued = await issueSignInLink(email, source)
    if (!issued) return 'rate-limited'

    const origin = getSignInOrigin(process.env.AUTH_URL || (process.env.VERCEL ? defaultOrigin : 'http://localhost:3000'),
      request.get('host'), process.env.VERCEL_URL)
    const url = new URL('/signin/confirm', origin)
    const destination = signInDestination(formData.get('callbackUrl'))
    if (destination !== '/shelf') url.searchParams.set('callbackUrl', destination)
    url.hash = new URLSearchParams({ email, token: issued.token }).toString()
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: sender, pass: appPassword },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 12_000,
    })
    await transporter.sendMail({
      from: { name: 'Do Young', address: sender },
      to: email,
      subject: 'ลิงก์เข้า Do Young',
      text: `กดลิงก์เพื่อเข้า Do Young: ${url.href}\nลิงก์ใช้ได้ครั้งเดียวภายใน 15 นาที ถ้าคุณไม่ได้ขอ สามารถข้ามอีเมลนี้ได้`,
      html: `<p><a href="${url.href}">เข้า Do Young</a></p><p>ลิงก์ใช้ได้ครั้งเดียวภายใน 15 นาที</p><p>ถ้าคุณไม่ได้ขอ สามารถข้ามอีเมลนี้ได้</p>`,
    })
    return 'sent'
  } catch {
    // The error may include the recipient, request parameters, or SMTP credentials.
    console.error('Email sign-in link could not be issued or delivered.')
    if (issued) await discardSignInLink(issued.tokenHash).catch(() => undefined)
    return 'unavailable'
  }
}

export async function confirmEmailSignIn(_: string, formData: FormData) {
  const email = normalizeSignInEmail(formData.get('email'))
  const token = formData.get('token')
  if (!email || typeof token !== 'string') return 'invalid'
  const destination = signInDestination(formData.get('callbackUrl'))

  try {
    await signIn('email-link', { email, token, redirect: false, redirectTo: destination })
  } catch {
    return 'invalid'
  }
  redirect(destination)
}
