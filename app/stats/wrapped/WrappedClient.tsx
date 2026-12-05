'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { ArrowLeft, ArrowRight, Film, Sparkles, Tv } from 'lucide-react'
import { posterSrc } from '@/lib/img'
import { readAllGuestData } from '@/lib/storage/guest'
import { computeWrapped, type WrappedData } from '@/lib/wrapped'

const formats = [
  { type: 'movie', label: 'Movies', icon: Film },
  { type: 'series', label: 'Series', icon: Tv },
  { type: 'anime', label: 'Anime', icon: Sparkles },
] as const

const slides = ['Your year on screen', 'What you watched', 'Your biggest month', 'Your watched titles']
const control = 'flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 px-4 text-sm font-semibold disabled:opacity-40'

export default function WrappedClient({ initialData, loadError = false }: { initialData: WrappedData | null; loadError?: boolean }) {
  const [data, setData] = useState(initialData)
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (initialData || loadError) return
    const { entries, titles } = readAllGuestData()
    queueMicrotask(() => setData(computeWrapped(entries, titles)))
  }, [initialData, loadError])

  const monthName = data?.topMonth && new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' })
    .format(new Date(`${data.topMonth.month}-01T00:00:00Z`))

  return (
    <div className="pt-[max(1rem,env(safe-area-inset-top))] text-white">
      <Link href="/stats" className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--text)]">
        <ArrowLeft size={18} aria-hidden="true" /> Back to stats
      </Link>
      <div className="overflow-hidden rounded-3xl bg-[#241435] shadow-xl"
        style={{ backgroundImage: 'radial-gradient(ellipse at 95% 0%, #5d3384 0%, transparent 56%), linear-gradient(150deg, #261741, #180c25 75%)' }}>
        <div className="p-5 sm:p-7">
          {data && data.totalWatches > 0 && (
            <div aria-label={`Slide ${step + 1} of ${slides.length}`} role="group" className="mb-6 grid grid-cols-4 gap-1.5">
              {slides.map((name, index) => (
                <div key={name} className={`h-1 rounded-full ${index <= step ? 'bg-[#fbc777]' : 'bg-white/25'}`} />
              ))}
            </div>
          )}
          <p className="text-sm font-bold tracking-widest text-[#fbc777]">WRAPPED 2026</p>
          <section aria-live="polite" aria-atomic="false" className="mt-4 min-h-64">
            {!data ? (
              <p role={loadError ? 'alert' : 'status'} className="text-[#efe1ff]">
                {loadError ? 'Could not load your 2026 history. Reload this page to try again.' : 'Loading your 2026 history…'}
              </p>
            ) : data.totalWatches === 0 ? (
              <>
                <h1 className="text-3xl font-black">No watches dated in 2026</h1>
                <p className="mt-3 text-[#efe1ff]">Add a title with a 2026 watch date to start your recap.</p>
                <Link href="/add" className={`${control} mt-5 w-fit`}>Log a watch <ArrowRight size={16} aria-hidden="true" /></Link>
              </>
            ) : (
              <>
                <h1 className="text-3xl font-black leading-tight sm:text-4xl">{slides[step]}</h1>
                {step === 0 && (
                  <div className="mt-7">
                    <p className="break-words text-6xl font-black tabular-nums text-[#fbc777] sm:text-7xl">{data.totalWatches}</p>
                    <p className="mt-2 text-lg text-[#efe1ff]">watches logged across {data.titles.length} {data.titles.length === 1 ? 'title' : 'titles'}</p>
                  </div>
                )}
                {step === 1 && (
                  <dl className="mt-5 space-y-3">
                    {formats.map(({ type, label, icon: Icon }) => (
                      <div key={type} className="flex items-center justify-between gap-3 rounded-xl bg-white/10 px-4 py-3">
                        <dt className="flex items-center gap-3"><Icon size={18} aria-hidden="true" /> {label}</dt>
                        <dd className="text-lg font-bold tabular-nums text-[#fbc777]">{data.typeCounts[type]}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {step === 2 && data.topMonth && (
                  <div className="mt-7">
                    <p className="break-words text-4xl font-black text-[#fbc777] sm:text-6xl">{monthName}</p>
                    <p className="mt-2 text-lg text-[#efe1ff]">{data.topMonth.count} {data.topMonth.count === 1 ? 'watch' : 'watches'} logged</p>
                  </div>
                )}
                {step === 3 && (
                  <>
                    <p className="mt-2 text-sm text-[#efe1ff]">Your watched titles, sorted by your highest rating.</p>
                    <ul className="mt-4 space-y-2">
                      {data.titles.map(title => (
                        <li key={title.id}>
                          <Link href={`/title/${title.id}`} prefetch={false} className="flex items-center gap-3 rounded-xl bg-white/10 p-2">
                            {title.coverUrl ? (
                              <Image src={posterSrc(title.coverUrl, 'w92')} alt="" width={36} height={48} className="h-12 w-9 shrink-0 rounded object-cover" />
                            ) : (
                              <div className="flex h-12 w-9 shrink-0 items-center justify-center rounded bg-white/10"><Film size={18} aria-hidden="true" /></div>
                            )}
                            <span className="min-w-0 flex-1 break-words text-sm font-semibold">{title.title}</span>
                            {title.rating != null && <span className="shrink-0 pr-1 text-sm text-[#fbc777]">★ {title.rating}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </section>
          {data && data.totalWatches > 0 && (
            <nav aria-label="Wrapped slides" className="mt-6 flex flex-wrap justify-between gap-2">
              <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className={control}>
                <ArrowLeft size={16} aria-hidden="true" /> Previous
              </button>
              {step < slides.length - 1 ? (
                <button type="button" onClick={() => setStep(step + 1)} className={`${control} bg-[#fbc777] text-[#261741]`}>
                  Next <ArrowRight size={16} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" onClick={() => setStep(0)} className={control}>Replay</button>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  )
}
