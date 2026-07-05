import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export const dynamic = 'force-dynamic'

// Public shareable pin lookup (no auth) — only exposes coordinates + label,
// never the owner's identity. Powers shareable pin links.
export async function GET(_r: Request, { params }: { params: { shareId: string } }) {
  const pin = await prisma.pin.findUnique({
    where: { shareId: params.shareId },
    select: { label: true, lat: true, lng: true, address: true, color: true, icon: true, createdAt: true },
  })
  if (!pin) return NextResponse.json({ error: 'Pin not found' }, { status: 404 })
  return NextResponse.json({ pin })
}
