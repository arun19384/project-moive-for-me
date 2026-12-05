import { NextResponse } from 'next/server'
import { GET as getTop10, PUT as putTop10 } from '@/app/api/top10/route'
import type { Top10Lists } from '@/lib/top10'

export async function GET() {
  const response = await getTop10()
  if (!response.ok) return response

  const lists: Top10Lists = await response.json()
  return NextResponse.json(lists.movie)
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null)
  const response = await putTop10(new Request(req.url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ listType: 'movie', list: body?.ids }),
  }))
  return response.ok ? NextResponse.json({ ok: true }) : response
}
