import Stripe from 'stripe'
import type { Plan } from '@/lib/entitlements'

// Single shared Stripe client. STRIPE_SECRET_KEY is required for any of this
// to work — set it in .env (test key while developing: sk_test_...).
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? '', {
  apiVersion: '2025-02-24.acacia',
})

// Maps our internal plan ids to Stripe Price ids (created in the Stripe
// Dashboard: Product catalog -> a recurring monthly price per paid plan).
export const PLAN_PRICE_IDS: Partial<Record<Plan, string>> = {
  plus: process.env.STRIPE_PRICE_PLUS,
  family: process.env.STRIPE_PRICE_FAMILY,
}

export function planForPriceId(priceId: string | null | undefined): Plan | null {
  if (!priceId) return null
  const entry = (Object.entries(PLAN_PRICE_IDS) as [Plan, string | undefined][]).find(
    ([, id]) => id === priceId
  )
  return entry ? entry[0] : null
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY)
}
