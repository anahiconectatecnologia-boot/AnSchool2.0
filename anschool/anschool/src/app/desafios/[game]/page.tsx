import { notFound } from 'next/navigation';
import type { ChallengeView } from '@/modules/challenge-zone/ChallengeApp';
import ChallengeLoader from '../ChallengeLoader';

const VIEWS: ChallengeView[] = ['carrera', 'garaje', 'architect', 'lightning', 'detective', 'patterns', 'concepts'];

export function generateStaticParams() {
  return VIEWS.map((game) => ({ game }));
}

export const dynamicParams = false;

export default function ChallengeGamePage({ params }: { params: { game: string } }) {
  const view = VIEWS.find((v) => v === params.game);
  if (!view) notFound();
  return <ChallengeLoader view={view as ChallengeView} />;
}
