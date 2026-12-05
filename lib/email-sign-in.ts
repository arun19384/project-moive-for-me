import { createHash, randomBytes } from 'node:crypto'

export function normalizeSignInEmail(value: unknown) {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)
    ? email
    : null
}

export function createSignInToken() {
  return randomBytes(32).toString('hex')
}

export function hashSignInToken(token: string) {
  return /^[a-f0-9]{64}$/.test(token) ? createHash('sha256').update(token).digest('hex') : null
}

export function getSignInOrigin(origin: string, host?: string | null, deploymentHost?: string) {
  return deploymentHost && host === deploymentHost ? `https://${deploymentHost}` : origin
}

export function signInDestination(value: unknown) {
  return value === '/profile' ? '/profile' : '/shelf'
}
