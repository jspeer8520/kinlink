import { prisma } from '@/lib/db'

export async function getMembership(userId: string, circleId: string) {
  return prisma.membership.findUnique({
    where: { userId_circleId: { userId, circleId } },
  })
}

export async function requireMembership(userId: string, circleId: string) {
  const m = await getMembership(userId, circleId)
  if (!m) return null
  return m
}

export async function getUserPlan(userId: string): Promise<string> {
  const sub = await prisma.subscription.findUnique({ where: { userId } })
  return sub?.plan ?? 'free'
}
