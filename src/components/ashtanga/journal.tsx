'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState, type FormEvent } from 'react';
import { LIMBS, type JournalEntry, type Limb } from '@/lib/ashtanga';
import { flattenPages } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { useIsOffline } from '../connectivity';
import { useFormat, useLocale, useT } from '../locale-provider';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, useHydrated } from '../ui';
import { useCounters, useDeleteEntry, useJournal, useLimbs, usePrompt, useSaveEntry } from './data';

const MOODS = ['calm', 'grateful', 'joyful', 'restless', 'tired', 'low'] as const;

export function JournalPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('ashtanga.journal')} subtitle={t('ashtanga.journalPrivate')} back="/ashtanga" />
      <RequireAuth>
        {/* The composer reads ?prompt= and ?limb= (URL data) so it streams in. */}
        <Suspense fallback={<Loading lines={4} />}>
          <Journal />
        </Suspense>
      </RequireAuth>
    </div>
  );
}

const isLimb = (v: string | null): v is Limb => !!v && (LIMBS as readonly string[]).includes(v);

function Journal() {
  const t = useT();
  const params = useSearchParams();
  const fromPrompt = params.get('prompt');
  const startLimb = params.get('limb');
  const [filter, setFilter] = useState<Limb | ''>('');
  const [editing, setEditing] = useState<JournalEntry | 'new' | null>(fromPrompt || isLimb(startLimb) ? 'new' : null);
  return (
    <div className="stack-lg">
      {editing ? (
        <Composer key={editing === 'new' ? 'new' : editing.id} entry={editing === 'new' ? null : editing} promptId={editing === 'new' ? fromPrompt : null} initialLimb={editing === 'new' && isLimb(startLimb) ? startLimb : null} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing('new')}>
          {t('ashtanga.newEntry')}
        </button>
      )}
      <EntryList filter={filter} setFilter={setFilter} onEdit={setEditing} />
    </div>
  );
}

function LimbSelect({ value, onChange, label, allLabel }: { value: Limb | ''; onChange: (v: Limb | '') => void; label: string; allLabel: string }) {
  const locale = useLocale();
  const limbs = useLimbs();
  return (
    <label className="field">
      <span>{label}</span>
      <select className="select" value={value} onChange={(e) => onChange(e.target.value as Limb | '')}>
        <option value="">{allLabel}</option>
        {LIMBS.map((l) => {
          const info = limbs.data?.limbs.find((x) => x.limb === l);
          return (
            <option key={l} value={l}>
              {info ? pick(info.name, locale) : l}
            </option>
          );
        })}
      </select>
    </label>
  );
}

function Composer({ entry, promptId, initialLimb, onDone }: { entry: JournalEntry | null; promptId: string | null; initialLimb: Limb | null; onDone: () => void }) {
  const t = useT();
  const locale = useLocale();
  const offline = useIsOffline();
  const counters = useCounters();
  const prompt = usePrompt();
  const save = useSaveEntry();
  const usePromptText = !entry && promptId && prompt.data?.id === promptId ? prompt.data : null;
  const [title, setTitle] = useState(entry?.title ?? '');
  const [body, setBody] = useState(entry?.body ?? '');
  const [mood, setMood] = useState(entry?.mood ?? '');
  const [limb, setLimb] = useState<Limb | ''>(entry?.limb ?? initialLimb ?? usePromptText?.limb ?? '');
  const date = entry?.date ?? counters.data?.today;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!body.trim() || !date) return;
    save.mutate(
      { id: entry?.id, date, limb: limb || null, promptId: entry?.promptId ?? (usePromptText ? usePromptText.id : null), title: title.trim() || null, body: body.trim(), mood: mood || null },
      { onSuccess: onDone },
    );
  };

  return (
    <form className="card stack" onSubmit={submit} aria-labelledby="composer-h">
      <h2 id="composer-h" style={{ fontSize: '1.05rem' }}>
        {entry ? t('common.edit') : t('ashtanga.newEntry')}
      </h2>
      {usePromptText ? <p className="card-flat">{pick(usePromptText.text, locale)}</p> : null}
      <label className="field">
        <span>
          {t('ashtanga.entryTitle')} <span className="muted">({t('common.optional')})</span>
        </span>
        <input className="input" value={title} maxLength={300} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('ashtanga.entryBody')}</span>
        <textarea className="textarea" value={body} maxLength={20000} required rows={6} onChange={(e) => setBody(e.target.value)} />
      </label>
      <LimbSelect value={limb} onChange={setLimb} label={t('ashtanga.limb')} allLabel={t('ashtanga.noLimb')} />
      <div className="field">
        <span id="mood-l">{t('ashtanga.mood')}</span>
        <div className="row" role="radiogroup" aria-labelledby="mood-l">
          {MOODS.map((m) => (
            <label key={m} className={`chip day-chip${mood === m ? ' chip-accent' : ''}`}>
              <input type="radio" className="sr-only" name="mood" checked={mood === m} onChange={() => setMood(mood === m ? '' : m)} onClick={() => mood === m && setMood('')} />
              {t(`mood.${m}`)}
            </label>
          ))}
        </div>
      </div>
      {save.error ? <ErrorState error={save.error} /> : null}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={save.isPending || offline || !body.trim() || !date}>
          {save.isPending ? t('common.loading') : t('common.save')}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>
          {t('common.cancel')}
        </button>
      </div>
      {offline ? <p className="muted small">{t('common.offline')}</p> : null}
    </form>
  );
}

