import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { confirmEmailSignIn, requestEmailSignIn } from './actions'

const mocks = vi.hoisted(() => ({
  sendMail: vi.fn(), issue: vi.fn(), discard: vi.fn(), signIn: vi.fn(), headers: vi.fn(), redirect: vi.fn(),
}))

vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail: mocks.sendMail }) } }))
vi.mock('@/lib/email-sign-in.server', () => ({ issueSignInLink: mocks.issue, discardSignInLink: mocks.discard }))
vi.mock('@/auth', () => ({ signIn: mocks.signIn }))
vi.mock('next/headers', () => ({ headers: mocks.headers }))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))

function form(fields: Record<string, string>) {
  const data = new FormData()
  for (const [key, value] of Object.entries(fields)) data.set(key, value)
  return data
}

const email = 'person@example.com'
const token = 'a'.repeat(64)
const request = () => requestEmailSignIn('', form({ email }))

describe('passwordless sign-in actions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubEnv('GMAIL_USER', 'mailer@example.com')
    vi.stubEnv('GMAIL_APP_PASSWORD', 'test-only')
    vi.stubEnv('AUTH_URL', '')
    vi.stubEnv('VERCEL', '1')
    vi.stubEnv('VERCEL_URL', 'staging.vercel.app')
    mocks.headers.mockResolvedValue(new Headers({ host: 'not-trusted.example', 'x-vercel-forwarded-for': '192.0.2.1' }))
    mocks.issue.mockResolvedValue({ token, tokenHash: 'test-digest' })
    mocks.discard.mockResolvedValue(undefined)
  })

  afterEach(() => vi.unstubAllEnvs())

  it('rejects invalid addresses and reports missing SMTP configuration without issuing a link', async () => {
    expect(await requestEmailSignIn('', form({ email: 'bad' }))).toBe('invalid')
    vi.stubEnv('GMAIL_APP_PASSWORD', '')
    expect(await request()).toBe('unavailable')
    vi.stubEnv('GMAIL_USER', '')
    expect(await request()).toBe('unavailable')
    expect(mocks.issue).not.toHaveBeenCalled()
  })

  it('emails the one-time token to the requested address in a fragment on the trusted site', async () => {
    expect(await request()).toBe('sent')
    expect(mocks.issue).toHaveBeenCalledWith(email, '192.0.2.1')
    const message = mocks.sendMail.mock.calls[0][0]
    expect(message.to).toBe(email)
    expect(message.html).toContain(`https://project-doyoung-service.vercel.app/signin/confirm#email=person%40example.com&token=${token}`)
  })

  it('uses the configured origin for local delivery', async () => {
    vi.stubEnv('AUTH_URL', 'http://localhost:3010')
    mocks.headers.mockResolvedValue(new Headers())
    expect(await request()).toBe('sent')
    expect(mocks.issue).toHaveBeenCalledWith(email, 'direct')
    expect(mocks.sendMail.mock.calls[0][0].html).toContain('http://localhost:3010/signin/confirm#')
  })

  it('carries the profile destination through the email and confirmation', async () => {
    const callbackUrl = '/profile'
    expect(await requestEmailSignIn('', form({ email, callbackUrl }))).toBe('sent')
    expect(mocks.sendMail.mock.calls[0][0].text).toContain('/signin/confirm?callbackUrl=%2Fprofile#')
    await confirmEmailSignIn('', form({ email, token, callbackUrl }))
    expect(mocks.redirect).toHaveBeenCalledWith('/profile')
  })

  it('stops rate-limited requests and invalidates a link if mail delivery fails', async () => {
    mocks.issue.mockResolvedValueOnce(null)
    expect(await request()).toBe('rate-limited')
    expect(mocks.sendMail).not.toHaveBeenCalled()

    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      mocks.sendMail.mockRejectedValueOnce(new Error('SMTP down'))
      expect(await request()).toBe('unavailable')
      expect(mocks.discard).toHaveBeenCalledExactlyOnceWith('test-digest')

      mocks.issue.mockRejectedValueOnce(new Error('DB down'))
      expect(await request()).toBe('unavailable')
      expect(mocks.discard).toHaveBeenCalledTimes(1)
    } finally {
      errorLog.mockRestore()
    }
  })

  it('creates an Auth.js session only after the email and token are verified', async () => {
    expect(await confirmEmailSignIn('', form({ email }))).toBe('invalid')
    expect(await confirmEmailSignIn('', form({ token }))).toBe('invalid')
    expect(mocks.signIn).not.toHaveBeenCalled()

    const submitted = form({ email, token })
    mocks.signIn.mockRejectedValueOnce(new Error('Invalid credentials'))
    expect(await confirmEmailSignIn('', submitted)).toBe('invalid')
    expect(mocks.redirect).not.toHaveBeenCalled()

    await confirmEmailSignIn('', submitted)
    expect(mocks.signIn).toHaveBeenCalledWith('email-link', { email, token, redirect: false, redirectTo: '/shelf' })
    expect(mocks.redirect).toHaveBeenCalledWith('/shelf')
  })
})
