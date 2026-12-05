export const WRAPPED_YEAR_START = '2026-01-01'
export const WRAPPED_YEAR_END = '2027-01-01'

const eventStart = Date.parse('2026-12-01T00:00:00+07:00')
const eventEnd = Date.parse('2027-01-01T00:00:00+07:00')
const bangkokDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', dateStyle: 'short' })

export function isWrappedOpen(now = new Date()) {
  return now.getTime() >= eventStart && now.getTime() < eventEnd
}

type Watch = { titleId: number; watchedDate: string | null; rating: number | null }
type Title = { id: number; title: string; type: 'movie' | 'series' | 'anime'; coverUrl: string | null }
type WrappedTitle = Title & { rating: number | null; lastWatched: string }

export type WrappedData = {
  totalWatches: number
  typeCounts: Record<Title['type'], number>
  topMonth: { month: string; count: number } | null
  titles: WrappedTitle[]
}

export function computeWrapped(entries: Watch[], titles: Title[], now = new Date()): WrappedData {
  const today = bangkokDate.format(now)
  const titleMap = new Map(titles.map(title => [title.id, title]))
  const watchedTitles = new Map<number, WrappedTitle>()
  const typeCounts = { movie: 0, series: 0, anime: 0 }
  const months = new Map<string, number>()
  let totalWatches = 0

  for (const { titleId, watchedDate, rating } of entries) {
    if (!watchedDate || watchedDate < WRAPPED_YEAR_START || watchedDate >= WRAPPED_YEAR_END || watchedDate > today) continue
    const title = titleMap.get(titleId)
    if (!title) continue

    totalWatches++
    typeCounts[title.type]++
    const month = watchedDate.slice(0, 7)
    months.set(month, (months.get(month) ?? 0) + 1)

    const existing = watchedTitles.get(titleId)
    if (!existing) {
      watchedTitles.set(titleId, { ...title, rating, lastWatched: watchedDate })
      continue
    }
    if (watchedDate > existing.lastWatched) existing.lastWatched = watchedDate
    if (rating !== null && (existing.rating === null || rating > existing.rating)) existing.rating = rating
  }

  const best = [...months].sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b))[0]
  return {
    totalWatches,
    typeCounts,
    topMonth: best ? { month: best[0], count: best[1] } : null,
    titles: [...watchedTitles.values()].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || b.lastWatched.localeCompare(a.lastWatched) || a.title.localeCompare(b.title)),
  }
}
