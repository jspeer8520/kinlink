import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { isInsidePlace } from '@/lib/geo'
import { notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

// Receives a location ping from the current user, stores it, and runs
// app-layer geofencing (Haversine) against every place in the user's circles.
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const userId = session.user.id
  const body = await request.json().catch(() => ({}))
  const lat = Number(body?.lat)
  const lng = Number(body?.lng)
  const battery = body?.battery != null ? Math.max(0, Math.min(100, Math.round(Number(body.battery)))) : null
  const accuracy = body?.accuracy != null ? Number(body.accuracy) : null
  if (!isFinite(lat) || !isFinite(lng)) {
    return NextResponse.json({ message: 'Valid lat/lng required.' }, { status: 400 })
  }

  await prisma.location.create({ data: { userId, lat, lng, accuracy, battery } })

  // Only run geofencing for circles where the user is actively sharing.
  const memberships = await prisma.membership.findMany({
    where: { userId, sharingPaused: false, respectMode: false },
    select: { circleId: true },
  })
  const circleIds = memberships.map((m) => m.circleId)
  const myName = session.user.name ?? 'A member'

  if (circleIds.length > 0) {
    const places = await prisma.place.findMany({ where: { circleId: { in: circleIds } } })
    for (const place of places) {
      const inside = isInsidePlace(lat, lng, place.lat, place.lng, place.radius)
      const lastEvent = await prisma.geofenceEvent.findFirst({
        where: { userId, placeId: place.id },
        orderBy: { createdAt: 'desc' },
      })
      const wasInside = lastEvent?.type === 'arrive'
      if (inside && !wasInside) {
        await prisma.geofenceEvent.create({ data: { placeId: place.id, userId, circleId: place.circleId, type: 'arrive' } })
        await notifyCircle(place.circleId, userId, 'arrive', `${myName} arrived at ${place.name}`)
      } else if (!inside && wasInside) {
        await prisma.geofenceEvent.create({ data: { placeId: place.id, userId, circleId: place.circleId, type: 'leave' } })
        await notifyCircle(place.circleId, userId, 'leave', `${myName} left ${place.name}`)
      }
    }
  }

  return NextResponse.json({ ok: true })
}

async function notifyCircle(circleId: string, exceptUserId: string, type: string, title: string) {
  const members = await prisma.membership.findMany({ where: { circleId, NOT: { userId: exceptUserId } }, select: { userId: true } })
  for (const m of members) {
    await notify({ userId: m.userId, circleId, type, title })
  }
}