function EntryList({ filter, setFilter, onEdit }: { filter: Limb | ''; setFilter: (l: Limb | '') => void; onEdit: (e: JournalEntry) => void }) {
  const t = useT();
  const f = useFormat();
  const locale = useLocale();
  const hydrated = useHydrated();
  const limbs = useLimbs();
  const q = useJournal(filter || undefined);
  const del = useDeleteEntry();
  const [confirm, setConfirm] = useState<string | null>(null);
  const items = flattenPages(q.data?.pages);
  return (
    <section className="stack" aria-labelledby="entries-h">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <h2 id="entries-h" className="eyebrow">
          {t('ashtanga.entries')}
        </h2>
        <div style={{ minWidth: 180 }}>
          <LimbSelect value={filter} onChange={setFilter} label={t('common.filter')} allLabel={t('common.all')} />
        </div>
      </div>
      {!hydrated || q.isPending ? (
        <Loading lines={3} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !items.length ? (
        <Empty>{t('ashtanga.noEntries')}</Empty>
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {items.map((e) => {
            const info = e.limb ? limbs.data?.limbs.find((l) => l.limb === e.limb) : null;
            return (
              <li key={e.id} className="card stack" style={{ gap: 6 }}>
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="muted small">{f.date(`${e.date}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
                  <span className="row" style={{ gap: 6 }}>
                    {info ? <span className="chip">{pick(info.name, locale)}</span> : null}
                    {e.mood ? <span className="chip chip-accent">{(MOODS as readonly string[]).includes(e.mood) ? t(`mood.${e.mood as (typeof MOODS)[number]}`) : e.mood}</span> : null}
                  </span>
                </div>
                {e.title ? <h3 style={{ fontSize: '1rem' }}>{e.title}</h3> : null}
                <p style={{ whiteSpace: 'pre-wrap' }}>{e.body}</p>
                <div className="row">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onEdit(e)}>
                    {t('common.edit')}
                  </button>
                  {confirm === e.id ? (
                    <>
                      <button type="button" className="btn btn-danger btn-sm" disabled={del.isPending} onClick={() => del.mutate(e.id, { onSuccess: () => setConfirm(null) })}>
                        {t('ashtanga.confirmDelete')}
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>
                        {t('common.cancel')}
                      </button>
                    </>
                  ) : (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(e.id)}>
                      {t('common.delete')}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {del.error ? <ErrorState error={del.error} /> : null}
      {q.hasNextPage ? (
        <button type="button" className="btn" style={{ alignSelf: 'center' }} disabled={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
          {t('common.more')}
        </button>
      ) : null}
    </section>
  );
}
