import { prisma } from '@/lib/db'
import { haversineMeters } from '@/lib/geo'

// ===========================================================================
// Assistant context builder.
// Produces a compact, privacy-aware snapshot of the signed-in user's world so
// the AI copilot can answer questions like "is everyone home?" or "why didn't
// my geofence alert fire?" accurately, using REAL data (never invented).
// ===========================================================================

function minutesAgo(date: Date | null | undefined): number | null {
  if (!date) return null
  return Math.round((Date.now() - new Date(date).getTime()) / 60000)
}

function humanAge(mins: number | null): string {
  if (mins == null) return 'never'
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.floor(mins / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export interface AssistantContext {
  now: string
  user: { id: string; name: string; email: string }
  unreadNotifications: number
  circles: Array<{
    id: string
    name: string
    inviteCode: string
    role: string
    isOwner: boolean
    memberCount: number
    places: Array<{ id: string; name: string; type: string; radius: number }>
    members: Array<{
      name: string
      isSelf: boolean
      role: string
      sharing: 'live' | 'paused' | 'respect-mode'
      status: string | null
      battery: number | null
      lastSeen: string
      lastSeenMinutes: number | null
      whereabouts: string
    }>
    activeSos: Array<{ name: string; when: string }>
    recentGeofenceEvents: Array<{ name: string; type: string; place: string; when: string }>
    recentCheckIns: Array<{ name: string; status: string; when: string }>
  }>
}

export async function buildAssistantContext(userId: string): Promise<AssistantContext> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true },
  })
  if (!user) throw new Error('User not found')

  const unreadNotifications = await prisma.notification.count({ where: { userId, read: false } })

  const memberships = await prisma.membership.findMany({
    where: { userId },
    include: { circle: true },
    orderBy: { createdAt: 'asc' },
  })

  const circles: AssistantContext['circles'] = []

  for (const m of memberships) {
    const circleId = m.circleId
    const circleMembers = await prisma.membership.findMany({
      where: { circleId },
      include: { user: { select: { id: true, name: true, email: true } } },
    })
    const userIds = circleMembers.map((cm) => cm.userId)
    const latest = await prisma.location.findMany({
      where: { userId: { in: userIds } },
      orderBy: { createdAt: 'desc' },
      distinct: ['userId'],
    })
    const locByUser = new Map(latest.map((l) => [l.userId, l]))
    const places = await prisma.place.findMany({ where: { circleId }, orderBy: { createdAt: 'asc' } })

    const members = circleMembers.map((cm) => {
      const loc = locByUser.get(cm.userId)
      const sharing: 'live' | 'paused' | 'respect-mode' = cm.sharingPaused
        ? 'paused'
        : cm.respectMode
        ? 'respect-mode'
        : 'live'
      const canSeeLocation = sharing === 'live'
      const mins = minutesAgo(loc?.createdAt)

      // Determine whereabouts relative to saved places.
      let whereabouts = 'Unknown'
      if (!canSeeLocation) {
        whereabouts = sharing === 'respect-mode'
          ? `Status-only (Respect Mode): ${cm.status ?? 'no status set'}`
          : 'Location sharing paused'
      } else if (loc) {
        const inside = places.find((p) => haversineMeters(loc.lat, loc.lng, p.lat, p.lng) <= p.radius)
        if (inside) whereabouts = `At ${inside.name}`
        else {
          // nearest place for context
          let nearest: { name: string; dist: number } | null = null
          for (const p of places) {
            const d = haversineMeters(loc.lat, loc.lng, p.lat, p.lng)
            if (!nearest || d < nearest.dist) nearest = { name: p.name, dist: d }
          }
          whereabouts = nearest
            ? `Away — ${(nearest.dist / 1000).toFixed(1)} km from ${nearest.name}`
            : 'Away (no saved places to compare)'
        }
        if (mins != null && mins > 30) whereabouts += ` (stale fix, last update ${humanAge(mins)})`
      } else {
        whereabouts = 'No location reported yet'
      }

      return {
        name: cm.user.name ?? cm.user.email,
        isSelf: cm.userId === userId,
        role: cm.role,
        sharing,
        status: cm.status,
        battery: canSeeLocation ? loc?.battery ?? null : null,
        lastSeen: humanAge(mins),
        lastSeenMinutes: mins,
        whereabouts,
      }
    })

    const activeSos = await prisma.sosEvent.findMany({
      where: { circleId, status: 'active' },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
    })
    const recentEvents = await prisma.geofenceEvent.findMany({
      where: { circleId },
      include: { user: { select: { name: true, email: true } }, place: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 8,
    })
    const recentCheckIns = await prisma.checkIn.findMany({
      where: { circleId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'desc' },
      take: 6,
    })

    circles.push({
      id: circleId,
      name: m.circle.name,
      inviteCode: m.circle.inviteCode,
      role: m.role,
      isOwner: m.role === 'owner',
      memberCount: circleMembers.length,
      places: places.map((p) => ({ id: p.id, name: p.name, type: p.type, radius: p.radius })),
      members,
      activeSos: activeSos.map((s) => ({ name: s.user.name ?? s.user.email, when: humanAge(minutesAgo(s.createdAt)) })),
      recentGeofenceEvents: recentEvents.map((e) => ({
        name: e.user.name ?? e.user.email,
        type: e.type,
        place: e.place.name,
        when: humanAge(minutesAgo(e.createdAt)),
      })),
      recentCheckIns: recentCheckIns.map((c) => ({
        name: c.user.name ?? c.user.email,
        status: c.status,
        when: humanAge(minutesAgo(c.createdAt)),
      })),
    })
  }

  return {
    now: new Date().toISOString(),
    user: { id: user.id, name: user.name ?? user.email, email: user.email },
    unreadNotifications,
    circles,
  }
}
