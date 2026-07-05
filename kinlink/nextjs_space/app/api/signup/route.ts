import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/db'
import { rateLimit } from '@/lib/rate-limit'
import { genInviteCode } from '@/lib/invite'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') ?? 'local'
    const limited = rateLimit(`signup:${ip}`, 10, 60_000)
    if (!limited.ok) {
      return NextResponse.json({ message: 'Too many attempts. Please try again shortly.' }, { status: 429 })
    }

    const body = await request.json().catch(() => ({}))
    const email = (body?.email ?? '').toString().trim().toLowerCase()
    const password = (body?.password ?? '').toString()
    const name = (body?.name ?? '').toString().trim() || null

    if (!email || !email.includes('@')) {
      return NextResponse.json({ message: 'A valid email is required.' }, { status: 400 })
    }
    if (password.length < 8) {
      return NextResponse.json({ message: 'Password must be at least 8 characters.' }, { status: 400 })
    }

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return NextResponse.json({ message: 'An account with this email already exists.' }, { status: 409 })
    }

    const hashed = await bcrypt.hash(password, 10)
    const user = await prisma.user.create({
      data: {
        email,
        name,
        password: hashed,
        subscription: { create: { plan: 'free', status: 'active' } },
      },
    })

    return NextResponse.json({ id: user.id, email: user.email }, { status: 201 })
  } catch (error) {
    console.error('Signup error:', error)
    return NextResponse.json({ message: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

// keep genInviteCode import side-effect free; referenced to avoid tree-shake confusion
void genInviteCode
