import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'
import { notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const status = ['safe', 'on_my_way', 'arrived'].includes(body?.status) ? body.status : 'safe'
  const message = body?.message ? body.message.toString().slice(0, 200) : null
  const lat = body?.lat != null ? Number(body.lat) : null
  const lng = body?.lng != null ? Number(body.lng) : null

  const checkin = await prisma.checkIn.create({ data: { userId: session.user.id, circleId, status, message, lat, lng } })
  const label = status === 'on_my_way' ? 'On my way' : status === 'arrived' ? 'Arrived' : "I'm safe"
  const myName = session.user.name ?? 'A member'
  const members = await prisma.membership.findMany({ where: { circleId, NOT: { userId: session.user.id } }, select: { userId: true } })
  for (const m of members) {
    await notify({ userId: m.userId, circleId, type: 'checkin', title: `${myName}: ${label}`, body: message })
  }
  return NextResponse.json({ checkin: { id: checkin.id } }, { status: 201 })
}
