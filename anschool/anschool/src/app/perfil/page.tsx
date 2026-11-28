'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Flame, Sparkles, Trophy, UserRound } from 'lucide-react';
import ProfileForm from '@/components/ProfileForm';
import { LEVEL_META } from '@/components/LevelSelector';
import { useApp } from '@/lib/appContext';

export default function ProfilePage() {
  const router = useRouter();
  const { profile, level, progress, streak, memory, resetProgress, notify } = useApp();
  const meta = LEVEL_META[level];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="card anim-fade-up p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span
            className="flex h-16 w-16 items-center justify-center rounded-3xl text-4xl"
            style={{ backgroundColor: 'color-mix(in srgb, var(--accent) 18%, transparent)', boxShadow: 'var(--glow)' }}
            aria-hidden="true"
          >
            {profile?.avatar ?? <UserRound size={30} />}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-black tracking-tight">{profile?.name || 'Mi perfil'}</h1>
            <p className="text-sm text-muted">
              {meta.label}
              {profile?.grade ? ` · ${profile.grade}` : ''}
            </p>
          </div>
        </div>
        <div className="mb-5 grid grid-cols-3 gap-2 text-center">
          <Stat icon={<Sparkles size={16} aria-hidden="true" />} label="XP" value={progress.xp} />
          <Stat icon={<Flame size={16} aria-hidden="true" />} label="Racha" value={`${streak} d`} />
          <Stat icon={<Trophy size={16} aria-hidden="true" />} label="Resueltos" value={memory?.totalSolved ?? 0} />
        </div>
        <p className="mb-4 rounded-xl border border-line bg-card-2 px-3 py-2 text-xs text-muted">
          Tu nivel se registra aquí, una sola vez. El tutor, los ejercicios, los cuadernos, la pizarra, la videollamada
          y los desafíos se adaptan a él automáticamente. Puedes cambiarlo cuando avances.
        </p>
        <ProfileForm onSaved={() => router.push('/')} submitLabel={profile ? 'Guardar cambios' : 'Crear mi perfil'} />
      </section>

      <section className="card p-4">
        <h2 className="mb-2 text-sm font-extrabold">Datos en este dispositivo</h2>
        <p className="mb-3 text-xs text-muted">
          Todo se guarda localmente en tu navegador (funciona sin internet). Puedes reiniciar tu progreso, XP y cuadernos.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-danger !min-h-10"
            onClick={async () => {
              if (!window.confirm('¿Borrar XP, racha, cuadernos y ejercicios de este dispositivo?')) return;
              await resetProgress();
              notify('Progreso reiniciado');
            }}
          >
            Reiniciar progreso
          </button>
          <Link href="/" className="btn btn-ghost !min-h-10">
            Volver al inicio
          </Link>
        </div>
      </section>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="card-flat p-3">
      <div className="mb-0.5 flex items-center justify-center gap-1 text-[0.65rem] font-extrabold uppercase tracking-wide" style={{ color: 'var(--accent)' }}>
        {icon}
        {label}
      </div>
      <div className="text-lg font-black tabular-nums">{value}</div>
    </div>
  );
}
