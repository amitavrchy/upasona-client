import type { IconName } from '@/components/icons';
import type { MessageKey } from '@/lib/i18n';

export type Feature = { href: string; label: MessageKey; icon: IconName; signIn?: boolean };
export type Hub = { key: 'practice' | 'learn' | 'listen' | 'sangathan' | 'more'; href: string; label: MessageKey; subtitle: MessageKey; icon: IconName; sections: { title?: MessageKey; items: Feature[] }[] };

/** Feature routes grouped under the hubs of the main menu. */
export const HUBS: Hub[] = [
  {
    key: 'practice',
    href: '/practice',
    label: 'nav.practice',
    subtitle: 'practice.subtitle',
    icon: 'practice',
    sections: [
      {
        items: [
          { href: '/upasona', label: 'upasona.title', icon: 'practice' },
          { href: '/pranayam', label: 'pranayam.title', icon: 'breath' },
          { href: '/ashtanga', label: 'ashtanga.title', icon: 'limbs', signIn: true },
          { href: '/daily', label: 'daily.title', icon: 'mantra' },
          { href: '/daily?slot=night', label: 'daily.night', icon: 'mantra' },
          { href: '/tracker', label: 'tracker.title', icon: 'today', signIn: true },
          { href: '/sandhya', label: 'sandhya.title', icon: 'today' },
          { href: '/nityakarma', label: 'nityakarma.title', icon: 'scripture' },
        ],
      },
    ],
  },
  {
    key: 'learn',
    href: '/learn',
    label: 'nav.learn',
    subtitle: 'learn.subtitle',
    icon: 'learn',
    sections: [
      {
        items: [
          { href: '/scripture', label: 'scripture.title', icon: 'scripture' },
          { href: '/sanskrit', label: 'sanskrit.title', icon: 'sanskrit' },
          { href: '/hindi', label: 'hindi.title', icon: 'sanskrit' },
          { href: '/library', label: 'library.title', icon: 'library' },
          { href: '/chat', label: 'chat.title', icon: 'chat' },
          { href: '/quiz', label: 'quiz.title', icon: 'quiz' },
        ],
      },
    ],
  },
  {
    key: 'listen',
    href: '/listen',
    label: 'nav.listen',
    subtitle: 'listen.subtitle',
    icon: 'listen',
    sections: [
      {
        items: [
          { href: '/audio', label: 'audio.title', icon: 'audio' },
          { href: '/videos', label: 'videos.title', icon: 'video' },
          { href: '/videos?category=sadhay_class', label: 'videos.cat.sadhay_class', icon: 'video' },
        ],
      },
    ],
  },
  {
    key: 'sangathan',
    href: '/sangathan',
    label: 'nav.sangathan',
    subtitle: 'sangathan.subtitle',
    icon: 'sangathan',
    sections: [
      {
        title: 'sangathan.manage',
        items: [
          { href: '/membership', label: 'member.title', icon: 'member', signIn: true },
          { href: '/events', label: 'events.title', icon: 'events' },
          { href: '/donate', label: 'donate.title', icon: 'donate' },
          { href: '/forum', label: 'forum.title', icon: 'forum' },
          { href: '/about', label: 'about.title', icon: 'sangathan' },
        ],
      },
    ],
  },
  {
    key: 'more',
    href: '/more',
    label: 'nav.more',
    subtitle: 'more.subtitle',
    icon: 'more',
    sections: [
      { title: 'more.tools', items: [{ href: '/listen', label: 'nav.listen', icon: 'listen' }, { href: '/panjika', label: 'panjika.title', icon: 'calendar' }, { href: '/premium', label: 'premium.title', icon: 'premium' }] },
      {
        title: 'more.family',
        items: [
          { href: '/names', label: 'names.title', icon: 'names' },
          { href: '/kids', label: 'kids.title', icon: 'kids' },
        ],
      },
      {
        title: 'more.community',
        items: [
          { href: '/temples', label: 'temples.title', icon: 'temple' },
          { href: '/pandits', label: 'pandits.title', icon: 'pandit' },
        ],
      },
      { title: 'more.settings', items: [{ href: '/profile', label: 'profile.title', icon: 'settings' }] },
    ],
  },
];

export type NavItem = { key: string; href: string; label: MessageKey; icon: IconName };

export const PRIMARY_NAV: NavItem[] = [{ key: 'today', href: '/', label: 'nav.today', icon: 'today' }, ...HUBS.map((h) => ({ key: h.key, href: h.href, label: h.label, icon: h.icon }))];
/** Phones: the bottom bar holds five, so Listen is reached from More (and the menu) there. */
export const BOTTOM_NAV: NavItem[] = PRIMARY_NAV.filter((n) => n.key !== 'listen');
export const ACCOUNT_NAV: NavItem[] = [
  { key: 'inbox', href: '/inbox', label: 'nav.inbox', icon: 'inbox' },
  { key: 'profile', href: '/profile', label: 'nav.profile', icon: 'profile' },
];

/** The bottom-bar item to light up: Listen pages belong to More there. */
export const bottomKey = (current: string | null) => (current === 'listen' ? 'more' : current);

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Which primary/account nav item a path belongs to (feature pages light up their hub). */
export function activeNav(pathname: string): string | null {
  if (pathname === '/') return 'today';
  // Staff tools are reached from the Songothon page.
  if (under(pathname, '/manage')) return 'sangathan';
  for (const n of ACCOUNT_NAV) if (under(pathname, n.href)) return n.key;
  for (const h of HUBS) {
    if (under(pathname, h.href)) return h.key;
    for (const s of h.sections) for (const f of s.items) if (f.href !== '/profile' && under(pathname, f.href)) return h.key;
  }
  return null;
}
