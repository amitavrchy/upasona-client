'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useId, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { deleteConfirmed, deviceTimeZone, fontScaleOf, timeZones, type DataExport, type Region } from '@/lib/profile';
import { Icon } from './icons';
import { LanguageChoice } from './language-select';
import { useFormat, useLocale, useT } from './locale-provider';
import { ME_KEY, useSession, useSignOut, type Me } from './session';
import { SyncStatusCard } from './sync-status';
import { TextSizeChoice, ThemeChoice } from './theme-toggle';
import { Dialog, ErrorState, Loading, PageHeader, RequireAuth, setFlash } from './ui';

const TRADITIONS = ['general', 'vaishnava', 'shaiva', 'shakta', 'smarta', 'advaita', 'dvaita', 'vishishtadvaita', 'other'] as const;
type ProfilePatch = Partial<Pick<Me, 'name' | 'locale' | 'timezone' | 'regionId' | 'tradition' | 'fontScale' | 'theme' | 'analyticsConsent'>>;

/** PATCH /me and keep the cached profile in step. */
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ProfilePatch) => api<Me>('/me', { method: 'PATCH', body: patch }),
    onSuccess: (row) => qc.setQueryData<Me>(ME_KEY, (old) => (old ? { ...old, ...row } : row)),
  });
}

export function ProfilePage() {
  const t = useT();
  const { signedIn } = useSession();
  const update = useUpdateProfile();
  // Display choices apply on this device right away and follow the account when signed in.
  const save = (patch: ProfilePatch) => {
    if (signedIn) update.mutate(patch);
  };
  return (
    <div className="page">
      <PageHeader title={t('profile.title')} />
      <div className="stack-lg">
        <section className="card stack" aria-labelledby="display-h">
          <h2 id="display-h">{t('profile.display')}</h2>
          <div className="field">
            <span>{t('profile.language')}</span>
            <LanguageChoice onChange={(locale) => save({ locale })} />
          </div>
          <div className="field">
            <span>{t('profile.theme')}</span>
            <ThemeChoice onChange={(theme) => save({ theme })} />
          </div>
          <div className="field">
            <span>{t('profile.fontSize')}</span>
            <TextSizeChoice onChange={(s) => save({ fontScale: fontScaleOf(s) })} />
          </div>
        </section>
        <RequireAuth>
          <DetailsCard />
          <Link href="/profile/notifications" className="card card-link" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: 'inherit' }}>
            <span style={{ flex: 1 }}>
              <strong>{t('profile.notifications')}</strong>
              <span className="muted small" style={{ display: 'block' }}>
                {t('profile.notificationsHelp')}
              </span>
            </span>
            <Icon name="chevron" />
          </Link>
          <SyncStatusCard />
          <PrivacyCard />
          <AccountCard />
        </RequireAuth>
      </div>
    </div>
  );
}

function DetailsCard() {
  const t = useT();
  const { user } = useSession();
  if (!user) return <Loading lines={2} />;
  // Fields start from the stored profile; after saving they already hold the saved values.
  return <DetailsForm key={user.id} user={user} t={t} />;
}

