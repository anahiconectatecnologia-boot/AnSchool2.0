'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, X, XCircle } from 'lucide-react';
import type { ProviderKeyName, ProviderStatus } from '@/types/api';
import {
  fetchProviderStatus,
  getStoredKeys,
  saveStoredKeys,
  testProviderKey,
  type StoredKeys
} from '@/lib/aiAdapter';
import { useApp } from '@/lib/appContext';

export const PROVIDER_LABEL: Record<ProviderKeyName | 'offline-fallback', string> = {
  'google-ai-studio': 'Gemini',
  groq: 'Groq',
  'nvidia-nim': 'NVIDIA NIM',
  openrouter: 'OpenRouter',
  'offline-fallback': 'Offline'
};

const PROVIDERS: Array<{ id: ProviderKeyName; title: string; hint: string; url: string }> = [
  {
    id: 'google-ai-studio',
    title: 'Google AI Studio (Gemini)',
    hint: 'aistudio.google.com/apikey',
    url: 'https://aistudio.google.com/apikey'
  },
  { id: 'groq', title: 'Groq', hint: 'console.groq.com/keys', url: 'https://console.groq.com/keys' },
  {
    id: 'nvidia-nim',
    title: 'NVIDIA NIM',
    hint: 'build.nvidia.com',
    url: 'https://build.nvidia.com/settings/api-keys'
  },
  { id: 'openrouter', title: 'OpenRouter', hint: 'openrouter.ai/keys', url: 'https://openrouter.ai/keys' }
];

type TestState = { status: 'idle' | 'testing' | 'ok' | 'fail'; text?: string };

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
}

export default function ApiKeyModal({ open, onClose }: ApiKeyModalProps) {
  const { notify, bumpKeys } = useApp();
  const [keys, setKeys] = useState<StoredKeys>({});
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [tests, setTests] = useState<Record<string, TestState>>({});
  const [status, setStatus] = useState<ProviderStatus[]>([]);

  const refreshStatus = useCallback(async () => {
    setStatus(await fetchProviderStatus());
  }, []);

  useEffect(() => {
    if (!open) return;
    setKeys(getStoredKeys());
    setTests({});
    void refreshStatus();
  }, [open, refreshStatus]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const runTest = async (id: ProviderKeyName) => {
    setTests((t) => ({ ...t, [id]: { status: 'testing' } }));
    const result = await testProviderKey(id, keys[id] ?? '');
    setTests((t) => ({
      ...t,
      [id]: result.ok
        ? { status: 'ok', text: `Funciona · ${result.ms} ms` }
        : { status: 'fail', text: result.reason ?? 'Falló' }
    }));
    void refreshStatus();
  };

  const save = () => {
    saveStoredKeys(keys);
    bumpKeys();
    notify('Llaves guardadas en este navegador');
    onClose();
  };

  const clearAll = () => {
    setKeys({});
    saveStoredKeys({});
    bumpKeys();
    notify('Llaves del navegador eliminadas');
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Configurar llaves de API"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card anim-fade-up max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-b-none p-4 sm:rounded-b-[1.25rem] sm:p-6">
        <div className="mb-1 flex items-center gap-2">
          <KeyRound size={20} aria-hidden="true" style={{ color: 'var(--accent)' }} />
          <h2 className="text-lg font-extrabold">Motores de IA gratuitos</h2>
          <button type="button" className="btn btn-ghost ml-auto !min-h-9 !w-9 !px-0" onClick={onClose} aria-label="Cerrar">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="mb-4 text-sm text-muted">
          Las llaves se guardan solo en este navegador y viajan únicamente a tu propio servidor local. También se leen de{' '}
          <code className="font-mono">.env.local</code>. Los proveedores sin llave se omiten en la rotación.
        </p>

        <div className="space-y-3">
          {PROVIDERS.map((p) => {
            const st = status.find((s) => s.provider === p.id);
            const test = tests[p.id] ?? { status: 'idle' as const };
            const show = visible[p.id] ?? false;
            return (
              <div key={p.id} className="card-flat p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold">{p.title}</span>
                  {st?.configuredEnv && <span className="chip !py-0.5">.env.local ✓</span>}
                  {st && st.cooldownSeconds > 0 && (
                    <span className="chip !py-0.5" style={{ color: 'var(--warn)' }}>
                      cooldown {st.cooldownSeconds}s
                    </span>
                  )}
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto text-xs font-bold underline"
                    style={{ color: 'var(--accent)' }}
                  >
                    {p.hint}
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    className="input font-mono text-sm"
                    type={show ? 'text' : 'password'}
                    placeholder="Pega tu API key (opcional)"
                    autoComplete="off"
                    spellCheck={false}
                    value={keys[p.id] ?? ''}
                    onChange={(e) => setKeys((k) => ({ ...k, [p.id]: e.target.value }))}
                    aria-label={`API key de ${p.title}`}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost !min-h-10 !w-10 shrink-0 !px-0"
                    onClick={() => setVisible((v) => ({ ...v, [p.id]: !show }))}
                    aria-label={show ? 'Ocultar llave' : 'Mostrar llave'}
                  >
                    {show ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost shrink-0"
                    onClick={() => runTest(p.id)}
                    disabled={test.status === 'testing'}
                  >
                    {test.status === 'testing' ? (
                      <Loader2 size={16} aria-hidden="true" className="anim-spin" />
                    ) : (
                      'Probar'
                    )}
                  </button>
                </div>
                {test.status === 'ok' && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    <CheckCircle2 size={14} aria-hidden="true" /> {test.text}
                  </p>
                )}
                {test.status === 'fail' && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--danger)' }}>
                    <XCircle size={14} aria-hidden="true" /> {test.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={clearAll}>
            Borrar llaves
          </button>
          <button type="button" className="btn btn-primary" onClick={save}>
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
}
