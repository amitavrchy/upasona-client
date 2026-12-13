'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { addDays, hhmm, SLOTS, SOUNDS, toggleDay, type Slot, type SlotPrefs, type UpasonaSettings } from '@/lib/upasona';
import { useFormat, useT } from '../locale-provider';
import { ErrorState, Loading, PageHeader, RequireAuth } from '../ui';
import { useSaveUpasonaSettings, useUpasonaSettings } from './data';

export function UpasonaSettingsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('upasona.settings')} back="/upasona" />
      <RequireAuth>
        <Loader />
      </RequireAuth>
    </div>
  );
}

function Loader() {
  const q = useUpasonaSettings();
  if (q.isPending) return <Loading lines={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <SettingsForm initial={q.data} />;
}

function SettingsForm({ initial }: { initial: UpasonaSettings }) {
  const t = useT();
  const [s, setS] = useState(initial);
  const save = useSaveUpasonaSettings();
  const setSlot = (slot: Slot, patch: Partial<SlotPrefs>) => setS((old) => ({ ...old, [slot]: { ...old[slot], ...patch } }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(s);
  };
  return (
    <form className="stack-lg" onSubmit={submit}>
      <p className="notice small">{t('upasona.webAlarmNote')}</p>
      {SLOTS.map((slot) => (
        <SlotFieldset key={slot} slot={slot} prefs={s[slot]} onChange={(p) => setSlot(slot, p)} />
      ))}
      <section className="card stack" aria-labelledby="more-h">
        <h2 id="more-h" style={{ fontSize: '1.05rem' }}>
          {t('upasona.more')}
        </h2>
        <label className="field" style={{ maxWidth: 220 }}>
          <span>{t('upasona.snooze')}</span>
          <input className="input" type="number" min={1} max={30} value={s.snoozeMinutes} onChange={(e) => setS({ ...s, snoozeMinutes: Math.min(30, Math.max(1, Number(e.target.value) || 1)) })} />
        </label>
        <label className="check">
          <input type="checkbox" checked={s.missedNudge} onChange={(e) => setS({ ...s, missedNudge: e.target.checked })} />
          <span>{t('upasona.missedNudge')}</span>
        </label>
        <Link href="/profile/notifications" className="small">
          {t('notif.title')}
        </Link>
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

function SlotFieldset({ slot, prefs, onChange }: { slot: Slot; prefs: SlotPrefs; onChange: (p: Partial<SlotPrefs>) => void }) {
  const t = useT();
  const f = useFormat();
  const id = `slot-${slot}`;
  // 29 Nov 2026 is a Sunday (day 0).
  const dayName = (d: number) => f.date(`${addDays('2026-11-29', d)}T12:00:00Z`, { weekday: 'short', timeZone: 'UTC' });
  return (
    <fieldset className="card stack" style={{ margin: 0 }} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} style={{ fontSize: '1.05rem' }}>
        {t(`slot.${slot}`)}
      </h2>
      <label className="check">
        <input type="checkbox" checked={prefs.enabled} onChange={(e) => onChange({ enabled: e.target.checked })} />
        <span>{t('upasona.enabled')}</span>
      </label>
      <div className="stack" style={{ opacity: prefs.enabled ? 1 : 0.6 }}>
        <div className="field">
          <span id={`${id}-days`}>{t('upasona.days')}</span>
          <div className="row" role="group" aria-labelledby={`${id}-days`}>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <label key={d} className={`chip day-chip${prefs.days.includes(d) ? ' chip-accent' : ''}`}>
                <input type="checkbox" className="sr-only" checked={prefs.days.includes(d)} disabled={!prefs.enabled} onChange={() => onChange({ days: toggleDay(prefs.days, d) })} />
                {dayName(d)}
              </label>
            ))}
          </div>
        </div>
        <label className="field" style={{ maxWidth: 260 }}>
          <span>{t('upasona.offset')}</span>
          <input className="input" type="number" min={-120} max={120} step={5} value={prefs.offsetMinutes} disabled={!prefs.enabled} onChange={(e) => onChange({ offsetMinutes: Math.min(120, Math.max(-120, Number(e.target.value) || 0)) })} />
          <small className="hint">{t('upasona.offsetHelp')}</small>
        </label>
        <div className="row" style={{ alignItems: 'flex-end' }}>
          <label className="field" style={{ flex: '1 1 140px' }}>
            <span>{t('upasona.windowStart')}</span>
            <input className="input" type="time" value={hhmm(prefs.window?.start)} disabled={!prefs.enabled} onChange={(e) => onChange({ window: e.target.value ? { start: e.target.value, end: prefs.window?.end ?? '' } : null })} />
          </label>
          <label className="field" style={{ flex: '1 1 140px' }}>
            <span>{t('upasona.windowEnd')}</span>
            <input className="input" type="time" value={hhmm(prefs.window?.end)} disabled={!prefs.enabled} onChange={(e) => onChange({ window: e.target.value ? { start: prefs.window?.start ?? '', end: e.target.value } : null })} />
          </label>
        </div>
        <small className="hint">{t('upasona.windowHelp')}</small>
        <label className="field" style={{ maxWidth: 260 }}>
          <span>{t('upasona.sound')}</span>
          <select className="select" value={prefs.sound} disabled={!prefs.enabled} onChange={(e) => onChange({ sound: e.target.value as SlotPrefs['sound'] })}>
            {SOUNDS.map((snd) => (
              <option key={snd} value={snd}>
                {t(`sound.${snd}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.preReminder} disabled={!prefs.enabled} onChange={(e) => onChange({ preReminder: e.target.checked })} />
          <span>{t('upasona.preReminder')}</span>
        </label>
      </div>
    </fieldset>
  );
}
