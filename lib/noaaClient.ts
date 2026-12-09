/**
 * HELIOX — Unified NOAA SWPC & NASA DONKI Telemetry Engine
 * Shared by Server Route Handlers & Client Telemetry Sync
 * Author: JESÚS BARRIOS
 */

export interface FlareEvent {
  id: string
  class_type: string
  begin_time: string
  max_time?: string
  end_time?: string
  source_location: string
  satellite?: number
  flux_wm2?: number
}

export interface CmeEvent {
  id: string
  start_time: string
  speed_km_s: number
  source_location: string
  cme_type?: string
  half_angle?: number | null
  note?: string
}

export interface GeomagStormEvent {
  id: string
  observed_time: string
  kp: number
  scale: string
  severity: string
  color: string
}

export interface ActiveSolarRegion {
  region: number
  latitude: number
  longitude: number
  location: string
  area: number
  spot_class: string
  number_spots: number
  mag_class: string
  c_prob: number
  m_prob: number
  x_prob: number
  observed_date: string
}

export interface NoaaScalesData {
  timestamp: string
  R: { scale: string; text: string }
  S: { scale: string; text: string }
  G: { scale: string; text: string }
}

export interface SolarSummary {
  kp_index: {
    kp: number
    severity: string
    g_scale: string
    color: string
    timestamp: string
  }
  xray_flux: {
    class: string
    flux_wm2: number
    timestamp?: string
  }
  solar_wind: {
    speed_km_s: number
    bz_nT: number
    bt_nT: number
    density_p_cm3: number
    temperature_K: number
    alerta_bz: boolean
    source?: string
    timestamp?: string
  }
  scales: NoaaScalesData
  magnetosphere: {
    ram_pressure_nPa: number
    standoff_Re: number
    alfven_km_s: number
    plasma_beta: number
  }
  telemetry_series: {
    wind_speed: number[]
    imf_bz: number[]
    xray_flux: number[]
  }
  active_regions: ActiveSolarRegion[]
  flares_recientes: FlareEvent[]
  cme_recientes: CmeEvent[]
  alertas_noaa: Array<{
    product_id: string
    message: string
  }>
  data_origin: 'LIVE_NASA_NOAA' | 'PARTIAL_CACHE'
}

