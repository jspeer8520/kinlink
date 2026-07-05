import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { logConsent } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true, email: true, name: true, image: true, role: true,
      lowImpactMode: true, retentionDays: true, createdAt: true,
      subscription: { select: { plan: true, status: true, currentPeriodEnd: true } },
    },
  })
  if (!user) return NextResponse.json({ message: 'Not found' }, { status: 404 })
  return NextResponse.json({ user: { ...user, plan: user.subscription?.plan ?? 'free' } })
}

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  const data: any = {}
  if (typeof body?.name === 'string') data.name = body.name.trim().slice(0, 80)
  if (typeof body?.lowImpactMode === 'boolean') data.lowImpactMode = body.lowImpactMode
  if (typeof body?.retentionDays === 'number' && [1, 7, 30].includes(body.retentionDays)) data.retentionDays = body.retentionDays
  const user = await prisma.user.update({ where: { id: session.user.id }, data, select: { id: true, name: true, lowImpactMode: true, retentionDays: true } })
  return NextResponse.json({ user })
}

export async function DELETE() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  await logConsent({ userId: session.user.id, action: 'account_deleted', detail: 'User deleted their account and all data' })
  await prisma.user.delete({ where: { id: session.user.id } })
  return NextResponse.json({ ok: true })
}
