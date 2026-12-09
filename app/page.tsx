'use client'

import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import Navbar from '../components/Navbar'
import SolarGlobe3D from '../components/SolarGlobe3D'
import SolarStormSimulator from '../components/SolarStormSimulator'
import AlertTicker from '../components/AlertTicker'
import KpGauge from '../components/KpGauge'
import { Spatial3DCard, Spatial3DLayer } from '../components/ui/Spatial3DCard'
import { fetchLiveSolarData, type SolarSummary } from '../lib/solarClient'
import { useI18n, useUiText } from '../lib/i18n'
import { TrophyIcon, SatelliteIcon, BrainChipIcon, FlareIcon, GlobeGridIcon, SunIcon } from '../components/ui/Icons'

export default function HomePage() {
  const { lang } = useI18n()
  const ui = useUiText()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isEn = mounted ? lang === 'en' : false

  const [summary, setSummary] = useState<SolarSummary | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [countdown, setCountdown] = useState(30)

  const loadSummary = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true)
    try {
      const data = await fetchLiveSolarData()
      setSummary(data)
      setCountdown(30)
    } catch (err) {
      console.error('Error loading live solar data', err)
    } finally {
      if (isManual) setTimeout(() => setRefreshing(false), 600)
    }
  }, [])

  useEffect(() => {
    loadSummary()
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          loadSummary()
          return 30
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [loadSummary])

  const kp = summary?.kp_index?.kp ?? 1.7
  const isStormy = kp >= 5
  const solarWind = summary?.solar_wind ?? {
    speed_km_s: 365,
    bz_nT: -1.2,
    bt_nT: 4.8,
    density_p_cm3: 5.1,
    temperature_K: 68000,
    alerta_bz: false,
  }
  const xray = summary?.xray_flux ?? { class: 'B2.1', flux_wm2: 2.1e-7 }
  const mag = summary?.magnetosphere ?? {
    ram_pressure_nPa: 1.15,
    standoff_Re: 10.6,
    alfven_km_s: 45.2,
    plasma_beta: 1.4,
  }
  const activeRegions = summary?.active_regions ?? []

  return (
    <div className="min-h-screen bg-transparent text-white selection:bg-orange-500/30 selection:text-white">
      <Navbar
        countdown={countdown}
        refreshing={refreshing}
        onRefresh={() => loadSummary(true)}
        isStormy={isStormy}
      />

      <div className="pt-20">
        <AlertTicker alerts={summary?.alertas_noaa ?? []} kp={kp} />
      </div>

      <main className="pt-8 pb-20 px-4 sm:px-6 max-w-7xl mx-auto space-y-16">
        {/* ─── ORBITAL BRIDGE SPLIT-CANVAS HERO (Non-Conventional Aerospace Observatory UI) ─── */}
        <section className="grid lg:grid-cols-12 gap-8 items-center">
          {/* Left Command Wing */}
          <div className="lg:col-span-7 space-y-5 text-left">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-blue-500/30 text-blue-300 text-xs font-mono">
                <TrophyIcon size={13} className="text-yellow-400 shrink-0" />
                <span>#BuildHybridAI 2026 · Google Firebase</span>
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-orange-500/30 bg-orange-500/10 text-orange-300 text-xs font-mono font-semibold">
                <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
                <span suppressHydrationWarning>HELIOX 2.0 · {ui.hero_subtitle_badge}</span>
              </div>
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-4xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-[1.06]"
              suppressHydrationWarning
            >
              <span className="bg-gradient-to-r from-white via-white/95 to-cyan-200/75 bg-clip-text text-transparent">
                {ui.hero_heading_1}
              </span>
              <br />
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-cyan-400 bg-clip-text text-transparent">
                {ui.hero_heading_2}
              </span>
            </motion.h1>

            <p className="text-sm sm:text-base text-white/65 max-w-2xl leading-relaxed" suppressHydrationWarning>
              {ui.hero_lead} <strong className="text-white font-semibold">JESÚS BARRIOS</strong>.
            </p>

            {/* Telemetry Pill Capabilities */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { icon: SatelliteIcon, label: 'NASA SDO · GOES-18 · DSCOVR L1', color: 'text-cyan-400' },
                { icon: BrainChipIcon, label: 'Firebase AI Logic + Gemini Nano', color: 'text-emerald-400' },
                { icon: FlareIcon, label: `Magnetopause: ${mag.standoff_Re} Re`, color: 'text-amber-400' },
              ].map(({ icon: BadgeIcon, label, color }) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-1.5 px-3 py-1 hud-chamfer-sm bg-white/[0.04] border border-cyan-500/20 text-white/80 text-[11px] font-mono"
                >
                  <BadgeIcon size={12} className={`${color} shrink-0`} />
                  <span>{label}</span>
                </span>
              ))}
            </div>

            {/* Chamfered Command Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/dashboard"
                className="px-6 py-3 hud-chamfer-sm font-bold text-xs sm:text-sm bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 text-black shadow-lg shadow-orange-500/25 hover:brightness-110 active:scale-95 transition-all font-mono flex items-center gap-2"
                suppressHydrationWarning
              >
                <SatelliteIcon size={15} className="text-black shrink-0" />
                <span>{ui.hero_cta_mission} →</span>
              </Link>

              <Link
                href="/storms"
                className="px-5 py-3 hud-chamfer-sm font-bold text-xs sm:text-sm bg-[#060d24] hover:bg-[#0b173d] border border-cyan-400/35 text-cyan-200 active:scale-95 transition-all font-mono flex items-center gap-2"
                suppressHydrationWarning
              >
                <FlareIcon size={15} className="text-amber-400 shrink-0" />
                <span>{ui.hero_cta_storms}</span>
              </Link>

              <Link
                href="/reels"
                className="px-5 py-3 hud-chamfer-sm font-bold text-xs sm:text-sm bg-purple-500/10 hover:bg-purple-500/20 border border-purple-400/35 text-purple-200 active:scale-95 transition-all font-mono flex items-center gap-2"
                suppressHydrationWarning
              >
                <SunIcon size={15} className="text-purple-300 shrink-0" />
                <span>{ui.hero_cta_reels}</span>
              </Link>
            </div>
          </div>

          {/* Right Orbital Heliostat Telemetry Astrolabe Core */}
          <div className="lg:col-span-5">
            <div className="hud-chamfer holo-grid-bg relative p-6 bg-[#04091b]/95 border border-cyan-400/35 shadow-[0_0_50px_rgba(6,182,212,0.18)] overflow-hidden">
              {/* Rotating Astrolabe Calibration Rings */}
              <div className="relative mx-auto w-56 h-56 flex items-center justify-center my-2">
                <div className="absolute inset-0 rounded-full border border-dashed border-cyan-400/35 orbital-ring-slow" />
                <div className="absolute inset-4 rounded-full border border-orange-400/40 orbital-ring-reverse" />
                <div className="absolute inset-8 rounded-full bg-gradient-to-br from-orange-500/20 via-cyan-500/10 to-purple-500/20 border border-white/15 backdrop-blur-md flex flex-col items-center justify-center text-center p-4">
                  <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest" suppressHydrationWarning>
                    {ui.geomag_state}
                  </span>
                  <span className="text-4xl font-black font-mono tabular-nums mt-1" style={{ color: summary?.kp_index?.color || '#22c55e' }}>
                    Kp {kp.toFixed(1)}
                  </span>
                  <span className="text-[11px] font-mono text-white/70 mt-1">
                    {summary?.kp_index?.g_scale || 'G0'} · {xray.class || 'B2.1'}
                  </span>
                </div>
              </div>

              {/* Quick Live Telemetry Matrix inside Astrolabe Wing */}
              <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-white/10 font-mono">
                <div className="p-2.5 bg-black/55 border border-white/10 hud-chamfer-sm">
                  <span className="text-[10px] text-white/45 block" suppressHydrationWarning>{ui.dash_wind_speed}</span>
                  <span className="text-lg font-black text-orange-400">{solarWind.speed_km_s?.toFixed(0)} km/s</span>
                </div>
                <div className="p-2.5 bg-black/55 border border-white/10 hud-chamfer-sm">
                  <span className="text-[10px] text-white/45 block">IMF Bz (GSM)</span>
                  <span className={`text-lg font-black ${solarWind.bz_nT < -5 ? 'text-red-400' : 'text-emerald-400'}`}>
                    {solarWind.bz_nT.toFixed(1)} nT
                  </span>
                </div>
                <div className="p-2.5 bg-black/55 border border-white/10 hud-chamfer-sm">
                  <span className="text-[10px] text-white/45 block">GOES X-Ray</span>
                  <span className="text-lg font-black text-sky-400">{xray.class || 'B2.1'}</span>
                </div>
                <div className="p-2.5 bg-black/55 border border-white/10 hud-chamfer-sm">
                  <span className="text-[10px] text-white/45 block">Standoff</span>
                  <span className="text-lg font-black text-cyan-300">{mag.standoff_Re} Re</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live Spatial 3D Metrics Strip */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { value: `${summary?.flares_recientes?.length || 6}+`, label: ui.metric_storms, color: 'text-orange-400' },
            { value: '24/7', label: ui.metric_uptime, color: 'text-emerald-400' },
            { value: '6 APIs', label: ui.metric_sources, color: 'text-sky-400' },
            { value: '<100ms', label: ui.metric_latency, color: 'text-purple-400' },
          ].map(({ value, label, color }) => (
            <Spatial3DCard
              key={label}
              className="hud-chamfer-sm holo-grid-bg flex flex-col items-center justify-center py-5 px-3 bg-[#040818]/90 border border-cyan-500/20 hover:border-cyan-400/50"
            >
              <Spatial3DLayer depth={24} className="text-center">
                <span className={`text-3xl sm:text-4xl font-black font-mono ${color}`}>{value}</span>
                <span className="text-[11px] text-white/60 font-mono mt-1 block text-center" suppressHydrationWarning>{label}</span>
              </Spatial3DLayer>
            </Spatial3DCard>
          ))}
        </section>

        {/* Divider */}
        <div className="flex items-center gap-4">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent to-cyan-500/25" />
          <GlobeGridIcon size={16} className="text-cyan-400/50" />
          <div className="flex-1 h-px bg-gradient-to-l from-transparent to-cyan-500/25" />
        </div>

        {/* Planetary Instrumentation & 3D Solar Core */}
        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2" suppressHydrationWarning>
                <SatelliteIcon size={18} className="text-cyan-400" />
                <span>{ui.section_instrumentation}</span>
              </h2>
              <p className="text-xs text-white/50 mt-0.5" suppressHydrationWarning>{ui.section_instrumentation_sub}</p>
            </div>
            <Link
              href="/dashboard"
              className="text-xs font-mono text-orange-400 hover:text-orange-300 font-bold flex items-center gap-1"
              suppressHydrationWarning
            >
              <span>{ui.full_suite}</span>
              <span>→</span>
            </Link>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-8">
              <SolarGlobe3D regions={activeRegions} />
            </div>

            <Spatial3DCard
              containerClassName="lg:col-span-4"
              className="hud-chamfer holo-grid-bg h-full flex flex-col justify-between p-6 bg-gradient-to-b from-[#060e28] to-[#030614] border border-cyan-500/35 shadow-[0_0_30px_rgba(6,182,212,0.15)] space-y-6"
            >
              <Spatial3DLayer depth={20} className="space-y-6">
                <div>
                  <div className="flex items-center justify-between text-xs font-mono text-cyan-300 mb-3">
                    <span className="uppercase font-bold tracking-wider" suppressHydrationWarning>{ui.geomag_state}</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  </div>
                  <KpGauge
                    kp={kp}
                    severity={summary?.kp_index?.severity || 'Normal'}
                    color={summary?.kp_index?.color || '#22c55e'}
                  />
                </div>

                <div className="p-4 hud-chamfer-sm bg-black/60 border border-white/10 space-y-2 text-xs font-mono">
                  <div className="text-cyan-400 uppercase font-bold text-[10px]" suppressHydrationWarning>{ui.planetary_diag}</div>
                  <p className="text-white/80 leading-relaxed" suppressHydrationWarning>
                    {kp >= 5 ? ui.diag_storm : ui.diag_calm}
                  </p>
                </div>

                <Link
                  href="/storms"
                  className="w-full py-3 hud-chamfer-sm text-xs font-bold font-mono bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 hover:border-cyan-400/60 text-cyan-300 text-center transition-all block cursor-pointer"
                  suppressHydrationWarning
                >
                  {ui.view_storm_logs}
                </Link>
              </Spatial3DLayer>
            </Spatial3DCard>
          </div>
        </section>

        {/* Geomagnetic Impact Simulator */}
        <section className="space-y-4">
          <div className="border-b border-white/[0.08] pb-4">
            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2" suppressHydrationWarning>
              <FlareIcon size={18} className="text-amber-400" />
              <span>{ui.sim_heading}</span>
            </h2>
            <p className="text-xs text-white/50 mt-0.5" suppressHydrationWarning>{ui.sim_sub}</p>
          </div>
          <SolarStormSimulator />
        </section>
      </main>

      <footer className="border-t border-white/[0.08] px-4 sm:px-6 py-12 bg-black/60 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-white/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl overflow-hidden border border-orange-500/40 p-0.5 bg-orange-950/50">
              <img src="/favicon.svg" alt="HELIOX Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <span className="text-white font-bold tracking-tight">HELIOX Solar Observatory</span>
              <span className="block text-[11px] text-white/40">
                {isEn ? 'Engineered and directed by' : 'Diseñado y dirigido por'} <strong className="text-white">JESÚS BARRIOS</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-5 text-white/60 font-mono text-xs">
            <Link href="/" className="hover:text-white transition-colors" suppressHydrationWarning>{ui.nav_home}</Link>
            <Link href="/dashboard" className="hover:text-white transition-colors" suppressHydrationWarning>{ui.nav_dashboard}</Link>
            <Link href="/storms" className="hover:text-white transition-colors" suppressHydrationWarning>{ui.nav_storms}</Link>
            <Link href="/reels" className="hover:text-white transition-colors" suppressHydrationWarning>{ui.nav_reels}</Link>
            <Link href="/analysis" className="hover:text-white transition-colors" suppressHydrationWarning>{ui.nav_analysis}</Link>
            <Link href="/privacy" className="hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms</Link>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] text-white/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>NASA / NOAA SWPC Open Data · © 2026 JESÚS BARRIOS</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
