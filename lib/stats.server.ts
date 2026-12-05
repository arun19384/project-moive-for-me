import { eq } from 'drizzle-orm'
import { db } from './db'
import { titles, watchEntries } from './schema'
import { computeStats } from './stats'

export async function getStats(userId: string) {
  const rows = await db.select({
    entry: {
      id: watchEntries.id,
      titleId: watchEntries.titleId,
      rating: watchEntries.rating,
      watchedDate: watchEntries.watchedDate,
      platform: watchEntries.platform,
      createdAt: watchEntries.createdAt,
    },
    title: {
      id: titles.id,
      title: titles.title,
      type: titles.type,
      coverUrl: titles.coverUrl,
      totalEpisodes: titles.totalEpisodes,
    },
  }).from(watchEntries)
    .innerJoin(titles, eq(titles.id, watchEntries.titleId))
    .where(eq(watchEntries.userId, userId))

  return computeStats(rows.map(row => row.entry), rows.map(row => row.title))
}
