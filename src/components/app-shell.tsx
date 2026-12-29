'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Suspense, useRef, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react';
import Image from 'next/image';
import logo from '../../public/logo.svg';
import { activeNav, ACCOUNT_NAV, BOTTOM_NAV, bottomKey, HUBS, PRIMARY_NAV, type NavItem } from '@/lib/nav';
import { Icon } from './icons';
import { useFormat, useT } from './locale-provider';
import { PoweredBy, SiteFooter } from './site';
import { ThemeToggle } from './theme-toggle';

const noop = () => () => undefined;

function NavLink({ item, active }: { item: NavItem; active: boolean }) {
  const t = useT();
  return (
    <Link href={item.href} className="nav-link" aria-current={active ? 'page' : undefined}>
      <span className="nav-icon">
        <Icon name={item.icon} />
      </span>
      <span>{t(item.label)}</span>
    </Link>
  );
}

function Brand() {
  const t = useT();
  return (
    <Link href="/" className="brand">
      <Image src={logo} alt="" className="brand-logo" width={46} height={46} unoptimized />
      <span className="brand-text">
        {t('app.name')}
        <small>{t('app.by')}</small>
      </span>
    </Link>
  );
}

/** Today's date at the edge of the masthead (client clock only; the server renders none). */
function HeadDate() {
  const f = useFormat();
  const today = useSyncExternalStore(noop, () => new Date().toDateString(), () => '');
  return <span className="head-date">{today ? f.date(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}</span>;
}

/**
 * The active destination comes from the URL, which is not known while a dynamic route is
 * prerendered: render without a highlight first and stream the real value in.
 */
function WithCurrent({ children }: { children: (current: string | null) => ReactNode }) {
  return <>{children(activeNav(usePathname()))}</>;
}
function Current({ children }: { children: (current: string | null) => ReactNode }) {
  return (
    <Suspense fallback={children(null)}>
      <WithCurrent>{children}</WithCurrent>
    </Suspense>
  );
}

/** Phones: the full menu in a drawer from the left, every section with its pages. */
function MenuDrawer() {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  /** Following a link, or pressing the backdrop (the dialog itself), closes the drawer. */
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === ref.current || (e.target as HTMLElement).closest('a')) close();
  };
  return (
    <>
      <button type="button" className="icon-btn menu-btn" onClick={() => ref.current?.showModal()} aria-label={t('nav.menu')} aria-haspopup="dialog">
        <Icon name="menu" />
      </button>
      <dialog ref={ref} className="drawer" aria-label={t('nav.menu')} onClick={onClick}>
        <div className="drawer-body">
          <div className="drawer-head">
            <Brand />
            <button type="button" className="icon-btn" onClick={close} aria-label={t('common.close')}>
              <Icon name="close" />
            </button>
          </div>
          <nav aria-label={t('nav.main')}>
            {HUBS.map((h) => (
              <section key={h.key}>
                <Link href={h.href} className="drawer-hub">
                  <Icon name={h.icon} size={20} />
                  {t(h.label)}
                </Link>
                <ul>
                  {h.sections
                    .flatMap((s) => s.items)
                    .filter((i) => i.href !== '/listen')
                    .map((i) => (
                      <li key={i.href}>
                        <Link href={i.href}>{t(i.label)}</Link>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </nav>
          <PoweredBy />
        </div>
      </dialog>
    </>
  );
}

/**
 * A masthead (date, centred name, account buttons) over one flat row of sections; phones get a
 * slim bar with the menu drawer and a five-item bottom bar. The footer closes every page.
 */
export function AppShell({ children, banner, player, unread = 0 }: { children: ReactNode; banner?: ReactNode; player?: ReactNode; unread?: number }) {
  const t = useT();
  return (
    <div className="shell">
      <a href="#main" className="skip-link">
        {t('common.skipToContent')}
      </a>
      <header className="masthead">
        <div className="wrap masthead-row">
          <MenuDrawer />
          <HeadDate />
          <Brand />
          <div className="topbar-actions">
            <ThemeToggle />
            <Current>
              {(current) =>
                ACCOUNT_NAV.map((n) => (
                  <Link
                    key={n.key}
                    href={n.href}
                    className="icon-btn"
                    aria-label={n.key === 'inbox' && unread ? `${t(n.label)} (${unread})` : t(n.label)}
                    aria-current={current === n.key ? 'page' : undefined}
                    style={{ position: 'relative' }}
                  >
                    <Icon name={n.icon} />
                    {n.key === 'inbox' && unread ? <span className="dot" aria-hidden="true" /> : null}
                  </Link>
                ))
              }
            </Current>
          </div>
        </div>
      </header>
      <nav className="main-nav" aria-label={t('nav.main')}>
        <div className="wrap">
          <Current>{(current) => PRIMARY_NAV.map((n) => <NavLink key={n.key} item={n} active={current === n.key} />)}</Current>
        </div>
      </nav>
      {banner}
      <main id="main" tabIndex={-1} style={{ flex: 1, outline: 'none' }}>
        {children}
      </main>
      <SiteFooter />
      {player}
      <nav className="bottom-nav" aria-label={t('nav.main')}>
        <Current>{(current) => BOTTOM_NAV.map((n) => <NavLink key={n.key} item={n} active={bottomKey(current) === n.key} />)}</Current>
      </nav>
    </div>
  );
}
