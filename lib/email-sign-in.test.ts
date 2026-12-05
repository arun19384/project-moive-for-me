import { describe, expect, it } from 'vitest'
import { createSignInToken, getSignInOrigin, hashSignInToken, normalizeSignInEmail, signInDestination } from './email-sign-in'

describe('email sign-in', () => {
  it('normalizes a formerly registered address and rejects unsafe or malformed input', () => {
    expect(normalizeSignInEmail('  Person+movies@EXAMPLE.com ')).toBe('person+movies@example.com')
    for (const value of [null, '', 'missing@', 'a@domain', 'a b@domain.com', 'a@b.com\nBcc: c@d.com', `${'a'.repeat(255)}@b.com`]) {
      expect(normalizeSignInEmail(value)).toBeNull()
    }
  })

  it('creates unique high-entropy tokens and stores their digest', () => {
    const token = createSignInToken()
    expect(token).toMatch(/^[a-f0-9]{64}$/)
    expect(createSignInToken()).not.toBe(token)
    expect(hashSignInToken('a'.repeat(64))).toBe('ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb')
    expect(hashSignInToken(token)).not.toBe(token)
    expect(hashSignInToken('not-a-token')).toBeNull()
  })

  it('only links to the configured application origin or the current Vercel deployment', () => {
    const production = 'https://project-doyoung-service.vercel.app'
    const deployment = 'do-young-preview.vercel.app'
    expect(getSignInOrigin(production, deployment, deployment)).toBe(`https://${deployment}`)
    expect(getSignInOrigin(production, 'attacker.example', deployment)).toBe(production)
    expect(getSignInOrigin('http://localhost:3000')).toBe('http://localhost:3000')
  })

  it('preserves the profile return path and rejects external redirects', () => {
    expect(signInDestination('/profile')).toBe('/profile')
    expect(signInDestination('//example.org')).toBe('/shelf')
  })
})
