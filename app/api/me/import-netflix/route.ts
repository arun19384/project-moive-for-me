import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { isUnauthorized, requireUserId } from '@/lib/auth-helpers'
import { db } from '@/lib/db'
import { planNetflixImport, validateNetflixItems } from '@/lib/netflix-import'
import { titles, users, watchEntries } from '@/lib/schema'

export async function POST(request: Request) {
  const userId = await requireUserId()
  if (isUnauthorized(userId)) return userId

  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return NextResponse.json({ error: 'Expected JSON' }, { status: 415 })
  }
  const body = await request.json().catch(() => null)
  const incoming = validateNetflixItems(body?.items)
  if (!incoming) return NextResponse.json({ error: 'Invalid Netflix import' }, { status: 400 })

  try {
    const result = await db.transaction(async tx => {
      // Concurrent imports for this account must check for duplicates after the previous one commits.
      const [account] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for('update')
      if (!account) return null

      const existing = await tx.select({ title: titles.title, originalTitle: titles.originalTitle, type: titles.type })
        .from(watchEntries).innerJoin(titles, eq(watchEntries.titleId, titles.id))
        .where(eq(watchEntries.userId, userId)).for('update')
      const { items, inFile, inShelf } = planNetflixImport(incoming, existing)
      const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ')

      for (const item of items) {
        const inserted = await tx.insert(titles).values({ title: item.title, type: item.type, createdAt })
        const id = Number(inserted.lastInsertId)
        if (inserted.rowsAffected !== 1 || !Number.isSafeInteger(id) || id < 1) {
          throw new Error('Netflix title insert did not return its ID')
        }
        await tx.insert(watchEntries).values({ userId, titleId: id, watchedDate: item.watchedDate, platform: 'Netflix', createdAt })
      }

      return { added: items.length, skipped: inFile + inShelf }
    })
    if (!result) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    if (result.added > 0) {
      revalidatePath('/shelf')
      revalidatePath('/stats')
      revalidatePath('/stats/wrapped')
    }
    return NextResponse.json(result)
  } catch {
    console.error('Netflix history import failed.')
    return NextResponse.json({ error: 'Could not import Netflix history' }, { status: 500 })
  }
}
