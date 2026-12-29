import type { Metadata, Viewport } from 'next';
import { Noto_Sans, Noto_Sans_Bengali, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from 'next/font/google';
import { Providers } from '@/components/providers';
import { BRAND, ORG, PRODUCT } from '@/lib/brand';
import { DISPLAY_SCRIPT, THEME_COLOR } from '@/lib/display';
import { LOCALE_SCRIPT } from '@/lib/i18n';
import './globals.css';

const latin = Noto_Sans({ subsets: ['latin'], variable: '--font-latin', display: 'swap' });
const bengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bengali', display: 'swap' });
const devanagari = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-devanagari', display: 'swap', preload: false });
const devanagariSerif = Noto_Serif_Devanagari({ subsets: ['devanagari'], variable: '--font-devanagari-serif', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3002'),
  title: { default: BRAND.title, template: `%s · ${PRODUCT}` },
  description: BRAND.description,
  applicationName: PRODUCT,
  creator: ORG.en,
  publisher: ORG.en,
  // favicon.ico, icon.svg and apple-icon.png in app/ are picked up by file convention.
  appleWebApp: { capable: true, title: PRODUCT, statusBarStyle: 'default' },
  openGraph: {
    type: 'website',
    siteName: PRODUCT,
    title: BRAND.title,
    description: BRAND.description,
    locale: 'bn_BD',
    alternateLocale: ['en_US', 'hi_IN'],
    images: [{ url: '/icons/icon-512.png', width: 512, height: 512, alt: PRODUCT }],
  },
  twitter: { card: 'summary', title: BRAND.title, description: BRAND.description, images: ['/icons/icon-512.png'] },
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
