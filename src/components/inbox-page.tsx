'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { Icon } from './icons';
import { useFormat, useT } from './locale-provider';
import { useSession } from './session';
import { INBOX_KEY, type InboxItem } from './shell-frame';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth } from './ui';

function InboxList() {
  const t = useT();
  const f = useFormat();
  const qc = useQueryClient();
  const { signedIn } = useSession();
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({ queryKey: INBOX_KEY, queryFn: () => api<InboxItem[]>('/notifications/inbox'), enabled: signedIn });
  const opened = useMutation({
    mutationFn: (id: string) => api(`/notifications/${id}/opened`, { method: 'POST' }),
    onMutate: (id) => qc.setQueryData<InboxItem[]>(INBOX_KEY, (list) => list?.map((n) => (n.id === id && !n.openedAt ? { ...n, openedAt: new Date().toISOString() } : n))),
  });
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('inbox.empty')}</Empty>;
  return (
    <ul className="list" style={{ listStyle: 'none', padding: 0 }}>
      {q.data.map((n) => (
        <li key={n.id}>
          <button
            type="button"
            className="list-item"
            aria-expanded={open === n.id}
            onClick={() => {
              setOpen(open === n.id ? null : n.id);
              if (!n.openedAt) opened.mutate(n.id);
            }}
            style={{ alignItems: 'flex-start' }}
          >
            <span aria-hidden="true" style={{ width: 8, height: 8, marginTop: 9, borderRadius: 999, flex: 'none', background: n.openedAt ? 'transparent' : 'var(--accent)' }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontWeight: n.openedAt ? 500 : 700 }}>{n.title}</span>
              <span className="muted small" style={open === n.id ? undefined : { display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {n.body}
              </span>
              <span className="tiny muted">{f.date(n.createdAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
            </span>
            {!n.openedAt ? <span className="sr-only">(new)</span> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

export function InboxPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader
        title={t('inbox.title')}
        actions={
          <Link href="/profile/notifications" className="icon-btn" aria-label={t('notif.title')} title={t('notif.title')}>
            <Icon name="settings" />
          </Link>
        }
      />
      <RequireAuth>
        <InboxList />
      </RequireAuth>
    </div>
  );
}
