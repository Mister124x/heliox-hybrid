'use client'

import { motion } from 'framer-motion'
import { useUiText } from '../lib/i18n'

interface KpGaugeProps {
  kp: number
  severity: string
  color: string
}

export default function KpGauge({ kp, severity, color }: KpGaugeProps) {
  const ui = useUiText()
  const safeKp = Number.isFinite(kp) ? Math.max(0, Math.min(9, kp)) : 0
  const percentage = Math.min((safeKp / 9) * 100, 100)
  const isStormy = safeKp >= 5

  // SVG semicircular orbital arc calculations
  const radius = 54
  const circumference = Math.PI * radius
  const dashOffset = circumference * (1 - percentage / 100)

  const STORM_SCALE = [
    { kp: '0–4', g: 'G0', label: ui.kp_quiet,    color: '#22c55e', check: (v: number) => v < 5 },
    { kp: '5',   g: 'G1', label: ui.kp_minor,    color: '#f97316', check: (v: number) => v >= 5 && v < 6 },
    { kp: '6',   g: 'G2', label: ui.kp_moderate, color: '#ef4444', check: (v: number) => v >= 6 && v < 7 },
    { kp: '7',   g: 'G3', label: ui.kp_strong,   color: '#dc2626', check: (v: number) => v >= 7 && v < 8 },
    { kp: '8',   g: 'G4', label: ui.kp_severe,   color: '#a855f7', check: (v: number) => v >= 8 && v < 9 },
    { kp: '9',   g: 'G5', label: ui.kp_extreme,  color: '#7c3aed', check: (v: number) => v >= 9 },
  ]

  const localizedSeverity =
    safeKp >= 9 ? ui.kp_extreme :
    safeKp >= 8 ? ui.kp_severe :
    safeKp >= 7 ? ui.kp_strong :
    safeKp >= 6 ? ui.kp_moderate :
    safeKp >= 5 ? ui.kp_minor :
    safeKp >= 4 ? ui.kp_active :
    ui.kp_quiet

  return (
    <div className={`space-y-4 ${isStormy ? 'alert-glow' : ''}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-cyan-300/80 uppercase tracking-widest font-mono" suppressHydrationWarning>
          {ui.kp_title}
        </div>
        <div className="text-[10px] font-mono text-white/50 bg-white/5 border border-white/10 px-2 py-0.5 rounded">
          NOAA SWPC
        </div>
      </div>

      {/* SVG Orbital Arc + Large Metric Readout */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-end gap-3">
          <motion.div
            key={safeKp}
            initial={{ scale: 1.12, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.45 }}
            className="text-6xl sm:text-7xl font-black font-mono tabular-nums leading-none"
            style={{ color }}
          >
            {safeKp.toFixed(1)}
          </motion.div>
          <div className="pb-1.5 space-y-1">
            <div className="text-sm sm:text-base font-bold" style={{ color }} suppressHydrationWarning>
              {localizedSeverity || severity}
            </div>
            {isStormy && (
              <div className="inline-flex items-center gap-1 bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full text-[10px] font-bold border border-red-500/30">
                <span className="w-1.5 h-1.5 bg-red-400 rounded-full animate-ping" />
                <span suppressHydrationWarning>{ui.kp_alert_badge}</span>
              </div>
            )}
          </div>
        </div>

        {/* Precision Orbital Arc Gauge */}
        <svg width="124" height="70" viewBox="0 0 124 70" className="shrink-0 overflow-visible">
          <path
            d="M 8 62 A 54 54 0 0 1 116 62"
            fill="none"
            stroke="rgba(255,255,255,0.1)"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <motion.path
            d="M 8 62 A 54 54 0 0 1 116 62"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 1, ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 8px ${color}80)` }}
          />
          <text x="62" y="58" textAnchor="middle" fill="rgba(255,255,255,0.55)" fontSize="10" fontFamily="monospace">
            {percentage.toFixed(0)}% MAX
          </text>
        </svg>
      </div>

      {/* Linear scale progress */}
      <div>
        <div className="flex justify-between text-[10px] text-white/40 mb-1.5 font-mono">
          <span suppressHydrationWarning>0 — {ui.kp_quiet}</span>
          <span suppressHydrationWarning>9 — {ui.kp_extreme}</span>
        </div>
        <div className="relative h-3.5 rounded-full overflow-hidden bg-white/10">
          <div
            className="absolute inset-0"
            style={{
              background: 'linear-gradient(to right, #22c55e 0%, #eab308 45%, #f97316 60%, #ef4444 75%, #7c3aed 100%)',
              opacity: 0.25,
            }}
          />
          <motion.div
            className="absolute top-0 left-0 h-full rounded-full"
            style={{ backgroundColor: color }}
            initial={{ width: 0 }}
            animate={{ width: `${percentage}%` }}
            transition={{ duration: 1, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Compact G-Scale Grid */}
      <div className="grid grid-cols-3 gap-1.5">
        {STORM_SCALE.map((s) => {
          const active = s.check(safeKp)
          return (
            <div
              key={s.g}
              className={`flex items-center gap-1.5 px-2 py-1.5 hud-chamfer-sm text-[10px] font-mono transition-all ${
                active ? 'bg-white/15 border border-white/25' : 'bg-white/[0.02] opacity-45'
              }`}
            >
              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: s.color }} />
              <span className="font-bold" style={{ color: active ? s.color : undefined }}>{s.g}</span>
              <span className="text-white/70 truncate" suppressHydrationWarning>{s.label}</span>
            </div>
          )
        })}
      </div>

      <div className="text-[10px] text-white/35 text-center font-mono" suppressHydrationWarning>
        {ui.kp_source_footer}
      </div>
    </div>
  )
}
