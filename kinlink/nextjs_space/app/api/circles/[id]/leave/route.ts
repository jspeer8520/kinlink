import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'
import { logConsent } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })

  const memberCount = await prisma.membership.count({ where: { circleId } })
  if (me.role === 'owner' && memberCount > 1) {
    return NextResponse.json({ message: 'Transfer ownership or remove other members before leaving as owner. (You can delete the circle by removing everyone.)' }, { status: 400 })
  }

  await logConsent({ userId: session.user.id, circleId, action: 'left', detail: 'Left the circle' })
  await prisma.membership.delete({ where: { userId_circleId: { userId: session.user.id, circleId } } })
  // if last member, clean up the circle entirely
  if (memberCount <= 1) {
    await prisma.circle.delete({ where: { id: circleId } })
  }
  return NextResponse.json({ ok: true })
}
