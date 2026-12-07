import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Éther Companion | Capivara Tech',
  description: 'Assistente de mesa independente para partidas físicas de Éther TCG.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Éther Companion', statusBarStyle: 'black' },
  icons: { apple: '/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#111015' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>;
}
