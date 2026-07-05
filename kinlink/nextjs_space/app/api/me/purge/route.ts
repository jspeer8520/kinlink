import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { logConsent } from '@/lib/consent'

export const dynamic = 'force-dynamic'

// Purge ALL of the user's stored location history immediately.
export async function POST() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const res = await prisma.location.deleteMany({ where: { userId: session.user.id } })
  await logConsent({ userId: session.user.id, action: 'data_export', detail: `Purged ${res.count} location records` })
  return NextResponse.json({ ok: true, deleted: res.count })
}
