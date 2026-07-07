import { NextRequest, NextResponse } from 'next/server'

export async function GET(req: NextRequest) {
  const q = new URL(req.url).searchParams.get('q')
  if (!q || q.trim().length < 2) return NextResponse.json([])

  try {
    const res = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${process.env.TMDB_API_KEY}&query=${encodeURIComponent(q)}&language=en-US&page=1`, {
      next: { revalidate: 60 },
    })
    
    if (!res.ok) return NextResponse.json([])
    const data = await res.json()
    if (!data.results || !Array.isArray(data.results)) return NextResponse.json([])

    const results = data.results
      .filter((item: any) => item.media_type === 'movie' || item.media_type === 'tv')
      .slice(0, 8)
      .map((item: any) => {
        let type = 'movie'
        if (item.media_type === 'tv') {
          // Check if it's anime by genre ID 16 (Animation) and original_language 'ja'
          const isAnime = item.original_language === 'ja' && item.genre_ids?.includes(16)
          type = isAnime ? 'anime' : 'series'
        } else if (item.media_type === 'movie') {
          const isAnime = item.original_language === 'ja' && item.genre_ids?.includes(16)
          if (isAnime) type = 'anime'
        }

        const dateStr = item.release_date || item.first_air_date
        const year = dateStr ? parseInt(dateStr.split('-')[0]) : null

        return {
          imdbId: item.id.toString(), // Use TMDB ID as imdbId to avoid changing frontend types
          title: item.title || item.name,
          year,
          poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
          type,
        }
      })

    return NextResponse.json(results)
  } catch {
    return NextResponse.json([])
  }
}
