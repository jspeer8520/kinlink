import { NextResponse } from 'next/server'
import { activeProviders } from '@/lib/map/providers'
import { publicMapConfig } from '@/lib/map/config'

export const dynamic = 'force-dynamic'

// Which providers currently back the engine (useful for docs / the demo UI).
export async function GET() {
  return NextResponse.json({
    providers: activeProviders,
    styleProvider: publicMapConfig.styleProvider,
    keyless: activeProviders.geocoding === 'nominatim' && activeProviders.routing === 'osrm',
  })
}
