/**
 * HELIOX — Firebase AI Logic & Hybrid Inference Engine
 * Built for #BuildHybridAI 2026 (Google Firebase)
 * Author: JESÚS BARRIOS
 *
 * Key Design:
 *  - On-Device: Chrome Prompt API (`globalThis.LanguageModel` 2025/2026 spec & legacy `window.ai.languageModel`) → Gemini Nano local NPU
 *  - Cloud Fallback: Firebase AI Logic SDK (`getAI` + `getGenerativeModel`) → Gemini 2.0/2.5 Flash (fast 4.5s timeout guard)
 *  - Server Pipeline: `/api/ai/analyze-cloud` grounded in real live NOAA/NASA telemetry
 *  - Offline Last Resort: Deterministic rule-based space-weather physics assessment
 */

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAI, getGenerativeModel, GoogleAIBackend } from "firebase/ai";

// ── Firebase Configuration ──────────────────────────────────────────────────
const firebaseConfig = {
  apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY            || "",
  authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN        || "heliox-solar-monitor.firebaseapp.com",
  projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID         || "heliox-solar-monitor",
  storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET     || "heliox-solar-monitor.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "874577585107",
  appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID             || "1:874577585107:web:865100237a013ee1840526",
};

export const firebaseApp: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// ── Type Definitions ────────────────────────────────────────────────────────
export interface HybridAnalysisResult {
  analysis: string;
  mode: "ON-DEVICE (Gemini Nano)" | "CLOUD (Gemini 2.0 Flash)" | "OFFLINE (Heuristic)";
  latencyMs: number;
  timestamp: string;
  source: string;
  sdkUsed: string;
  isLiveModel?: boolean;
}

export interface HybridCapabilities {
  onDeviceSupported: boolean;
  onDeviceApiFlavor: "LanguageModel (W3C/Chrome)" | "window.ai.languageModel" | "Unavailable";
  cloudConfigured: boolean;
}

function getChromePromptApi(): {
  flavor: "LanguageModel (W3C/Chrome)" | "window.ai.languageModel" | null;
  api: any;
} {
  if (typeof globalThis === "undefined") return { flavor: null, api: null };
  const g = globalThis as any;
  if (g.LanguageModel && typeof g.LanguageModel.create === "function") {
    return { flavor: "LanguageModel (W3C/Chrome)", api: g.LanguageModel };
  }
  if (typeof window !== "undefined") {
    const w = window as any;
    if (w.ai?.languageModel && typeof w.ai.languageModel.create === "function") {
      return { flavor: "window.ai.languageModel", api: w.ai.languageModel };
    }
  }
  return { flavor: null, api: null };
}

export async function checkHybridCapabilities(): Promise<HybridCapabilities> {
  const cloudConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
  const { flavor, api } = getChromePromptApi();
  if (!api) {
    return { onDeviceSupported: false, onDeviceApiFlavor: "Unavailable", cloudConfigured };
  }
  try {
    if (flavor === "LanguageModel (W3C/Chrome)" && typeof api.availability === "function") {
      const status = await api.availability();
      const ok = status === "available" || status === "readily" || status === "downloadable" || status === "after-download";
      return { onDeviceSupported: ok, onDeviceApiFlavor: ok ? flavor : "Unavailable", cloudConfigured };
    }
    if (typeof api.capabilities === "function") {
      const caps = await api.capabilities();
      const ok = caps?.available === "readily" || caps?.available === "after-download";
      return { onDeviceSupported: ok, onDeviceApiFlavor: ok ? flavor! : "Unavailable", cloudConfigured };
    }
  } catch (err) {
    console.warn("[HybridAI] Capability probe error:", err);
  }
  return { onDeviceSupported: false, onDeviceApiFlavor: "Unavailable", cloudConfigured };
}

export async function checkOnDeviceAIAvailability(): Promise<boolean> {
  const caps = await checkHybridCapabilities();
  return caps.onDeviceSupported;
}

// ── On-Device Inference (Gemini Nano) ──────────────────────────────────────
async function runOnDeviceInference(systemPrompt: string, userPrompt: string): Promise<string> {
  const { flavor, api } = getChromePromptApi();
  if (!api) throw new Error("Chrome Prompt API (Gemini Nano) not available.");

  const session =
    flavor === "LanguageModel (W3C/Chrome)"
      ? await api.create({
          initialPrompts: [{ role: "system", content: systemPrompt }],
        })
      : await api.create({ systemPrompt });

  try {
    return await session.prompt(userPrompt);
  } finally {
    if (typeof session.destroy === "function") session.destroy();
  }
}

