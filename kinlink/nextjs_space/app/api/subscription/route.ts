import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { logConsent, notify } from '@/lib/consent'
import { stripe, PLAN_PRICE_IDS, isStripeConfigured } from '@/lib/stripe'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  const sub = await prisma.subscription.findUnique({ where: { userId: session.user.id } })
  return NextResponse.json({ subscription: sub ?? { plan: 'free', status: 'active' } })
}

// Real Stripe integration -----------------------------------------------
// Paid plans ('plus' | 'family'): create a Stripe Checkout Session and
// return its URL — the client redirects the browser there. The plan is
// NOT changed yet; that happens when the webhook receives
// `checkout.session.completed` / `customer.subscription.updated`.
// Downgrading to 'free': cancel the active Stripe subscription at period
// end (so the user keeps paid features until it lapses) and reflect that
// locally right away.
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session?.user?.id) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  if (!session.user.email) return NextResponse.json({ message: 'Account has no email on file.' }, { status: 400 })

  const body = await request.json().catch(() => ({}))
  const plan: 'free' | 'plus' | 'family' | null = ['free', 'plus', 'family'].includes(body?.plan)
    ? body.plan
    : null
  if (!plan) return NextResponse.json({ message: 'Invalid plan.' }, { status: 400 })

  if (!isStripeConfigured()) {
    return NextResponse.json(
      { message: 'Payments are not configured yet. Set STRIPE_SECRET_KEY (and price IDs) in .env.' },
      { status: 503 }
    )
  }

  const existing = await prisma.subscription.findUnique({ where: { userId: session.user.id } })

  // ---- Downgrade to free: cancel any active Stripe subscription ----------
  if (plan === 'free') {
    if (existing?.stripeSubscriptionId) {
      await stripe.subscriptions.update(existing.stripeSubscriptionId, { cancel_at_period_end: true })
      await prisma.subscription.update({
        where: { userId: session.user.id },
        data: { cancelAtPeriodEnd: true },
      })
      await logConsent({ userId: session.user.id, action: 'data_export', detail: 'Requested cancellation (effective at period end)' })
      await notify({ userId: session.user.id, type: 'system', title: "You're set to move to the Free plan at the end of your current billing period." })
      return NextResponse.json({ subscription: existing, canceled: true })
    }
    const sub = await prisma.subscription.upsert({
      where: { userId: session.user.id },
      update: { plan: 'free', status: 'active' },
      create: { userId: session.user.id, plan: 'free', status: 'active' },
    })
    return NextResponse.json({ subscription: sub })
  }

  // ---- Upgrade / change to a paid plan: start a Checkout Session ----------
  const priceId = PLAN_PRICE_IDS[plan]
  if (!priceId) {
    return NextResponse.json(
      { message: `No Stripe price configured for the "${plan}" plan. Set STRIPE_PRICE_${plan.toUpperCase()} in .env.` },
      { status: 503 }
    )
  }

  let customerId = existing?.stripeCustomerId ?? undefined
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: session.user.email,
      metadata: { userId: session.user.id },
    })
    customerId = customer.id
    await prisma.subscription.upsert({
      where: { userId: session.user.id },
      update: { stripeCustomerId: customerId },
      create: { userId: session.user.id, plan: 'free', status: 'active', stripeCustomerId: customerId },
    })
  }

  const origin = request.headers.get('origin') ?? process.env.NEXTAUTH_URL ?? 'http://localhost:3000'
  const checkoutSession = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${origin}/pricing?checkout=success`,
    cancel_url: `${origin}/pricing?checkout=canceled`,
    metadata: { userId: session.user.id, plan },
    subscription_data: { metadata: { userId: session.user.id, plan } },
  })

  return NextResponse.json({ url: checkoutSession.url })
}
