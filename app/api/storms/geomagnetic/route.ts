import { NextResponse } from 'next/server'
import { fetchGeomagStormsServer } from '@/lib/noaaClient'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const raw = await fetchGeomagStormsServer()
    const storms = raw.map((item) => ({
      ...item,
      start_time: item.observed_time,
    }))
    return NextResponse.json({
      storms,
      count: storms.length,
      source: 'NOAA SWPC Planetary K-Index',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Geomagnetic fetch error'
    return NextResponse.json({ storms: [], error: message }, { status: 500 })
  }
}