// ── Cloud Inference (Firebase AI Logic SDK → Fast Timeout → API Route) ─────
async function runFirebaseCloudInference(
  systemPrompt: string,
  userPrompt: string,
  telemetry: any
): Promise<{ text: string; source: string; sdkUsed: string; isLiveModel: boolean }> {
  // 1. Try Firebase AI Logic client SDK with strict 4.2s timeout (prevents 19s SDK retry stalls)
  if (firebaseConfig.apiKey) {
    try {
      const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() });
      const model = getGenerativeModel(ai, {
        model: "gemini-2.0-flash",
        systemInstruction: systemPrompt,
      });

      const sdkPromise = model.generateContent(userPrompt).then((r) => r.response.text());
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Firebase SDK timeout (>4.2s)")), 4200)
      );

      const text = await Promise.race([sdkPromise, timeoutPromise]);
      if (text && text.trim().length > 0) {
        return {
          text,
          source: "Firebase AI Logic SDK · GoogleAIBackend",
          sdkUsed: "firebase/ai · getGenerativeModel(gemini-2.0-flash)",
          isLiveModel: true,
        };
      }
    } catch (sdkError) {
      console.warn("[HybridAI] Firebase SDK fallback to /api/ai/analyze-cloud:", sdkError);
    }
  }

  // 2. Server gateway fallback (attempts server-side Gemini REST API, else returns live-telemetry-grounded synthesis)
  const res = await fetch("/api/ai/analyze-cloud", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ systemPrompt, userPrompt, telemetry }),
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) throw new Error(`Cloud API gateway returned HTTP ${res.status}`);
  const data = await res.json();
  return {
    text: data.analysis || data.text || "Analysis complete.",
    source: data.source || "Firebase Cloud Gateway",
    sdkUsed: data.modelUsed ? `Server Gemini REST (${data.modelUsed})` : "HELIOX Cloud Resilient Pipeline",
    isLiveModel: Boolean(data.isLiveModel),
  };
}

