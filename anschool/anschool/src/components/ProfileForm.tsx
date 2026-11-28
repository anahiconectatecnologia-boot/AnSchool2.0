'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import type { EducationLevel } from '@/types/anschool';
import { AVATARS_BY_GENDER, GENDER_LABEL, GRADES, type Gender, type StudentProfile } from '@/types/profile';
import { LEVEL_META, LEVEL_ORDER } from '@/components/LevelSelector';
import { useApp } from '@/lib/appContext';

interface ProfileFormProps {
  onSaved?: (profile: StudentProfile) => void;
  submitLabel?: string;
}

export default function ProfileForm({ onSaved, submitLabel = 'Guardar perfil' }: ProfileFormProps) {
  const { profile, level, saveProfile, notify } = useApp();
  const [name, setName] = useState(profile?.name ?? '');
  const [gender, setGender] = useState<Gender>(profile?.gender ?? 'neutro');
  const [avatar, setAvatar] = useState(profile?.avatar ?? AVATARS_BY_GENDER[profile?.gender ?? 'neutro'][0]);
  const [nivel, setNivel] = useState<EducationLevel>(profile?.level ?? level);
  const [grade, setGrade] = useState(profile?.grade ?? '');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: StudentProfile = {
      name: name.trim().slice(0, 24),
      gender,
      avatar,
      level: nivel,
      grade: GRADES[nivel].includes(grade) ? grade : '',
      createdAt: profile?.createdAt ?? Date.now()
    };
    saveProfile(next);
    notify(`¡Listo${next.name ? `, ${next.name}` : ''}! Tu nivel quedó en ${LEVEL_META[nivel].label}`);
    if (onSaved) onSaved(next);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label htmlFor="pf-name" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-muted">
          ¿Cómo te llamas? (opcional)
        </label>
        <input
          id="pf-name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={24}
          placeholder="Tu nombre o apodo"
          autoComplete="nickname"
        />
      </div>

      <fieldset>
        <legend className="mb-1 text-xs font-extrabold uppercase tracking-wide text-muted">Tu personaje</legend>
        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Personaje">
          {(['mujer', 'hombre', 'neutro'] as Gender[]).map((g) => (
            <button
              key={g}
              type="button"
              role="radio"
              aria-checked={gender === g}
              onClick={() => {
                setGender(g);
                if (!AVATARS_BY_GENDER[g].includes(avatar)) setAvatar(AVATARS_BY_GENDER[g][0]);
              }}
              className="rounded-xl border px-2 py-2 text-xs font-extrabold transition-colors"
              style={{
                borderColor: gender === g ? 'var(--accent)' : 'var(--line)',
                backgroundColor: gender === g ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'var(--card-2)'
              }}
            >
              {g === 'mujer' ? '👩 ' : g === 'hombre' ? '👨 ' : '🧑 '}
              {GENDER_LABEL[g]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-xs font-extrabold uppercase tracking-wide text-muted">Elige tu avatar</legend>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-12">
          {AVATARS_BY_GENDER[gender].map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setAvatar(a)}
              aria-pressed={avatar === a}
              aria-label={`Avatar ${a}`}
              className="flex h-11 items-center justify-center rounded-xl border text-2xl transition-transform hover:scale-105"
              style={{
                borderColor: avatar === a ? 'var(--accent)' : 'var(--line)',
                backgroundColor: avatar === a ? 'color-mix(in srgb, var(--accent) 18%, transparent)' : 'var(--card-2)'
              }}
            >
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-xs font-extrabold uppercase tracking-wide text-muted">¿Qué nivel estudias?</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Nivel educativo">
          {LEVEL_ORDER.map((id) => {
            const meta = LEVEL_META[id];
            const active = nivel === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setNivel(id);
                  setGrade('');
                }}
                className="flex items-start gap-3 rounded-2xl border p-3 text-left transition-colors"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--line)',
                  backgroundColor: active ? 'color-mix(in srgb, var(--accent) 14%, transparent)' : 'var(--card-2)'
                }}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{ backgroundColor: active ? 'var(--accent)' : 'var(--card)', color: active ? 'var(--accent-ink)' : 'var(--ink)' }}
                >
                  {active ? <Check size={18} aria-hidden="true" /> : <meta.Icon size={18} aria-hidden="true" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-extrabold">{meta.label}</span>
                  <span className="block text-xs text-muted">{meta.topics}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="pf-grade" className="mb-1 block text-xs font-extrabold uppercase tracking-wide text-muted">
          Grado o semestre (opcional)
        </label>
        <select id="pf-grade" className="input" value={grade} onChange={(e) => setGrade(e.target.value)}>
          <option value="">Prefiero no decirlo</option>
          {GRADES[nivel].map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>
      </div>

      <button type="submit" className="btn btn-primary w-full !min-h-12">
        {submitLabel}
      </button>
    </form>
  );
}
