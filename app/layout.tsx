import type { Metadata, Viewport } from 'next';
import { Dela_Gothic_One, Shippori_Mincho_B1, Zen_Kaku_Gothic_New } from 'next/font/google';
import './globals.css';

const display = Dela_Gothic_One({ weight: '400', variable: '--font-display', display: 'swap', preload: false });
const body = Zen_Kaku_Gothic_New({ weight: ['400', '700'], variable: '--font-body', display: 'swap', preload: false });
const stamp = Shippori_Mincho_B1({ weight: '800', variable: '--font-stamp', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: 'TODOリスト',
  description: '期限と優先度つきのシンプルなTODOリスト',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className={`${display.variable} ${body.variable} ${stamp.variable}`}>
      <body>{children}</body>
    </html>
  );
}
