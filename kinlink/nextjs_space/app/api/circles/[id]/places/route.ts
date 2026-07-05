import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership, getUserPlan } from '@/lib/membership'
import { canAddPlace } from '@/lib/entitlements'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const me = await requireMembership(session.user.id, params.id)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })
  const places = await prisma.place.findMany({ where: { circleId: params.id }, orderBy: { createdAt: 'asc' } })
  return NextResponse.json({ places })
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const name = (body?.name ?? '').toString().trim()
  const type = ['home', 'school', 'work', 'custom'].includes(body?.type) ? body.type : 'custom'
  const lat = Number(body?.lat)
  const lng = Number(body?.lng)
  const radius = body?.radius != null ? Math.max(50, Math.min(2000, Number(body.radius))) : 150
  if (!name) return NextResponse.json({ message: 'Place name is required.' }, { status: 400 })
  if (!isFinite(lat) || !isFinite(lng)) return NextResponse.json({ message: 'Pick a location on the map.' }, { status: 400 })

  // entitlement: gate by the circle owner's plan
  const ownerPlan = await getUserPlan((await prisma.circle.findUnique({ where: { id: circleId }, select: { createdById: true } }))!.createdById)
  const count = await prisma.place.count({ where: { circleId } })
  if (!canAddPlace(ownerPlan, count)) {
    return NextResponse.json({ message: 'Free plan allows 2 saved places. Upgrade to Plus for unlimited places.', upgrade: true }, { status: 403 })
  }

  const place = await prisma.place.create({ data: { circleId, createdById: session.user.id, name, type, lat, lng, radius } })
  return NextResponse.json({ place }, { status: 201 })
}
