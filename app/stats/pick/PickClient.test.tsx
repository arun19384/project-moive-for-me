import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import PickClient from './PickClient'
import type { ShelfItem } from '@/lib/shelf'

const { replace, back, getShelf, params } = vi.hoisted(() => ({
  replace: vi.fn(), back: vi.fn(), getShelf: vi.fn(), params: { value: '' },
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace, back }),
  useSearchParams: () => new URLSearchParams(params.value),
}))
vi.mock('@/lib/storage', () => ({ getStorage: () => ({ getShelf }) }))

const title: ShelfItem = {
  id: -1, title: 'Flow Night', type: 'movie', coverUrl: null, entry: null,
  createdAt: null, genres: [],
}

describe('Top 10 picker', () => {
  beforeEach(() => {
    localStorage.clear()
    replace.mockClear()
    back.mockClear()
    params.value = 'slot=0&type=anime'
    getShelf.mockReset().mockResolvedValue([title])
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('can add a Shelf title saved under another type and returns to the Anime list', async () => {
    render(<PickClient mode="guest" />)
    fireEvent.click(await screen.findByRole('button', { name: 'All shelf titles' }))
    expect(screen.getByRole('button', { name: 'Show anime only' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /Flow Night/ }))
    expect(JSON.parse(localStorage.getItem('dy:top10:anime') ?? 'null')[0]).toBe(-1)
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/stats?type=anime'))
  })

  it('stays in the picker and shows a retry message when a signed-in save fails', async () => {
    const empty = Array(10).fill(null)
    getShelf.mockResolvedValue([{ ...title, type: 'anime', id: 5 }])
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(Response.json({ movie: empty, series: empty, anime: empty }))
      .mockResolvedValueOnce(new Response(null, { status: 500 })))
    render(<PickClient mode="signed-in" />)
    fireEvent.click(await screen.findByRole('button', { name: /Flow Night/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/try again/i)
    expect(replace).not.toHaveBeenCalled()
  })

  it('searches across categories and moves a title from its existing slot', async () => {
    params.value = 'slot=2&type=anime'
    localStorage.setItem('dy:top10:anime', JSON.stringify([-1, ...Array(9).fill(null)]))
    getShelf.mockResolvedValue([{ ...title, coverUrl: '/icon.png' }])
    render(<PickClient mode="guest" />)
    await screen.findByText('No titles in this category yet.')
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'missing' } })
    expect(screen.getByText('No matching titles.')).toBeVisible()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: ' flow ' } })
    fireEvent.click(screen.getByRole('button', { name: /Flow Night/ }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/stats?type=anime'))
    expect(JSON.parse(localStorage.getItem('dy:top10:anime') ?? 'null').slice(0, 3)).toEqual([null, null, -1])
  })

  it('reports a failed rankings fetch and keeps the saved lists out of reach', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    render(<PickClient mode="signed-in" />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading shelf')
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load/i)
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(back).toHaveBeenCalledOnce()
  })

  it('shows the empty Shelf and defaults malformed picker links to movie slot one', async () => {
    params.value = 'slot=30&type=unknown'
    getShelf.mockResolvedValue([])
    render(<PickClient mode="guest" />)
    expect(await screen.findByText('#1 ·')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'All shelf titles' }))
    expect(screen.getByText('Your shelf is empty.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(back).toHaveBeenCalledOnce()
  })

  it('keeps other guest rankings usable when a stored list is corrupt', async () => {
    localStorage.setItem('dy:top10:movie', '{')
    localStorage.setItem('dy:top10:series', '[0]')
    localStorage.setItem('dy:top10:anime', JSON.stringify([-1, ...Array(9).fill(null)]))
    params.value = 'type=anime'
    getShelf.mockResolvedValue([{ ...title, type: 'anime' }])
    render(<PickClient mode="guest" />)
    fireEvent.click(await screen.findByRole('button', { name: /Flow Night/ }))
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/stats?type=anime'))
    expect(JSON.parse(localStorage.getItem('dy:top10:anime') ?? 'null')[0]).toBe(-1)
  })
})
