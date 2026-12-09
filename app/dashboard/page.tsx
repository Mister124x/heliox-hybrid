'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import Navbar from '../../components/Navbar'
import SolarViewer from '../../components/SolarViewer'
import SolarPeakAlert from '../../components/SolarPeakAlert'
import HackerPolymathMatrix from '../../components/HackerPolymathMatrix'
import AlertTicker from '../../components/AlertTicker'
import HybridAIConsole from '../../components/HybridAIConsole'
import { Spatial3DCard, Spatial3DLayer } from '../../components/ui/Spatial3DCard'
import { fetchLiveSolarData, type SolarSummary } from '../../lib/solarClient'
import { useI18n, useUiText } from '../../lib/i18n'
import { ResetIcon, FlareIcon, AtomIcon, SatelliteIcon } from '../../components/ui/Icons'

function SparklineSvg({
  data,
  color,
  height = 38,
}: {
  data: number[]
  color: string
  height?: number
}) {
  if (!data || data.length < 2) return null
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = Math.max(max - min, 1e-9)
  const width = 160
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width
      const y = height - 4 - ((v - min) / range) * (height - 8)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-9 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  )
}

export default function DashboardPage() {
  const { lang } = useI18n()
  const ui = useUiText()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isEn = mounted ? lang === 'en' : false

  const [summary, setSummary] = useState<SolarSummary | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [lastPing, setLastPing] = useState<Date | null>(null)
  const [countdown, setCountdown] = useState(30)
  const [chartTab, setChartTab] = useState<'wind' | 'xray' | 'bz'>('wind')

  const loadData = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true)
    try {
      const data = await fetchLiveSolarData()
      setSummary(data)
      setLastPing(new Date())
      setCountdown(30)
    } catch (e) {
      console.error('Error en telemetría solar:', e)
    } finally {
      if (isManual) setTimeout(() => setRefreshing(false), 600)
    }
  }, [])

  useEffect(() => {
    loadData()
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          loadData()
          return 30
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [loadData])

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
    ram_pressure_nPa: Number((1.6726e-6 * (solarWind.density_p_cm3 || 5) * Math.pow(solarWind.speed_km_s || 365, 2)).toFixed(2)),
    standoff_Re: 10.6,
    alfven_km_s: 45.2,
    plasma_beta: 1.4,
  }

  const windSeries = summary?.telemetry_series?.wind_speed ?? [355, 360, 368, 365]
  const bzSeries = summary?.telemetry_series?.imf_bz ?? [-0.8, -1.5, -1.2]
  const xraySeries = summary?.telemetry_series?.xray_flux ?? [2.0e-7, 2.2e-7, 2.1e-7]

  const scales = summary?.scales ?? {
    timestamp: new Date().toISOString(),
    R: { scale: '0', text: 'none' },
    S: { scale: '0', text: 'none' },
    G: { scale: '0', text: 'none' },
  }

  const activeRegions = summary?.active_regions ?? []

  return (
    <div className="min-h-screen bg-transparent text-white pb-24 selection:bg-orange-500/30 selection:text-white">
      <Navbar
        countdown={countdown}
        refreshing={refreshing}
        onRefresh={() => loadData(true)}
        isStormy={isStormy}
      />

      <div className="pt-20">
        <AlertTicker alerts={summary?.alertas_noaa ?? []} kp={kp} />
      </div>

      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-8">
        {/* Mission Bridge Header + Live R-S-G Telemetry Matrix */}
        <div className="hud-chamfer holo-grid-bg p-6 bg-[#040818]/90 border border-cyan-500/25 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex flex-wrap items-center gap-2 px-3 py-1 rounded-full border border-orange-500/30 bg-orange-500/10 text-orange-300 text-xs font-mono font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{solarWind.source || 'NOAA SWPC'} · NASA SDO · SOHO LASCO · GOES-18</span>
              {summary?.data_origin && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
                  {summary.data_origin === 'LIVE_NASA_NOAA' ? 'LIVE FEED' : 'SYNC CACHE'}
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight" suppressHydrationWarning>
              {ui.dash_heading}
            </h1>
            <p className="text-xs sm:text-sm text-white/60" suppressHydrationWarning>
              {ui.dash_supervised} <strong className="text-orange-400">JESÚS BARRIOS</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Live NOAA R-S-G Badges */}
            <div className="flex items-center gap-1.5 font-mono text-xs bg-black/50 border border-white/10 px-3 py-2 hud-chamfer-sm">
              <span className="px-2 py-0.5 rounded noaa-scale-r border font-bold">R{scales.R.scale}</span>
              <span className="px-2 py-0.5 rounded noaa-scale-s border font-bold">S{scales.S.scale}</span>
              <span className="px-2 py-0.5 rounded noaa-scale-g border font-bold">G{scales.G.scale}</span>
            </div>

            <button
              onClick={() => loadData(true)}
              className="px-4 py-2 hud-chamfer-sm bg-white/5 hover:bg-white/10 border border-cyan-400/30 text-xs text-white/85 font-mono flex items-center gap-2 transition-all cursor-pointer"
            >
              <ResetIcon size={13} className={refreshing ? 'animate-spin text-cyan-400' : 'text-cyan-400'} />
              <span suppressHydrationWarning>{ui.dash_refresh} ({countdown}s)</span>
            </button>

            <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2 hud-chamfer-sm text-xs font-mono text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span suppressHydrationWarning>{mounted && lastPing ? lastPing.toLocaleTimeString() : 'Online'}</span>
            </div>
          </div>
        </div>

        {/* 4 Chamfered Aerospace Telemetry Chambers with Inline Sparklines */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Spatial3DCard className="hud-chamfer holo-grid-bg p-5 bg-[#040818]/90 border border-orange-500/30 hover:border-orange-400/60">
            <Spatial3DLayer depth={18} className="space-y-2">
              <div className="text-[11px] text-white/55 flex items-center justify-between font-mono">
                <span suppressHydrationWarning>{ui.dash_wind_speed}</span>
                <SatelliteIcon size={14} className="text-orange-400" />
              </div>
              <div className="text-3xl font-mono font-black text-orange-400 tracking-tight">
                {solarWind.speed_km_s?.toFixed(0)} <span className="text-xs text-white/40 font-normal">km/s</span>
              </div>
              <SparklineSvg data={windSeries} color="#fb923c" />
              <div className="text-[11px] text-white/60 truncate" suppressHydrationWarning>
                {solarWind.speed_km_s > 600 ? ui.dash_wind_fast : ui.dash_wind_nom}
              </div>
            </Spatial3DLayer>
          </Spatial3DCard>

          <Spatial3DCard className="hud-chamfer holo-grid-bg p-5 bg-[#040818]/90 border border-emerald-500/30 hover:border-emerald-400/60">
            <Spatial3DLayer depth={18} className="space-y-2">
              <div className="text-[11px] text-white/55 flex items-center justify-between font-mono">
                <span suppressHydrationWarning>{ui.dash_imf_bz}</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
              </div>
              <div className={`text-3xl font-mono font-black tracking-tight ${solarWind.bz_nT < -5 ? 'text-red-400' : 'text-emerald-400'}`}>
                {solarWind.bz_nT.toFixed(1)} <span className="text-xs text-white/40 font-normal">nT</span>
              </div>
              <SparklineSvg data={bzSeries} color={solarWind.bz_nT < -5 ? '#f87171' : '#34d399'} />
              <div className="text-[11px] text-white/60 truncate" suppressHydrationWarning>
                {solarWind.bz_nT < -5 ? ui.dash_bz_alert : ui.dash_bz_safe}
              </div>
            </Spatial3DLayer>
          </Spatial3DCard>

          <Spatial3DCard className="hud-chamfer holo-grid-bg p-5 bg-[#040818]/90 border border-blue-500/30 hover:border-blue-400/60">
            <Spatial3DLayer depth={18} className="space-y-2">
              <div className="text-[11px] text-white/55 flex items-center justify-between font-mono">
                <span suppressHydrationWarning>{ui.dash_xray_flux}</span>
                <FlareIcon size={14} className="text-blue-400" />
              </div>
              <div className="text-3xl font-mono font-black text-blue-400 tracking-tight">
                {xray.class || 'B2.1'}
              </div>
              <SparklineSvg data={xraySeries} color="#60a5fa" />
              <div className="text-[11px] text-white/60 truncate">
                GOES-16/18 XRS (0.1–0.8 nm)
              </div>
            </Spatial3DLayer>
          </Spatial3DCard>

          <Spatial3DCard className="hud-chamfer holo-grid-bg p-5 bg-[#040818]/90 border border-cyan-500/30 hover:border-cyan-400/60">
            <Spatial3DLayer depth={18} className="space-y-2">
              <div className="text-[11px] text-white/55 flex items-center justify-between font-mono">
                <span suppressHydrationWarning>{ui.dash_proton_density}</span>
                <AtomIcon size={14} className="text-cyan-400" />
              </div>
              <div className="text-3xl font-mono font-black text-white tracking-tight">
                {solarWind.density_p_cm3?.toFixed(1)} <span className="text-xs text-white/40 font-normal">p/cm³</span>
              </div>
              <div className="h-9 flex items-center justify-between text-xs font-mono text-cyan-300 bg-black/40 px-2.5 rounded border border-white/5">
                <span>Standoff: {mag.standoff_Re} Re</span>
                <span className="text-amber-300">{mag.ram_pressure_nPa} nPa</span>
              </div>
              <div className="text-[11px] text-white/60 truncate" suppressHydrationWarning>
                {ui.dash_ram_pressure}: <strong className="text-orange-300 font-mono">{mag.ram_pressure_nPa} nPa</strong>
              </div>
            </Spatial3DLayer>
          </Spatial3DCard>
        </div>

        {/* Live Telemetry Time-Series Chamber */}
        <section className="hud-chamfer holo-grid-bg p-6 bg-[#040818]/90 border border-cyan-500/25 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white" suppressHydrationWarning>{ui.dash_charts_title}</h2>
              <p className="text-xs text-white/50" suppressHydrationWarning>{ui.dash_charts_sub}</p>
            </div>
            <div className="flex gap-1.5 font-mono text-xs">
              {[
                { id: 'wind', label: ui.chart_tab_wind },
                { id: 'xray', label: ui.chart_tab_xray },
                { id: 'bz', label: 'IMF Bz (nT)' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setChartTab(tab.id as any)}
                  className={`px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                    chartTab === tab.id
                      ? 'bg-cyan-400 text-black border-cyan-300 font-bold'
                      : 'bg-white/5 text-white/70 border-white/10 hover:text-white'
                  }`}
                  suppressHydrationWarning
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-black/60 border border-white/10 rounded-xl p-4">
            <SparklineSvg
              data={chartTab === 'wind' ? windSeries : chartTab === 'xray' ? xraySeries : bzSeries}
              color={chartTab === 'wind' ? '#fb923c' : chartTab === 'xray' ? '#60a5fa' : '#34d399'}
              height={72}
            />
          </div>
        </section>

        {/* Hybrid AI Console Directly in Dashboard */}
        <HybridAIConsole currentStormData={summary} />

        {/* Live NOAA Active Regions Table if available */}
        {activeRegions.length > 0 && (
          <section className="hud-chamfer holo-grid-bg p-6 bg-[#040818]/90 border border-amber-500/25 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-lg font-bold text-white" suppressHydrationWarning>{ui.dash_regions_title}</h2>
                <p className="text-xs text-white/50" suppressHydrationWarning>{ui.dash_regions_sub}</p>
              </div>
              <span className="text-xs font-mono text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded border border-amber-500/30">
                {activeRegions.length} {ui.globe_live_regions}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {activeRegions.slice(0, 8).map((r) => (
                <div key={r.region} className="hud-chamfer-sm p-3.5 bg-black/50 border border-white/10 space-y-1.5 font-mono text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-orange-400">AR{r.region}</span>
                    <span className="text-[10px] text-cyan-300">{r.location}</span>
                  </div>
                  <div className="text-[11px] text-white/80">{r.mag_class} · Area {r.area} MSH</div>
                  <div className="flex items-center justify-between text-[10px] text-white/50 pt-1 border-t border-white/5">
                    <span>C:{r.c_prob}%</span>
                    <span className="text-amber-300">M:{r.m_prob}%</span>
                    <span className="text-rose-400">X:{r.x_prob}%</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quantum MHD Matrix */}
        <HackerPolymathMatrix
          telemetry={{
            speed_km_s: solarWind.speed_km_s || 365,
            bz_nT: solarWind.bz_nT ?? -1.2,
            bt_nT: solarWind.bt_nT || 4.8,
            density_p_cm3: solarWind.density_p_cm3 || 5.1,
            temperature_K: solarWind.temperature_K || 68000,
          }}
        />

        {/* SDO Optical Feed & Magnetopause Shield */}
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SolarViewer compact={false} />
          </div>

          <div className="flex flex-col gap-4">
            <div className="hud-chamfer holo-grid-bg p-6 bg-[#040818]/90 border border-cyan-500/25 flex-1 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm text-white" suppressHydrationWarning>{ui.dash_magnetopause}</h3>
                <span className="text-[10px] font-mono bg-cyan-500/15 px-2 py-0.5 rounded text-cyan-300 border border-cyan-400/30">MHD LIVE</span>
              </div>
              <p className="text-xs text-white/65 leading-relaxed" suppressHydrationWarning>
                {ui.dash_magnetopause_desc} (<strong className="text-white font-mono">{mag.standoff_Re} Re</strong>)
              </p>

              <div className="space-y-2 text-xs font-mono">
                <div className="flex justify-between p-3 bg-black/50 border border-white/5 hud-chamfer-sm">
                  <span className="text-white/50" suppressHydrationWarning>{ui.dash_ram_pressure}:</span>
                  <span className="text-orange-300 font-bold">{mag.ram_pressure_nPa} nPa</span>
                </div>
                <div className="flex justify-between p-3 bg-black/50 border border-white/5 hud-chamfer-sm">
                  <span className="text-white/50" suppressHydrationWarning>{ui.dash_plasma_temp}:</span>
                  <span className="text-white font-bold">{solarWind.temperature_K?.toLocaleString() || '68,000'} K</span>
                </div>
                <div className="flex justify-between p-3 bg-black/50 border border-white/5 hud-chamfer-sm">
                  <span className="text-white/50" suppressHydrationWarning>{ui.dash_total_bt}:</span>
                  <span className="text-white font-bold">{solarWind.bt_nT || 4.8} nT</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <SolarPeakAlert />
      </main>

      <footer className="border-t border-white/10 px-4 py-8 mt-12 bg-black/90">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <div className="flex items-center gap-2">
            <span className="text-white font-bold">HELIOX</span>
            <span>· {isEn ? 'by' : 'por'} JESÚS BARRIOS</span>
          </div>
          <div className="flex flex-wrap gap-4 text-white/60">
            <Link href="/" className="hover:text-orange-400 transition-colors" suppressHydrationWarning>{ui.nav_home}</Link>
            <Link href="/dashboard" className="text-orange-400 font-bold" suppressHydrationWarning>{ui.nav_dashboard}</Link>
            <Link href="/storms" className="hover:text-orange-400 transition-colors" suppressHydrationWarning>{ui.nav_storms}</Link>
            <Link href="/reels" className="hover:text-orange-400 transition-colors" suppressHydrationWarning>{ui.nav_reels}</Link>
            <Link href="/analysis" className="hover:text-orange-400 transition-colors" suppressHydrationWarning>{ui.nav_analysis}</Link>
            <Link href="/privacy" className="hover:text-orange-400 transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-orange-400 transition-colors">Terms</Link>
          </div>
          <div className="text-[11px] text-white/40">
            © 2026 JESÚS BARRIOS · NASA & NOAA Live Data
          </div>
        </div>
      </footer>
    </div>
  )
}
