import { NextResponse } from 'next/server';
import { routeQuiz, type QuizKind, type QuizRequest } from '@/lib/providerRouter';
import type { EducationLevel } from '@/types/anschool';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 40;

const LEVELS: EducationLevel[] = ['primaria', 'secundaria', 'preparatoria', 'universidad'];
const KINDS: QuizKind[] = ['lightning', 'concepts', 'detective', 'patterns'];

export async function POST(request: Request) {
  let body: Partial<QuizRequest>;
  try {
    body = (await request.json()) as Partial<QuizRequest>;
  } catch {
    return NextResponse.json({ ok: false, attempts: [], configured: [], error: 'JSON inválido' }, { status: 400 });
  }
  const tema = typeof body.tema === 'string' ? body.tema.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
  if (tema.length < 2) {
    return NextResponse.json({ ok: false, attempts: [], configured: [], error: 'tema inválido' }, { status: 400 });
  }
  const nivel = LEVELS.includes(body.nivel as EducationLevel) ? (body.nivel as EducationLevel) : 'secundaria';
  const kind = KINDS.includes(body.kind as QuizKind) ? (body.kind as QuizKind) : 'lightning';
  const cantidad = Math.max(3, Math.min(10, Math.round(Number(body.cantidad) || 8)));
  const result = await routeQuiz({ tema, nivel, kind, cantidad, userKeys: body.userKeys });
  return NextResponse.json(result);
}
