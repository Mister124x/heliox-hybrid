import { NextResponse } from 'next/server'
import { fetchNoaaFlares7dServer } from '@/lib/noaaClient'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const flares = await fetchNoaaFlares7dServer()
    return NextResponse.json({
      flares,
      count: flares.length,
      source: 'NOAA SWPC GOES Primary X-Ray Flares (7d)',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Flares fetch error'
    return NextResponse.json({ flares: [], error: message }, { status: 500 })
  }
}
