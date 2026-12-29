'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { api } from '@/lib/api';
import { canMessage, canReviewPayments, isStaffRole, parsePermissions } from '@/lib/staff';
import { BlockHead } from '../site';
import { Icon } from '../icons';
import { useT } from '../locale-provider';
import { useSession } from '../session';
import { Loading, useHydrated } from '../ui';

export const STAFF_KEY = ['staff', 'permissions'] as const;

/** What the signed-in staff member may do here (same rules as the mobile app); nothing for others. */
export function useStaff() {
  const hydrated = useHydrated();
  const { signedIn, user, checking } = useSession();
  const staff = hydrated && signedIn && isStaffRole(user?.role);
  const q = useQuery({ queryKey: STAFF_KEY, queryFn: async () => parsePermissions(await api('/admin/rbac/me')), enabled: staff, staleTime: 5 * 60_000, retry: false });
  const p = (staff && q.data) || {};
  return { checking: !hydrated || checking || (staff && q.isPending), canMessage: canMessage(p), canReview: canReviewPayments(p) };
}

/** A staff page: only people whose role holds the permission see it. */
export function StaffOnly({ allow, children }: { allow: 'message' | 'review'; children: ReactNode }) {
  const t = useT();
  const s = useStaff();
  if (s.checking) return <Loading />;
  if (!(allow === 'message' ? s.canMessage : s.canReview))
    return (
      <div className="page">
        <p className="notice notice-warn" role="alert">
          {t('staff.noAccess')}
        </p>
      </div>
    );
  return <>{children}</>;
}

/** Links to the staff tools on the Songothon page, for those allowed to use them. */
export function StaffLinks() {
  const t = useT();
  const s = useStaff();
  if (s.checking || (!s.canMessage && !s.canReview)) return null;
  const links = [
    ...(s.canReview ? [{ href: '/manage/payments', label: t('staff.reviewPayments'), icon: 'donate' as const }] : []),
    ...(s.canMessage
      ? [
          { href: '/manage/messages', label: t('staff.messagePeople'), icon: 'chat' as const },
          { href: '/manage/messages/log', label: t('staff.messageLog'), icon: 'inbox' as const },
        ]
      : []),
  ];
  return (
    <section aria-labelledby="sg-staff-h">
      <BlockHead id="sg-staff-h" title={t('staff.manage')} />
      <div className="grid-cards grid-pairs">
        {links.map((x) => (
          <Link key={x.href} href={x.href} className="card card-link tile">
            <span className="hub-icon" aria-hidden="true">
              <Icon name={x.icon} />
            </span>
            <span className="tile-label">{x.label}</span>
            <Icon name="chevron" size={18} className="muted" />
          </Link>
        ))}
      </div>
    </section>
  );
}
