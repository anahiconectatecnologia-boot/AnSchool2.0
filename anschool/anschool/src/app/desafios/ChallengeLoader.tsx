'use client';

import dynamic from 'next/dynamic';
import type { ChallengeView } from '@/modules/challenge-zone/ChallengeApp';

const ChallengeApp = dynamic(() => import('@/modules/challenge-zone/ChallengeApp'), {
  ssr: false,
  loading: () => <p className="text-sm text-muted">Cargando desafíos…</p>
});

export default function ChallengeLoader({ view }: { view: ChallengeView }) {
  return <ChallengeApp view={view} />;
}