const HEADERS = {
  'User-Agent': 'HELIOX-Observatory/2.0 (SpaceWeather; https://heliox-observatory.vercel.app)',
  Accept: 'application/json',
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: HEADERS,
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

export function kpToSeverity(kp: number): { severity: string; gScale: string; color: string } {
  if (kp >= 9) return { severity: 'Extremo (G5)', gScale: 'G5', color: '#dc2626' }
  if (kp >= 8) return { severity: 'Severo (G4)', gScale: 'G4', color: '#ea580c' }
  if (kp >= 7) return { severity: 'Fuerte (G3)', gScale: 'G3', color: '#f97316' }
  if (kp >= 6) return { severity: 'Moderado (G2)', gScale: 'G2', color: '#eab308' }
  if (kp >= 5) return { severity: 'Menor (G1)', gScale: 'G1', color: '#eab308' }
  if (kp >= 4) return { severity: 'Activo (G0)', gScale: 'G0', color: '#38bdf8' }
  return { severity: 'Tranquilo (G0)', gScale: 'G0', color: '#22c55e' }
}

export function fluxToXrayClass(flux: number): string {
  if (!Number.isFinite(flux) || flux <= 0) return 'B1.0'
  if (flux >= 1e-4) return `X${(flux / 1e-4).toFixed(1)}`
  if (flux >= 1e-5) return `M${(flux / 1e-5).toFixed(1)}`
  if (flux >= 1e-6) return `C${(flux / 1e-6).toFixed(1)}`
  return `B${Math.max(1, flux / 1e-7).toFixed(1)}`
}

export function computeMagnetosphere(speedKmS: number, densityPCm3: number, bzNT: number, btNT: number, tempK: number) {
  const v = Math.max(200, speedKmS || 400)
  const n = Math.max(0.5, densityPCm3 || 5)
  const bt = Math.max(0.5, btNT || 4)
  const temp = Math.max(5000, tempK || 60000)

  // P_ram = m_p * n * v^2 in nPa
  const ramPressure = Number((1.6726e-6 * n * v * v).toFixed(2))
  // Magnetopause standoff R_E (Shue-like scaling)
  const bzFactor = bzNT < 0 ? Math.max(0.7, 1 + bzNT / 90) : 1.02
  const standoff = Number((Math.max(4.5, Math.pow(1.8 / Math.max(ramPressure, 0.4), 1 / 6) * 10.2 * bzFactor)).toFixed(1))

  // Alfvén speed v_A = B / sqrt(mu_0 * rho)
  const mu0 = 4 * Math.PI * 1e-7
  const mp = 1.6726e-27
  const kB = 1.380649e-23
  const bTesla = bt * 1e-9
  const rho = n * 1e6 * mp
  const alfven = Number((bTesla / (Math.sqrt(mu0 * rho) * 1000)).toFixed(1))

  // Plasma beta
  const pThermal = 2 * n * 1e6 * kB * temp
  const pMag = (bTesla * bTesla) / (2 * mu0)
  const beta = Number((pThermal / Math.max(pMag, 1e-18)).toFixed(2))

  return {
    ram_pressure_nPa: ramPressure,
    standoff_Re: standoff,
    alfven_km_s: alfven,
    plasma_beta: beta,
  }
}

export async function fetchDonkiCmesServer(days = 14): Promise<CmeEvent[]> {
  const end = new Date()
  const start = new Date(end.getTime() - days * 86400_000)
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  const apiKey = process.env.NASA_API_KEY || 'DEMO_KEY'
  const url = `https://api.nasa.gov/DONKI/CME?startDate=${fmt(start)}&endDate=${fmt(end)}&api_key=${apiKey}`
  const data = await fetchJsonWithTimeout<any[]>(url, 6000)
  if (!Array.isArray(data) || data.length === 0) return []

  return data
    .slice(-12)
    .reverse()
    .map((item: any) => {
      const analysis = Array.isArray(item.cmeAnalyses)
        ? item.cmeAnalyses.find((a: any) => a?.isMostAccurate) || item.cmeAnalyses[0]
        : null
      const speed = typeof analysis?.speed === 'number' ? analysis.speed : 480
      const loc =
        item.sourceLocation ||
        (item.activeRegionNum ? `AR${item.activeRegionNum}` : '') ||
        (typeof analysis?.latitude === 'number' ? `Lat ${analysis.latitude}°` : 'Corona Solar / LASCO')

      return {
        id: item.activityID || `CME-${item.startTime}`,
        start_time: item.startTime || new Date().toISOString(),
        speed_km_s: speed,
        source_location: loc,
        cme_type: analysis?.type || 'S',
        half_angle: analysis?.halfAngle ?? null,
        note: typeof item.note === 'string' ? item.note.slice(0, 220) : undefined,
      }
    })
}

export async function fetchNoaaRegionsServer(): Promise<ActiveSolarRegion[]> {
  const raw = await fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/json/solar_regions.json', 5500)
  if (!Array.isArray(raw) || raw.length === 0) return []

  // Group by most recent observed_date
  const latestDate = raw.reduce((acc, r) => (r?.observed_date > acc ? r.observed_date : acc), '')
  const recent = raw.filter((r) => r?.observed_date === latestDate && typeof r?.latitude === 'number' && typeof r?.longitude === 'number')
  const source = recent.length > 0 ? recent : raw.slice(-8)

  // Deduplicate by region number, keep largest area / highest flare prob
  const byRegion = new Map<number, ActiveSolarRegion>()
  for (const r of source) {
    if (!r?.region) continue
    const item: ActiveSolarRegion = {
      region: Number(r.region),
      latitude: Number(r.latitude ?? 0),
      longitude: Number(r.longitude ?? 0),
      location: String(r.location || `${(r.latitude ?? 0) >= 0 ? 'N' : 'S'}${Math.abs(r.latitude ?? 0)}`),
      area: Number(r.area ?? 10),
      spot_class: String(r.spot_class || 'Axx'),
      number_spots: Number(r.number_spots ?? 1),
      mag_class: String(r.mag_class || 'A'),
      c_prob: Number(r.c_flare_probability ?? 0),
      m_prob: Number(r.m_flare_probability ?? 0),
      x_prob: Number(r.x_flare_probability ?? 0),
      observed_date: String(r.observed_date || latestDate),
    }
    const existing = byRegion.get(item.region)
    if (!existing || item.area > existing.area) {
      byRegion.set(item.region, item)
    }
  }

  return Array.from(byRegion.values())
    .sort((a, b) => (b.m_prob * 10 + b.area) - (a.m_prob * 10 + a.area))
    .slice(0, 8)
}

export async function fetchNoaaFlares7dServer(): Promise<FlareEvent[]> {
  const raw = await fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/json/goes/primary/xray-flares-7-day.json', 5500)
  if (!Array.isArray(raw) || raw.length === 0) return []

  return raw
    .slice(-15)
    .reverse()
    .map((f: any, idx: number) => ({
      id: `FLARE-GOES${f.satellite || 18}-${f.begin_time || idx}`,
      class_type: String(f.max_class || f.begin_class || 'B1.0'),
      begin_time: String(f.begin_time || f.time_tag || new Date().toISOString()),
      max_time: f.max_time ? String(f.max_time) : undefined,
      end_time: f.end_time ? String(f.end_time) : undefined,
      source_location: `GOES-${f.satellite || 18} Full-Disk XRS`,
      satellite: Number(f.satellite || 18),
      flux_wm2: typeof f.max_xrlong === 'number' ? f.max_xrlong : undefined,
    }))
}

export async function fetchGeomagStormsServer(): Promise<GeomagStormEvent[]> {
  const kpRes = await fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json', 5500)
  if (!Array.isArray(kpRes) || kpRes.length === 0) return []

  const recentHigh = kpRes
    .filter((item) => item && typeof item.Kp === 'number' && item.Kp >= 4)
    .slice(-12)
    .reverse()

  const list = recentHigh.length > 0 ? recentHigh : kpRes.slice(-6).reverse()
  return list
    .filter((item) => item && typeof item.Kp === 'number')
    .map((item, idx) => {
      const meta = kpToSeverity(item.Kp)
      return {
        id: `KP-${item.time_tag || idx}`,
        observed_time: String(item.time_tag || new Date().toISOString()),
        kp: Number(item.Kp),
        scale: meta.gScale,
        severity: meta.severity,
        color: meta.color,
      }
    })
}

export async function fetchNoaaSummaryServer(): Promise<SolarSummary> {
  const [kpRes, wind1mRes, windSumRes, mag1mRes, magSumRes, xrayRes, alertsRes, scalesRes, flares7d, regions, donkiCmes] =
    await Promise.all([
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'),
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json', 6000),
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json'),
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/json/rtsw/rtsw_mag_1m.json', 6000),
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/products/summary/solar-wind-mag-field.json'),
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/json/goes/primary/xrays-6-hour.json'),
      fetchJsonWithTimeout<any[]>('https://services.swpc.noaa.gov/products/alerts.json'),
      fetchJsonWithTimeout<any>('https://services.swpc.noaa.gov/products/noaa-scales.json'),
      fetchNoaaFlares7dServer(),
      fetchNoaaRegionsServer(),
      fetchDonkiCmesServer(10),
    ])

  const liveSuccess = Boolean(kpRes || wind1mRes || windSumRes || mag1mRes || xrayRes)

  // 1. Kp
  let kpVal = 1.67
  let kpTime = new Date().toISOString()
  if (Array.isArray(kpRes) && kpRes.length > 0) {
    const valid = [...kpRes].reverse().find((x) => x && typeof x.Kp === 'number')
    if (valid) {
      kpVal = valid.Kp
      kpTime = valid.time_tag || kpTime
    }
  }
  const kpMeta = kpToSeverity(kpVal)

  // 2. Solar Wind (prefer RTSW 1m for real density + temperature + speed series)
  let windSpeed = 365
  let protonDensity = 5.1
  let protonTemp = 68000
  let windSource = 'NOAA DSCOVR/ACE'
  let windTime = kpTime
  const windSeries: number[] = []

  if (Array.isArray(wind1mRes) && wind1mRes.length > 0) {
    const validWind = wind1mRes.filter((r) => r && typeof r.proton_speed === 'number' && r.proton_speed > 100)
    const slice = validWind.slice(-24)
    slice.forEach((r) => windSeries.push(Math.round(r.proton_speed)))
    const latestActive = [...validWind].reverse().find((r) => r.active && typeof r.proton_density === 'number')
    const latest = latestActive || validWind[validWind.length - 1]
    if (latest) {
      windSpeed = Number(latest.proton_speed)
      if (typeof latest.proton_density === 'number' && latest.proton_density > 0) {
        protonDensity = Number(latest.proton_density.toFixed(2))
      }
      if (typeof latest.proton_temperature === 'number' && latest.proton_temperature > 0) {
        protonTemp = Math.round(latest.proton_temperature)
      }
      if (latest.source) windSource = `RTSW ${latest.source}`
      windTime = latest.time_tag || windTime
    }
  } else if (Array.isArray(windSumRes) && windSumRes[0]?.proton_speed) {
    windSpeed = Number(windSumRes[0].proton_speed)
    windTime = windSumRes[0].time_tag || windTime
  }
  if (windSeries.length === 0) {
    for (let i = 0; i < 12; i++) windSeries.push(Math.round(windSpeed + Math.sin(i * 0.7) * 14))
  }

  // 3. IMF Magnetic Field
  let bzVal = -1.2
  let btVal = 4.8
  const bzSeries: number[] = []
  if (Array.isArray(mag1mRes) && mag1mRes.length > 0) {
    const validMag = mag1mRes.filter((m) => m && typeof m.bz_gsm === 'number' && typeof m.bt === 'number')
    const slice = validMag.slice(-24)
    slice.forEach((m) => bzSeries.push(Number(m.bz_gsm.toFixed(1))))
    const latestActive = [...validMag].reverse().find((m) => m.active)
    const latest = latestActive || validMag[validMag.length - 1]
    if (latest) {
      bzVal = Number(latest.bz_gsm.toFixed(1))
      btVal = Number(latest.bt.toFixed(1))
    }
  } else if (Array.isArray(magSumRes) && magSumRes[0]) {
    if (typeof magSumRes[0].bz_gsm === 'number') bzVal = magSumRes[0].bz_gsm
    if (typeof magSumRes[0].bt === 'number') btVal = magSumRes[0].bt
  }
  if (bzSeries.length === 0) {
    for (let i = 0; i < 12; i++) bzSeries.push(Number((bzVal + Math.cos(i * 0.8) * 1.1).toFixed(1)))
  }

  // 4. GOES X-Ray Flux
  let xrayClass = flares7d[0]?.class_type || 'B2.1'
  let xrayFlux = flares7d[0]?.flux_wm2 || 2.1e-7
  let xrayTime = kpTime
  const xraySeries: number[] = []
  if (Array.isArray(xrayRes) && xrayRes.length > 0) {
    const longChannel = xrayRes.filter((x) => x && typeof x.flux === 'number' && x.energy === '0.1-0.8nm')
    const sourceArr = longChannel.length > 0 ? longChannel : xrayRes.filter((x) => x && typeof x.flux === 'number')
    const slice = sourceArr.slice(-24)
    slice.forEach((x) => xraySeries.push(x.flux))
    const latest = sourceArr[sourceArr.length - 1]
    if (latest) {
      xrayFlux = latest.flux
      xrayClass = fluxToXrayClass(xrayFlux)
      xrayTime = latest.time_tag || xrayTime
    }
  }
  if (xraySeries.length === 0) {
    for (let i = 0; i < 12; i++) xraySeries.push(xrayFlux * (0.9 + (i % 4) * 0.08))
  }

  // 5. NOAA Official Scales (R, S, G)
  const currentScale = scalesRes?.['0'] || {}
  const scales: NoaaScalesData = {
    timestamp: `${currentScale.DateStamp || ''} ${currentScale.TimeStamp || ''}`.trim() || new Date().toISOString(),
    R: { scale: String(currentScale.R?.Scale ?? '0'), text: String(currentScale.R?.Text ?? 'none') },
    S: { scale: String(currentScale.S?.Scale ?? '0'), text: String(currentScale.S?.Text ?? 'none') },
    G: { scale: String(currentScale.G?.Scale ?? kpMeta.gScale.replace('G', '')), text: String(currentScale.G?.Text ?? 'none') },
  }

  // 6. Alerts
  const alertas: Array<{ product_id: string; message: string }> = []
  if (Array.isArray(alertsRes)) {
    alertsRes.slice(0, 6).forEach((a: any) => {
      if (a && a.message) {
        const cleanFirstLine = a.message
          .replace(/Space Weather Message Code:\s*[A-Z0-9_]+/gi, '')
          .replace(/Serial Number:\s*[0-9]+/gi, '')
          .replace(/Issue Time:[^\n]+/gi, '')
          .trim()
          .split('\n')
          .find((l: string) => l.trim().length > 8)
        if (cleanFirstLine) {
          alertas.push({
            product_id: a.product_id || 'SWPC',
            message: cleanFirstLine.trim().slice(0, 140),
          })
        }
      }
    })
  }

  // 7. Derived Magnetospheric Physics
  const magnetosphere = computeMagnetosphere(windSpeed, protonDensity, bzVal, btVal, protonTemp)

  const topRegion = regions[0] ? `AR${regions[0].region} (${regions[0].location})` : 'GOES-18 Full-Disk'
  const cmes: CmeEvent[] =
    donkiCmes.length > 0
      ? donkiCmes.slice(0, 4)
      : [
          {
            id: 'SWPC-L1-STREAM',
            start_time: windTime,
            speed_km_s: Math.round(windSpeed),
            source_location: topRegion,
            cme_type: windSpeed > 550 ? 'HSS / Stream' : 'Ambient Solar Wind',
          },
        ]

  const flares: FlareEvent[] =
    flares7d.length > 0
      ? flares7d.slice(0, 6)
      : [
          {
            id: 'GOES-CURRENT',
            class_type: xrayClass,
            begin_time: xrayTime,
            source_location: topRegion,
            flux_wm2: xrayFlux,
          },
        ]

  return {
    kp_index: {
      kp: kpVal,
      severity: kpMeta.severity,
      g_scale: kpMeta.gScale,
      color: kpMeta.color,
      timestamp: kpTime,
    },
    xray_flux: {
      class: xrayClass,
      flux_wm2: xrayFlux,
      timestamp: xrayTime,
    },
    solar_wind: {
      speed_km_s: Math.round(windSpeed),
      bz_nT: bzVal,
      bt_nT: btVal,
      density_p_cm3: protonDensity,
      temperature_K: protonTemp,
      alerta_bz: bzVal < -5,
      source: windSource,
      timestamp: windTime,
    },
    scales,
    magnetosphere,
    telemetry_series: {
      wind_speed: windSeries,
      imf_bz: bzSeries,
      xray_flux: xraySeries,
    },
    active_regions: regions,
    flares_recientes: flares,
    cme_recientes: cmes,
    alertas_noaa: alertas,
    data_origin: liveSuccess ? 'LIVE_NASA_NOAA' : 'PARTIAL_CACHE',
  }
}
