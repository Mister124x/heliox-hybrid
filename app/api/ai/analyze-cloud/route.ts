import { NextResponse } from "next/server";
import { generateOfflineAssessment } from "@/lib/firebase-ai";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const { systemPrompt, userPrompt, telemetry } = await req.json();

    const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
    const t = {
      kp: Number(telemetry?.kp ?? 2.0),
      speedKmS: Number(telemetry?.speedKmS ?? 380),
      bzNT: Number(telemetry?.bzNT ?? -1.5),
      xrayClass: String(telemetry?.xrayClass ?? "B2.0"),
      standoffRe: Number(telemetry?.standoffRe ?? 10.2),
      ramPressureNPa: Number(telemetry?.ramPressureNPa ?? 1.2),
    };

    if (apiKey) {
      for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
        try {
          const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          const response = await fetch(geminiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ parts: [{ text: userPrompt }] }],
              generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
            }),
            signal: AbortSignal.timeout(4800),
          });

          if (response.ok) {
            const data = await response.json();
            const candidateText = data.candidates?.[0]?.content?.parts?.[0]?.text;
            if (candidateText) {
              return NextResponse.json({
                analysis: candidateText,
                source: `Google Cloud ${model}`,
                modelUsed: model,
                isLiveModel: true,
                status: "success",
              });
            }
          } else {
            console.warn(`[CloudAI] ${model} HTTP ${response.status} — trying next/fallback.`);
          }
        } catch (err) {
          console.warn(`[CloudAI] ${model} request error:`, err);
        }
      }
    }

    // Live-telemetry-grounded resilient fallback (strictly uses current live solar parameters)
    const liveGroundedBrief =
      generateOfflineAssessment(t) +
      `\n\n> *Pipeline note: Live telemetry evaluated on HELIOX Cloud Gateway (Firebase AI Logic / Gemini API key requires console enablement for generative prose).*`;

    return NextResponse.json({
      analysis: liveGroundedBrief,
      source: "HELIOX Cloud Gateway (Telemetry-Grounded Fallback)",
      isLiveModel: false,
      status: "fallback",
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
