import { createHash } from 'node:crypto'
import { and, eq, gt, lte, sql } from 'drizzle-orm'
import { db } from './db'
import { emailSignInLimits, emailSignInLinks, users } from './schema'
import { createSignInToken, hashSignInToken } from './email-sign-in'

const minute = 60_000
const ttl = 15 * minute

function dateTime(time: number) {
  return new Date(time).toISOString().slice(0, 19).replace('T', ' ')
}

class RateLimited extends Error {}

export async function issueSignInLink(email: string, source: string) {
  const now = Date.now()
  const token = createSignInToken()
  const tokenHash = hashSignInToken(token)!
  const expires = dateTime(now + ttl)
  const limits = [
    { key: `ip:${source}`, window: ttl, max: 10 },
    { key: `email:${email}`, window: minute, max: 1 },
  ]

  try {
    await db.transaction(async tx => {
      for (const limit of limits) {
        const window = Math.floor(now / limit.window)
        const bucket = createHash('sha256').update(`${limit.key}:${window}`).digest('hex')
        const expires = dateTime((window + 1) * limit.window)
        await tx.insert(emailSignInLimits).values({ bucket, expires, requests: 1 })
          .onDuplicateKeyUpdate({ set: { requests: sql`${emailSignInLimits.requests} + 1` } })
        const [rate] = await tx.select({ requests: emailSignInLimits.requests })
          .from(emailSignInLimits).where(eq(emailSignInLimits.bucket, bucket))
        if (rate.requests > limit.max) throw new RateLimited()
      }

      await tx.insert(emailSignInLinks).values({ email, tokenHash, expires })
    })
    await Promise.all([
      db.delete(emailSignInLinks).where(lte(emailSignInLinks.expires, dateTime(now))).limit(100),
      db.delete(emailSignInLimits).where(lte(emailSignInLimits.expires, dateTime(now))).limit(100),
    ]).catch(() => console.error('Expired sign-in records could not be cleaned up.'))
    return { token, tokenHash }
  } catch (error) {
    if (error instanceof RateLimited) return null
    throw error
  }
}

export async function discardSignInLink(tokenHash: string) {
  await db.delete(emailSignInLinks).where(eq(emailSignInLinks.tokenHash, tokenHash))
}

export async function consumeSignInLink(email: string, token: string) {
  const tokenHash = hashSignInToken(token)
  if (!tokenHash) return null

  return db.transaction(async tx => {
    const validLink = and(eq(emailSignInLinks.email, email), eq(emailSignInLinks.tokenHash, tokenHash),
      gt(emailSignInLinks.expires, dateTime(Date.now())))
    const [link] = await tx.select({ email: emailSignInLinks.email }).from(emailSignInLinks).where(validLink).for('update')
    if (!link) return null

    const deleted = await tx.delete(emailSignInLinks).where(validLink)
    if (deleted.rowsAffected !== 1) return null

    // Preserve the existing account ID and satisfy the legacy NOT NULL column for new accounts.
    await tx.insert(users).values({ email: link.email, passwordHash: '', createdAt: dateTime(Date.now()) })
      .onDuplicateKeyUpdate({ set: { email: sql`${users.email}` } })
    const [user] = await tx.select({ id: users.id, email: users.email, name: users.name, image: users.image })
      .from(users).where(eq(users.email, link.email)).limit(1)
    return user ?? null
  })
}
