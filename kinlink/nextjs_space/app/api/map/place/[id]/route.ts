import { NextResponse } from 'next/server'
import { getPlaces } from '@/lib/map/providers'
import { getUserId, serverError, unauthorized } from '@/lib/map/server'

export const dynamic = 'force-dynamic'

// Rich details for a single place by provider id.
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const userId = await getUserId()
  if (!userId) return unauthorized()
  try {
    const result = await getPlaces().details(params.id)
    if (!result) return NextResponse.json({ error: 'Place not found' }, { status: 404 })
    return NextResponse.json({ result, provider: getPlaces().name })
  } catch (e) {
    console.error('[map/place/:id]', e)
    return serverError()
  }
}
