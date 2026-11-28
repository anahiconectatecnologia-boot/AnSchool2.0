import { NextResponse } from 'next/server';
import type { TtsRequestBody, TtsResult } from '@/types/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const TTS_MODELS = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'];
const VOICES = { female: 'Kore', male: 'Charon' } as const;

function ttsModels(): string[] {
  const raw = (process.env.GEMINI_TTS_MODELS ?? '').trim();
  if (!raw) return TTS_MODELS;
  const list = raw.split(',').map((m) => m.trim()).filter(Boolean);
  return list.length > 0 ? list : TTS_MODELS;
}

export async function POST(request: Request) {
  let body: TtsRequestBody;
  try {
    body = (await request.json()) as TtsRequestBody;
  } catch {
    return NextResponse.json<TtsResult>({ ok: false, error: 'JSON inválido' }, { status: 400 });
  }
  const text = typeof body.text === 'string' ? body.text.trim().slice(0, 700) : '';
  if (!text) return NextResponse.json<TtsResult>({ ok: false, error: 'texto vacío' }, { status: 400 });
  const key = (body.userKey ?? '').trim() || (process.env.GEMINI_API_KEY ?? '').trim();
  if (!key) return NextResponse.json<TtsResult>({ ok: false, error: 'sin API key de Gemini' });
  const voiceName = body.voice === 'male' ? VOICES.male : VOICES.female;
  let lastError = 'sin respuesta';

  for (const model of ttsModels()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `Di esto en español de México, con tono cálido, claro y motivador, como un tutor amable: ${text}`
                }
              ]
            }
          ],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } }
          }
        }),
        signal: controller.signal,
        cache: 'no-store'
      });
      if (!res.ok) {
        lastError = `${model}: HTTP ${res.status}`;
        continue;
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
      };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      const audio = part?.inlineData?.data;
      if (!audio) {
        lastError = `${model}: sin audio`;
        continue;
      }
      const rateMatch = /rate=(\d+)/.exec(part?.inlineData?.mimeType ?? '');
      return NextResponse.json<TtsResult>({
        ok: true,
        audio,
        sampleRate: rateMatch ? parseInt(rateMatch[1], 10) : 24000,
        model
      });
    } catch (err) {
      lastError = `${model}: ${err instanceof Error && err.name === 'AbortError' ? 'timeout' : 'error de red'}`;
    } finally {
      clearTimeout(timer);
    }
  }
  return NextResponse.json<TtsResult>({ ok: false, error: lastError });
}
