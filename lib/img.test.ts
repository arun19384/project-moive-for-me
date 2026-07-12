import { describe, it, expect } from 'vitest'
import { posterSrc } from './img'

describe('posterSrc', () => {
  it('returns empty string for null/undefined url', () => {
    expect(posterSrc(null)).toBe('')
    expect(posterSrc(undefined)).toBe('')
    expect(posterSrc('')).toBe('')
  })

  it('resizes TMDB URLs correctly', () => {
    const tmdbUrl = 'https://image.tmdb.org/t/p/w500/poster.jpg'
    expect(posterSrc(tmdbUrl, 'w185')).toBe('https://image.tmdb.org/t/p/w185/poster.jpg')
    expect(posterSrc(tmdbUrl, 'original')).toBe('https://image.tmdb.org/t/p/original/poster.jpg')
  })

  it('resizes Amazon URLs correctly', () => {
    const amazonUrl = 'https://m.media-amazon.com/images/M/MV5BMjA..._V1_SX1000_.jpg'
    expect(posterSrc(amazonUrl, 'w185')).toBe('https://m.media-amazon.com/images/M/MV5BMjA..._V1_SX185_.jpg')
    
    // Test amazon url with specific amazonWidth
    expect(posterSrc(amazonUrl, 'w185', 500)).toBe('https://m.media-amazon.com/images/M/MV5BMjA..._V1_SX500_.jpg')
    
    // Test amazon url with 'original' tmdbSize (should fallback to 342)
    expect(posterSrc(amazonUrl, 'original')).toBe('https://m.media-amazon.com/images/M/MV5BMjA..._V1_SX342_.jpg')
    
    // Test amazon url without token
    const amazonUrlNoToken = 'https://m.media-amazon.com/images/M/MV5BMjA...jpg'
    expect(posterSrc(amazonUrlNoToken, 'w342')).toBe('https://m.media-amazon.com/images/M/MV5BMjA..._V1_SX342_.jpg')
  })

  it('returns original URL if not TMDB or Amazon', () => {
    const otherUrl = 'https://example.com/poster.jpg'
    expect(posterSrc(otherUrl, 'w185')).toBe('https://example.com/poster.jpg')
  })
})
