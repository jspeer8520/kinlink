import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

// The Consent Ledger: shows exactly who can currently see the user (which
// circles + members), and the full immutable history of consent changes.
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id

  const myMemberships = await prisma.membership.findMany({
    where: { userId },
    include: {
      circle: {
        include: {
          memberships: {
            where: { NOT: { userId } },
            include: { user: { select: { id: true, name: true, email: true } } },
          },
        },
      },
    },
  })

  const visibility = myMemberships.map((m) => ({
    circleId: m.circleId,
    circleName: m.circle.name,
    sharingPaused: m.sharingPaused,
    respectMode: m.respectMode,
    // who can see me in this circle, and what they can see
    viewers: m.circle.memberships.map((v) => ({
      id: v.user.id,
      name: v.user.name ?? v.user.email,
      canSee: m.sharingPaused ? 'nothing (paused)' : m.respectMode ? 'status only' : 'live location',
    })),
  }))

  const log = await prisma.consentLog.findMany({
    where: { userId },
    include: { circle: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })

  return NextResponse.json({
    visibility,
    log: log.map((l) => ({ id: l.id, action: l.action, detail: l.detail, circle: l.circle?.name ?? null, createdAt: l.createdAt })),
  })
}
