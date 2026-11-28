'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import ProfileForm from '@/components/ProfileForm';
import { useApp } from '@/lib/appContext';

const SKIP_KEY = 'anschool-profile-skip';

export default function ProfileGate() {
  const { profile, profileLoaded } = useApp();
  const pathname = usePathname();
  const [skipped, setSkipped] = useState(true);

  useEffect(() => {
    try {
      setSkipped(window.sessionStorage.getItem(SKIP_KEY) === '1');
    } catch {
      setSkipped(false);
    }
  }, []);

  if (!profileLoaded || profile || skipped) return null;
  if (pathname.startsWith('/perfil') || pathname.startsWith('/llamada')) return null;

  const skip = () => {
    try {
      window.sessionStorage.setItem(SKIP_KEY, '1');
    } catch {

    }
    setSkipped(true);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Crea tu perfil">
      <div className="card anim-fade-up max-h-[92dvh] w-full max-w-lg overflow-y-auto p-4 sm:p-6">
        <h2 className="text-xl font-black tracking-tight">
          ¡Te damos la bienvenida a <span style={{ color: 'var(--accent)' }}>Anschool</span>!
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Cuéntanos quién eres y qué nivel estudias. Así adaptamos el tutor, los ejercicios y los desafíos a ti.
        </p>
        <ProfileForm submitLabel="Empezar a aprender" />
        <button type="button" className="btn btn-ghost mt-2 w-full !min-h-10 text-xs" onClick={skip}>
          Ahora no, explorar primero
        </button>
      </div>
    </div>
  );
}
