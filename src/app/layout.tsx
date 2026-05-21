import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Zabírání bodů',
  description: 'Nástroj pro venkovní hru se zabíráním bodů přes QR kódy',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body>{children}</body>
    </html>
  );
}
