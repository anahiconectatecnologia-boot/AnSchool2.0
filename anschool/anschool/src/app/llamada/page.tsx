'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import VideoCall from '@/components/VideoCall';

function CallRoute() {
  const params = useSearchParams();
  return <VideoCall exerciseId={params.get('ex')} />;
}

export default function LlamadaPage() {
  return (
    <Suspense fallback={<div className="call-stage fixed inset-0 z-[60]" />}>
      <CallRoute />
    </Suspense>
  );
}
