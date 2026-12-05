type MediaType = 'movie' | 'series' | 'anime'
export type NetflixImportItem = { title: string; watchedDate: string; type: MediaType }
type NetflixRow = NetflixImportItem & { profile: string }
export type DateOrder = 'MDY' | 'DMY'

export const NETFLIX_BATCH_SIZE = 30
const localizedFields = new Map([
  ['ชื่อเรื่อง', 'title'], ['ชื่อ', 'title'], ['วันที่', 'date'],
  ['เวลาเริ่มต้น', 'starttime'], ['เวลาเริ่ม', 'starttime'], ['ชื่อโปรไฟล์', 'profilename'],
  ['โปรไฟล์', 'profile'], ['ประเภทวิดีโอเสริม', 'supplementalvideotype'],
])

function normalizeTitle(title: string) {
  return title.normalize('NFKC').trim().replace(/\s+/g, ' ')
}

function titleKey(title: string) {
  return normalizeTitle(title).toLowerCase()
}

function isMediaType(value: unknown): value is MediaType {
  return value === 'movie' || value === 'series' || value === 'anime'
}

function fieldKey(value: string) {
  return localizedFields.get(value.trim()) ?? value.toLowerCase().replace(/[^a-z]/g, '')
}

function watchedDate(value: string, order: DateOrder, startTime = false) {
  const date = value.trim()
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.exec(date)
  const slash = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(date)
  let stamp: string
  if (iso) {
    stamp = iso[1]
  } else if (slash) {
    const [, first, second, year] = slash
    const dayFirst = Number(first) > 12 || (Number(second) <= 12 && order === 'DMY')
    const [month, day] = dayFirst ? [second, first] : [first, second]
    stamp = [year.length === 2 ? '20' + year : year, month.padStart(2, '0'), day.padStart(2, '0')].join('-')
  } else {
    return null
  }

  const parsed = new Date(stamp + 'T00:00:00Z')
  if (stamp < '1997-01-01' || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== stamp) return null
  if (startTime && iso && date.length > 10) {
    const utc = /(?:Z|[+-]\d{2}:?\d{2})$/.test(date) ? date : date + 'Z'
    const timestamp = Date.parse(utc.replace(' ', 'T'))
    return Number.isFinite(timestamp) ? new Date(timestamp + 7 * 3_600_000).toISOString().slice(0, 10) : null
  }
  return stamp
}

function csvRecords(source: string) {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (char === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"'
        i++
      } else {
        quoted = !quoted
      }
    } else if (!quoted && (char === ',' || char === '\n' || char === '\r')) {
      row.push(cell)
      cell = ''
      if (char !== ',') {
        if (row.some(value => value.trim())) rows.push(row)
        row = []
        if (char === '\r' && source[i + 1] === '\n') i++
      }
    } else {
      cell += char
    }
  }
  if (quoted) throw new Error('Incomplete CSV quote')
  if (cell || row.length) rows.push([...row, cell])

  const [header, ...records] = rows
  const keys = header?.map(fieldKey) ?? []
  if (!keys.includes('title') || (!keys.includes('date') && !keys.includes('starttime'))) {
    throw new Error('Missing Netflix history columns')
  }
  return records.map(record => Object.fromEntries(keys.map((key, index) => [key, record[index]])))
}

function jsonRecords(source: string): unknown[] {
  const data: unknown = JSON.parse(source)
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      if (['viewingactivity', 'viewinghistory', 'history', 'data'].includes(fieldKey(key)) && Array.isArray(value)) return value
    }
  }
  throw new Error('Missing Netflix history')
}

function stringField(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

export function parseNetflixHistory(contents: string, format: 'csv' | 'json', order: DateOrder = 'MDY') {
  const source = contents.replace(/^\uFEFF/, '')
  const records = format === 'csv' ? csvRecords(source) : jsonRecords(source)
  const rows: NetflixRow[] = []
  let invalid = 0
  let supplemental = 0
  let hasAmbiguousDates = false

  for (const record of records) {
    const fields = record && typeof record === 'object'
      ? Object.fromEntries(Object.entries(record).map(([key, value]) => [fieldKey(key), value]))
      : {}
    if (stringField(fields, 'supplementalvideotype')) {
      supplemental++
      continue
    }
    const rawTitle = stringField(fields, 'title')
    const dateOnly = stringField(fields, 'watcheddate', 'date')
    const rawDate = dateOnly || stringField(fields, 'starttime')
    const date = watchedDate(rawDate, order, !dateOnly)
    if (!rawTitle || !date) {
      invalid++
      continue
    }
    const slash = /^(\d{1,2})\/(\d{1,2})\//.exec(rawDate)
    if (slash && Number(slash[1]) <= 12 && Number(slash[2]) <= 12 && slash[1] !== slash[2]) {
      hasAmbiguousDates = true
    }

    const season = /:\s*(?:Season\s+\d+|Limited Series|(?:Part|Volume|Book)\s+\d+|ซีซั่?น\s*\d+|ฤดูกาล(?:ที่)?\s*\d+|ภาค(?:ที่)?\s*\d+)\s*:/iu.exec(rawTitle)
    const type = isMediaType(fields.type) ? fields.type : season ? 'series' : 'movie'
    const title = normalizeTitle(season ? rawTitle.slice(0, season.index) : rawTitle)
    if (!title || title.length > 500) {
      invalid++
      continue
    }
    rows.push({ title, type, watchedDate: date, profile: stringField(fields, 'profilename', 'profile') })
  }
  return { rows, invalid, supplemental, hasAmbiguousDates }
}

export function planNetflixImport(
  incoming: NetflixImportItem[],
  existing: { title: string; originalTitle?: string | null; type: MediaType }[],
) {
  const known = new Set(existing.flatMap(item => [item.title, item.originalTitle ?? '']).map(titleKey))
  const unique = new Map<string, NetflixImportItem>()

  for (const { title, type, watchedDate } of incoming) {
    const key = titleKey(title)
    const previous = unique.get(key)
    if (!previous || watchedDate > previous.watchedDate) {
      unique.set(key, { title, type, watchedDate })
    }
  }
  const items = [...unique].filter(([key]) => !known.has(key)).map(([, item]) => item)
  return { items, inFile: incoming.length - unique.size, inShelf: unique.size - items.length }
}

export function validateNetflixItems(value: unknown): NetflixImportItem[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > NETFLIX_BATCH_SIZE) return null
  const items: NetflixImportItem[] = []
  for (const item of value) {
    if (!item || typeof item !== 'object') return null
    const { title, type, watchedDate: date } = item
    if (typeof title !== 'string' || !title.trim() || title.length > 500 || !isMediaType(type) ||
      typeof date !== 'string' || watchedDate(date, 'MDY') !== date) return null
    items.push({ title: normalizeTitle(title), type, watchedDate: date })
  }
  return items
}
