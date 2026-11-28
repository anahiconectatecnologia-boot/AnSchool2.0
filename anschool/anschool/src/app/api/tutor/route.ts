import { NextResponse } from 'next/server';
import { getProviderStatus, routeGenerate, routeTutor, testProviderKey } from '@/lib/providerRouter';
import type { ProviderKeyName, TutorRequestBody } from '@/types/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 40;

const LEVELS = ['primaria', 'secundaria', 'preparatoria', 'universidad'];
const PROVIDERS: ProviderKeyName[] = ['google-ai-studio', 'groq', 'nvidia-nim', 'openrouter'];

export async function GET() {
  return NextResponse.json({ providers: getProviderStatus() });
}

export async function POST(request: Request) {
  let body: TutorRequestBody;
  try {
    body = (await request.json()) as TutorRequestBody;
  } catch {
    return NextResponse.json({ ok: false, attempts: [], configured: [], error: 'JSON inválido' }, { status: 400 });
  }

  if (body.action === 'test') {
    const name = body.testProvider;
    if (!name || !PROVIDERS.includes(name)) {
      return NextResponse.json({ ok: false, ms: 0, reason: 'proveedor inválido' }, { status: 400 });
    }
    const result = await testProviderKey(name, body.userKeys?.[name]);
    return NextResponse.json(result);
  }

  if (body.action === 'generate') {
    const req = body.generate;
    if (!req || typeof req.tema !== 'string') {
      return NextResponse.json({ ok: false, attempts: [], configured: [], error: 'solicitud inválida' }, { status: 400 });
    }
    body.nivel = LEVELS.includes(req.nivel) ? req.nivel : 'secundaria';
    body.generate = { ...req, nivel: body.nivel, base: String(req.base ?? '').slice(0, 2500), tema: req.tema.slice(0, 120) };
    if (body.imageDataUrl && !body.imageDataUrl.startsWith('data:image/')) body.imageDataUrl = null;
    return NextResponse.json(await routeGenerate(body));
  }

  if (!LEVELS.includes(body.nivel)) {
    body.nivel = 'secundaria';
  }
  if (![1, 2, 3].includes(body.hintLevel)) {
    body.hintLevel = 1;
  }
  body.userText = typeof body.userText === 'string' ? body.userText.slice(0, 4000) : '';
  body.history = Array.isArray(body.history) ? body.history : [];
  if (body.mode !== 'pizarra' && body.mode !== 'llamada') body.mode = 'chat';
  body.exerciseContext = typeof body.exerciseContext === 'string' ? body.exerciseContext.slice(0, 900) : null;
  body.memoryContext = typeof body.memoryContext === 'string' ? body.memoryContext.slice(0, 900) : null;
  if (body.imageDataUrl && !body.imageDataUrl.startsWith('data:image/')) {
    body.imageDataUrl = null;
  }

  const result = await routeTutor(body);
  return NextResponse.json(result);
}
