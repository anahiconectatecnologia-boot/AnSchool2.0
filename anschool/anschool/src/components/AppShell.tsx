'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookMarked, Download, GraduationCap, Home, KeyRound, PenTool, ScanLine, Swords, Video } from 'lucide-react';
import { useApp } from '@/lib/appContext';
import ApiKeyModal from '@/components/ApiKeyModal';
import DemoModeBar, { DemoModeButton } from '@/components/DemoModeBar';
import ProfileGate from '@/components/ProfileGate';
import StreakAndXPBar from '@/components/StreakAndXPBar';
import ThemeSwitcher from '@/components/ThemeSwitcher';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { toast, notify, profile } = useApp();
  const [demoOpen, setDemoOpen] = useState(false);
  const [keysOpen, setKeysOpen] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      notify('Anschool instalada');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [notify]);

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    await installEvent.userChoice;
    setInstallEvent(null);
  };

  const navLink = (href: string, label: string, Icon: typeof Home, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-bold transition-colors ${
        active ? 'bg-card-2 text-accent' : 'text-muted hover:text-ink'
      }`}
    >
      <Icon size={17} aria-hidden="true" />
      <span className="hidden md:inline">{label}</span>
    </Link>
  );

  return (
    <>
      <header className="safe-top sticky top-0 z-40 border-b border-line bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-4">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Anschool, inicio">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              <GraduationCap size={20} aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-black tracking-tight">Anschool</span>
              <span className="hidden text-[0.65rem] font-bold uppercase tracking-widest text-muted sm:block">
                by A.N.A.H.I.
              </span>
            </span>
          </Link>

          <nav className="flex items-center gap-1" aria-label="Principal">
            {navLink('/', 'Inicio', Home, pathname === '/')}
            {navLink('/scanner', 'Escáner', ScanLine, pathname.startsWith('/scanner'))}
            {navLink('/cuaderno', 'Cuadernos', BookMarked, pathname.startsWith('/cuaderno'))}
            {navLink('/pizarra', 'Pizarra', PenTool, pathname.startsWith('/pizarra'))}
            {navLink('/llamada', 'Llamada', Video, pathname.startsWith('/llamada'))}
            {navLink('/desafios', 'Desafíos', Swords, pathname.startsWith('/desafios'))}
          </nav>

          <div className="order-last w-full min-w-0 sm:order-none sm:w-auto sm:flex-1">
            <StreakAndXPBar />
          </div>

          <div className="ml-auto flex items-center gap-2 sm:ml-0">
            <DemoModeButton open={demoOpen} onToggle={() => setDemoOpen((v) => !v)} />
            <ThemeSwitcher />
            <Link
              href="/perfil"
              className="btn btn-ghost !min-h-9 !w-9 !px-0 text-lg"
              aria-label="Mi perfil"
              title="Mi perfil"
            >
              <span aria-hidden="true">{profile?.avatar ?? '👤'}</span>
            </Link>
            <button
              type="button"
              className="btn btn-ghost !min-h-9 !w-9 !px-0"
              onClick={() => setKeysOpen(true)}
              aria-label="Configurar llaves de API"
              title="Llaves de API"
            >
              <KeyRound size={17} aria-hidden="true" />
            </button>
            {installEvent && (
              <button type="button" className="btn btn-ghost !min-h-9 !px-2.5" onClick={install} title="Instalar la app">
                <Download size={16} aria-hidden="true" />
                <span className="hidden lg:inline">Instalar</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <DemoModeBar open={demoOpen} onToggle={() => setDemoOpen(false)} />

      <main className="mx-auto w-full max-w-6xl px-3 py-4 sm:px-4">{children}</main>

      <ApiKeyModal open={keysOpen} onClose={() => setKeysOpen(false)} />
      <ProfileGate />

      {toast && (
        <div
          role="status"
          className="anim-slide-down fixed bottom-4 left-1/2 z-[90] max-w-[92vw] -translate-x-1/2 rounded-2xl border border-line bg-card px-4 py-2.5 text-sm font-bold shadow-xl"
        >
          {toast}
        </div>
      )}
    </>
  );
}