function DetailsForm({ user, t }: { user: Me; t: ReturnType<typeof useT> }) {
  const locale = useLocale();
  const id = useId();
  const update = useUpdateProfile();
  const regions = useQuery({ queryKey: ['public', 'regions'], queryFn: () => api<Region[]>('/regions'), staleTime: 60 * 60_000 });
  const [name, setName] = useState(user.name ?? '');
  const [regionId, setRegionId] = useState(user.regionId ?? '');
  const [timezone, setTimezone] = useState(user.timezone ?? deviceTimeZone() ?? 'Asia/Dhaka');
  const [tradition, setTradition] = useState(user.tradition ?? '');
  const [consent, setConsent] = useState(!!user.analyticsConsent);
  const device = deviceTimeZone();

  const onRegion = (value: string) => {
    setRegionId(value);
    // A region implies its time zone; the user can still pick another.
    const r = regions.data?.find((x) => x.id === value);
    if (r) setTimezone(r.timezone);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    update.mutate({
      ...(name.trim() ? { name: name.trim() } : {}),
      regionId: regionId || null,
      timezone,
      tradition: (tradition || null) as Me['tradition'],
      analyticsConsent: consent,
    });
  };

  return (
    <form className="card stack" aria-labelledby={`${id}-h`} onSubmit={submit}>
      <h2 id={`${id}-h`}>{t('profile.details')}</h2>
      <label className="field">
        <span>{t('profile.name')}</span>
        <input className="input" value={name} maxLength={100} autoComplete="name" onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('profile.region')}</span>
        <select className="select" value={regionId} onChange={(e) => onRegion(e.target.value)} aria-describedby={`${id}-rh`} disabled={regions.isPending}>
          <option value="">{t('profile.regionNone')}</option>
          {regions.data
            ?.filter((r) => r.active)
            .map((r) => (
              <option key={r.id} value={r.id}>
                {pick(r.name, locale)}
              </option>
            ))}
        </select>
        <small id={`${id}-rh`} className="muted small">
          {t('profile.regionHelp')}
        </small>
      </label>
      {regions.error ? <ErrorState error={regions.error} onRetry={() => void regions.refetch()} /> : null}
      <label className="field">
        <span>{t('profile.timezone')}</span>
        <select className="select" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
          {timeZones(timezone).map((z) => (
            <option key={z} value={z}>
              {z.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </label>
      {device && device !== timezone ? (
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setTimezone(device)}>
          {t('profile.useDeviceZone', { zone: device.replace(/_/g, ' ') })}
        </button>
      ) : null}
      <label className="field">
        <span>{t('profile.tradition')}</span>
        <select className="select" value={tradition} onChange={(e) => setTradition(e.target.value)}>
          <option value="">{t('profile.traditionNone')}</option>
          {TRADITIONS.map((tr) => (
            <option key={tr} value={tr}>
              {t(`tradition.${tr}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t('profile.analytics')}</span>
      </label>
      {update.error ? <ErrorState error={update.error} /> : null}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={update.isPending}>
          {update.isPending ? t('common.loading') : t('common.save')}
        </button>
        {update.isSuccess ? (
          <span role="status" className="muted small">
            {t('common.saved')}
          </span>
        ) : null}
      </div>
    </form>
  );
}

const EXPORTS_KEY = ['me', 'exports'] as const;

function PrivacyCard() {
  const t = useT();
  const f = useFormat();
  const qc = useQueryClient();
  const exports = useQuery({
    queryKey: EXPORTS_KEY,
    queryFn: () => api<DataExport[]>('/me/exports'),
    // Poll while an export is being prepared.
    refetchInterval: (q) => (q.state.data?.some((e) => e.status === 'pending') ? 4000 : false),
    meta: { persist: false },
  });
  const request = useMutation({
    mutationFn: () => api('/me/export', { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: EXPORTS_KEY }),
  });
  const pending = exports.data?.some((e) => e.status === 'pending');
  return (
    <section className="card stack" aria-labelledby="privacy-h">
      <h2 id="privacy-h">{t('profile.privacy')}</h2>
      <p className="muted small">{t('profile.exportHelp')}</p>
      <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} disabled={request.isPending || pending} onClick={() => request.mutate()}>
        {t('profile.export')}
      </button>
      {request.isSuccess ? <p className="notice small" role="status">{t('profile.exportRequested')}</p> : null}
      {request.error ? <ErrorState error={request.error} /> : null}
      {exports.error ? <ErrorState error={exports.error} onRetry={() => void exports.refetch()} /> : null}
      {exports.data?.length ? (
        <div className="stack" style={{ gap: 8 }}>
          <h3 className="small">{t('profile.exports')}</h3>
          <ul className="list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {exports.data.map((e) => (
              <li key={e.id} className="list-item" style={{ justifyContent: 'space-between' }}>
                <span>
                  {f.date(e.createdAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  <span className="muted small" style={{ display: 'block' }}>
                    {e.status === 'ready' ? t('profile.export.ready') : e.status === 'failed' ? t('profile.export.failed') : t('profile.export.pending')}
                  </span>
                </span>
                {e.downloadUrl ? (
                  <a className="btn btn-sm" href={e.downloadUrl} download>
                    {t('common.download')}
                  </a>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <hr style={{ border: 0, borderTop: '1px solid var(--line)', width: '100%' }} />
      <DeleteAccount />
    </section>
  );
}

function DeleteAccount() {
  const t = useT();
  const signOut = useSignOut();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const remove = useMutation({
    mutationFn: () => api('/me', { method: 'DELETE' }),
    onSuccess: async () => {
      setFlash('profile.deleted');
      await signOut(false, { accountDeleted: true });
    },
  });
  return (
    <div className="stack" style={{ gap: 8 }}>
      <p className="muted small">{t('profile.deleteHelp')}</p>
      <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>
        {t('profile.delete')}
      </button>
      <Dialog open={open} onClose={() => (setOpen(false), setTyped(''))} title={t('profile.delete')}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (deleteConfirmed(typed)) remove.mutate();
          }}
        >
          <p>{t('profile.deleteConfirm')}</p>
          <label className="field">
            <span>{t('profile.deleteWord')}</span>
            <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} />
          </label>
          {remove.error ? <ErrorState error={remove.error} /> : null}
          <div className="row">
            <button type="submit" className="btn btn-danger" disabled={!deleteConfirmed(typed) || remove.isPending}>
              {remove.isPending ? t('common.loading') : t('profile.deleteFinal')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => (setOpen(false), setTyped(''))}>
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function AccountCard() {
  const t = useT();
  const { user } = useSession();
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  return (
    <section className="card stack" aria-labelledby="account-h">
      <h2 id="account-h">{t('profile.account')}</h2>
      <p>{t('auth.signedInAs', { who: user?.name || user?.email || user?.phone || '' })}</p>
      {user?.email && user.name ? <p className="muted small">{user.email}</p> : null}
      <div className="row">
        <button type="button" className="btn" disabled={busy} onClick={() => (setBusy(true), void signOut())}>
          {t('common.signOut')}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => (setBusy(true), void signOut(true))}>
          {t('profile.signOutAll')}
        </button>
      </div>
    </section>
  );
}
