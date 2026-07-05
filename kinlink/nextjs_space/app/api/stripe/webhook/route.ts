import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { stripe, planForPriceId } from '@/lib/stripe'
import { prisma } from '@/lib/db'
import { notify, logConsent } from '@/lib/consent'

export const dynamic = 'force-dynamic'

// Stripe requires the RAW request body (unparsed) to verify the webhook
// signature — do not use request.json() here.
export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!webhookSecret) {
    return NextResponse.json({ message: 'STRIPE_WEBHOOK_SECRET not configured.' }, { status: 500 })
  }

  const signature = request.headers.get('stripe-signature')
  if (!signature) return NextResponse.json({ message: 'Missing stripe-signature header.' }, { status: 400 })

  const rawBody = await request.text()

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)
  } catch (err) {
    console.error('Stripe webhook signature verification failed', err)
    return NextResponse.json({ message: 'Invalid signature.' }, { status: 400 })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const checkoutSession = event.data.object as Stripe.Checkout.Session
        const userId = checkoutSession.metadata?.userId
        const subscriptionId = checkoutSession.subscription as string | null
        if (userId && subscriptionId) {
          const stripeSub = await stripe.subscriptions.retrieve(subscriptionId)
          await syncSubscriptionFromStripe(userId, stripeSub)
        }
        break
      }

      case 'customer.subscription.updated':
      case 'customer.subscription.created': {
        const stripeSub = event.data.object as Stripe.Subscription
        const userId = stripeSub.metadata?.userId ?? (await userIdForCustomer(stripeSub.customer as string))
        if (userId) await syncSubscriptionFromStripe(userId, stripeSub)
        break
      }

      case 'customer.subscription.deleted': {
        const stripeSub = event.data.object as Stripe.Subscription
        const userId = stripeSub.metadata?.userId ?? (await userIdForCustomer(stripeSub.customer as string))
        if (userId) {
          await prisma.subscription.update({
            where: { userId },
            data: {
              plan: 'free',
              status: 'canceled',
              stripeSubscriptionId: null,
              stripePriceId: null,
              cancelAtPeriodEnd: false,
              currentPeriodEnd: null,
            },
          }).catch(() => {})
          await notify({ userId, type: 'system', title: "Your subscription has ended — you're back on the Free plan." })
        }
        break
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        const customerId = invoice.customer as string
        const userId = await userIdForCustomer(customerId)
        if (userId) {
          await prisma.subscription.update({ where: { userId }, data: { status: 'past_due' } }).catch(() => {})
          await notify({ userId, type: 'system', title: 'Your last payment failed — please update your card to keep your plan.' })
        }
        break
      }

      default:
        break
    }
  } catch (err) {
    console.error(`Error handling Stripe webhook event ${event.type}`, err)
  }

  return NextResponse.json({ received: true })
}

async function userIdForCustomer(customerId: string | null | undefined): Promise<string | null> {
  if (!customerId) return null
  const sub = await prisma.subscription.findFirst({ where: { stripeCustomerId: customerId } })
  return sub?.userId ?? null
}

async function syncSubscriptionFromStripe(userId: string, stripeSub: Stripe.Subscription) {
  const priceId = stripeSub.items.data[0]?.price?.id ?? null
  const plan = planForPriceId(priceId) ?? 'free'
  const status = stripeSub.status === 'active' || stripeSub.status === 'trialing' ? 'active' : stripeSub.status

  const sub = await prisma.subscription.upsert({
    where: { userId },
    update: {
      plan,
      status,
      stripeSubscriptionId: stripeSub.id,
      stripePriceId: priceId,
      cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
      currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
    },
    create: {
      userId,
      plan,
      status,
      stripeCustomerId: stripeSub.customer as string,
      stripeSubscriptionId: stripeSub.id,
      stripePriceId: priceId,
      cancelAtPeriodEnd: stripeSub.cancel_at_period_end,
      currentPeriodEnd: new Date(stripeSub.current_period_end * 1000),
    },
  })

  await logConsent({ userId, action: 'data_export', detail: `Plan synced from Stripe: ${plan}` })
  await notify({ userId, type: 'system', title: `You're now on the ${plan[0].toUpperCase() + plan.slice(1)} plan` })
  return sub
}
