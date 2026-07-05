import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { requireMembership } from '@/lib/membership'
import { rateLimit } from '@/lib/rate-limit'
import { logConsent, notify } from '@/lib/consent'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const circleId = params.id
  const me = await requireMembership(session.user.id, circleId)
  if (!me) return NextResponse.json({ message: 'Not a member.' }, { status: 403 })

  const limited = rateLimit(`sos:${session.user.id}`, 5, 60_000)
  if (!limited.ok) return NextResponse.json({ message: 'Too many SOS attempts. Please wait a moment.' }, { status: 429 })

  const body = await request.json().catch(() => ({}))
  const lat = body?.lat != null ? Number(body.lat) : null
  const lng = body?.lng != null ? Number(body.lng) : null

  const sos = await prisma.sosEvent.create({ data: { userId: session.user.id, circleId, lat, lng, status: 'active' } })
  await logConsent({ userId: session.user.id, circleId, action: 'sos', detail: 'Triggered SOS with live location' })

  const myName = session.user.name ?? session.user.email ?? 'A family member'
  const members = await prisma.membership.findMany({ where: { circleId, NOT: { userId: session.user.id } }, include: { user: { select: { email: true } } } })
  for (const m of members) {
    await notify({ userId: m.userId, circleId, type: 'sos', title: `🚨 SOS from ${myName}`, body: 'They need help now. Live location attached.' })
  }

  // Best-effort email alert to circle members (non-blocking failure).
  try {
    const appUrl = process.env.NEXTAUTH_URL || ''
    const host = appUrl ? new URL(appUrl).hostname : 'mail.abacusai.app'
    const mapLink = lat != null && lng != null ? `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}` : null
    const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
      <h2 style="color:#dc2626">🚨 SOS Alert from ${myName}</h2>
      <p>${myName} triggered an emergency SOS in your SafeCircle.</p>
      ${mapLink ? `<p><a href="${mapLink}" style="background:#dc2626;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">View live location</a></p>` : '<p>No location was available.</p>'}
      <p style="color:#666;font-size:12px">Sent ${new Date().toLocaleString('en-US')}</p>
    </div>`
    for (const m of members) {
      await fetch('https://apps.abacus.ai/api/sendNotificationEmail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deployment_token: process.env.ABACUSAI_API_KEY,
          app_id: process.env.WEB_APP_ID,
          notification_id: process.env.NOTIF_ID_SOS_ALERT,
          subject: `🚨 SOS Alert from ${myName}`,
          body: html,
          is_html: true,
          recipient_email: m.user.email,
          sender_email: `noreply@${host}`,
          sender_alias: 'SafeCircle',
        }),
      }).catch(() => {})
    }
  } catch (e) {
    console.error('SOS email failed', e)
  }

  return NextResponse.json({ sos: { id: sos.id } }, { status: 201 })
}
