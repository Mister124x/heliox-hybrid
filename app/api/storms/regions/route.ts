import { NextResponse } from 'next/server'
import { fetchNoaaRegionsServer } from '@/lib/noaaClient'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const regions = await fetchNoaaRegionsServer()
    return NextResponse.json({
      regions,
      count: regions.length,
      observed_date: regions[0]?.observed_date ?? null,
      source: 'NOAA SWPC Solar Regions Catalog',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Regions fetch error'
    return NextResponse.json({ regions: [], error: message }, { status: 500 })
  }
}
