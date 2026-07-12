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
        const gold = '#D4AF37' // more premium gold
        const textCol = '#EAEAEA'
        const muted = '#888888'

        // Clear canvas for transparent background
        ctx.clearRect(0, 0, 800, 1200)

        // Set rounded clipping path for the ticket bounds
        ctx.save()
        const tx = 15, ty = 0, tw = 770, th = 1200, r = 24
        ctx.beginPath()
        ctx.moveTo(tx + r, ty)
        ctx.arcTo(tx + tw, ty, tx + tw, ty + th, r)
        ctx.arcTo(tx + tw, ty + th, tx, ty + th, r)
        ctx.arcTo(tx, ty + th, tx, ty, r)
        ctx.arcTo(tx, ty, tx + tw, ty, r)
        ctx.closePath()
        ctx.clip()

        // Ticket background (black) - only inside the ticket area
        ctx.fillStyle = bg
        ctx.fillRect(15, 0, 770, 1200)

        // Film strip border
        ctx.fillStyle = gold
        ctx.fillRect(15, 0, 40, 1200) // Left strip
        ctx.fillRect(745, 0, 40, 1200) // Right strip

        ctx.restore() // restore so destination-out still cuts the holes

        // Perforated edges (rough edge cutouts) - use destination-out to cut holes
        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = '#000'
        for (let y = 10; y < 1200; y += 20) {
          ctx.beginPath()
          ctx.arc(15, y, 4, 0, Math.PI * 2) // smaller holes (was 6)
          ctx.fill()
          ctx.beginPath()
          ctx.arc(785, y, 4, 0, Math.PI * 2) // smaller holes
          ctx.fill()
        }
        ctx.globalCompositeOperation = 'source-over'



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
        
        // Rounded clip area for poster
        const pw = 660
        const ph = 720 // taller to fill the space left by header
        const px = 70
        const py = 20 // pushed back up
        
        ctx.beginPath()
        ctx.moveTo(px + 24, py)
        ctx.arcTo(px + pw, py, px + pw, py + ph, 24)
        ctx.arcTo(px + pw, py + ph, px, py + ph, 24)
        ctx.arcTo(px, py + ph, px, py, 24)
        ctx.arcTo(px, py, px + pw, py, 24)
        ctx.closePath()
        ctx.clip()
        
        if (posterImg) {
          const imgRatio = posterImg.width / posterImg.height
          const targetRatio = pw / ph
          let sx = 0, sy = 0, sw = posterImg.width, sh = posterImg.height
          if (imgRatio > targetRatio) {
            sw = posterImg.height * targetRatio
            sx = (posterImg.width - sw) / 2
          } else {
            sh = posterImg.width / targetRatio
            sy = 0 // Crop from the bottom, preserve the top
          }
          ctx.drawImage(posterImg, sx, sy, sw, sh, px, py, pw, ph)
        } else {
          ctx.fillStyle = '#141414'
          ctx.fillRect(px, py, pw, ph)
        }

        // Gradient overlay at bottom of poster (taller, darker gradient)
        const grad = ctx.createLinearGradient(0, py + ph - 350, 0, py + ph)
        grad.addColorStop(0, 'rgba(10,10,10,0)')
        grad.addColorStop(0.3, 'rgba(10,10,10,0.4)')
        grad.addColorStop(1, 'rgba(10,10,10,0.9)')
        ctx.fillStyle = grad
        ctx.fillRect(px, py + ph - 350, pw, 350)

        ctx.restore()

        // Title text over poster
        ctx.fillStyle = textCol
        ctx.textAlign = 'center'
        ctx.textBaseline = 'bottom'
        ctx.font = 'bold 64px system-ui, -apple-system, sans-serif'
        
        // Wrap title if too long
        const words = title.title.split(' ')
        let line = ''
        let currentY = py + ph - 50 // raised slightly to make room for subtext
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

        // Sub Information (Genres / Runtime)
        ctx.fillStyle = muted
        ctx.font = '18px system-ui'
        ctx.textBaseline = 'top'
        let detailsStr = 'PG-13' // Default fallback
        if (tmdb?.genres && tmdb.genres.length > 0) {
           detailsStr += ` • ${tmdb.genres.slice(0, 2).join(', ')}`
        }
        if (tmdb?.runtime) {
           const h = Math.floor(tmdb.runtime / 60)
           const m = tmdb.runtime % 60
           detailsStr += ` • ${h}h ${m}m`
        }
        ctx.fillText(detailsStr, 400, py + ph - 40)
        
        // Director / Info (using first cast member or type)
        ctx.fillStyle = gold
        ctx.font = '22px system-ui' // slightly larger
        let subText = `A ${title.type.toUpperCase()}`
        if (tmdb?.cast && tmdb.cast.length > 0) {
          subText = `STARRING ${tmdb.cast[0].name.toUpperCase()}`
        }
        ctx.fillText(subText, 400, py + ph - 10)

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

        // CINEMA TICKET Box (Now Rating Box)
        ctx.strokeStyle = gold
        ctx.lineWidth = 2
        drawRoundedRect(70, 780, 660, 100, 16) // Moved down slightly, made less tall
        ctx.stroke()

        // Rating
        const rating = title.entry?.rating || 0
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        
        if (rating > 0) {
           const score = rating / 2
           
           let starX = 308 // Centered for 5 stars (46px spacing)
           ctx.font = '40px system-ui'
           ctx.textAlign = 'center'
           ctx.textBaseline = 'middle'
           
           for (let i = 1; i <= 5; i++) {
             // Background star
             ctx.fillStyle = '#333333'
             ctx.fillText('★', starX, 830)
             
             if (score >= i) {
                // Full star
                ctx.fillStyle = gold
                ctx.fillText('★', starX, 830)
             } else if (score >= i - 0.5) {
                // Half star
                ctx.save()
                ctx.beginPath()
                ctx.rect(starX - 22, 830 - 25, 22, 50)
                ctx.clip()
                ctx.fillStyle = gold
                ctx.fillText('★', starX, 830)
                ctx.restore()
             }
             starX += 46
           }
        } else {
           ctx.font = 'bold 28px system-ui'
           ctx.fillStyle = muted
           ctx.fillText('UNRATED', 400, 830)
        }

        // Details Box
        drawRoundedRect(70, 900, 660, 140, 16)
        ctx.stroke()

        // Dotted line inside details
        ctx.beginPath()
        ctx.setLineDash([8, 8])
        ctx.moveTo(560, 910)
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
        ctx.fillText('MOVIE', labelX, 940)
        ctx.fillStyle = textCol
        // Truncate title
        let shortTitle = title.title
        if (shortTitle.length > 20) shortTitle = shortTitle.substring(0, 18) + '...'
        ctx.fillText(shortTitle.toUpperCase(), valX, 940)

        // DATE
        ctx.fillStyle = gold
        ctx.fillText('DATE', labelX, 980)
        ctx.fillStyle = textCol
        
        let dateStr = '-'
        const d = title.entry?.watchedDate ? new Date(title.entry.watchedDate) : new Date()
        const EN_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
        dateStr = `${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`
        ctx.fillText(dateStr, valX, 980)

        // VENUE
        ctx.fillStyle = gold
        ctx.fillText('VENUE', labelX, 1020)
        ctx.fillStyle = textCol
        const venueStr = title.entry?.platform ? title.entry.platform.toUpperCase() : 'CINEMA'
        ctx.fillText(venueStr, valX, 1020)

        // Right details (SEAT)
        ctx.textAlign = 'center'
        ctx.fillStyle = gold
        ctx.font = 'bold 18px system-ui'
        ctx.fillText('SEAT', 645, 935)
        
        ctx.font = 'bold 64px Georgia, serif' // Increased size
        ctx.fillStyle = gold
        // Generate random seat or use stable ID based
        const row = String.fromCharCode(65 + ((title.id || 0) % 8)) // A-H
        const num = ((title.id || 0) % 20) + 1
        ctx.fillText(`${row}${num}`, 645, 1000)

        // Tear Line & Notches
        ctx.beginPath()
        ctx.setLineDash([15, 10])
        ctx.strokeStyle = 'rgba(201, 168, 76, 0.5)'
        ctx.lineWidth = 2
        ctx.moveTo(30, 1060)
        ctx.lineTo(770, 1060)
        ctx.stroke()
        ctx.setLineDash([])

        ctx.globalCompositeOperation = 'destination-out'
        ctx.fillStyle = '#000'
        ctx.beginPath()
        ctx.arc(15, 1060, 20, 0, Math.PI * 2)
        ctx.fill()
        
        ctx.beginPath()
        ctx.arc(785, 1060, 20, 0, Math.PI * 2)
        ctx.fill()
        ctx.globalCompositeOperation = 'source-over'
        
        // Barcode area
        ctx.fillStyle = '#EAEAEA'
        let bx = 120
        // random pseudo-barcode
        const bars = [4, 2, 6, 2, 2, 8, 4, 2, 2, 4, 6, 2, 4, 8, 2, 4, 6, 2, 4, 2, 8, 4, 2, 6, 2, 2, 4]
        for (let i = 0; i < 90; i++) {
          const bw = bars[i % bars.length]
          if (i % 2 === 0) {
            ctx.fillRect(bx, 1080, bw, 80) // Taller barcode
          }
          bx += bw
          if (bx > 680) break
        }

        ctx.fillStyle = gold
        ctx.font = 'bold 16px monospace'
        ctx.textAlign = 'center'
        ctx.fillText('DOYOUNG.APP • 1026525280', 400, 1170)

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

  const downloadImage = async () => {
    if (!imgData) return
    
    try {
      // Convert base64 to Blob
      const response = await fetch(imgData)
      const blob = await response.blob()
      const filename = `ticket-${title.title.replace(/\s+/g, '-').toLowerCase()}.png`
      const file = new File([blob], filename, { type: 'image/png' })
      
      // Use native share sheet on mobile devices if supported
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'Movie Ticket',
        })
        return
      }
      
      // Fallback for desktop
      const link = document.createElement('a')
      link.href = imgData
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } catch (err) {
      console.error('Save image failed:', err)
      // Ignore AbortError which happens when user cancels the share sheet
      if (err instanceof Error && err.name !== 'AbortError') {
        alert('Could not save image. Please hold-press the image to save. / ไม่สามารถบันทึกรูปได้ กรุณากดค้างที่รูปภาพเพื่อบันทึก')
      }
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
          <div className="flex-1 overflow-y-auto px-4 pb-32 sm:pb-8 flex flex-col items-center gap-4 mt-4">
            <div className="w-full max-w-[280px] aspect-[2/3] rounded-2xl overflow-hidden shadow-2xl border border-[rgba(201,168,76,0.3)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgData} alt="Shareable Ticket Preview" className="w-full h-full object-contain" />
            </div>
            <p className="text-[10px] text-center mt-2" style={{ color: 'var(--muted)' }}>
              กดค้างที่รูปภาพเพื่อบันทึก หรือใช้ปุ่มด้านล่าง
            </p>

            <div className="grid grid-cols-2 gap-3 w-full mt-2">
              <button
                onClick={downloadImage}
                className="w-full py-3.5 rounded-xl font-bold flex flex-col items-center justify-center gap-0"
                style={{ background: '#2C2C2C', color: '#EAEAEA', border: '1px solid #444' }}
              >
                <span className="text-sm">บันทึกรูป</span>
                <span className="text-xs font-normal opacity-80">Save Image</span>
              </button>
              <button
                onClick={copyToClipboard}
                className="w-full py-3.5 rounded-xl font-bold flex flex-col items-center justify-center gap-0"
                style={{ background: '#C9A84C', color: '#0D0D0D' }}
              >
                <span className="text-sm">คัดลอกรูป</span>
                <span className="text-xs font-normal opacity-80">Copy Image</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
