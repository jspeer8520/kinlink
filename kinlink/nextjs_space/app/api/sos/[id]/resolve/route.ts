import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'
import { notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const sos = await prisma.sosEvent.findUnique({ where: { id: params.id } })
  if (!sos) return NextResponse.json({ message: 'Not found.' }, { status: 404 })
  const me = await requireMembership(session.user.id, sos.circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })

  await prisma.sosEvent.update({ where: { id: sos.id }, data: { status: 'resolved', resolvedAt: new Date() } })
  const members = await prisma.membership.findMany({ where: { circleId: sos.circleId }, select: { userId: true } })
  const resolver = session.user.name ?? 'A member'
  for (const m of members) {
    await notify({ userId: m.userId, circleId: sos.circleId, type: 'system', title: `SOS resolved by ${resolver}`, body: 'Everyone is safe.' })
  }
  return NextResponse.json({ ok: true })
}
