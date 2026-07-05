import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'
import { logConsent, notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

// Owner removes a member from the circle.
export async function DELETE(_req: Request, { params }: { params: { id: string; memberId: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me || me.role !== 'owner') return NextResponse.json({ message: 'Only the circle owner can remove members.' }, { status: 403 })
  if (params.memberId === session.user.id) return NextResponse.json({ message: 'Use leave to remove yourself.' }, { status: 400 })

  const target = await prisma.membership.findUnique({ where: { userId_circleId: { userId: params.memberId, circleId } } })
  if (!target) return NextResponse.json({ message: 'Member not found.' }, { status: 404 })

  await prisma.membership.delete({ where: { userId_circleId: { userId: params.memberId, circleId } } })
  await logConsent({ userId: params.memberId, circleId, action: 'left', detail: 'Removed from circle by owner' })
  await notify({ userId: params.memberId, type: 'system', title: 'You were removed from a circle' })
  return NextResponse.json({ ok: true })
}
