'use client'

import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { useI18n, useUiText } from '../lib/i18n'
import type { ActiveSolarRegion } from '../lib/noaaClient'
import { ResetIcon, PauseIcon, PlayIcon, DragHandIcon, TargetCrosshairIcon } from './ui/Icons'

interface Hotspot {
  id: string
  lat: number
  lon: number
  name: string
  type: 'AR' | 'CME' | 'FLARE' | 'CORONAL_HOLE'
  intensity: string
  description: string
  isLiveRegion?: boolean
}

const FALLBACK_HOTSPOTS: Hotspot[] = [
  { id: 'ar-baseline-1', lat: 14, lon: -22, name: 'Active Solar Belt N', type: 'AR', intensity: 'Magnetically Active', description: 'Baseline equatorial sunspot belt monitored by NASA SDO HMI and NOAA SWPC.' },
  { id: 'ar-baseline-2', lat: -16, lon: 38, name: 'Active Solar Belt S', type: 'FLARE', intensity: 'EUV Coronal Loop', description: 'Southern hemisphere magnetic flux emergence tracked across AIA 171Å/131Å.' },
  { id: 'ch-polar', lat: -42, lon: -75, name: 'Coronal Hole Stream', type: 'CORONAL_HOLE', intensity: 'High-Speed Wind', description: 'Open magnetic field lines accelerating solar wind ions toward L1.' },
  { id: 'prom-filament', lat: 48, lon: 95, name: 'Solar Prominence Arc', type: 'CME', intensity: 'Chromospheric Plasma', description: 'Elevated filamentary plasma arc observed in 304Å He II.' },
]

function mapRegionToHotspot(r: ActiveSolarRegion): Hotspot {
  const maxProb = Math.max(r.m_prob || 0, r.x_prob || 0, r.c_prob || 0)
  const type: Hotspot['type'] = r.m_prob >= 25 || r.x_prob >= 5 ? 'FLARE' : 'AR'
  const probText = `C:${r.c_prob}% M:${r.m_prob}% X:${r.x_prob}%`
  return {
    id: `noaa-ar-${r.region}`,
    lat: Math.max(-85, Math.min(85, r.latitude)),
    lon: Math.max(-180, Math.min(180, r.longitude)),
    name: `AR${r.region} (${r.location})`,
    type,
    intensity: `${r.mag_class || 'Beta'} · ${probText}`,
    description: `NOAA SWPC Active Region ${r.region} · Spot Class ${r.spot_class} · Area ${r.area} MSH · ${r.number_spots} sunspots · Observed ${r.observed_date} (Highest flare prob: ${maxProb}%).`,
    isLiveRegion: true,
  }
}

