'use client'

import { useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { Search, ChevronLeft } from 'lucide-react'
import { getStorage, type StorageMode } from '@/lib/storage'
import { posterSrc } from '@/lib/img'
import { emptyTop10, isTop10Type, loadTop10, saveTop10 } from '@/lib/top10'
import type { ShelfItem } from '@/lib/shelf'

export default function PickClient({ mode }: { mode: StorageMode }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const storage = useMemo(() => getStorage(mode), [mode])
  
  const slotStr = searchParams.get('slot')
  const typeParam = searchParams.get('type')
  const slot = slotStr && /^[0-9]$/.test(slotStr) ? Number(slotStr) : 0
  const filterType = isTop10Type(typeParam) ? typeParam : 'movie'

  const [loading, setLoading] = useState(true)
  const [titles, setTitles] = useState<ShelfItem[]>([])
  const [lists, setLists] = useState(emptyTop10)
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [saveError, setSaveError] = useState(false)

  useEffect(() => {
    Promise.all([storage.getShelf(), loadTop10(mode)])
      .then(([items, savedLists]) => {
        setTitles(items)
        setLists(savedLists)
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false))
  }, [mode, storage])

  async function handlePick(id: number) {
    if (saving) return
    setSaving(true)
    setSaveError(false)

    const nextList = [...lists[filterType]]
    // Remove if it's already in another slot
    for (let i = 0; i < nextList.length; i++) {
      if (i !== slot && nextList[i] === id) nextList[i] = null
    }
    nextList[slot] = id

    try {
      await saveTop10(mode, filterType, nextList)
      router.replace(`/stats?type=${filterType}`)
    } catch {
      setSaveError(true)
      setSaving(false)
    }
  }

  const alreadyPicked = new Set(lists[filterType].filter((x): x is number => x != null))

  const filtered = (() => {
    const qLower = q.trim().toLowerCase()
    return titles.filter(t => {
      const matchesQuery = t.title.toLowerCase().includes(qLower)
      const matchesType = showAll || qLower.length > 0 || t.type === filterType
      return matchesQuery && matchesType
    })
  })()

  if (loading || loadError) {
    return (
      <div className="flex flex-col h-[100dvh]" style={{ background: 'var(--bg)' }}>
        <div className="p-4 flex items-center gap-3" style={{ borderBottom: '1px solid var(--border-dim)', paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
          <button onClick={() => router.back()} aria-label="Back" className="w-11 h-11 flex items-center justify-center rounded-full bg-[var(--surface-2)]">
            <ChevronLeft size={18} />
          </button>
          <p role={loadError ? 'alert' : 'status'} className="text-sm" style={{ color: 'var(--muted)' }}>
            {loadError ? 'Could not load your shelf or Top 10. Go back and try again.' : 'Loading shelf…'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-[calc(100dvh-4rem-env(safe-area-inset-bottom))]" style={{ background: 'var(--bg)' }}>
      <div className="p-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-dim)', paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            aria-label="Back"
            className="w-11 h-11 rounded-full flex items-center justify-center"
            style={{ background: 'var(--surface-2)', color: 'var(--text)' }}
          >
            <ChevronLeft size={18} />
          </button>
          <div>
            <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Pick for</p>
            <p className="text-lg font-bold dy-text">#{slot + 1} · <span className="capitalize">{filterType}</span></p>
          </div>
        </div>
      </div>

      <div className="px-4 pt-4 pb-2 relative">
        <Search size={14} className="absolute left-7 top-1/2 -translate-y-1/2 mt-1 pointer-events-none" color="var(--faint)" />
        <input
          aria-label="Search your shelf"
          value={q}
          onChange={e => setQ(e.target.value)}
          placeholder="Search your shelf…"
          className="w-full rounded-xl pl-9 pr-3 py-2.5 text-base outline-none"
          style={{ background: 'var(--surface-2)', border: '1px solid var(--border-dim)', color: 'var(--text)' }}
        />
      </div>

      <button type="button" aria-pressed={showAll} onClick={() => setShowAll(value => !value)}
        className="self-start min-h-11 px-4 text-sm font-semibold text-[var(--gold)]">
        {showAll ? `Show ${filterType} only` : 'All shelf titles'}
      </button>
      {saveError && <p role="alert" className="px-4 text-sm text-[var(--danger)]">Could not save your pick. Try again.</p>}

      <div className="flex-1 overflow-y-auto px-4 pb-4 mt-2">
        {filtered.length === 0 ? (
          <p className="text-center text-sm py-10" style={{ color: 'var(--muted)' }}>
            {q.trim() ? 'No matching titles.' : showAll ? 'Your shelf is empty.' : 'No titles in this category yet.'}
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
                    <p className="text-[10px] capitalize text-[var(--muted)]">{t.type}</p>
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
