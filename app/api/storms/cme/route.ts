import { NextResponse } from 'next/server'
import { fetchDonkiCmesServer } from '@/lib/noaaClient'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const rawDays = Number(searchParams.get('days') || '14')
    const days = Number.isFinite(rawDays) ? Math.min(30, Math.max(1, Math.round(rawDays))) : 14
    const cmes = await fetchDonkiCmesServer(days)
    return NextResponse.json({
      cmes,
      count: cmes.length,
      days,
      source: 'NASA DONKI Coronal Mass Ejection Catalog',
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'CME fetch error'
    return NextResponse.json({ cmes: [], error: message }, { status: 500 })
  }
}
