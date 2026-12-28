import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource/noto-nastaliq-urdu/arabic-400.css';
import './globals.css';
import { Shell } from '@/components/Shell';

export const metadata: Metadata = {
  metadataBase: new URL('https://lahore-ledger.vercel.app'),
  title: { default: 'Lahore Ledger', template: '%s | Lahore Ledger' },
  description: "Lahore's air today, what is being built near you, the city in 3D, and a walk down MM Alam Road.",
  appleWebApp: { capable: true, title: 'Lahore', statusBarStyle: 'default' },
  openGraph: { images: ['/walk.jpg'] },
};
export const viewport: Viewport = {
  width: 'device-width', initialScale: 1, viewportFit: 'cover',
  themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#101412' }],
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Shell>{children}</Shell></body></html>;
}
