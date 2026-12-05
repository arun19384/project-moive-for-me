'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { getStorage, type StorageMode } from '@/lib/storage'
import { importGuestNetflixHistory } from '@/lib/storage/guest'
import type { ShelfItem } from '@/lib/shelf'
import { NETFLIX_BATCH_SIZE, parseNetflixHistory, planNetflixImport, type DateOrder } from '@/lib/netflix-import'

type Source = { name: string; contents: string; format: 'json' | 'csv' }
type Result = { added: number; skipped: number }
const maxFileBytes = 10 * 1024 * 1024
const controlClass = 'w-full min-h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-2)] px-3 py-2 text-[var(--text)]'

export default function NetflixImportForm({ mode }: { mode: StorageMode }) {
  const [source, setSource] = useState<Source | null>(null)
  const [existing, setExisting] = useState<ShelfItem[]>([])
  const [order, setOrder] = useState<DateOrder | null>(null)
  const [profile, setProfile] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)

  const parsed = useMemo(() => source ? parseNetflixHistory(source.contents, source.format, order ?? 'MDY') : null, [source, order])
  const profiles = [...new Set(parsed?.rows.map(row => row.profile) ?? [])]
  const needsProfile = profiles.length > 1 && profile === null
  const selected = profile ?? profiles[0]
  const needsDateOrder = parsed?.hasAmbiguousDates && order === null
  const plan = parsed && !needsProfile && !needsDateOrder
    ? planNetflixImport(parsed.rows.filter(row => row.profile === selected), existing)
    : null

  async function chooseFile(file: File | undefined) {
    setSource(null)
    setResult(null)
    setError('')
    setProfile(null)
    setOrder(null)
    if (!file) return
    if (file.size > maxFileBytes) {
      setError('เลือกไฟล์ขนาดไม่เกิน 10 MB')
      return
    }
    const extension = file.name.split('.').at(-1)?.toLowerCase()
    if (extension !== 'csv' && extension !== 'json') {
      setError('เลือกรายงานประวัติการดูของ Netflix แบบ JSON หรือ CSV')
      return
    }

    setLoading(true)
    try {
      const contents = await file.text()
      parseNetflixHistory(contents, extension)
      const shelf = await getStorage(mode).getShelf()
      setExisting(shelf)
      setSource({ name: file.name, contents, format: extension })
    } catch {
      setError('อ่านประวัติหรือโหลด Shelf ไม่สำเร็จ ตรวจว่าเป็นไฟล์ Viewing Activity แล้วลองใหม่')
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    if (!plan?.items.length || saving) return
    setSaving(true)
    setError('')
    let added = 0
    let skipped = plan.inShelf + plan.inFile

    try {
      if (mode === 'guest') {
        const response = importGuestNetflixHistory(plan.items)
        added = response.added
        skipped += response.skipped
      } else {
        for (let offset = 0; offset < plan.items.length; offset += NETFLIX_BATCH_SIZE) {
          const response = await fetch('/api/me/import-netflix', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ items: plan.items.slice(offset, offset + NETFLIX_BATCH_SIZE) }),
          })
          if (!response.ok) throw new Error('Netflix import request failed')
          const batch: Result = await response.json()
          added += batch.added
          skipped += batch.skipped
        }
      }
      setResult({ added, skipped })
    } catch {
      setError(`นำเข้าไม่สำเร็จทั้งหมด บันทึกแล้ว ${added} เรื่อง กดลองใหม่ได้ ระบบจะข้ามเรื่องที่บันทึกแล้ว`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="pt-[max(1rem,env(safe-area-inset-top))]">
      <Link href="/settings" className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm">
        <ArrowLeft size={16} aria-hidden="true" /> ตั้งค่า
      </Link>

      <h1 className="text-2xl font-bold">นำเข้าประวัติ Netflix</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">
        เลือกไฟล์ Viewing Activity แบบ JSON หรือ CSV ตอนและการดูซ้ำจะรวมเป็นเรื่องเดียว โดยใช้วันที่ดูล่าสุดในไฟล์
      </p>
      <p className="mt-2 text-sm text-[var(--muted)]">
        ถ้าชื่อเรื่องมีอยู่ใน Shelf ระบบจะข้ามและเก็บคะแนน โน้ต และวันที่เดิมของคุณไว้
      </p>
      {mode === 'guest' && <p className="mt-2 text-sm text-[var(--muted)]">โหมด Guest เก็บรายการบนเบราว์เซอร์นี้</p>}

      <label htmlFor="netflix-file" className="mt-6 mb-2 block text-sm font-semibold">ไฟล์ประวัติ Netflix</label>
      <input id="netflix-file" type="file" accept=".json,.csv,application/json,text/csv" disabled={loading || saving}
        className={`${controlClass} file:mr-2 file:rounded-md file:border-0 file:bg-[var(--gold)] file:px-2 file:py-1 file:text-sm file:text-black`}
        onChange={event => void chooseFile(event.target.files?.[0])} />

      {loading && <p role="status" className="mt-4 text-sm">กำลังอ่านไฟล์…</p>}
      {error && <p role="alert" className="mt-4 text-sm text-[var(--danger)]">{error}</p>}

      {source && parsed && !result && (
        <div className="mt-6 space-y-4">
          {profiles.length > 1 && (
            <div>
              <label htmlFor="netflix-profile" className="mb-2 block text-sm font-semibold">เลือกโปรไฟล์ Netflix</label>
              <select id="netflix-profile" value={profile === null ? -1 : profiles.indexOf(profile)} disabled={saving}
                onChange={event => setProfile(profiles[Number(event.target.value)] ?? null)} className={controlClass}>
                <option value={-1}>เลือกโปรไฟล์ที่จะนำเข้า</option>
                {profiles.map((name, index) => <option key={name} value={index}>{name || 'ไม่ระบุโปรไฟล์'}</option>)}
              </select>
            </div>
          )}
          {parsed.hasAmbiguousDates && (
            <div>
              <label htmlFor="netflix-date-format" className="mb-2 block text-sm font-semibold">รูปแบบวันที่ในไฟล์</label>
              <select id="netflix-date-format" value={order ?? ''} disabled={saving}
                onChange={event => setOrder(event.target.value === '' ? null : event.target.value as DateOrder)} className={controlClass}>
                <option value="">เลือกรูปแบบวันที่ในไฟล์</option>
                <option value="MDY">เดือน/วัน/ปี (MM/DD/YYYY)</option>
                <option value="DMY">วัน/เดือน/ปี (DD/MM/YYYY)</option>
              </select>
            </div>
          )}
          {plan && (
            <section aria-label="ตัวอย่างรายการนำเข้า" className="rounded-2xl bg-[var(--surface-2)] p-4">
              <h2 className="text-base font-semibold">ตัวอย่างก่อนนำเข้า</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                เพิ่ม {plan.items.length} เรื่อง · ซ้ำในไฟล์ {plan.inFile} รายการ · อยู่ใน Shelf แล้ว {plan.inShelf} เรื่อง
              </p>
              {parsed.invalid > 0 && <p className="mt-1 text-sm text-[var(--danger)]">ข้าม {parsed.invalid} แถวที่ไม่มีชื่อหรือวันที่ถูกต้อง</p>}
              {parsed.supplemental > 0 && <p className="mt-1 text-sm text-[var(--muted)]">ข้ามตัวอย่างและคลิปเสริม {parsed.supplemental} รายการ</p>}
              {plan.items.length > 0 && (
                <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-2">
                  {plan.items.slice(0, 50).map(item => (
                    <li key={item.title} className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                      <span className="min-w-0 break-words">{item.title}</span>
                      <time dateTime={item.watchedDate} className="text-xs tabular-nums text-[var(--muted)]">{item.watchedDate}</time>
                    </li>
                  ))}
                </ul>
              )}
              {plan.items.length > 50 && <p className="mt-2 text-xs text-[var(--muted)]">แสดงตัวอย่าง 50 เรื่องแรก</p>}
              <button type="button" onClick={() => void save()} disabled={!plan.items.length || saving}
                className="mt-4 w-full min-h-11 rounded-xl bg-[var(--gold)] px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">
                {saving ? 'กำลังนำเข้า…' : 'นำเข้า Shelf'}
              </button>
            </section>
          )}
        </div>
      )}

      {result && (
        <div className="mt-6 rounded-2xl bg-[var(--surface-2)] p-4">
          <p role="status" className="text-sm">นำเข้าแล้ว {result.added} เรื่อง · ข้ามเรื่องซ้ำ {result.skipped} รายการ</p>
          <Link href="/shelf" className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--gold)]">เปิด Shelf</Link>
        </div>
      )}
    </div>
  )
}
