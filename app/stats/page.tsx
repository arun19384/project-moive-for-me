import { auth } from '@/auth'
import { getStats } from '@/lib/stats.server'
import { getShelfItems } from '@/lib/shelf'
import { isTop10Type } from '@/lib/top10'
import { isWrappedOpen } from '@/lib/wrapped'
import StatsClient from './StatsClient'

export const dynamic = 'force-dynamic'

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ type?: string | string[] }> }) {
  const [session, { type }] = await Promise.all([auth(), searchParams])
  const userId = session?.userId ?? null
  const initialTab = isTop10Type(type) ? type : 'movie'
  const wrappedOpen = isWrappedOpen()

  if (!userId) {
    return <StatsClient key={initialTab} mode="guest" initialStats={null} initialTitles={null} initialTab={initialTab} wrappedOpen={wrappedOpen} />
  }

  const [stats, items] = await Promise.all([
    getStats(userId),
    getShelfItems(userId),
  ])
  const titles = items.map((i) => ({
    id: i.id,
    title: i.title,
    type: i.type,
    coverUrl: i.coverUrl,
    entry: i.entry ? { rating: i.entry.rating, platform: i.entry.platform } : null,
  }))
  return <StatsClient key={initialTab} mode="signed-in" initialStats={stats} initialTitles={titles} initialTab={initialTab} wrappedOpen={wrappedOpen} />
}
