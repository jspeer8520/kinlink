import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership, getUserPlan } from '@/lib/membership'
import { canUseRespectMode } from '@/lib/entitlements'
import { logConsent, notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

// Update the current user's membership settings for a circle:
// pause/resume sharing, respect mode toggle, status-only updates.
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })

  const body = await request.json().catch(() => ({}))
  const data: any = {}

  if (typeof body?.sharingPaused === 'boolean') {
    data.sharingPaused = body.sharingPaused
  }
  if (typeof body?.respectMode === 'boolean') {
    if (body.respectMode) {
      const plan = await getUserPlan(session.user.id)
      if (!canUseRespectMode(plan)) {
        return NextResponse.json({ message: 'Respect Mode is a Plus feature. Upgrade to enable status-only sharing.', upgrade: true }, { status: 403 })
      }
    }
    data.respectMode = body.respectMode
  }
  if (typeof body?.status === 'string' && ['safe', 'on_my_way', 'arrived'].includes(body.status)) {
    data.status = body.status
  }

  const updated = await prisma.membership.update({
    where: { userId_circleId: { userId: session.user.id, circleId } },
    data,
  })

  // transparency logging + notify circle of meaningful changes
  const others = await prisma.membership.findMany({ where: { circleId, NOT: { userId: session.user.id } }, select: { userId: true } })
  const myName = session.user.name ?? 'A member'
  if (typeof body?.sharingPaused === 'boolean') {
    await logConsent({ userId: session.user.id, circleId, action: body.sharingPaused ? 'paused' : 'resumed', detail: body.sharingPaused ? 'Paused live location sharing' : 'Resumed live location sharing' })
  }
  if (typeof body?.respectMode === 'boolean') {
    await logConsent({ userId: session.user.id, circleId, action: body.respectMode ? 'respect_on' : 'respect_off', detail: body.respectMode ? 'Enabled Respect Mode' : 'Disabled Respect Mode' })
  }
  if (typeof body?.status === 'string') {
    const label = body.status === 'on_my_way' ? 'On my way' : body.status === 'arrived' ? 'Arrived' : 'Safe'
    for (const o of others) {
      await notify({ userId: o.userId, circleId, type: 'checkin', title: `${myName}: ${label}` })
    }
  }

  return NextResponse.json({ membership: { sharingPaused: updated.sharingPaused, respectMode: updated.respectMode, status: updated.status } })
}
