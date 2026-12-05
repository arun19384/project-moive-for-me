import { beforeEach, describe, expect, it, vi } from 'vitest'
import { POST } from './route'

const mocks = vi.hoisted(() => ({
  userId: vi.fn(), account: vi.fn(), existing: vi.fn(), writeTitle: vi.fn(), writeWatch: vi.fn(), revalidate: vi.fn(),
}))

vi.mock('@/lib/auth-helpers', () => ({
  requireUserId: mocks.userId,
  isUnauthorized: (value: unknown) => value instanceof Response,
}))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }))
vi.mock('@/lib/schema', () => ({
  titles: { id: 'titles.id', title: 'titles.title', originalTitle: 'original_title', type: 'type' },
  users: { id: 'users.id' },
  watchEntries: { titleId: 'title_id', userId: 'user_id' },
}))
vi.mock('@/lib/db', () => ({
  db: {
    transaction: (run: (transaction: object) => unknown) => run({
      select: (fields: object) => ({
        from: () => ({
          innerJoin: () => ({ where: () => ({ for: mocks.existing }) }),
          where: () => ({ for: 'id' in fields ? mocks.account : mocks.existing }),
        }),
      }),
      insert: (table: object) => ({ values: 'title' in table ? mocks.writeTitle : mocks.writeWatch }),
    }),
  },
}))

const flow = { title: 'Flow', type: 'movie', watchedDate: '2026-01-01' }
const dark = { title: 'Dark', type: 'series', watchedDate: '2026-01-02' }
const send = (items: unknown, contentType = 'application/json') => POST(new Request('https://do-young.example/api/me/import-netflix', {
  method: 'POST', headers: { 'Content-Type': contentType }, body: JSON.stringify({ items }),
}))

describe('signed-in Netflix import', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.userId.mockResolvedValue('user-1')
    mocks.account.mockResolvedValue([{ id: 'user-1' }])
    mocks.existing.mockResolvedValue([])
    mocks.writeTitle.mockResolvedValue({ lastInsertId: '9001', rowsAffected: 1 })
  })

  it('rejects guests, non-JSON requests and accounts no longer in the database', async () => {
    mocks.userId.mockResolvedValueOnce(new Response(null, { status: 401 }))
    expect((await send([flow])).status).toBe(401)
    expect((await send([flow], 'text/plain')).status).toBe(415)
    expect((await send(null)).status).toBe(400)
    mocks.account.mockResolvedValueOnce([])
    expect((await send([flow])).status).toBe(401)
    expect(mocks.writeTitle).not.toHaveBeenCalled()
  })

  it('skips existing titles and converts TiDB string IDs when recording new watches', async () => {
    mocks.existing.mockResolvedValueOnce([{ title: '流', originalTitle: 'Flow', type: 'anime' }])
    const response = await send([flow, dark])
    expect(await response.json()).toEqual({ added: 1, skipped: 1 })
    expect(mocks.writeTitle).toHaveBeenCalledTimes(1)
    expect(mocks.writeWatch).toHaveBeenCalledExactlyOnceWith({
      userId: 'user-1', titleId: 9001, watchedDate: '2026-01-02', platform: 'Netflix', createdAt: expect.any(String),
    })
    expect(mocks.revalidate).toHaveBeenCalledWith('/stats/wrapped')
    mocks.existing.mockResolvedValueOnce([flow, dark])
    expect(await (await send([flow, dark])).json()).toEqual({ added: 0, skipped: 2 })
    expect(mocks.writeWatch).toHaveBeenCalledTimes(1)
  })

  it('fails without linking the watch when the title insert has no valid ID', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      for (const result of [
        { lastInsertId: null, rowsAffected: 0 },
        { lastInsertId: 'bad', rowsAffected: 1 },
        { lastInsertId: '0', rowsAffected: 1 },
      ]) {
        mocks.writeTitle.mockResolvedValueOnce(result)
        expect((await send([flow])).status).toBe(500)
      }
      expect(mocks.writeWatch).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })
})
