import type { StorageMode } from '@/lib/storage/types'

export const top10Types = ['movie', 'series', 'anime'] as const
export type Top10Type = typeof top10Types[number]
export type Top10List = (number | null)[]
export type Top10Lists = Record<Top10Type, Top10List>

export function emptyTop10(): Top10Lists {
  return { movie: Array(10).fill(null), series: Array(10).fill(null), anime: Array(10).fill(null) }
}

export function isTop10Type(value: unknown): value is Top10Type {
  return top10Types.some(type => type === value)
}

export async function loadTop10(mode: StorageMode): Promise<Top10Lists> {
  if (mode === 'signed-in') {
    const response = await fetch('/api/top10', { cache: 'no-store' })
    if (!response.ok) throw new Error('Could not load Top 10')
    return response.json()
  }

  const lists = emptyTop10()
  for (const type of top10Types) {
    const saved = localStorage.getItem(`dy:top10:${type}`)
    if (!saved) continue
    try {
      const list = JSON.parse(saved)
      if (Array.isArray(list) && list.length === 10) lists[type] = list
    } catch {
      // A corrupt list should not prevent opening the other categories.
    }
  }
  return lists
}

export async function saveTop10(mode: StorageMode, listType: Top10Type, list: Top10List) {
  if (mode === 'guest') {
    localStorage.setItem(`dy:top10:${listType}`, JSON.stringify(list))
    return
  }

  const response = await fetch('/api/top10', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ listType, list }),
  })
  if (!response.ok) throw new Error('Could not save Top 10')
}
