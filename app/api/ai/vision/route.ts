import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { issuePhotoValidationToken } from "@/lib/photo-validation";

const AI_REQUEST_TIMEOUT_MS = 15000;
const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    isApar: { type: "BOOLEAN" },
    confidence: { type: "NUMBER" },
  },
  required: ["isApar", "confidence"],
  propertyOrdering: ["isApar", "confidence"],
};

const OPENAI_RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    isApar: { type: "boolean" },
    confidence: { type: "number" },
  },
  required: ["isApar", "confidence"],
};

const DETECTION_PROMPT = `Determine whether the main object in the image is a fire extinguisher (APAR). People, furniture, machines, boxes, rooms, vehicles, and other objects are not APAR. Return only JSON with isApar (boolean) and confidence (number from 0 to 1).`;

function parseModelJson(text: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(text.trim());
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Respons AI tidak valid");
  }
  return parsed as Record<string, unknown>;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = AI_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function requestAiResult(
  mimeType: string,
  rawBase64: string,
): Promise<{ isApar: boolean; confidence: number }> {
  const geminiKey =
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_AI_API_KEY ||
    process.env.AI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (geminiKey) {
    // Primary is gemini-3.5-flash-lite (~1-1.6s), fallback to gemini-flash-lite-latest and gemini-3.1-flash-lite
    const candidateModels = process.env.GEMINI_MODEL
      ? [process.env.GEMINI_MODEL]
      : ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.1-flash-lite"];

    let lastError: Error | null = null;
    for (const modelName of candidateModels) {
      try {
        const response = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    { text: DETECTION_PROMPT },
                    { inline_data: { mime_type: mimeType, data: rawBase64 } },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0,
                maxOutputTokens: 64,
                responseMimeType: "application/json",
                responseSchema: GEMINI_RESPONSE_SCHEMA,
              },
            }),
          },
          8000,
        );

        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(
            `Gemini (${modelName}) gagal: HTTP ${response.status} ${data?.error?.message || response.statusText}`,
          );
        }

        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (typeof text === "string" && text.trim()) {
          const result = parseModelJson(text);
          if (typeof result.isApar === "boolean") {
            return {
              isApar: result.isApar,
              confidence: confidenceValue(result.confidence),
            };
          }
        }
        throw new Error(
          `Gemini (${modelName}) tidak mengembalikan format hasil deteksi APAR.`,
        );
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        console.warn(`[VisionAPI] Model ${modelName} kendala:`, lastError.message);
      }
    }

    if (!openaiKey && lastError) {
      throw lastError;
    }
  }

  if (openaiKey) {
    const response = await fetchWithTimeout(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: DETECTION_PROMPT },
            {
              role: "user",
              content: [
                { type: "text", text: "Analyze the attached image." },
                {
                  type: "image_url",
                  image_url: { url: `data:${mimeType};base64,${rawBase64}` },
                },
              ],
            },
          ],
          response_format: {
            type: "json_schema",
            json_schema: {
              name: "apar_inspection",
              strict: true,
              schema: OPENAI_RESPONSE_SCHEMA,
            },
          },
          temperature: 0,
          max_completion_tokens: 64,
        }),
      },
    );
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(
        `OpenAI gagal: HTTP ${response.status} ${data?.error?.message || response.statusText}`,
      );
    }
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text === "string" && text.trim()) {
      const result = parseModelJson(text);
      if (typeof result.isApar === "boolean") {
        return {
          isApar: result.isApar,
          confidence: confidenceValue(result.confidence),
        };
      }
    }
    throw new Error("OpenAI tidak mengembalikan hasil deteksi APAR.");
  }

  throw new Error("Layanan AI belum dikonfigurasi.");
}

function confidenceValue(value: unknown): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(1, Math.max(0, numeric > 1 ? numeric / 100 : numeric));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const sourceImage = typeof body.image === "string" ? body.image : undefined;
    const analysisImage =
      typeof body.analysisImage === "string" ? body.analysisImage : sourceImage;
    if (!sourceImage || !analysisImage) {
      return NextResponse.json(
        { success: false, error: "Foto wajib disertakan untuk dianalisis." },
        { status: 400 },
      );
    }

    let mimeType = "image/jpeg";
    let rawBase64 = analysisImage;
    if (analysisImage.startsWith("data:")) {
      const match = analysisImage.match(
        /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/,
      );
      if (!match) {
        return NextResponse.json(
          { success: false, error: "Format foto tidak valid." },
          { status: 400 },
        );
      }
      mimeType = match[1];
      rawBase64 = match[2];
    }

    const analysis = await requestAiResult(mimeType, rawBase64);
    if (!analysis.isApar) {
      return NextResponse.json({
        success: true,
        data: {
          isApar: false,
          confidence: analysis.confidence,
          validationStatus: "rejected",
          message:
            "Foto tidak terdeteksi sebagai APAR. Sistem ini hanya dapat digunakan untuk inspeksi APAR. Silakan ambil foto APAR.",
        },
      });
    }

    const validationToken = issuePhotoValidationToken(
      sourceImage,
      analysis.confidence,
    );
    return NextResponse.json({
      success: true,
      data: {
        isApar: true,
        confidence: analysis.confidence,
        validationStatus: "accepted",
        validationToken,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Analisis foto gagal. Silakan coba lagi.",
      },
      { status: 502 },
    );
  }
}
