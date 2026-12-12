import type { Metadata, Viewport } from 'next';
import { Noto_Sans, Noto_Sans_Bengali, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from 'next/font/google';
import { Providers } from '@/components/providers';
import { DISPLAY_SCRIPT, THEME_COLOR } from '@/lib/display';
import { LOCALE_SCRIPT } from '@/lib/i18n';
import './globals.css';

const latin = Noto_Sans({ subsets: ['latin'], variable: '--font-latin', display: 'swap' });
const bengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bengali', display: 'swap' });
const devanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-devanagari', display: 'swap', preload: false });
const devanagariSerif = Noto_Serif_Devanagari({ subsets: ['devanagari'], variable: '--font-devanagari-serif', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: { default: 'উপাসনা · Upasona', template: '%s · উপাসনা' },
  description: 'প্রতিদিনের সাধনা, যত্নে রাখা। Daily upasona, pranayam, Gita, Sanskrit and panjika.',
  applicationName: 'Upasona',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  appleWebApp: { capable: true, title: 'উপাসনা', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_COLOR.dark },
  ],
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // lang, data-theme and data-text are corrected before paint by the inline scripts (saved choices).
    <html lang="bn" data-theme="light" suppressHydrationWarning className={`${latin.variable} ${bengali.variable} ${devanagari.variable} ${devanagariSerif.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${LOCALE_SCRIPT};${DISPLAY_SCRIPT}` }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