// ── Main Hybrid Dispatcher ────────────────────────────────────────────────
export async function analyzeSolarEventHybrid(
  solarEventData: any,
  modePreference: "auto" | "prefer-device" | "prefer-cloud" = "auto"
): Promise<HybridAnalysisResult> {
  const startTime = performance.now();
  const timestamp = new Date().toISOString();

  const normalizedTelemetry = {
    kp: solarEventData?.kp_index?.kp ?? solarEventData?.kpIndex ?? solarEventData?.kp ?? 2.0,
    severity: solarEventData?.kp_index?.severity ?? "Nominal",
    speedKmS: solarEventData?.solar_wind?.speed_km_s ?? solarEventData?.solarWindSpeedKmS ?? 380,
    bzNT: solarEventData?.solar_wind?.bz_nT ?? -1.5,
    btNT: solarEventData?.solar_wind?.bt_nT ?? 4.8,
    densityPCm3: solarEventData?.solar_wind?.density_p_cm3 ?? 5.0,
    xrayClass: solarEventData?.xray_flux?.class ?? solarEventData?.xRayClass ?? "B2.0",
    standoffRe: solarEventData?.magnetosphere?.standoff_Re ?? 10.2,
    ramPressureNPa: solarEventData?.magnetosphere?.ram_pressure_nPa ?? 1.2,
  };

  const systemPrompt = `You are HELIOX AI, an autonomous space weather intelligence system built for Google Firebase #BuildHybridAI 2026 by Jesús Barrios.
Analyze real-time NASA & NOAA space weather telemetry and produce an accurate, concise operational threat briefing for:
- Power grid operators (GIC risk)
- LEO/GEO satellite operators (drag & surface charging)
- Polar aviation & maritime HF radio (D-RAP absorption)
- GPS/GNSS precision
- Aurora oval boundary forecast
Use exact telemetry numbers provided. Do not inflate Kp or flare levels. Use Markdown formatting.`;

  const userPrompt = `Live Space Weather Telemetry:
${JSON.stringify(normalizedTelemetry, null, 2)}

Provide:
1. **Threat Level**: GREEN / YELLOW / ORANGE / RED (consistent with Kp=${normalizedTelemetry.kp}, X-ray=${normalizedTelemetry.xrayClass})
2. **Infrastructure Impact**: GPS, HF Radio, Power Grids, Satellites
3. **Aurora Forecast**: Latitude reach and visibility
4. **Tactical Directive**: Operator actions right now
5. **Telemetry Confidence**: Sensor coherence assessment`;

  // ── Path 1: On-Device (Gemini Nano via Chrome Prompt API) ────────────────
  if (modePreference !== "prefer-cloud") {
    const isOnDeviceAvailable = await checkOnDeviceAIAvailability();
    if (isOnDeviceAvailable) {
      try {
        const response = await runOnDeviceInference(systemPrompt, userPrompt);
        return {
          analysis: response,
          mode: "ON-DEVICE (Gemini Nano)",
          latencyMs: Math.round(performance.now() - startTime),
          timestamp,
          source: "Chrome Prompt API · Local NPU",
          sdkUsed: getChromePromptApi().flavor || "Chrome Built-in AI (Gemini Nano)",
          isLiveModel: true,
        };
      } catch (deviceError) {
        console.warn("[HybridAI] On-device inference failed, routing to cloud:", deviceError);
      }
    }
  }

  // ── Path 2: Cloud Inference (Firebase AI Logic SDK + Resilient Server Gateway)
  try {
    const cloudRes = await runFirebaseCloudInference(systemPrompt, userPrompt, normalizedTelemetry);
    return {
      analysis: cloudRes.text,
      mode: "CLOUD (Gemini 2.0 Flash)",
      latencyMs: Math.round(performance.now() - startTime),
      timestamp,
      source: cloudRes.source,
      sdkUsed: cloudRes.sdkUsed,
      isLiveModel: cloudRes.isLiveModel,
    };
  } catch (cloudError) {
    console.warn("[HybridAI] Cloud pipeline unreachable, activating offline heuristic engine:", cloudError);
  }

  // ── Path 3: Offline Deterministic Heuristic (zero network required) ─────
  return {
    analysis: generateOfflineAssessment(normalizedTelemetry),
    mode: "OFFLINE (Heuristic)",
    latencyMs: Math.round(performance.now() - startTime),
    timestamp,
    source: "Local Heliophysics Rules Engine",
    sdkUsed: "Deterministic Offline MHD Heuristic",
    isLiveModel: false,
  };
}

export function generateOfflineAssessment(t: {
  kp: number;
  speedKmS: number;
  bzNT: number;
  xrayClass: string;
  standoffRe: number;
  ramPressureNPa: number;
}): string {
  const threat =
    t.kp >= 8
      ? `RED — SEVERE STORM (Kp ${t.kp.toFixed(1)}, G4–G5)`
      : t.kp >= 6
      ? `ORANGE — MODERATE/STRONG STORM (Kp ${t.kp.toFixed(1)}, G2–G3)`
      : t.kp >= 5
      ? `YELLOW — MINOR STORM (Kp ${t.kp.toFixed(1)}, G1)`
      : `GREEN — NOMINAL QUIET CONDITIONS (Kp ${t.kp.toFixed(1)}, G0)`;

  const auroraLat = Math.max(38, Math.round(67 - t.kp * 3.1));

  return `### HELIOX AUTONOMOUS OFFLINE BRIEFING
- **Threat Level:** ${threat} (X-Ray ${t.xrayClass} · V_sw ${Math.round(t.speedKmS)} km/s · IMF Bz ${t.bzNT.toFixed(1)} nT)
- **Magnetosphere & Grids:** Bow shock standoff at **${t.standoffRe} R_E** (${t.ramPressureNPa} nPa). ${
    t.kp >= 6
      ? "Elevated geomagnetically induced current (GIC) risk on EHV transformers."
      : "Transformer neutral currents within nominal baseline."
  }
- **Satellites & GNSS:** ${
    t.speedKmS > 550
      ? "Enhanced thermospheric drag on LEO constellations; monitor orbit decay."
      : "LEO orbital drag nominal; single-frequency GPS error < 2.5 m."
  }
- **Aurora Visibility:** Ovall boundary near **${auroraLat}° geomagnetic latitude**.
- **Tactical Directive:** ${
    t.bzNT < -8
      ? "Southward IMF Bz coupling active — maintain 1-minute RTSW watch for substorm onset."
      : "Continue standard multi-spectral SDO & L1 telemetry polling."
  }`;
}
