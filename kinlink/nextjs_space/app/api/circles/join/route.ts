import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getUserPlan } from '@/lib/membership'
import { getLimits } from '@/lib/entitlements'
import { logConsent, notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  const code = (body?.code ?? '').toString().trim().toUpperCase()
  if (!code) return NextResponse.json({ message: 'Invite code is required.' }, { status: 400 })

  const circle = await prisma.circle.findUnique({
    where: { inviteCode: code },
    include: { _count: { select: { memberships: true } }, memberships: { select: { userId: true } } },
  })
  if (!circle) return NextResponse.json({ message: 'No circle found for that code.' }, { status: 404 })

  if (circle.memberships.some((m) => m.userId === session.user.id)) {
    return NextResponse.json({ circle: { id: circle.id, name: circle.name }, already: true })
  }

  // capacity gated by the circle owner's plan
  const ownerPlan = await getUserPlan(circle.createdById)
  const limit = getLimits(ownerPlan).maxMembersPerCircle
  if (circle._count.memberships >= limit) {
    return NextResponse.json({ message: `This circle is full (max ${limit} members on its plan).` }, { status: 403 })
  }

  await prisma.membership.create({ data: { userId: session.user.id, circleId: circle.id, role: 'member' } })
  await logConsent({ userId: session.user.id, circleId: circle.id, action: 'joined', detail: `Joined ${circle.name}` })
  // notify existing members
  for (const m of circle.memberships) {
    await notify({ userId: m.userId, circleId: circle.id, type: 'join', title: `${session.user.name ?? 'A new member'} joined ${circle.name}` })
  }
  return NextResponse.json({ circle: { id: circle.id, name: circle.name } }, { status: 201 })
}
