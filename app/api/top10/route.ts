import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'

export const dynamic = 'force-dynamic'
import { db } from '@/lib/db'
import { userTop10, watchEntries } from '@/lib/schema'
import { auth } from '@/auth'
import { eq, and, exists, inArray } from 'drizzle-orm'
import { emptyTop10, isTop10Type } from '@/lib/top10'

export async function GET() {
  const session = await auth()
  if (!session?.userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const items = await db
      .select()
      .from(userTop10)
      .where(and(eq(userTop10.userId, session.userId), exists(
        db.select({ id: watchEntries.id }).from(watchEntries)
          .where(and(eq(watchEntries.userId, session.userId), eq(watchEntries.titleId, userTop10.titleId)))
      )))

    const lists = emptyTop10()

    for (const item of items) {
      if (isTop10Type(item.listType) && item.position >= 0 && item.position < 10) {
        lists[item.listType][item.position] = item.titleId
      }
    }

    return NextResponse.json(lists)
  } catch (error) {
    console.error('Failed to get top 10:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  const session = await auth()
  const userId = session?.userId
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json().catch(() => null)
    const { listType, list } = body ?? {}
    
    if (!isTop10Type(listType)) {
      return NextResponse.json({ error: 'Invalid list type' }, { status: 400 })
    }
    if (!Array.isArray(list) || list.length !== 10 ||
      list.some(id => id !== null && (!Number.isSafeInteger(id) || id <= 0))) {
      return NextResponse.json({ error: 'Invalid list format' }, { status: 400 })
    }

    const inserts = list.flatMap((titleId: number | null, position) =>
      titleId === null ? [] : [{ userId, listType, position, titleId }])
    const titleIds = [...new Set(inserts.map(item => item.titleId))]
    if (titleIds.length !== inserts.length) {
      return NextResponse.json({ error: 'Duplicate titles' }, { status: 400 })
    }

    if (titleIds.length > 0) {
      const ownedTitles = await db.selectDistinct({ titleId: watchEntries.titleId })
        .from(watchEntries)
        .where(and(eq(watchEntries.userId, userId), inArray(watchEntries.titleId, titleIds)))
      if (ownedTitles.length !== titleIds.length) {
        return NextResponse.json({ error: 'Pick titles from your shelf' }, { status: 400 })
      }
    }

    await db.transaction(async tx => {
      await tx.delete(userTop10).where(and(eq(userTop10.userId, userId), eq(userTop10.listType, listType)))
      if (inserts.length > 0) await tx.insert(userTop10).values(inserts)
    })

    revalidatePath('/stats')

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to save top 10:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
