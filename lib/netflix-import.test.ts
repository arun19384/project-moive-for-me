import { describe, expect, it } from 'vitest'
import { parseNetflixHistory, planNetflixImport, validateNetflixItems } from './netflix-import'

describe('Netflix import', () => {
  it('groups episodes and repeated watches, keeping the latest date for a new title', () => {
    const parsed = parseNetflixHistory(JSON.stringify({ viewingActivity: [
      { Title: 'Dark: Season 1: Secrets', Date: '2/3/26' },
      { title: 'DARK: Season 2: Beginnings and Endings', date: '2026-07-30' },
      { Title: 'Mission: Impossible', Date: '2026-07-01' },
      { Title: 'Invalid date', Date: '2026-02-30' },
    ] }), 'json')

    expect(planNetflixImport(parsed.rows, [])).toEqual({
      items: [
        { title: 'DARK', type: 'series', watchedDate: '2026-07-30' },
        { title: 'Mission: Impossible', type: 'movie', watchedDate: '2026-07-01' },
      ],
      inFile: 1,
      inShelf: 0,
    })
    expect(parsed.invalid).toBe(1)
  })

  it('accepts the official CSV with quoted titles, escaped quotes, and a BOM', () => {
    const csv = '\uFEFF"Title","Date"\r\n"Hi, ""Mom""","07/27/26"\r\n"A title\nwith two lines","07/25/26"\r\n'
    expect(parseNetflixHistory(csv, 'csv').rows).toEqual([
      { title: 'Hi, "Mom"', type: 'movie', watchedDate: '2026-07-27', profile: '' },
      { title: 'A title with two lines', type: 'movie', watchedDate: '2026-07-25', profile: '' },
    ])
  })

  it('keeps the profile and handles Thai season names and day-first dates', () => {
    const csv = 'Profile Name,Start Time,Title\nMali,27/07/2026,โคนัน: ซีซั่น 1: ตอนที่ 1\n'
    expect(parseNetflixHistory(csv, 'csv', 'DMY').rows).toEqual([
      { title: 'โคนัน', type: 'series', watchedDate: '2026-07-27', profile: 'Mali' },
    ])
  })

  it('excludes trailers from account exports even when the feature has the same name', () => {
    const csv = 'Title,Start Time,Supplemental Video Type\nFlow,2026-12-05 23:00:00,TRAILER\nFlow,2026-12-01 12:00:00,'
    const parsed = parseNetflixHistory(csv, 'csv')
    expect(parsed.supplemental).toBe(1)
    expect(parsed.rows.map(row => row.watchedDate)).toEqual(['2026-12-01'])
  })

  it('skips existing Shelf entries across case, Unicode and anime/series classifications', () => {
    const parsed = parseNetflixHistory(JSON.stringify([
      { title: 'Ｄａｒｋ: Season 1: Secrets', date: '2026-01-02' },
      { title: 'dark: Season 1: Lies', date: '2026-01-04' },
      { title: 'Flow', date: '2026-01-01' },
    ]), 'json')
    expect(planNetflixImport(parsed.rows, [{ title: ' dark ', originalTitle: null, type: 'anime' }])).toEqual({
      items: [{ title: 'Flow', watchedDate: '2026-01-01', type: 'movie' }],
      inFile: 1,
      inShelf: 1,
    })
  })

  it('rejects a non-Viewing Activity file and invalid incoming import data', () => {
    expect(() => parseNetflixHistory('{ "payment": [] }', 'json')).toThrow()
    expect(() => parseNetflixHistory('"Title","Date"\n"Unclosed", "invalid', 'csv')).toThrow()
    expect(validateNetflixItems([{ title: 'Flow', type: 'movie', watchedDate: '2026-02-30' }])).toBeNull()
    expect(validateNetflixItems([{ title: 'Flow', type: 'movie', watchedDate: '2026-01-03' }])).toEqual([
      { title: 'Flow', type: 'movie', watchedDate: '2026-01-03' },
    ])
  })

  it('uses the chosen order for ambiguous dates and keeps the date from timestamps', () => {
    const csv = 'Title,Start Time\n\nShow: Limited Series: Pilot,05/06/2026\nMovie,2026-12-05 23:59:59'
    const result = parseNetflixHistory(csv, 'csv', 'DMY')
    expect(result.hasAmbiguousDates).toBe(true)
    expect(result.rows.map(row => row.watchedDate)).toEqual(['2026-06-05', '2026-12-06'])
    expect(parseNetflixHistory(csv, 'csv').rows[0]?.watchedDate).toBe('2026-05-06')
  })

  it('converts archive UTC timestamps to Thai watch dates and reads Thai column headings', () => {
    const csv = 'ชื่อโปรไฟล์,เวลาเริ่มต้น,ชื่อเรื่อง\nMali,2026-12-31T18:30:00Z,Flow\nMali,2026-12-31T99:30:00Z,Bad time'
    expect(parseNetflixHistory(csv, 'csv')).toMatchObject({
      rows: [{ title: 'Flow', watchedDate: '2027-01-01', profile: 'Mali' }], invalid: 1,
    })
  })

  it('checks original titles, empty imports, explicit types and malformed rows', () => {
    const parsed = parseNetflixHistory(JSON.stringify({ history: [
      null,
      { title: '  ', date: '2026-01-01' },
      { title: ': Season 1: First', date: '2026-01-01' },
      { title: 'Flow', type: 'anime', date: '2026-12-04T16:58:00Z' },
      { title: 'Flow', date: '2026-01-01' },
    ] }), 'json')
    expect(parsed.invalid).toBe(3)
    expect(parsed.rows[0]?.type).toBe('anime')
    expect(planNetflixImport(parsed.rows, [{ title: 'ผจญภัยน้ำท่วมโลก', originalTitle: 'Flow', type: 'anime' }])).toEqual({
      items: [], inFile: 1, inShelf: 1,
    })
    expect(validateNetflixItems(null)).toBeNull()
    expect(validateNetflixItems([])).toBeNull()
    expect(validateNetflixItems([null])).toBeNull()
    expect(validateNetflixItems([{ title: 'Flow', type: 'unknown', watchedDate: '2026-12-01' }])).toBeNull()
    expect(() => parseNetflixHistory('','csv')).toThrow('Missing Netflix history columns')
  })
})
