import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function upsertUser(opts: {
  email: string
  name: string
  password: string
  role?: string
  plan?: 'free' | 'plus' | 'family'
  lowImpactMode?: boolean
  retentionDays?: number
}) {
  const hashed = await bcrypt.hash(opts.password, 10)
  const user = await prisma.user.upsert({
    where: { email: opts.email },
    update: { name: opts.name, role: opts.role ?? 'user' },
    create: {
      email: opts.email,
      name: opts.name,
      password: hashed,
      role: opts.role ?? 'user',
      lowImpactMode: opts.lowImpactMode ?? false,
      retentionDays: opts.retentionDays ?? 1,
    },
  })
  await prisma.subscription.upsert({
    where: { userId: user.id },
    update: { plan: opts.plan ?? 'free', status: 'active' },
    create: { userId: user.id, plan: opts.plan ?? 'free', status: 'active' },
  })
  return user
}

async function main() {
  console.log('Seeding SafeCircle demo data...')

  // Required hidden test/admin account
  const admin = await upsertUser({
    email: 'john@doe.com',
    name: 'John Doe',
    password: 'johndoe123',
    role: 'admin',
    plan: 'family',
    retentionDays: 30,
  })

  // Demo family — "The Rivera Family"
  const maria = await upsertUser({
    email: 'maria@safecircle.app',
    name: 'Maria Rivera',
    password: 'demo1234',
    plan: 'family',
    retentionDays: 30,
  })
  const diego = await upsertUser({
    email: 'diego@safecircle.app',
    name: 'Diego Rivera',
    password: 'demo1234',
    plan: 'family',
    lowImpactMode: true,
    retentionDays: 30,
  })
  const sofia = await upsertUser({
    email: 'sofia@safecircle.app',
    name: 'Sofia Rivera',
    password: 'demo1234',
    plan: 'family',
    retentionDays: 30,
  })
  const mateo = await upsertUser({
    email: 'mateo@safecircle.app',
    name: 'Mateo Rivera',
    password: 'demo1234',
    plan: 'family',
    retentionDays: 30,
  })

  // Circle
  const circle = await prisma.circle.upsert({
    where: { inviteCode: 'RIVERA' },
    update: { name: 'The Rivera Family' },
    create: {
      name: 'The Rivera Family',
      inviteCode: 'RIVERA',
      createdById: maria.id,
    },
  })

  const members: { user: typeof maria; role: string; respect?: boolean; status?: string | null; paused?: boolean }[] = [
    { user: maria, role: 'owner' },
    { user: diego, role: 'member' },
    { user: sofia, role: 'member', respect: true, status: 'safe' },
    { user: mateo, role: 'member' },
    { user: admin, role: 'member' },
  ]

  for (const m of members) {
    await prisma.membership.upsert({
      where: { userId_circleId: { userId: m.user.id, circleId: circle.id } },
      update: { role: m.role, respectMode: m.respect ?? false, status: m.status ?? null, sharingPaused: m.paused ?? false },
      create: {
        userId: m.user.id,
        circleId: circle.id,
        role: m.role,
        respectMode: m.respect ?? false,
        status: m.status ?? null,
        sharingPaused: m.paused ?? false,
      },
    })
  }

  // Places (San Francisco area) — guard against duplicates
  let home = await prisma.place.findFirst({ where: { circleId: circle.id, name: 'Home' } })
  if (!home) {
    home = await prisma.place.create({
      data: { circleId: circle.id, createdById: maria.id, name: 'Home', type: 'home', lat: 37.7749, lng: -122.4194, radius: 150 },
    })
  }
  let school = await prisma.place.findFirst({ where: { circleId: circle.id, name: 'Lincoln High School' } })
  if (!school) {
    school = await prisma.place.create({
      data: { circleId: circle.id, createdById: maria.id, name: 'Lincoln High School', type: 'school', lat: 37.7599, lng: -122.4148, radius: 200 },
    })
  }

  // Fresh location pings for each member (always add latest so map is populated)
  const locs: { user: typeof maria; lat: number; lng: number; battery: number }[] = [
    { user: maria, lat: 37.7752, lng: -122.4191, battery: 82 },
    { user: diego, lat: 37.7901, lng: -122.4014, battery: 47 },
    { user: sofia, lat: 37.7599, lng: -122.4148, battery: 65 },
    { user: mateo, lat: 37.7610, lng: -122.4155, battery: 90 },
  ]
  for (const l of locs) {
    await prisma.location.create({
      data: { userId: l.user.id, lat: l.lat, lng: l.lng, accuracy: 12, battery: l.battery },
    })
  }

  // Geofence events (guard)
  if ((await prisma.geofenceEvent.count({ where: { circleId: circle.id } })) === 0) {
    await prisma.geofenceEvent.createMany({
      data: [
        { placeId: school.id, userId: sofia.id, circleId: circle.id, type: 'arrive' },
        { placeId: school.id, userId: mateo.id, circleId: circle.id, type: 'arrive' },
        { placeId: home.id, userId: diego.id, circleId: circle.id, type: 'leave' },
      ],
    })
  }

  // Check-ins (guard)
  if ((await prisma.checkIn.count({ where: { circleId: circle.id } })) === 0) {
    await prisma.checkIn.createMany({
      data: [
        { userId: sofia.id, circleId: circle.id, status: 'arrived', message: 'At school' },
        { userId: diego.id, circleId: circle.id, status: 'on_my_way', message: 'Heading to work' },
      ],
    })
  }

  // Notifications for the demo viewer accounts (guard per viewer)
  for (const viewer of [maria, admin]) {
    if ((await prisma.notification.count({ where: { userId: viewer.id, circleId: circle.id } })) === 0) {
      await prisma.notification.createMany({
        data: [
          { userId: viewer.id, circleId: circle.id, type: 'arrive', title: 'Sofia arrived at Lincoln High School', body: 'Arrival detected just now.' },
          { userId: viewer.id, circleId: circle.id, type: 'checkin', title: 'Diego checked in: On my way', body: 'Heading to work' },
          { userId: viewer.id, circleId: circle.id, type: 'leave', title: 'Diego left Home', body: 'Departure detected.' },
        ],
      })
    }
  }

  // Consent ledger entries (guard)
  if ((await prisma.consentLog.count({ where: { circleId: circle.id } })) === 0) {
    for (const m of members) {
      await prisma.consentLog.create({
        data: { userId: m.user.id, circleId: circle.id, action: 'joined', detail: `Joined ${circle.name}` },
      })
    }
    await prisma.consentLog.create({
      data: { userId: sofia.id, circleId: circle.id, action: 'respect_on', detail: 'Enabled Respect Mode (status-only sharing)' },
    })
  }

  console.log('Seed complete.')
  console.log('Demo circle invite code: RIVERA')
  console.log('Demo logins: maria@safecircle.app / demo1234 (and diego/sofia/mateo)')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
