import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getUserId, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

export async function DELETE(_r: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  const place = await prisma.savedPlace.findUnique({ where: { id: params.id } })
  if (!place || place.userId !== userId)
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  await prisma.savedPlace.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
