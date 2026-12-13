'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { categoryOn, NOTIFICATION_CATEGORIES, prefsPayload, toHHMM, type NotificationPrefs } from '@/lib/profile';
import { Icon } from './icons';
import { PushCard } from './push';
import { useT } from './locale-provider';
import { ErrorState, Loading, PageHeader, RequireAuth } from './ui';

export const PREFS_KEY = ['notifications', 'prefs'] as const;

export function NotificationSettingsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('notif.title')} back="/profile" />
      <RequireAuth>
        <div className="stack-lg">
          <PushCard />
          <PrefsLoader />
        </div>
      </RequireAuth>
    </div>
  );
}

function PrefsLoader() {
  const q = useQuery({ queryKey: PREFS_KEY, queryFn: () => api<NotificationPrefs>('/notifications/prefs') });
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <PrefsForm initial={q.data} />;
}

function TimeField({ label, value, onChange, allowOff }: { label: string; value: string | null; onChange: (v: string | null) => void; allowOff?: boolean }) {
  const t = useT();
  return (
    <label className="field" style={{ flex: '1 1 140px' }}>
      <span>{label}</span>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input className="input" type="time" value={toHHMM(value) ?? ''} onChange={(e) => onChange(e.target.value || null)} />
        {allowOff && value ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
            {t('notif.off')}
          </button>
        ) : null}
      </div>
    </label>
  );
}

function PrefsForm({ initial }: { initial: NotificationPrefs }) {
  const t = useT();
  const qc = useQueryClient();
  const [p, setP] = useState<NotificationPrefs>({ ...initial, windows: initial.windows ?? [], categories: initial.categories ?? {} });
  const set = (patch: Partial<NotificationPrefs>) => setP((old) => ({ ...old, ...patch }));
  const save = useMutation({
    mutationFn: () => api<NotificationPrefs>('/notifications/prefs', { method: 'PUT', body: prefsPayload(p) }),
    onSuccess: (row) => qc.setQueryData(PREFS_KEY, row),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <form className="stack-lg" onSubmit={submit}>
      <section className="card stack" aria-labelledby="np-channels">
        <h2 id="np-channels">{t('profile.notifications')}</h2>
        <label className="check">
          <input type="checkbox" checked={p.pushEnabled} onChange={(e) => set({ pushEnabled: e.target.checked })} />
          <span>{t('notif.push')}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={p.emailEnabled} onChange={(e) => set({ emailEnabled: e.target.checked })} />
          <span>{t('notif.email')}</span>
        </label>
      </section>

      <fieldset className="card stack" style={{ margin: 0 }} disabled={!p.pushEnabled && !p.emailEnabled}>
        <legend className="sr-only">{t('notif.categories')}</legend>
        <h2 aria-hidden="true">{t('notif.categories')}</h2>
        {NOTIFICATION_CATEGORIES.map((c) => (
          <label key={c} className="check">
            <input type="checkbox" checked={categoryOn(p, c)} onChange={(e) => set({ categories: { ...p.categories, [c]: e.target.checked } })} />
            <span>{t(`notif.c.${c}`)}</span>
          </label>
        ))}
      </fieldset>

      <section className="card stack" aria-labelledby="np-times">
        <h2 id="np-times">{t('notif.quietHours')}</h2>
        <p className="muted small">{t('notif.quietHelp')}</p>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <TimeField label={t('notif.from')} value={p.quietHoursStart} onChange={(v) => set({ quietHoursStart: v })} allowOff />
          <TimeField label={t('notif.to')} value={p.quietHoursEnd} onChange={(v) => set({ quietHoursEnd: v })} allowOff />
        </div>

        <h3>{t('notif.windows')}</h3>
        <p className="muted small">{t('notif.windowsHelp')}</p>
        {p.windows.map((w, i) => (
          <div key={i} className="row" style={{ alignItems: 'flex-end' }}>
            <TimeField label={t('notif.from')} value={w.start} onChange={(v) => set({ windows: p.windows.map((x, j) => (j === i ? { ...x, start: v ?? '' } : x)) })} />
            <TimeField label={t('notif.to')} value={w.end} onChange={(v) => set({ windows: p.windows.map((x, j) => (j === i ? { ...x, end: v ?? '' } : x)) })} />
            <button type="button" className="icon-btn" aria-label={t('notif.removeWindow')} onClick={() => set({ windows: p.windows.filter((_, j) => j !== i) })}>
              <Icon name="close" />
            </button>
          </div>
        ))}
        {p.windows.length < 6 ? (
          <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => set({ windows: [...p.windows, { start: '06:00', end: '21:00' }] })}>
            {t('notif.addWindow')}
          </button>
        ) : null}
      </section>

      <section className="card stack" aria-labelledby="np-daily">
        <h2 id="np-daily">{t('notif.daily')}</h2>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <TimeField label={t('notif.dailyMantraTime')} value={p.dailyMantraTime} onChange={(v) => set({ dailyMantraTime: v })} allowOff />
          <TimeField label={t('notif.studyTime')} value={p.studyReminderTime} onChange={(v) => set({ studyReminderTime: v })} allowOff />
        </div>
        <label className="field" style={{ maxWidth: 200 }}>
          <span>{t('notif.maxPerDay')}</span>
          <input className="input" type="number" min={1} max={30} value={p.maxPerDay} onChange={(e) => set({ maxPerDay: Number(e.target.value) })} />
        </label>
      </section>

      {save.error ? <ErrorState error={save.error} /> : null}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? t('common.loading') : t('common.save')}
        </button>
        {save.isSuccess ? (
          <span role="status" className="muted small">
            {t('common.saved')}
          </span>
        ) : null}
      </div>
    </form>
  );
}
