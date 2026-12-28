import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/archivo/wdth.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Lahore Ledger: smog, roads and promises kept',
  description: "Lahore's air today, and what the city was promised against what opened. Every project links to its source.",
};
export const viewport: Viewport = { themeColor: '#dfe6e8' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
