'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { activeNav, ACCOUNT_NAV, PRIMARY_NAV, type NavItem } from '@/lib/nav';
import { Icon } from './icons';
import { useT } from './locale-provider';
import { ThemeToggle } from './theme-toggle';

function NavLink({ item, current, badge }: { item: NavItem; current: string | null; badge?: number }) {
  const t = useT();
  return (
    <Link href={item.href} className="nav-link" aria-current={current === item.key ? 'page' : undefined}>
      <span className="nav-icon">
        <Icon name={item.icon} />
      </span>
      <span>{t(item.label)}</span>
      {badge ? (
        <span className="nav-badge" aria-label={String(badge)}>
          {badge > 9 ? '9+' : badge}
        </span>
      ) : null}
    </Link>
  );
}

function Brand() {
  const t = useT();
  return (
    <Link href="/" className="brand">
      <span className="brand-mark" aria-hidden="true">
        ॐ
      </span>
      {t('app.name')}
    </Link>
  );
}

/**
 * Mobile: top bar + bottom bar with the five main destinations; inbox and profile sit in the
 * top bar. From 900px: a side rail with everything.
 */
export function AppShell({ children, banner, unread = 0 }: { children: ReactNode; banner?: ReactNode; unread?: number }) {
  const t = useT();
  const pathname = usePathname();
  const current = activeNav(pathname);
  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        {t('common.skipToContent')}
      </a>
      <nav className="side-nav" aria-label={t('app.name')}>
        <Brand />
        {PRIMARY_NAV.map((n) => (
          <NavLink key={n.key} item={n} current={current} />
        ))}
        <div style={{ height: 12 }} />
        {ACCOUNT_NAV.map((n) => (
          <NavLink key={n.key} item={n} current={current} badge={n.key === 'inbox' ? unread : undefined} />
        ))}
      </nav>
      <div className="main-col">
        <header className="topbar">
          <Brand />
          <div className="topbar-actions">
            <ThemeToggle />
            {ACCOUNT_NAV.map((n) => (
              <Link
                key={n.key}
                href={n.href}
                className="icon-btn hide-wide"
                aria-label={n.key === 'inbox' && unread ? `${t(n.label)} (${unread})` : t(n.label)}
                aria-current={current === n.key ? 'page' : undefined}
                style={{ position: 'relative' }}
              >
                <Icon name={n.icon} />
                {n.key === 'inbox' && unread ? <span className="dot" aria-hidden="true" /> : null}
              </Link>
            ))}
          </div>
        </header>
        {banner}
        <main id="main" tabIndex={-1} style={{ flex: 1, outline: 'none' }}>
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label={t('app.name')}>
        {PRIMARY_NAV.map((n) => (
          <NavLink key={n.key} item={n} current={current} />
        ))}
      </nav>
    </div>
  );
}
