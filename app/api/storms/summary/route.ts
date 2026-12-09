import { NextResponse } from 'next/server'
import { fetchNoaaSummaryServer } from '@/lib/noaaClient'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const summary = await fetchNoaaSummaryServer()
    return NextResponse.json(summary)
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Telemetry fetch error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
