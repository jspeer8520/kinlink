import { prisma } from '@/lib/db'

// Records an immutable consent/transparency event. Used across the app so the
// Consent Ledger always reflects reality.
export async function logConsent(params: {
  userId: string
  circleId?: string | null
  action: string
  detail?: string | null
}) {
  try {
    await prisma.consentLog.create({
      data: {
        userId: params.userId,
        circleId: params.circleId ?? null,
        action: params.action,
        detail: params.detail ?? null,
      },
    })
  } catch (e) {
    console.error('logConsent failed', e)
  }
}

export async function notify(params: {
  userId: string
  circleId?: string | null
  type: string
  title: string
  body?: string | null
}) {
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId,
        circleId: params.circleId ?? null,
        type: params.type,
        title: params.title,
        body: params.body ?? null,
      },
    })
  } catch (e) {
    console.error('notify failed', e)
  }
}
