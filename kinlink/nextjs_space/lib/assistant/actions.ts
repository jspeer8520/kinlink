import { prisma } from '@/lib/db'
import { requireMembership, getUserPlan } from '@/lib/membership'
import { canAddPlace, canUseRespectMode } from '@/lib/entitlements'
import { logConsent, notify } from '@/lib/consent'

// ===========================================================================
// Assistant action layer.
// Every mutating capability the copilot can perform lives here behind an
// explicit confirmation. The chat model only PROPOSES an action; nothing runs
// until the user confirms and the client calls /api/assistant/execute, which
// re-validates auth + membership before invoking these executors.
// ===========================================================================

export type AssistantActionType =
  | 'create_safe_zone'
  | 'set_sharing'
  | 'set_respect_mode'
  | 'send_checkin'
  | 'mark_all_read'

export interface ProposedAction {
  type: AssistantActionType
  // Human-readable summary shown on the confirmation card.
  label: string
  // Actions that change data always require confirmation.
  requiresConfirmation: boolean
  circleId?: string | null
  args?: Record<string, any>
}

export interface ActionResult {
  ok: boolean
  message: string
}

const SECURITY_SENSITIVE: AssistantActionType[] = ['create_safe_zone', 'set_sharing', 'set_respect_mode', 'send_checkin']

export function actionRequiresConfirmation(type: AssistantActionType): boolean {
  // Every action currently touches user data, so all require confirmation
  // except purely cosmetic ones. Keep this explicit for auditability.
  return SECURITY_SENSITIVE.includes(type) || type === 'mark_all_read'
}

export async function executeAction(
  userId: string,
  action: ProposedAction
): Promise<ActionResult> {
  switch (action.type) {
    case 'create_safe_zone':
      return createSafeZone(userId, action)
    case 'set_sharing':
      return setSharing(userId, action)
    case 'set_respect_mode':
      return setRespectMode(userId, action)
    case 'send_checkin':
      return sendCheckin(userId, action)
    case 'mark_all_read':
      return markAllRead(userId)
    default:
      return { ok: false, message: 'Unknown action.' }
  }
}

async function createSafeZone(userId: string, action: ProposedAction): Promise<ActionResult> {
  const circleId = action.circleId
  if (!circleId) return { ok: false, message: 'No circle specified for the safe zone.' }
  const me = await requireMembership(userId, circleId)
  if (!me) return { ok: false, message: 'You are not a member of that circle.' }

  const args = action.args ?? {}
  const name = (args.name ?? '').toString().trim()
  if (!name) return { ok: false, message: 'A name is required for the safe zone.' }
  const type = ['home', 'school', 'work', 'custom'].includes(args.type) ? args.type : 'custom'
  const radius = args.radius != null ? Math.max(50, Math.min(2000, Number(args.radius))) : 150

  // Center the zone on the requester's most recent location. This is what makes
  // "create a safe zone here" work from a text-only assistant.
  const loc = await prisma.location.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } })
  const lat = Number(args.lat ?? loc?.lat)
  const lng = Number(args.lng ?? loc?.lng)
  if (!isFinite(lat) || !isFinite(lng)) {
    return { ok: false, message: 'I could not determine a location for this zone. Open the Places page to drop it on the map, or share your location first.' }
  }

  // Entitlement gate (mirrors the Places API): free plan limits saved places.
  const circle = await prisma.circle.findUnique({ where: { id: circleId }, select: { createdById: true } })
  const ownerPlan = await getUserPlan(circle!.createdById)
  const count = await prisma.place.count({ where: { circleId } })
  if (!canAddPlace(ownerPlan, count)) {
    return { ok: false, message: 'The Free plan allows 2 saved places. Upgrade to Plus for unlimited safe zones.' }
  }

  await prisma.place.create({ data: { circleId, createdById: userId, name, type, lat, lng, radius } })
  return { ok: true, message: `Safe zone "${name}" created (${radius} m radius) at your current location.` }
}

async function setSharing(userId: string, action: ProposedAction): Promise<ActionResult> {
  const circleId = action.circleId
  if (!circleId) return { ok: false, message: 'No circle specified.' }
  const me = await requireMembership(userId, circleId)
  if (!me) return { ok: false, message: 'You are not a member of that circle.' }
  const paused = Boolean(action.args?.paused)
  await prisma.membership.update({
    where: { userId_circleId: { userId, circleId } },
    data: { sharingPaused: paused },
  })
  await logConsent({ userId, circleId, action: paused ? 'paused' : 'resumed', detail: paused ? 'Paused live location sharing (via assistant)' : 'Resumed live location sharing (via assistant)' })
  return { ok: true, message: paused ? 'Live location sharing is now paused.' : 'Live location sharing has resumed.' }
}

async function setRespectMode(userId: string, action: ProposedAction): Promise<ActionResult> {
  const circleId = action.circleId
  if (!circleId) return { ok: false, message: 'No circle specified.' }
  const me = await requireMembership(userId, circleId)
  if (!me) return { ok: false, message: 'You are not a member of that circle.' }
  const enabled = Boolean(action.args?.enabled)
  if (enabled) {
    const plan = await getUserPlan(userId)
    if (!canUseRespectMode(plan)) {
      return { ok: false, message: 'Respect Mode is a Plus feature. Upgrade to enable status-only sharing.' }
    }
  }
  await prisma.membership.update({
    where: { userId_circleId: { userId, circleId } },
    data: { respectMode: enabled },
  })
  await logConsent({ userId, circleId, action: enabled ? 'respect_on' : 'respect_off', detail: enabled ? 'Enabled Respect Mode (via assistant)' : 'Disabled Respect Mode (via assistant)' })
  return { ok: true, message: enabled ? 'Respect Mode is on — you now share status only, not live location.' : 'Respect Mode is off — live location sharing restored.' }
}

async function sendCheckin(userId: string, action: ProposedAction): Promise<ActionResult> {
  const circleId = action.circleId
  if (!circleId) return { ok: false, message: 'No circle specified.' }
  const me = await requireMembership(userId, circleId)
  if (!me) return { ok: false, message: 'You are not a member of that circle.' }
  const args = action.args ?? {}
  const status = ['safe', 'on_my_way', 'arrived'].includes(args.status) ? args.status : 'safe'
  const message = (args.message ?? '').toString().trim() || null
  const loc = await prisma.location.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' } })
  await prisma.checkIn.create({
    data: { userId, circleId, status, message, lat: loc?.lat ?? null, lng: loc?.lng ?? null },
  })
  const me2 = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } })
  const myName = me2?.name ?? me2?.email ?? 'A member'
  const label = status === 'on_my_way' ? 'On my way' : status === 'arrived' ? 'Arrived' : 'Safe'
  const others = await prisma.membership.findMany({ where: { circleId, NOT: { userId } }, select: { userId: true } })
  for (const o of others) {
    await notify({ userId: o.userId, circleId, type: 'checkin', title: `${myName}: ${label}`, body: message })
  }
  return { ok: true, message: `Check-in sent: "${label}"${message ? ` — ${message}` : ''}.` }
}

async function markAllRead(userId: string): Promise<ActionResult> {
  await prisma.notification.updateMany({ where: { userId, read: false }, data: { read: true } })
  return { ok: true, message: 'All notifications marked as read.' }
}
