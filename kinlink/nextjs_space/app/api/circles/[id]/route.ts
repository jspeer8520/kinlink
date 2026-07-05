import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'

export const dynamic = 'force-dynamic'

// Returns the full live snapshot for a circle: members, their latest location
// (unless paused or in respect mode), places, active SOS, recent activity.
// The dashboard polls this endpoint for near-real-time updates.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me) return NextResponse.json({ message: 'Not a member of this circle.' }, { status: 403 })

  const circle = await prisma.circle.findUnique({
    where: { id: circleId },
    include: {
      memberships: { include: { user: { select: { id: true, name: true, email: true, image: true } } } },
    },
  })
  if (!circle) return NextResponse.json({ message: 'Not found' }, { status: 404 })

  // latest location per member
  const userIds = circle.memberships.map((m) => m.userId)
  const latest = await prisma.location.findMany({
    where: { userId: { in: userIds } },
    orderBy: { createdAt: 'desc' },
    distinct: ['userId'],
  })
  const locByUser = new Map(latest.map((l) => [l.userId, l]))

  const members = circle.memberships.map((m) => {
    const loc = locByUser.get(m.userId)
    const shareLocation = !m.sharingPaused && !m.respectMode
    return {
      userId: m.userId,
      name: m.user.name ?? m.user.email,
      email: m.user.email,
      image: m.user.image,
      role: m.role,
      isSelf: m.userId === session.user.id,
      sharingPaused: m.sharingPaused,
      respectMode: m.respectMode,
      status: m.status,
      battery: shareLocation ? loc?.battery ?? null : null,
      lat: shareLocation ? loc?.lat ?? null : null,
      lng: shareLocation ? loc?.lng ?? null : null,
      lastSeen: loc?.createdAt ?? null,
    }
  })

  const places = await prisma.place.findMany({ where: { circleId }, orderBy: { createdAt: 'asc' } })
  const activeSos = await prisma.sosEvent.findMany({
    where: { circleId, status: 'active' },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
  })
  const recentEvents = await prisma.geofenceEvent.findMany({
    where: { circleId },
    include: { user: { select: { name: true, email: true } }, place: { select: { name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })
  const recentCheckIns = await prisma.checkIn.findMany({
    where: { circleId },
    include: { user: { select: { name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })

  return NextResponse.json({
    circle: { id: circle.id, name: circle.name, inviteCode: circle.inviteCode, createdById: circle.createdById },
    me: { role: me.role, sharingPaused: me.sharingPaused, respectMode: me.respectMode, status: me.status },
    members,
    places,
    activeSos: activeSos.map((s) => ({ id: s.id, userId: s.userId, name: s.user.name ?? s.user.email, lat: s.lat, lng: s.lng, createdAt: s.createdAt })),
    recentEvents: recentEvents.map((e) => ({ id: e.id, type: e.type, name: e.user.name ?? e.user.email, place: e.place.name, createdAt: e.createdAt })),
    recentCheckIns: recentCheckIns.map((c) => ({ id: c.id, status: c.status, message: c.message, name: c.user.name ?? c.user.email, createdAt: c.createdAt })),
  })
}
