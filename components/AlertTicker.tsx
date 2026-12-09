'use client'

import { useUiText } from '../lib/i18n'

interface Alert {
  product_id: string
  message: string
}

interface AlertTickerProps {
  alerts: Alert[]
  kp: number
}

function cleanMessage(raw: string): string {
  if (!raw) return ''
  let cleaned = raw
    .replace(/Space Weather Message Code:\s*[A-Z0-9_]+/gi, '')
    .replace(/Serial Number:\s*[0-9]+/gi, '')
    .replace(/Issue Time:\s*[0-9]{4}\s+[A-Za-z]+\s+[0-9]+\s+[0-9:]+\s+UTC/gi, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()

  if (cleaned.length > 130) {
    cleaned = cleaned.slice(0, 127) + '...'
  }
  return cleaned
}

export default function AlertTicker({ alerts, kp }: AlertTickerProps) {
  const ui = useUiText()
  const isStormy = kp >= 5

  const cleanedAlerts = (alerts || [])
    .map((a) => {
      const text = cleanMessage(a.message)
      return text ? `${a.product_id}: ${text}` : null
    })
    .filter(Boolean) as string[]

  const fallback = [
    `HELIOX — NASA SDO · SOHO L1 · NOAA SWPC · DSCOVR`,
    `Kp ${kp.toFixed(1)} (${isStormy ? ui.nav_alert : ui.kp_quiet})`,
    `Observatory Directed by JESÚS BARRIOS`,
  ]

  const items = cleanedAlerts.length > 0 ? cleanedAlerts : fallback
  const singleTrack = items.join('   ·   ')

  return (
    <div
      className={`h-8 flex items-center overflow-hidden text-xs font-mono border-b ${
        isStormy
          ? 'bg-red-950/90 text-red-200 border-red-500/40 shadow-lg shadow-red-900/30'
          : 'bg-[#040714]/95 text-amber-300 border-cyan-500/20'
      } backdrop-blur-md`}
    >
      <div className="shrink-0 h-full px-3 bg-black/50 border-r border-white/10 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white z-10">
        <span className={`w-2 h-2 rounded-full ${isStormy ? 'bg-red-500 animate-ping' : 'bg-emerald-400 animate-pulse'}`} />
        <span suppressHydrationWarning>{isStormy ? ui.nav_alert : ui.nav_live}</span>
      </div>

      <div className="ticker-container flex-1 overflow-hidden relative">
        <div className="ticker-content whitespace-nowrap inline-flex items-center gap-10 animate-ticker">
          <span>{singleTrack}</span>
          <span aria-hidden="true">{singleTrack}</span>
        </div>
      </div>
    </div>
  )
}
