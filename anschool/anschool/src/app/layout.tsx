import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import 'katex/dist/katex.min.css';
import '@/styles/globals.css';
import '@/styles/animations.css';
import { AppProvider } from '@/lib/appContext';
import AppShell from '@/components/AppShell';
import IntroSplash from '@/components/IntroSplash';

export const metadata: Metadata = {
  title: 'Anschool · IA que enseña a pensar',
  description:
    'PWA de matemáticas gamificada con tutor socrático Think-First: detecta el paso exacto donde se rompe tu lógica y te guía sin regalarte la respuesta.',
  applicationName: 'Anschool',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }
    ],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }]
  },
  appleWebApp: { capable: true, title: 'Anschool', statusBarStyle: 'black-translucent' }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0A0A0C'
};

const THEME_SCRIPT = `(function(){try{if(sessionStorage.getItem('anschool-intro-seen')==='1'){document.documentElement.setAttribute('data-intro','seen')}}catch(e){}try{var t=localStorage.getItem('anschool-theme');if(t==='pro-tech'||t==='pastel-study'||t==='libreta-clasica'){document.documentElement.setAttribute('data-theme',t)}else{document.documentElement.setAttribute('data-theme','pro-tech')}}catch(e){document.documentElement.setAttribute('data-theme','pro-tech')}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" data-theme="pro-tech" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <IntroSplash />
        <AppProvider>
          <AppShell>{children}</AppShell>
        </AppProvider>
      </body>
    </html>
  );
}
