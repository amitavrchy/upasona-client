import type { MetadataRoute } from 'next';
import { THEME_COLOR } from '@/lib/display';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'উপাসনা · Upasona',
    short_name: 'উপাসনা',
    description: 'প্রতিদিনের সাধনা, যত্নে রাখা। Daily upasona, pranayam, Gita, Sanskrit and panjika.',
    lang: 'bn',
    dir: 'ltr',
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: THEME_COLOR.light,
    theme_color: '#a3480b',
    categories: ['lifestyle', 'education', 'books'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'আজ · Today', url: '/?source=shortcut', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'উপাসনা · Upasona', url: '/upasona?source=shortcut', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'পঞ্জিকা · Panjika', url: '/panjika?source=shortcut', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
