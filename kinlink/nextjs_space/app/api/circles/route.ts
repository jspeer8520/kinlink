import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { genInviteCode } from '@/lib/invite'
import { getUserPlan } from '@/lib/membership'
import { canAddCircle } from '@/lib/entitlements'
import { logConsent, notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const memberships = await prisma.membership.findMany({
    where: { userId: session.user.id },
    include: {
      circle: { include: { _count: { select: { memberships: true } } } },
    },
    orderBy: { createdAt: 'asc' },
  })
  const circles = memberships.map((m) => ({
    id: m.circle.id,
    name: m.circle.name,
    inviteCode: m.circle.inviteCode,
    role: m.role,
    memberCount: m.circle._count.memberships,
    sharingPaused: m.sharingPaused,
    respectMode: m.respectMode,
  }))
  return NextResponse.json({ circles })
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  const name = (body?.name ?? '').toString().trim()
  if (!name) return NextResponse.json({ message: 'Circle name is required.' }, { status: 400 })

  const plan = await getUserPlan(session.user.id)
  const ownedCount = await prisma.membership.count({ where: { userId: session.user.id } })
  if (!canAddCircle(plan, ownedCount)) {
    return NextResponse.json({ message: 'Your plan allows only 1 circle. Upgrade to Family for multiple circles.', upgrade: true }, { status: 403 })
  }

  // generate a unique invite code
  let code = genInviteCode()
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.circle.findUnique({ where: { inviteCode: code } })
    if (!exists) break
    code = genInviteCode()
  }

  const circle = await prisma.circle.create({
    data: {
      name,
      inviteCode: code,
      createdById: session.user.id,
      memberships: { create: { userId: session.user.id, role: 'owner' } },
    },
  })
  await logConsent({ userId: session.user.id, circleId: circle.id, action: 'joined', detail: `Created and joined ${name}` })
  await notify({ userId: session.user.id, circleId: circle.id, type: 'system', title: `Circle "${name}" created`, body: `Invite code: ${code}` })
  return NextResponse.json({ circle: { id: circle.id, name: circle.name, inviteCode: circle.inviteCode } }, { status: 201 })
}
