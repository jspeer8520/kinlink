import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'

export const dynamic = 'force-dynamic'

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const place = await prisma.place.findUnique({ where: { id: params.id } })
  if (!place) return NextResponse.json({ message: 'Not found.' }, { status: 404 })
  const me = await requireMembership(session.user.id, place.circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })
  await prisma.place.delete({ where: { id: params.id } })
  return NextResponse.json({ ok: true })
}
