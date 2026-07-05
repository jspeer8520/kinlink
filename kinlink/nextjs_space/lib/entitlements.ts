// ===========================================================================
// Centralized feature-flag / entitlement system.
// Plan gating is checked at BOTH the API layer and the UI layer by importing
// from this single module. To add a new gated feature, extend `PlanLimits`.
// ===========================================================================

export type Plan = 'free' | 'plus' | 'family'

export interface PlanLimits {
  maxCircles: number
  maxPlaces: number
  historyDays: number
  maxMembersPerCircle: number
  respectMode: boolean
  priorityNotifications: boolean
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    maxCircles: 1,
    maxPlaces: 2,
    historyDays: 1,
    maxMembersPerCircle: 6,
    respectMode: false,
    priorityNotifications: false,
  },
  plus: {
    maxCircles: 1,
    maxPlaces: Infinity,
    historyDays: 7,
    maxMembersPerCircle: 6,
    respectMode: true,
    priorityNotifications: true,
  },
  family: {
    maxCircles: Infinity,
    maxPlaces: Infinity,
    historyDays: 30,
    maxMembersPerCircle: 10,
    respectMode: true,
    priorityNotifications: true,
  },
}

export interface PlanMeta {
  id: Plan
  name: string
  price: number
  blurb: string
  features: string[]
  highlighted?: boolean
}

export const PLAN_CATALOG: PlanMeta[] = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    blurb: 'Everything a small family needs to stay connected.',
    features: [
      '1 circle',
      'Live foreground sharing',
      'Up to 2 saved places',
      '1-day location history',
      'SOS + I\u2019m safe check-ins',
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    price: 6.99,
    blurb: 'For families who want more places and dignity controls.',
    highlighted: true,
    features: [
      'Unlimited saved places',
      '7-day location history',
      'Respect Mode (status-only)',
      'Priority notifications',
      'Everything in Free',
    ],
  },
  {
    id: 'family',
    name: 'Family',
    price: 12.99,
    blurb: 'Built for larger families and multiple circles.',
    features: [
      'Up to 10 members',
      'Multiple circles',
      '30-day location history',
      'Everything in Plus',
    ],
  },
]

export function getLimits(plan: Plan | string | null | undefined): PlanLimits {
  const p = (plan ?? 'free') as Plan
  return PLAN_LIMITS[p] ?? PLAN_LIMITS.free
}

export function canAddPlace(plan: Plan | string | null | undefined, currentCount: number): boolean {
  return currentCount < getLimits(plan).maxPlaces
}

export function canAddCircle(plan: Plan | string | null | undefined, currentCount: number): boolean {
  return currentCount < getLimits(plan).maxCircles
}

export function canUseRespectMode(plan: Plan | string | null | undefined): boolean {
  return getLimits(plan).respectMode
}

export function planLabel(plan: Plan | string | null | undefined): string {
  const p = (plan ?? 'free') as Plan
  return PLAN_CATALOG.find((c) => c.id === p)?.name ?? 'Free'
}
