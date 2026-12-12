import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import { LOCALE_SCRIPT } from '@/lib/i18n';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'উপাসনা · Upasona', template: '%s · উপাসনা' },
  description: 'প্রতিদিনের সাধনা, যত্নে রাখা। Daily upasona, pranayam, Gita, Sanskrit and panjika.',
  applicationName: 'Upasona',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // lang is corrected before paint by the inline script (saved language choice).
    <html lang="bn" suppressHydrationWarning className="h-full antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
