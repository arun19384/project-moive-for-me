'use client'

import { useEffect, useState, useRef } from 'react'
import { X } from 'lucide-react'
import type { TitleDetail } from '@/lib/title'
import { posterSrc } from '@/lib/img'

type TmdbDetails = {
  overview: string
  genres: string[]
  cast: { name: string; character: string; profile: string | null }[]
  runtime: number | null
  trailerKey: string | null
  thaiReleaseDate: string | null
  watchProviders: any
} | null

export default function ShareTicketModal({
  title,
  tmdb,
  onClose,
}: {
  title: NonNullable<TitleDetail>
  tmdb: TmdbDetails
  onClose: () => void
}) {
  const [imgData, setImgData] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const generate = async () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 800
        canvas.height = 1200
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Could not get canvas context')

        const loadImg = (src: string): Promise<HTMLImageElement> => {
          return new Promise((resolve, reject) => {
            const img = new window.Image()
            img.crossOrigin = 'anonymous'
            img.onload = () => resolve(img)
            img.onerror = () => reject(new Error('Failed to load image'))
            img.src = src
          })
        }

        // Colors
        const bg = '#0A0A0A'
        const gold = '#C9A84C'
        const textCol = '#EAEAEA'
        const muted = '#888888'

        // Background
        ctx.fillStyle = bg
        ctx.fillRect(0, 0, 800, 1200)

        // Film strip border
        ctx.fillStyle = gold
        ctx.fillRect(15, 0, 40, 1200) // Left strip
        ctx.fillRect(745, 0, 40, 1200) // Right strip

        // Holes in film strip
        ctx.fillStyle = bg
        for (let y = -10; y < 1200; y += 40) {
          ctx.fillRect(25, y, 20, 24)
          ctx.fillRect(755, y, 20, 24)
        }

        // Draw Poster
        let posterImg: HTMLImageElement | null = null
        if (title.coverUrl) {
          const url = posterSrc(title.coverUrl, 'w780') || posterSrc(title.coverUrl, 'w500')
          if (url) {
            try {
              posterImg = await loadImg(url)
            } catch (e) {
              console.error(e)
            }
          }
        }

        ctx.save()
        // Clip area for poster
        ctx.beginPath()
        ctx.rect(70, 20, 660, 680)
        ctx.clip()
        
        if (posterImg) {
          const imgRatio = posterImg.width / posterImg.height
          const targetRatio = 660 / 680
          let sx = 0, sy = 0, sw = posterImg.width, sh = posterImg.height
          if (imgRatio > targetRatio) {
            sw = posterImg.height * targetRatio
            sx = (posterImg.width - sw) / 2
          } else {
            sh = posterImg.width / targetRatio
            sy = (posterImg.height - sh) / 2
          }
          ctx.drawImage(posterImg, sx, sy, sw, sh, 70, 20, 660, 680)
        } else {
          ctx.fillStyle = '#141414'
          ctx.fillRect(70, 20, 660, 680)
          ctx.fillStyle = muted
          ctx.font = 'bold 32px system-ui'
          ctx.textAlign = 'center'
          ctx.fillText(title.title, 400, 360)
        }

        // Gradient overlay at bottom of poster
        const grad = ctx.createLinearGradient(0, 500, 0, 700)
        grad.addColorStop(0, 'rgba(10,10,10,0)')
        grad.addColorStop(1, 'rgba(10,10,10,1)')
        ctx.fillStyle = grad
        ctx.fillRect(70, 500, 660, 200)

        ctx.restore()

        // Title text over poster
        ctx.fillStyle = textCol
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.font = 'bold 64px system-ui, -apple-system, sans-serif'
        
        // Wrap title if too long
        const words = title.title.split(' ')
        let line = ''
        let currentY = 660
        const lines: string[] = []
        for (let n = 0; n < words.length; n++) {
          const testLine = line + words[n] + ' '
          const metrics = ctx.measureText(testLine)
          if (metrics.width > 620 && n > 0) {
            lines.push(line)
            line = words[n] + ' '
          } else {
            line = testLine
          }
        }
        lines.push(line)
        
        // Draw lines from bottom up
        for (let i = lines.length - 1; i >= 0; i--) {
          ctx.fillText(lines[i], 400, currentY)
          currentY -= 70
        }

        // Director / Info (using first cast member or type)
        ctx.fillStyle = gold
        ctx.font = '20px system-ui'
        ctx.textBaseline = 'top'
        let subText = `A ${title.type.toUpperCase()}`
        if (tmdb?.cast && tmdb.cast.length > 0) {
          subText = `STARRING ${tmdb.cast[0].name.toUpperCase()}`
        }
        ctx.fillText(subText, 400, 675)

        // Rounded Rect Helper
        const drawRoundedRect = (x: number, y: number, w: number, h: number, r: number) => {
          ctx.beginPath()
          ctx.moveTo(x + r, y)
          ctx.arcTo(x + w, y, x + w, y + h, r)
          ctx.arcTo(x + w, y + h, x, y + h, r)
          ctx.arcTo(x, y + h, x, y, r)
          ctx.arcTo(x, y, x + w, y, r)
          ctx.closePath()
        }

        // CINEMA TICKET Box
        ctx.strokeStyle = gold
        ctx.lineWidth = 2
        drawRoundedRect(70, 720, 660, 140, 16)
        ctx.stroke()

        ctx.fillStyle = gold
        ctx.font = 'bold 44px Georgia, serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText('CINEMA TICKET', 400, 760)

        // Stars
        const rating = title.entry?.rating || 0
        let starX = 330
        ctx.font = '24px system-ui'
        for (let i = 1; i <= 5; i++) {
          ctx.fillStyle = i <= rating ? gold : '#333333'
          ctx.fillText('★', starX, 810)
          starX += 35
        }

        ctx.fillStyle = gold
        ctx.font = 'bold 16px system-ui'
        ctx.fillText('ADMIT ONE', 400, 840)

        // Details Box
        drawRoundedRect(70, 880, 660, 160, 16)
        ctx.stroke()

        // Dotted line inside details
        ctx.beginPath()
        ctx.setLineDash([8, 8])
        ctx.moveTo(560, 890)
        ctx.lineTo(560, 1030)
        ctx.stroke()
        ctx.setLineDash([]) // reset

        // Left details
        ctx.textAlign = 'left'
        const labelX = 100
        const valX = 220
        ctx.font = 'bold 22px system-ui'
        
        // MOVIE
        ctx.fillStyle = gold
        ctx.fillText('MOVIE', labelX, 930)
        ctx.fillStyle = textCol
        // Truncate title
        let shortTitle = title.title
        if (shortTitle.length > 20) shortTitle = shortTitle.substring(0, 18) + '...'
        ctx.fillText(shortTitle.toUpperCase(), valX, 930)

        // DATE
        ctx.fillStyle = gold
        ctx.fillText('DATE', labelX, 975)
        ctx.fillStyle = textCol
        
        let dateStr = '-'
        if (title.entry?.watchedDate) {
          const d = new Date(title.entry.watchedDate)
          const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
          dateStr = `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`
        } else {
          const d = new Date()
          const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.']
          dateStr = `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`
        }
        ctx.fillText(dateStr, valX, 975)

        // TIME
        ctx.fillStyle = gold
        ctx.fillText('TIME', labelX, 1020)
        ctx.fillStyle = textCol
        const now = new Date()
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        ctx.fillText(timeStr, valX, 1020)

        // Right details (SEAT)
        ctx.textAlign = 'center'
        ctx.fillStyle = gold
        ctx.font = 'bold 20px system-ui'
        ctx.fillText('SEAT', 645, 930)
        
        ctx.font = 'bold 54px Georgia, serif'
        ctx.fillStyle = gold
        // Generate random seat or use stable ID based
        const row = String.fromCharCode(65 + ((title.id || 0) % 8)) // A-H
        const num = ((title.id || 0) % 20) + 1
        ctx.fillText(`${row}${num}`, 645, 990)

        // Cutouts
        ctx.fillStyle = bg
        ctx.beginPath()
        ctx.arc(70, 1070, 20, 0, Math.PI * 2)
        ctx.fill()
        
        ctx.beginPath()
        ctx.arc(730, 1070, 20, 0, Math.PI * 2)
        ctx.fill()
        
        // Barcode area
        ctx.fillStyle = '#EAEAEA'
        let bx = 160
        // random pseudo-barcode
        const bars = [4, 2, 6, 2, 2, 8, 4, 2, 2, 4, 6, 2, 4, 8, 2, 4, 6, 2, 4, 2, 8, 4, 2, 6, 2, 2, 4]
        for (let i = 0; i < 40; i++) {
          const bw = bars[i % bars.length]
          if (i % 2 === 0) {
            ctx.fillRect(bx, 1080, bw, 60)
          }
          bx += bw
        }

        ctx.fillStyle = gold
        ctx.font = '18px monospace'
        ctx.textAlign = 'center'
        ctx.fillText('1026525280', 400, 1170)

        const dataUrl = canvas.toDataURL('image/png')
        setTimeout(() => {
          setImgData(dataUrl)
          setLoading(false)
        }, 0)
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setError(err.message || 'Failed to generate image')
        }
        setTimeout(() => {
          setLoading(false)
        }, 0)
      }
    }

    generate()
  }, [title, tmdb])

  const copyToClipboard = async () => {
    if (!imgData) return
    try {
      const response = await fetch(imgData)
      const blob = await response.blob()
      await navigator.clipboard.write([
        new ClipboardItem({
          [blob.type]: blob
        })
      ])
      alert('Copied image to clipboard! / คัดลอกรูปภาพแล้ว')
    } catch {
      alert('Could not copy automatically. Please hold-press or right-click to copy. / ไม่สามารถคัดลอกรูปภาพอัตโนมัติได้ กรุณากดค้างหรือคลิกขวาเพื่อบันทึกแทน')
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0" style={{ background: 'rgba(0,0,0,0.75)' }} />
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-md max-h-[90dvh] rounded-t-3xl sm:rounded-3xl flex flex-col"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
      >
        <div className="p-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-dim)' }}>
          <div>
            <p className="text-[11px] uppercase tracking-wider" style={{ color: 'var(--muted)' }}>Share Ticket</p>
            <p className="text-lg font-bold dy-text">{title.title}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full flex items-center justify-center"
            style={{ background: 'var(--surface-2)', color: 'var(--muted)' }}
          >
            <X size={16} />
          </button>
        </div>

        {loading && (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-8 h-8 rounded-full border-2 border-t-[#C9A84C] border-r-transparent border-b-[#C9A84C] border-l-transparent animate-spin" />
            <p className="text-xs font-semibold" style={{ color: 'var(--muted)' }}>
              กำลังสร้างตั๋วหนังของคุณ... / Generating Ticket...
            </p>
          </div>
        )}

        {error && (
          <div className="flex flex-col items-center justify-center py-10 gap-4 text-center">
            <p className="text-sm text-red-500">{error}</p>
            <button onClick={onClose} className="px-4 py-2 bg-red-500 rounded-lg text-white">Close</button>
          </div>
        )}

        {imgData && !loading && !error && (
          <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col items-center gap-4 mt-4">
            <div className="w-full max-w-[280px] aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl border border-[rgba(201,168,76,0.3)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgData} alt="Shareable Ticket Preview" className="w-full h-full object-contain" />
            </div>
            <p className="text-[10px] text-center mt-2" style={{ color: 'var(--muted)' }}>
              กดค้างที่รูปภาพเพื่อบันทึก หรือใช้ปุ่มด้านล่าง
            </p>

            <button
              onClick={copyToClipboard}
              className="w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 mt-2"
              style={{ background: '#C9A84C', color: '#0D0D0D' }}
            >
              คัดลอกรูปภาพ / Copy Image
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
