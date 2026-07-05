import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })
  const unread = await prisma.notification.count({ where: { userId: session.user.id, read: false } })
  return NextResponse.json({ notifications, unread })
}

// Mark all (or a subset) as read.
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const body = await request.json().catch(() => ({}))
  if (Array.isArray(body?.ids) && body.ids.length > 0) {
    await prisma.notification.updateMany({ where: { userId: session.user.id, id: { in: body.ids } }, data: { read: true } })
  } else {
    await prisma.notification.updateMany({ where: { userId: session.user.id, read: false }, data: { read: true } })
  }
  return NextResponse.json({ ok: true })
}
