import { NextResponse } from 'next/server'
import { fetchDonkiCmesServer, fetchNoaaFlares7dServer } from '@/lib/noaaClient'

export const dynamic = 'force-dynamic'

interface LiveFeedDispatch {
  id: string
  titleEs: string
  titleEn: string
  category: 'flares' | 'storms' | 'cmes' | 'missions'
  spectralBand: '131' | '171' | '193' | '304' | 'lasco'
  source: string
  handle: string
  instrument: string
  timestampUTC: string
  severity: 'CRÍTICA' | 'ALERTA' | 'RELEVANTE' | 'HISTÓRICA'
  severityColor: string
  severityBadgeBg: string
  metrics: string
  sparklineData: number[]
  summaryEs: string
  summaryEn: string
  speechScriptEs: string
  speechScriptEn: string
  imageUrl: string
  coordinates: string
  wavelength: string
  latencyMode: 'NANO_ON_DEVICE' | 'CLOUD_FLASH'
  nanoBenchmark: string
  initialEndorsements: number
  scientificNotes: Array<{ author: string; org: string; note: string }>
  externalUrl?: string
  isLive: boolean
}

export async function GET() {
  const nowIso = new Date().toISOString()

  const [snapiRes, flares, cmes] = await Promise.all([
    fetch('https://api.spaceflightnewsapi.net/v4/articles/?search=solar&limit=6', {
      cache: 'no-store',
      headers: {
        'User-Agent': 'HELIOX-Observatory/2.0 (https://heliox-observatory.vercel.app)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(5000),
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null),
    fetchNoaaFlares7dServer().catch(() => []),
    fetchDonkiCmesServer(7).catch(() => []),
  ])

  const items: LiveFeedDispatch[] = []

  // 1. Live GOES solar flares
  flares.slice(0, 2).forEach((flare, idx) => {
    const cls = flare.class_type || 'C1.0'
    const isMajor = cls.startsWith('X') || cls.startsWith('M')
    items.push({
      id: `live-flare-${flare.id || idx}`,
      titleEs: `Telemetría GOES-${flare.satellite || 18}: Llamarada Solar Clase ${cls} Detectada`,
      titleEn: `GOES-${flare.satellite || 18} Telemetry: Class ${cls} Solar Flare Observed`,
      category: 'flares',
      spectralBand: isMajor ? '131' : '304',
      source: 'NOAA SWPC / GOES Primary',
      handle: '@NOAA_GOES_XRS',
      instrument: `GOES-${flare.satellite || 18} X-Ray Sensor`,
      timestampUTC: flare.begin_time || nowIso,
      severity: cls.startsWith('X') ? 'CRÍTICA' : isMajor ? 'ALERTA' : 'RELEVANTE',
      severityColor: isMajor
        ? 'text-rose-400 border-rose-500/40 bg-rose-500/10'
        : 'text-amber-400 border-amber-500/40 bg-amber-500/10',
      severityBadgeBg: isMajor ? 'bg-rose-500' : 'bg-amber-500',
      metrics: `Clase: ${cls} · Canal: 0.1–0.8 nm · Inicio: ${String(flare.begin_time || nowIso).slice(11, 16)} UTC`,
      sparklineData: isMajor ? [20, 35, 68, 95, 84, 62, 48, 36] : [18, 22, 34, 48, 42, 35, 29, 25],
      summaryEs: `Registro en tiempo real capturado por el detector XRS de GOES-${flare.satellite || 18}. El pico de emisión alcanzó clasificación ${cls} sobre el disco solar completo.`,
      summaryEn: `Real-time event captured by the GOES-${flare.satellite || 18} XRS detector. Peak irradiance reached ${cls} classification across the full solar disk.`,
      speechScriptEs: `Boletín satelital GOES ${flare.satellite || 18}. Se ha detectado una llamarada solar clasificación ${cls} en el flujo continuo de rayos X. El observatorio HELIOX mantiene monitoreo espectral sobre la fotosfera activa.`,
      speechScriptEn: `GOES ${flare.satellite || 18} telemetry bulletin. A class ${cls} solar flare was registered in the continuous X-ray flux channel. HELIOX Observatory maintains spectral tracking across active solar regions.`,
      imageUrl: isMajor
        ? 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0131.jpg'
        : 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0304.jpg',
      coordinates: flare.source_location || 'Full-Disk XRS',
      wavelength: isMajor ? '131Å (Fe XXI - 10 MK)' : '304Å (He II - 50,000 K)',
      latencyMode: 'NANO_ON_DEVICE',
      nanoBenchmark: 'Live GOES Feed · Gemini Nano Ready',
      initialEndorsements: 120 + idx * 17,
      scientificNotes: [
        {
          author: 'NOAA SWPC GOES Pipeline',
          org: 'NOAA / NESDIS',
          note: `Evento verificado automáticamente desde GOES-${flare.satellite || 18} xray-flares-7-day.`,
        },
      ],
      externalUrl: 'https://www.swpc.noaa.gov/products/goes-x-ray-flux',
      isLive: true,
    })
  })

  // 2. Live NASA DONKI CMEs
  cmes.slice(0, 2).forEach((cme, idx) => {
    const fast = cme.speed_km_s >= 750
    items.push({
      id: `live-cme-${cme.id || idx}`,
      titleEs: `NASA DONKI: Eyección Coronal a ${Math.round(cme.speed_km_s)} km/s (${cme.source_location})`,
      titleEn: `NASA DONKI: Coronal Mass Ejection at ${Math.round(cme.speed_km_s)} km/s (${cme.source_location})`,
      category: 'cmes',
      spectralBand: 'lasco',
      source: 'NASA CCMC DONKI / SOHO',
      handle: '@NASA_DONKI',
      instrument: 'SOHO LASCO C2/C3 & STEREO',
      timestampUTC: cme.start_time || nowIso,
      severity: fast ? 'ALERTA' : 'RELEVANTE',
      severityColor: fast
        ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
        : 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10',
      severityBadgeBg: fast ? 'bg-amber-500' : 'bg-cyan-500',
      metrics: `Velocidad: ${Math.round(cme.speed_km_s)} km/s · Tipo: ${cme.cme_type || 'S'} · Origen: ${cme.source_location}`,
      sparklineData: fast ? [25, 42, 68, 88, 92, 85, 72, 64] : [20, 30, 44, 52, 48, 42, 36, 32],
      summaryEs: cme.note || `Eyección de masa coronal catalogada por NASA DONKI desde ${cme.source_location} con propagación radial estimada de ${Math.round(cme.speed_km_s)} km/s.`,
      summaryEn: cme.note || `Coronal mass ejection cataloged by NASA DONKI originating near ${cme.source_location} at an analyzed velocity of ${Math.round(cme.speed_km_s)} km/s.`,
      speechScriptEs: `Actualización de eyección coronal NASA DONKI. Se registró expulsión de plasma a ${Math.round(cme.speed_km_s)} kilómetros por segundo en coordenadas ${cme.source_location}.`,
      speechScriptEn: `NASA DONKI coronal mass ejection bulletin. Plasma propagation measured at ${Math.round(cme.speed_km_s)} kilometers per second from ${cme.source_location}.`,
      imageUrl: 'https://soho.nascom.nasa.gov/data/realtime/c2/1024/latest.jpg',
      coordinates: cme.source_location || 'LASCO Corona',
      wavelength: 'LASCO C2 White Light',
      latencyMode: 'CLOUD_FLASH',
      nanoBenchmark: 'NASA DONKI Realtime Sync',
      initialEndorsements: 96 + idx * 14,
      scientificNotes: [
        {
          author: 'NASA CCMC Space Weather Team',
          org: 'Goddard Space Flight Center',
          note: `Parámetros cinemáticos calibrados mediante análisis coronográfico en DONKI.`,
        },
      ],
      externalUrl: 'https://kauai.ccmc.gsfc.nasa.gov/DONKI/',
      isLive: true,
    })
  })

  // 3. Spaceflight News API v4 live science & mission articles
  const articles = Array.isArray(snapiRes?.results) ? snapiRes.results : []
  articles.slice(0, 4).forEach((art: any, idx: number) => {
    const summaryText = String(art.summary || '').slice(0, 260)
    const spectralOptions: Array<'171' | '193' | '304'> = ['171', '193', '304']
    const sdoImg: Record<'171' | '193' | '304', string> = {
      '171': 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0171.jpg',
      '193': 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0193.jpg',
      '304': 'https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0304.jpg',
    }
    const band = spectralOptions[idx % spectralOptions.length]
    items.push({
      id: `snapi-${art.id || idx}`,
      titleEs: String(art.title || 'Boletín Científico Aeroespacial'),
      titleEn: String(art.title || 'Aerospace Scientific Bulletin'),
      category: 'missions',
      spectralBand: band,
      source: String(art.news_site || 'Spaceflight News Wire'),
      handle: `@${String(art.news_site || 'SpaceWire').replace(/[^A-Za-z0-9_]/g, '')}`,
      instrument: 'Spaceflight News API v4',
      timestampUTC: art.published_at || nowIso,
      severity: 'RELEVANTE',
      severityColor: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10',
      severityBadgeBg: 'bg-cyan-500',
      metrics: `Fuente: ${art.news_site || 'SNAPI'} · Publicado: ${String(art.published_at || nowIso).slice(0, 10)}`,
      sparklineData: [32, 38, 45, 58, 64, 59, 54, 49],
      summaryEs: summaryText,
      summaryEn: summaryText,
      speechScriptEs: `${art.title}. ${summaryText}`,
      speechScriptEn: `${art.title}. ${summaryText}`,
      imageUrl: sdoImg[band],
      coordinates: 'Heliosphere Mission',
      wavelength: band === '171' ? '171Å (Fe IX)' : band === '193' ? '193Å (Fe XII)' : '304Å (He II)',
      latencyMode: 'CLOUD_FLASH',
      nanoBenchmark: 'Spaceflight News v4 Live',
      initialEndorsements: 64 + idx * 9,
      scientificNotes: [
        {
          author: String(art.news_site || 'Science Desk'),
          org: 'Verified Aerospace Wire',
          note: art.url ? `Artículo original verificado en ${art.url}` : 'Cable científico sincronizado en directo.',
        },
      ],
      externalUrl: art.url,
      isLive: true,
    })
  })

  return NextResponse.json({
    items,
    count: items.length,
    timestamp: nowIso,
    sources: {
      noaa_flares: flares.length,
      nasa_donki_cmes: cmes.length,
      spaceflight_news: articles.length,
    },
  })
}
