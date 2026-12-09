'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import Navbar from '../../components/Navbar'
import StormAlert from '../../components/StormAlert'
import { useI18n, useUiText } from '../../lib/i18n'
import type { FlareEvent, CmeEvent, GeomagStormEvent, SolarSummary } from '../../lib/noaaClient'

export default function StormsPage() {
  const { lang } = useI18n()
  const ui = useUiText()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const isEn = mounted ? lang === 'en' : false

  const [cmes, setCmes] = useState<CmeEvent[]>([])
  const [flares, setFlares] = useState<FlareEvent[]>([])
  const [geomag, setGeomag] = useState<Array<GeomagStormEvent & { start_time?: string }>>([])
  const [summary, setSummary] = useState<SolarSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [filterType, setFilterType] = useState<'all' | 'cme' | 'flare' | 'geomag'>('all')

  useEffect(() => {
    async function loadStormData() {
      try {
        const [cmeRes, flareRes, geomagRes, sumRes] = await Promise.all([
          fetch('/api/storms/cme?days=14', { cache: 'no-store' }),
          fetch('/api/storms/flares', { cache: 'no-store' }),
          fetch('/api/storms/geomagnetic', { cache: 'no-store' }),
          fetch('/api/storms/summary', { cache: 'no-store' }),
        ])
        const [cmeData, flareData, geomagData, sumData] = await Promise.all([
          cmeRes.json().catch(() => ({})),
          flareRes.json().catch(() => ({})),
          geomagRes.json().catch(() => ({})),
          sumRes.json().catch(() => null),
        ])
        setCmes(cmeData.cmes || [])
        setFlares(flareData.flares || [])
        setGeomag(geomagData.storms || [])
        if (sumData && sumData.scales) setSummary(sumData)
      } catch (e) {
        console.error('Error loading storm database:', e)
      } finally {
        setLoading(false)
      }
    }
    loadStormData()
    const onRefresh = () => loadStormData()
    window.addEventListener('heliox-refresh', onRefresh)
    return () => window.removeEventListener('heliox-refresh', onRefresh)
  }, [])

  const totalEvents = cmes.length + flares.length + geomag.length
  const rScale = summary?.scales?.R?.scale ?? '0'
  const sScale = summary?.scales?.S?.scale ?? '0'
  const gScale = summary?.scales?.G?.scale ?? '0'

  return (
    <div className="min-h-screen bg-transparent text-white pb-24 selection:bg-orange-500/30 selection:text-white">
      <Navbar isStormy={(summary?.kp_index?.kp ?? 0) >= 5} />

      <main className="max-w-7xl mx-auto px-4 pt-32">
        {/* Main Header */}
        <div className="mb-10 text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-mono font-semibold mb-4">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span>NASA DONKI & NOAA SWPC GLOBAL REPOSITORY</span>
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight mb-4" suppressHydrationWarning>
            {ui.storms_title}
          </h1>
          <p className="text-xs sm:text-sm text-white/60 leading-relaxed" suppressHydrationWarning>
            {ui.storms_sub} — <strong className="text-orange-400 font-bold">JESÚS BARRIOS</strong>.
          </p>
        </div>

        {/* Live NOAA R-S-G Scales */}
        <div className="grid sm:grid-cols-3 gap-4 my-8">
          <div className="hud-chamfer-sm holo-grid-bg p-5 bg-[#040818]/90 border border-orange-500/35">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold text-orange-400" suppressHydrationWarning>{ui.scale_g_title}</span>
              <span className="px-2 py-0.5 rounded font-mono text-xs font-black bg-orange-500/20 text-orange-300 border border-orange-400/40">
                G{gScale}
              </span>
            </div>
            <h3 className="font-bold text-sm text-white mb-1">{isEn ? 'Geomagnetic Storms' : 'Tormentas Geomagnéticas'}</h3>
            <p className="text-xs text-white/60 leading-relaxed" suppressHydrationWarning>
              {ui.scale_g_desc}
            </p>
          </div>

          <div className="hud-chamfer-sm holo-grid-bg p-5 bg-[#040818]/90 border border-red-500/35">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold text-red-400" suppressHydrationWarning>{ui.scale_s_title}</span>
              <span className="px-2 py-0.5 rounded font-mono text-xs font-black bg-red-500/20 text-red-300 border border-red-400/40">
                S{sScale}
              </span>
            </div>
            <h3 className="font-bold text-sm text-white mb-1">{isEn ? 'Solar Radiation (Protons)' : 'Radiación Solar (Protones)'}</h3>
            <p className="text-xs text-white/60 leading-relaxed" suppressHydrationWarning>
              {ui.scale_s_desc}
            </p>
          </div>

          <div className="hud-chamfer-sm holo-grid-bg p-5 bg-[#040818]/90 border border-blue-500/35">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-mono font-bold text-blue-400" suppressHydrationWarning>{ui.scale_r_title}</span>
              <span className="px-2 py-0.5 rounded font-mono text-xs font-black bg-blue-500/20 text-blue-300 border border-blue-400/40">
                R{rScale}
              </span>
            </div>
            <h3 className="font-bold text-sm text-white mb-1">{isEn ? 'HF Radio Blackouts' : 'Bloqueos de Radio HF'}</h3>
            <p className="text-xs text-white/60 leading-relaxed" suppressHydrationWarning>
              {ui.scale_r_desc}
            </p>
          </div>
        </div>

        {/* Event Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 p-2.5 hud-chamfer-sm bg-[#040818]/90 border border-cyan-500/25">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: `${ui.filter_all} (${totalEvents})` },
              { id: 'flare', label: `${ui.filter_flares} (${flares.length})` },
              { id: 'cme', label: `${ui.filter_cmes} (${cmes.length})` },
              { id: 'geomag', label: `${ui.filter_geomag} (${geomag.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterType(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs font-mono font-bold transition-all cursor-pointer ${
                  filterType === tab.id
                    ? 'bg-orange-500 text-black shadow-lg shadow-orange-500/20'
                    : 'text-white/60 hover:text-white hover:bg-white/5'
                }`}
                suppressHydrationWarning
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="text-xs text-white/45 font-mono pr-2" suppressHydrationWarning>
            {ui.window_14d}
          </div>
        </div>

        {/* Live Telemetry Lists */}
        {loading ? (
          <div className="py-24 text-center text-white/50 font-mono">
            <div className="w-8 h-8 rounded-full border-2 border-orange-500 border-t-transparent animate-spin mx-auto mb-3" />
            <span suppressHydrationWarning>{ui.loading_noaa}</span>
          </div>
        ) : (
          <div className="space-y-8">
            {(filterType === 'all' || filterType === 'flare') && flares.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2" suppressHydrationWarning>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                  {ui.flares_heading}
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {flares.map((f, i) => (
                    <StormAlert
                      key={f.id || i}
                      type="LLAMARADA"
                      intensity={f.class_type}
                      time={f.begin_time}
                      location={f.source_location}
                    />
                  ))}
                </div>
              </div>
            )}

            {(filterType === 'all' || filterType === 'cme') && cmes.length > 0 && (
              <div>
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2" suppressHydrationWarning>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {ui.cmes_heading}
                </h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {cmes.map((c, i) => (
                    <StormAlert
                      key={c.id || i}
                      type="CME"
                      intensity={typeof c.speed_km_s === 'number' ? `${c.speed_km_s.toFixed(0)} km/s` : '480 km/s'}
                      time={c.start_time}
                      location={c.source_location || 'Corona Solar'}
                    />
                  ))}
                </div>
              </div>
            )}

            {(filterType === 'all' || filterType === 'geomag') && (
              <div>
                <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2" suppressHydrationWarning>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a9 9 0 0 0-9 9h18a9 9 0 0 0-9-9z"/><circle cx="12" cy="12" r="2"/></svg>
                  {ui.geomag_heading}
                </h3>
                {geomag.length > 0 ? (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {geomag.map((g, i) => (
                      <StormAlert
                        key={g.id || i}
                        type="TORMENTA"
                        intensity={`Kp ${Number(g.kp).toFixed(1)} (${g.scale || 'G0'})`}
                        time={g.observed_time || g.start_time || new Date().toISOString()}
                        location={g.severity}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="p-5 hud-chamfer-sm bg-white/[0.02] border border-white/10 text-xs font-mono text-white/60" suppressHydrationWarning>
                    {ui.no_geomag_storms}
                  </div>
                )}
              </div>
            )}
          </div>
        )}


      </main>

      <footer className="border-t border-white/10 px-4 py-8 mt-12 bg-black/90">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <div className="flex items-center gap-2">
            <span className="text-white font-bold">HELIOX</span>
            <span>· {isEn ? 'by' : 'por'} JESÚS BARRIOS</span>
          </div>
          <div className="flex flex-wrap gap-4 text-white/60">
            <Link href="/" className="hover:text-orange-400 transition-colors" suppressHydrationWarning>{ui.nav_home}</Link>
            <Link href="/dashboard" className="hover:text-orange-400 transition-colors" suppressHydrationWarning>{ui.nav_dashboard}</Link>
            <Link href="/storms" className="text-orange-400 font-bold" suppressHydrationWarning>{ui.nav_storms}</Link>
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
