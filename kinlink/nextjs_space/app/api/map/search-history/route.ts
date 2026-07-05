import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, badRequest, unauthorized } from '@/lib/map/server'
import { mapConfig } from '@/lib/map/config'

export const dynamic = 'force-dynamic'

// Recent searches (auto-pruned to the retention window — privacy by design).
export async function GET() {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const cutoff = new Date(Date.now() - mapConfig.searchHistoryRetentionHours * 3600_000)
  await prisma.searchHistory.deleteMany({ where: { userId, createdAt: { lt: cutoff } } })
  const history = await prisma.searchHistory.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })
  return NextResponse.json({ history })
}

export async function POST(request: Request) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const body = await request.json().catch(() => ({}))
  const query = String(body?.query || '').trim().slice(0, 200)
  if (!query) return badRequest('query is required.')
  // De-dupe: drop any identical recent query first.
  await prisma.searchHistory.deleteMany({ where: { userId, query } })
  const entry = await prisma.searchHistory.create({
    data: {
      userId,
      query,
      lat: body?.lat != null ? Number(body.lat) : null,
      lng: body?.lng != null ? Number(body.lng) : null,
    },
  })
  return NextResponse.json({ entry }, { status: 201 })
}

// Clear all search history for the user.
export async function DELETE() {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  await prisma.searchHistory.deleteMany({ where: { userId } })
  return NextResponse.json({ ok: true })
}