export default function SolarGlobe3D({ regions }: { regions?: ActiveSolarRegion[] }) {
  const { lang } = useI18n()
  const ui = useUiText()
  const isEn = lang === 'en'

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rotationRef = useRef({ x: 15, y: 35 })
  const rotBadgeRef = useRef<HTMLDivElement | null>(null)
  const [fetchedRegions, setFetchedRegions] = useState<ActiveSolarRegion[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [autoRotate, setAutoRotate] = useState(true)
  const [spectralMode, setSpectralMode] = useState<'304' | '171' | '193' | 'mag'>('304')
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    if (regions && regions.length > 0) return
    let cancelled = false
    fetch('/api/storms/regions', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.regions) && data.regions.length > 0) {
          setFetchedRegions(data.regions)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [regions])

  const liveSourceRegions = regions && regions.length > 0 ? regions : fetchedRegions

  const hotspots = useMemo<Hotspot[]>(() => {
    if (liveSourceRegions.length > 0) {
      return liveSourceRegions.slice(0, 6).map(mapRegionToHotspot)
    }
    return FALLBACK_HOTSPOTS
  }, [liveSourceRegions])

  const [selectedHotspotId, setSelectedHotspotId] = useState<string>('')
  const selectedHotspot = useMemo(() => {
    return hotspots.find((h) => h.id === selectedHotspotId) || hotspots[0] || null
  }, [hotspots, selectedHotspotId])

  const colorThemes = useMemo(
    () => ({
      '304': { primary: '#f97316', secondary: '#dc2626', glow: '#ea580c', label: '304Å He II', temp: '50,000 K' },
      '171': { primary: '#38bdf8', secondary: '#1d4ed8', glow: '#0284c7', label: '171Å Fe IX', temp: '1,000,000 K' },
      '193': { primary: '#22c55e', secondary: '#15803d', glow: '#16a34a', label: '193Å Fe XII', temp: '1,600,000 K' },
      mag: { primary: '#a3a3a3', secondary: '#262626', glow: '#525252', label: 'HMI Magnetogram', temp: '6,000 K' },
    }),
    []
  )
  const currentTheme = colorThemes[spectralMode]

  const drawGlobe = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height
    const centerX = width / 2
    const centerY = height / 2
    const radius = Math.min(width, height) * 0.38 * zoom

    ctx.clearRect(0, 0, width, height)

    const coronaGrad = ctx.createRadialGradient(centerX, centerY, radius * 0.8, centerX, centerY, radius * 1.5)
    coronaGrad.addColorStop(0, `${currentTheme.glow}99`)
    coronaGrad.addColorStop(0.5, `${currentTheme.glow}33`)
    coronaGrad.addColorStop(1, 'transparent')
    ctx.fillStyle = coronaGrad
    ctx.beginPath()
    ctx.arc(centerX, centerY, radius * 1.5, 0, Math.PI * 2)
    ctx.fill()

    const sphereGrad = ctx.createRadialGradient(
      centerX - radius * 0.3,
      centerY - radius * 0.3,
      radius * 0.1,
      centerX,
      centerY,
      radius
    )
    sphereGrad.addColorStop(0, '#ffffff')
    sphereGrad.addColorStop(0.22, currentTheme.primary)
    sphereGrad.addColorStop(0.72, currentTheme.secondary)
    sphereGrad.addColorStop(1, '#050508')

    ctx.save()
    ctx.beginPath()
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2)
    ctx.clip()

    ctx.fillStyle = sphereGrad
    ctx.fillRect(0, 0, width, height)

    const rot = rotationRef.current
    const rotRadY = (rot.y * Math.PI) / 180
    const rotRadX = (rot.x * Math.PI) / 180

    ctx.strokeStyle = `${currentTheme.primary}40`
    ctx.lineWidth = 1.4

    for (let lat = -60; lat <= 60; lat += 30) {
      const latRad = (lat * Math.PI) / 180
      const rLat = Math.max(0.1, Math.abs(radius * Math.cos(latRad)))
      const yLat = centerY - radius * Math.sin(latRad) * Math.cos(rotRadX)
      const rY = Math.max(0.1, Math.abs(rLat * Math.sin(rotRadX) * 0.4 + 1))

      ctx.beginPath()
      ctx.ellipse(centerX, yLat, rLat, rY, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    for (let lon = 0; lon < 360; lon += 45) {
      const lonRad = ((lon + rot.y) * Math.PI) / 180
      const xOffset = Math.sin(lonRad) * radius * Math.cos(rotRadX * 0.3)
      const rX = Math.max(0.1, Math.abs(xOffset) * 0.5)
      const rY = Math.max(0.1, radius)

      ctx.beginPath()
      ctx.ellipse(centerX + xOffset * 0.5, centerY, rX, rY, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    const time = Date.now() * 0.002
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8 + rotRadY
      const dist = (0.3 + (i % 3) * 0.2) * radius
      const spotX = centerX + Math.cos(angle) * dist
      const spotY = centerY + Math.sin(angle) * dist * 0.5 + Math.sin(time + i) * 3

      if (Math.sin(angle) > -0.2) {
        ctx.fillStyle = spectralMode === 'mag' ? (i % 2 === 0 ? '#ffffff' : '#000000') : '#1c0500'
        ctx.beginPath()
        ctx.arc(spotX, spotY, Math.max(0.5, 3 + (i % 4)), 0, Math.PI * 2)
        ctx.fill()

        if (i % 3 === 0) {
          ctx.strokeStyle = `${currentTheme.primary}aa`
          ctx.lineWidth = 2
          ctx.beginPath()
          const flareRadius = Math.max(0.5, 8 + Math.sin(time * 2 + i) * 4)
          ctx.arc(spotX, spotY, flareRadius, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
    }

    ctx.restore()

    hotspots.forEach((spot) => {
      const latRad = (spot.lat * Math.PI) / 180
      const lonRad = ((spot.lon + rot.y) * Math.PI) / 180

      const z = Math.cos(latRad) * Math.cos(lonRad)
      if (z > 0) {
        const x = centerX + radius * Math.cos(latRad) * Math.sin(lonRad)
        const y = centerY - radius * Math.sin(latRad) * Math.cos(rotRadX)
        const isSelected = selectedHotspot?.id === spot.id

        ctx.fillStyle = isSelected ? '#fbbf24' : '#38bdf8'
        ctx.beginPath()
        ctx.arc(x, y, isSelected ? 6 : 4, 0, Math.PI * 2)
        ctx.fill()

        ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(x, y, isSelected ? 10 : 7, 0, Math.PI * 2)
        ctx.stroke()

        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 10px monospace'
        ctx.fillText(spot.name.split(' ')[0], x + 12, y + 3)
      }
    })
  }, [spectralMode, zoom, hotspots, selectedHotspot, currentTheme])

  const updateBadge = useCallback((y: number, x: number) => {
    if (rotBadgeRef.current) {
      rotBadgeRef.current.textContent = `${y.toFixed(0)}° Y · ${x.toFixed(0)}° X`
    }
  }, [])

  useEffect(() => {
    let animationFrameId: number
    const render = () => {
      if (autoRotate && !isDragging) {
        rotationRef.current.y = (rotationRef.current.y + 0.3) % 360
        updateBadge(rotationRef.current.y, rotationRef.current.x)
      }
      drawGlobe()
      animationFrameId = requestAnimationFrame(render)
    }
    animationFrameId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(animationFrameId)
  }, [autoRotate, isDragging, drawGlobe, updateBadge])

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setAutoRotate(false)
    setDragStart({ x: e.clientX, y: e.clientY })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return
    const dx = e.clientX - dragStart.x
    const dy = e.clientY - dragStart.y
    rotationRef.current = {
      x: Math.max(-45, Math.min(45, rotationRef.current.x - dy * 0.3)),
      y: (rotationRef.current.y + dx * 0.4) % 360,
    }
    setDragStart({ x: e.clientX, y: e.clientY })
    updateBadge(rotationRef.current.y, rotationRef.current.x)
  }

  const handleMouseUp = () => setIsDragging(false)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      setIsDragging(true)
      setAutoRotate(false)
      setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY })
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return
    const dx = e.touches[0].clientX - dragStart.x
    const dy = e.touches[0].clientY - dragStart.y
    rotationRef.current = {
      x: Math.max(-45, Math.min(45, rotationRef.current.x - dy * 0.3)),
      y: (rotationRef.current.y + dx * 0.4) % 360,
    }
    setDragStart({ x: e.touches[0].clientX, y: e.touches[0].clientY })
    updateBadge(rotationRef.current.y, rotationRef.current.x)
  }

  const handleResetView = () => {
    rotationRef.current = { x: 15, y: 35 }
    updateBadge(15, 35)
    setZoom(1.0)
    if (hotspots[0]) setSelectedHotspotId(hotspots[0].id)
    setAutoRotate(true)
  }

  const handleSelectHotspot = (hotspot: Hotspot) => {
    setSelectedHotspotId(hotspot.id)
    setAutoRotate(false)
    const newY = ((360 - hotspot.lon) % 360 + 360) % 360
    const newX = Math.max(-45, Math.min(45, -hotspot.lat * 0.4))
    rotationRef.current = { x: newX, y: newY }
    updateBadge(newY, newX)
  }

  return (
    <div className="hud-chamfer holo-grid-bg p-6 bg-[#040817]/95 border border-cyan-500/25 relative overflow-hidden space-y-4 shadow-2xl">
      {/* Top header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-orange-400">
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
            <span>3D HELIO-SPHERE</span>
            {liveSourceRegions.length > 0 && (
              <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-[10px]" suppressHydrationWarning>
                {liveSourceRegions.length} {ui.globe_live_regions}
              </span>
            )}
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-white mt-1" suppressHydrationWarning>
            {ui.globe_title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-white/5 border border-white/10 rounded-xl p-1 text-xs font-mono">
            <button
              onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
              className="px-2.5 py-1 hover:bg-white/10 active:scale-90 rounded text-white font-bold transition-all cursor-pointer"
              aria-label="Zoom out"
            >
              −
            </button>
            <span className="px-2 text-white/70 font-semibold min-w-[45px] text-center">
              {(zoom * 100).toFixed(0)}%
            </span>
            <button
              onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
              className="px-2.5 py-1 hover:bg-white/10 active:scale-90 rounded text-white font-bold transition-all cursor-pointer"
              aria-label="Zoom in"
            >
              +
            </button>
          </div>

          <button
            onClick={handleResetView}
            className="px-3 py-1.5 rounded-xl text-xs font-mono border border-white/10 bg-white/5 hover:bg-white/10 active:scale-95 text-white/80 hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <ResetIcon size={13} className="text-cyan-400" />
            <span suppressHydrationWarning>{ui.globe_reset}</span>
          </button>

          <button
            onClick={() => setAutoRotate(!autoRotate)}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono border transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
              autoRotate
                ? 'bg-orange-500 text-black border-orange-400 font-bold shadow-lg shadow-orange-500/25'
                : 'bg-white/5 text-white/70 border-white/10 hover:text-white hover:bg-white/10'
            }`}
          >
            {autoRotate ? <PauseIcon size={12} /> : <PlayIcon size={12} />}
            <span suppressHydrationWarning>{autoRotate ? ui.globe_pause : ui.globe_autorotate}</span>
          </button>
        </div>
      </div>

      {/* Spectral Band Selector */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { mode: '304', label: 'AIA 304', sub: '304Å He II', color: '#f97316' },
            { mode: '171', label: 'AIA 171', sub: '171Å Fe IX', color: '#38bdf8' },
            { mode: '193', label: 'AIA 193', sub: '193Å Fe XII', color: '#22c55e' },
            { mode: 'mag', label: 'HMI MAG', sub: 'Magnetogram', color: '#a3a3a3' },
          ] as const
        ).map(({ mode, label, sub, color }) => {
          const isSelected = spectralMode === mode
          return (
            <button
              key={mode}
              onClick={() => setSpectralMode(mode)}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all flex items-center gap-2 active:scale-95 cursor-pointer ${
                isSelected
                  ? 'bg-white text-black border-white shadow-lg'
                  : 'bg-white/5 text-white/70 border-white/10 hover:text-white hover:bg-white/10'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
              <span>{label}</span>
              <span className="text-[10px] opacity-70 hidden sm:inline font-normal">({sub})</span>
            </button>
          )
        })}
      </div>

      {/* 3D Interactive Canvas */}
      <div className="relative aspect-square sm:aspect-[16/10] w-full bg-black/75 rounded-2xl overflow-hidden border border-cyan-500/20 flex items-center justify-center cursor-grab active:cursor-grabbing select-none">
        <canvas
          ref={canvasRef}
          width={600}
          height={400}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleMouseUp}
          className="w-full h-full object-contain"
        />

        <div className="absolute top-3 left-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-[11px] font-mono text-white/70 flex items-center gap-2 max-w-[85%]">
          <DragHandIcon size={13} className="text-cyan-400 shrink-0" />
          <span className="truncate" suppressHydrationWarning>
            {isEn ? 'Drag to rotate 360°' : ui.globe_click_hint}
          </span>
        </div>

        <div
          ref={rotBadgeRef}
          suppressHydrationWarning
          className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-[11px] font-mono text-orange-400"
        >
          35° Y · 15° X
        </div>
      </div>

      {/* Live NOAA Solar Regions Selector Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
        {hotspots.map((hotspot) => (
          <button
            key={hotspot.id}
            onClick={() => handleSelectHotspot(hotspot)}
            className={`hud-chamfer-sm p-3 text-left border transition-all active:scale-95 cursor-pointer ${
              selectedHotspot?.id === hotspot.id
                ? 'bg-orange-500/15 border-orange-500/60 shadow-lg shadow-orange-500/10'
                : 'bg-white/[0.03] border-white/10 hover:border-cyan-400/40 hover:bg-white/[0.06]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-bold text-white truncate">{hotspot.name}</span>
              <span className="text-[10px] font-mono text-cyan-300 font-bold shrink-0">{hotspot.type}</span>
            </div>
            <div className="text-[11px] text-white/60 font-mono truncate">{hotspot.intensity}</div>
          </button>
        ))}
      </div>

      {selectedHotspot && (
        <div className="hud-chamfer-sm p-4 bg-black/60 border border-cyan-500/20 text-xs space-y-1">
          <div className="font-bold text-orange-300 flex items-center gap-2 font-mono">
            <TargetCrosshairIcon size={14} className="text-orange-400 shrink-0" />
            <span>
              {selectedHotspot.name} — {selectedHotspot.lat}° Lat, {selectedHotspot.lon}° Lon
            </span>
          </div>
          <p className="text-white/75 leading-relaxed">{selectedHotspot.description}</p>
        </div>
      )}
    </div>
  )
}
