import { and, eq, gte, lt } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { db } from '@/lib/db'
import { titles, watchEntries } from '@/lib/schema'
import { computeWrapped, isWrappedOpen, WRAPPED_YEAR_END, WRAPPED_YEAR_START } from '@/lib/wrapped'
import WrappedClient from './WrappedClient'

export const dynamic = 'force-dynamic'

export default async function WrappedPage() {
  if (!isWrappedOpen()) redirect('/stats')

  const session = await auth()
  if (!session?.userId) return <WrappedClient initialData={null} />

  let recap
  try {
    const rows = await db.select({
      entry: { titleId: watchEntries.titleId, watchedDate: watchEntries.watchedDate, rating: watchEntries.rating },
      title: { id: titles.id, title: titles.title, type: titles.type, coverUrl: titles.coverUrl },
    }).from(watchEntries)
      .innerJoin(titles, eq(watchEntries.titleId, titles.id))
      .where(and(eq(watchEntries.userId, session.userId), gte(watchEntries.watchedDate, WRAPPED_YEAR_START), lt(watchEntries.watchedDate, WRAPPED_YEAR_END)))
    recap = computeWrapped(rows.map(row => row.entry), rows.map(row => row.title))
  } catch {
    return <WrappedClient initialData={null} loadError />
  }
  return <WrappedClient initialData={recap} />
}
