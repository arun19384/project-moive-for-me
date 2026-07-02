'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { Search, ChevronLeft } from 'lucide-react'
import { getStorage, type StorageMode } from '@/lib/storage'
import { posterSrc } from '@/lib/img'

type ShelfTitle = {
  id: number
  title: string
  type: 'movie' | 'series' | 'anime'
  coverUrl: string | null
  entry: { rating: number | null } | null
}

const TOP10_KEY = 'dy:top10'

export default function PickClient({ mode }: { mode: StorageMode }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const storage = useMemo(() => getStorage(mode), [mode])
  
  const slotStr = searchParams.get('slot')
  const typeParam = searchParams.get('type')
  const slot = slotStr ? parseInt(slotStr, 10) : 0
  const filterType = (typeParam === 'movie' || typeParam === 'series' || typeParam === 'anime') ? typeParam : 'movie'

  const [loading, setLoading] = useState(true)
  const [titles, setTitles] = useState<ShelfTitle[]>([])
  const [lists, setLists] = useState<Record<'movie' | 'series' | 'anime', (number | null)[]>>({
    movie: Array(10).fill(null),
    series: Array(10).fill(null),
    anime: Array(10).fill(null),
  })
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([
      storage.getShelf(),
      mode === 'signed-in' 
        ? fetch('/api/top10', { cache: 'no-store' }).then(r => r.json())
        : Promise.resolve(null)
    ]).then(([items, top10Data]) => {
      setTitles(items.map((i) => ({
        id: i.id,
        title: i.title,
        type: i.type,
        coverUrl: i.coverUrl,
        entry: i.entry ? { rating: i.entry.rating } : null,
      })))

      if (mode === 'signed-in' && top10Data && !top10Data.error) {
        setLists(top10Data)
      } else if (mode === 'guest') {
        try {
          const loadList = (key: string) => {
            const raw = localStorage.getItem(key)
            if (raw) {
              const parsed = JSON.parse(raw)
              if (Array.isArray(parsed) && parsed.length === 10) return parsed
            }
            return Array(10).fill(null)
          }
          setLists({
            movie: loadList(`${TOP10_KEY}:movie`),
            series: loadList(`${TOP10_KEY}:series`),
            anime: loadList(`${TOP10_KEY}:anime`),
          })
        } catch {}
      }
      setLoading(false)
    })
  }, [mode, storage])

  async function handlePick(id: number) {
    if (saving) return
    setSaving(true)

    const nextList = [...lists[filterType]]
    // Remove if it's already in another slot
    for (let i = 0; i < nextList.length; i++) {
      if (i !== slot && nextList[i] === id) nextList[i] = null
    }
    nextList[slot] = id

    if (mode === 'signed-in') {
      await fetch('/api/top10', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listType: filterType, list: nextList }),
      }).catch(() => {})
    } else {
      const key = `${TOP10_KEY}:${filterType}`
      try { localStorage.setItem(key, JSON.stringify(nextList)) } catch {}
    }

    router.replace('/stats')
  }

  const alreadyPicked = new Set(lists[filterType].filter((x): x is number => x != null))

  const filtered = (() => {
    const qLower = q.toLowerCase()
    return titles.filter(t => {
      const matchesQuery = t.title.toLowerCase().includes(qLower)
      const matchesType = t.type === filterType
      return matchesQuery && matchesType
    })
  })()

  if (loading) {
    return (
      <div className="flex flex-col h-[100dvh]" style={{ background: 'var(--bg)' }}>
        <div className="p-4 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border-dim)', paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
          <button onClick={() => router.back()} className="w-8 h-8 flex items-center justify-center rounded-full bg-[var(--surface-2)]">
            <ChevronLeft size={18} />
          </button>
          <p className="text-sm" style={{ color: 'var(--muted)' }}>Loading shelf...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[100dvh]" style={{ background: 'var(--bg)' }}>
      <div className="p-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-dim)', paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            aria-label="Back"
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Pick for</p>
            <p className="text-lg font-bold dy-text">#{slot + 1} of life time</p>
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 pb-2 relative">
        <Search size={14} className="absolute left-7 top-1/2 -translate-y-1/2 mt-1 pointer-events-none" color="var(--faint)" />
        <input
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search your shelf…"
          className="w-full rounded-xl pl-9 pr-3 py-2.5 text-base outline-none"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 mt-2">
        {filtered.length === 0 ? (
          <p className="text-center text-sm py-10" style={{ color: 'var(--muted)' }}>
            {q ? 'No matching titles.' : `You haven't logged any ${filterType === 'series' ? 'series' : filterType + 's'} yet.`}
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {filtered.map(t => {
              const picked = alreadyPicked.has(t.id)
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handlePick(t.id)}
                  disabled={saving}
                  className="text-left rounded-xl overflow-hidden relative transition-opacity"
                  style={{ opacity: saving ? 0.5 : 1 }}
                >
                  <div className="aspect-[2/3] relative" style={{ background: 'var(--surface)' }}>
                    {t.coverUrl ? (
                      <Image
                        src={posterSrc(t.coverUrl, 'w185')}
                        alt={t.title}
                        fill
                        sizes="(max-width: 640px) 33vw, 200px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center p-2 text-center text-xs font-bold break-words" style={{ color: 'var(--faint)' }}>
                        {t.title}
                      </div>
                    )}
                    {picked && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: '#C9A84C', color: '#000' }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="p-2" style={{ background: 'var(--surface)' }}>
                    <p className="text-[10px] font-semibold dy-text truncate">{t.title}</p>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
