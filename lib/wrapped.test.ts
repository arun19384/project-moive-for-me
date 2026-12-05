import { describe, expect, it } from 'vitest'
import { computeWrapped, isWrappedOpen } from './wrapped'

describe('Wrapped 2026', () => {
  it('opens and closes at midnight in Bangkok', () => {
    expect(isWrappedOpen(new Date('2026-11-30T16:59:59Z'))).toBe(false)
    expect(isWrappedOpen(new Date('2026-11-30T17:00:00Z'))).toBe(true)
    expect(isWrappedOpen(new Date('2026-12-31T16:59:59Z'))).toBe(true)
    expect(isWrappedOpen(new Date('2026-12-31T17:00:00Z'))).toBe(false)
  })

  it('counts only dated 2026 watches and shows unique titles with their best rating', () => {
    const titles = [
      { id: 1, title: 'Flow Night', type: 'anime' as const, coverUrl: null },
      { id: 2, title: 'The Feature', type: 'movie' as const, coverUrl: null },
    ]
    const result = computeWrapped([
      { titleId: 1, watchedDate: '2026-01-01', rating: 9 },
      { titleId: 1, watchedDate: '2026-12-31', rating: 7 },
      { titleId: 2, watchedDate: '2026-12-31', rating: null },
      { titleId: 2, watchedDate: '2025-12-31', rating: 10 },
      { titleId: 2, watchedDate: '2027-01-01', rating: 10 },
      { titleId: 2, watchedDate: null, rating: 10 },
      { titleId: 99, watchedDate: '2026-01-01', rating: 10 },
    ], titles, new Date('2026-12-30T17:00:00Z'))

    expect(result.totalWatches).toBe(3)
    expect(result.typeCounts).toEqual({ movie: 1, series: 0, anime: 2 })
    expect(result.topMonth).toEqual({ month: '2026-12', count: 2 })
    expect(result.titles.map(({ title, rating }) => [title, rating])).toEqual([
      ['Flow Night', 9], ['The Feature', null],
    ])
    expect(computeWrapped([], titles)).toMatchObject({ totalWatches: 0, topMonth: null, titles: [] })
  })

  it('breaks month ties chronologically and sorts equal ratings by last watch then title', () => {
    const titles = ['Zulu', 'Beta', 'Alpha', 'Older'].map((title, id) => ({ id, title, type: 'series' as const, coverUrl: null }))
    const result = computeWrapped([
      { titleId: 0, watchedDate: '2026-08-02', rating: null },
      { titleId: 0, watchedDate: '2026-08-01', rating: 9 },
      { titleId: 3, watchedDate: '2026-08-01', rating: 8 },
      { titleId: 1, watchedDate: '2026-03-01', rating: 8 },
      { titleId: 2, watchedDate: '2026-03-01', rating: 8 },
      { titleId: 3, watchedDate: '2026-03-02', rating: null },
    ], titles, new Date('2026-12-05T00:00:00Z'))

    expect(result.topMonth).toEqual({ month: '2026-03', count: 3 })
    expect(result.titles.map(({ title, rating, lastWatched }) => [title, rating, lastWatched])).toEqual([
      ['Zulu', 9, '2026-08-02'], ['Older', 8, '2026-08-01'], ['Alpha', 8, '2026-03-01'], ['Beta', 8, '2026-03-01'],
    ])
  })

  it('excludes future watch dates using today in Bangkok', () => {
    const result = computeWrapped([
      { titleId: 1, watchedDate: '2026-12-05', rating: 8 },
      { titleId: 1, watchedDate: '2026-12-06', rating: 10 },
    ], [{ id: 1, title: 'Flow Night', type: 'anime', coverUrl: null }], new Date('2026-12-04T17:00:00Z'))
    expect(result.totalWatches).toBe(1)
    expect(result.titles[0]?.rating).toBe(8)
  })
})
