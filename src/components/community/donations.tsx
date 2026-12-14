'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { api, newIdempotencyKey } from '@/lib/api';
import { formatMoney, isFinalDonation, minimumMinor, minorFactor, toMinor, type Campaign, type Checkout, type Donation, type DonationStatus, type GatewayInfo } from '@/lib/community';
import { INTL_TAG, pick } from '@/lib/i18n';
import { PHONE_RE } from '@/lib/temples';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Empty, ErrorState, Loading, PageHeader, RequireAuth, useHydrated } from '../ui';
import { AppealList } from './membership';

const GATEWAY_NAMES: Record<string, string> = { bkash: 'bKash', sslcommerz: 'SSLCommerz', stripe: 'Card (Stripe)', razorpay: 'Razorpay' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useMoney() {
  const locale = useLocale();
  return (minor: number, currency: string) => formatMoney(minor, currency, INTL_TAG[locale]);
}

function Progress({ c }: { c: Campaign }) {
  const t = useT();
  const money = useMoney();
  const f = useFormat();
  return (
    <div className="stack" style={{ gap: 4 }}>
      {c.progress != null ? (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(c.progress * 100)} aria-label={t('donate.title')}>
          <span style={{ width: `${Math.round(c.progress * 100)}%` }} />
        </div>
      ) : null}
      <span className="small">
        {c.goalAmount ? t('donate.raised', { raised: money(c.raised, c.currency), goal: money(c.goalAmount, c.currency) }) : money(c.raised, c.currency)}
        <span className="muted"> · {t('donate.donors', { n: f.number(c.donors) })}</span>
      </span>
    </div>
  );
}

// ---------- campaigns ----------

export function DonateHome() {
  const t = useT();
  const locale = useLocale();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const q = useQuery({ queryKey: ['donations', 'campaigns'], queryFn: () => api<Campaign[]>('/donations/campaigns'), staleTime: 5 * 60_000 });
  const list = hydrated ? q.data : undefined;
  return (
    <div className="page">
      <PageHeader
        title={t('donate.title')}
        subtitle={t('donate.subtitle')}
        back="/more"
        actions={
          hydrated && signedIn ? (
            <Link href="/donate/mine" className="btn btn-sm">
              {t('donate.mine')}
            </Link>
          ) : null
        }
      />
      <AppealList />
      {!list && (!hydrated || q.isPending) ? (
        <Loading lines={4} />
      ) : q.error || !list ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !list.length ? (
        <Empty>{t('donate.empty')}</Empty>
      ) : (
        <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/donate/${c.slug}`} className="card stack" style={{ textDecoration: 'none', color: 'inherit' }}>
                {c.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.coverUrl} alt="" loading="lazy" className="temple-cover" style={{ maxHeight: 160 }} />
                ) : null}
                <strong>{pick(c.title, locale)}</strong>
                <span className="muted small">
                  {t('donate.beneficiary')}: {c.beneficiary}
                </span>
                <Progress c={c} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function CampaignPage({ id }: { id: string }) {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const money = useMoney();
  const hydrated = useHydrated();
  const q = useQuery({ queryKey: ['donations', 'campaign', id], queryFn: () => api<Campaign>(`/donations/campaigns/${id}`), staleTime: 60_000 });
  const c = hydrated ? q.data : undefined;
  const [now] = useState(Date.now);
  const open = !!c && (!c.endsAt || new Date(c.endsAt).getTime() > now);
  return (
    <div className="page">
      <PageHeader title={c ? pick(c.title, locale) : t('donate.title')} back="/donate" />
      {!c && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error || !c ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {c.coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.coverUrl} alt="" className="temple-cover" />
          ) : null}
          <Progress c={c} />
          {c.description ? <p style={{ whiteSpace: 'pre-line' }}>{pick(c.description, locale)}</p> : null}
          <section className="card stack" style={{ gap: 4 }} aria-labelledby="dn-bf-h">
            <h2 id="dn-bf-h" className="eyebrow">
              {t('donate.beneficiary')}
            </h2>
            <span>{c.beneficiary}</span>
            {c.registrationInfo ? <span className="muted small">{c.registrationInfo}</span> : null}
            {c.endsAt ? <span className="muted small">{t('donate.endsOn', { date: f.date(c.endsAt) })}</span> : null}
          </section>
          {open ? c.gateways.length ? <DonateForm c={c} /> : <p className="notice">{t('donate.noGateway')}</p> : <p className="notice">{t('donate.closed')}</p>}
          {c.recentDonors?.length ? (
            <section className="stack" aria-labelledby="dn-rd-h">
              <h2 id="dn-rd-h" className="eyebrow">
                {t('donate.recent')}
              </h2>
              <ul className="list">
                {c.recentDonors.map((d, i) => (
                  <li key={i} className="list-item" style={{ justifyContent: 'space-between' }}>
                    <span>{d.name ?? t('donate.anonymousDonor')}</span>
                    <strong>{money(d.amount, d.currency)}</strong>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

type RazorpayCtor = new (o: Record<string, unknown>) => { open: () => void; on: (e: string, cb: () => void) => void };

function loadRazorpay(): Promise<RazorpayCtor> {
  const w = window as unknown as { Razorpay?: RazorpayCtor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => (w.Razorpay ? resolve(w.Razorpay) : reject(new Error('Razorpay')));
    s.onerror = () => reject(new Error('Razorpay'));
    document.head.appendChild(s);
  });
}

function DonateForm({ c }: { c: Campaign }) {
  const t = useT();
  const { signedIn, user } = useSession();
  const router = useRouter();
  const money = useMoney();
  const [currency, setCurrency] = useState(c.currency);
  const [preset, setPreset] = useState<number | null>(c.presetAmounts[0] ?? null);
  const [custom, setCustom] = useState('');
  const [gateway, setGateway] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [message, setMessage] = useState('');
  const [donor, setDonor] = useState({ name: '', email: '', phone: '' });
  const [key, setKey] = useState(newIdempotencyKey);
  const gws = useQuery({ queryKey: ['donations', 'gateways', currency], queryFn: () => api<GatewayInfo[]>('/donations/gateways', { query: { currency } }), staleTime: 10 * 60_000 });
  const options = (gws.data ?? []).filter((g) => c.gateways.includes(g.name));
  const chosen = options.find((g) => g.name === gateway) ?? options[0];
  const presets = currency === c.currency ? c.presetAmounts : [];
  const amount = custom ? toMinor(Number(custom), currency) : (preset ?? 0);
  const min = minimumMinor(currency);
  const guestOk = signedIn || (donor.name.trim().length >= 2 && (EMAIL_RE.test(donor.email.trim()) || PHONE_RE.test(donor.phone.trim())));
  const valid = Number.isFinite(amount) && amount >= min && !!chosen && guestOk;
  const pay = useMutation({
    mutationFn: async () => {
      const res = await api<Checkout>('/donations', {
        method: 'POST',
        idempotencyKey: key,
        body: {
          campaignId: c.id,
          amount,
          currency,
          gateway: chosen!.name,
          anonymous,
          message: message.trim() || undefined,
          donorName: signedIn ? (donor.name.trim() || undefined) : donor.name.trim(),
          donorEmail: donor.email.trim() || undefined,
          donorPhone: donor.phone.trim() || undefined,
        },
      });
      const result = (status: string) => `/donate/return?donation=${res.donationId}&status=${status}&token=${encodeURIComponent(res.accessToken)}`;
      if (res.redirectUrl) {
        window.location.assign(res.redirectUrl);
        return;
      }
      if (res.gateway === 'razorpay' && res.clientData) {
        const Razorpay = await loadRazorpay();
        const d = res.clientData as { keyId: string; orderId: string; amount: number; currency: string; name: string; description: string; prefill: Record<string, unknown> };
        await new Promise<void>((resolve) => {
          const rz = new Razorpay({
            key: d.keyId,
            order_id: d.orderId,
            amount: d.amount,
            currency: d.currency,
            name: d.name,
            description: d.description,
            prefill: d.prefill,
            handler: async (r: Record<string, string>) => {
              await api(`/donations/${res.donationId}/razorpay/verify`, { method: 'POST', query: { token: res.accessToken }, body: r }).catch(() => undefined);
              router.push(result('pending'));
              resolve();
            },
            modal: { ondismiss: () => resolve() },
          });
          rz.open();
        });
        setKey(newIdempotencyKey());
        return;
      }
      router.push(result(res.status));
    },
  });
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) pay.mutate();
  };
  const set = (k: keyof typeof donor) => (e: { target: { value: string } }) => setDonor((o) => ({ ...o, [k]: e.target.value }));
  return (
    <form className="card stack" onSubmit={onSubmit} aria-labelledby="dn-form-h">
      <h2 id="dn-form-h" className="eyebrow">
        {t('donate.give')}
      </h2>
      {c.acceptedCurrencies.length > 1 ? (
        <label className="field">
          <span>{t('donate.currency')}</span>
          <select
            className="select"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setPreset(e.target.value === c.currency ? (c.presetAmounts[0] ?? null) : null);
              setCustom('');
              setGateway('');
            }}
          >
            {c.acceptedCurrencies.map((cur) => (
              <option key={cur} value={cur}>
                {cur}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
        <legend className="small">{t('donate.amount')}</legend>
        {presets.length ? (
          <div className="row" style={{ flexWrap: 'wrap' }}>
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                className={`chip chip-btn${!custom && preset === p ? ' chip-accent' : ''}`}
                aria-pressed={!custom && preset === p}
                onClick={() => {
                  setPreset(p);
                  setCustom('');
                }}
              >
                {money(p, currency)}
              </button>
            ))}
          </div>
        ) : null}
        <input
          className="input"
          type="number"
          inputMode="decimal"
          min={min / minorFactor(currency)}
          step={minorFactor(currency) === 1 ? 1 : 0.01}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder={t('donate.custom')}
          aria-label={t('donate.custom')}
          aria-invalid={!!custom && amount < min}
        />
        <span className="muted tiny">{t('donate.minimum', { amount: money(min, currency) })}</span>
      </fieldset>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
        <legend className="small">{t('donate.gateway')}</legend>
        {gws.isPending ? (
          <Loading lines={1} />
        ) : gws.error ? (
          <ErrorState error={gws.error} onRetry={() => void gws.refetch()} />
        ) : !options.length ? (
          <p className="muted small">{t('donate.noGateway')}</p>
        ) : (
          options.map((g) => (
            <label key={g.name} className="row" style={{ gap: 8 }}>
              <input type="radio" name="dn-gw" checked={chosen?.name === g.name} onChange={() => setGateway(g.name)} />
              <span>{GATEWAY_NAMES[g.name] ?? g.name}</span>
            </label>
          ))
        )}
      </fieldset>
      <label className="field">
        <span>{t('donate.name')}</span>
        <input className="input" required={!signedIn} maxLength={120} value={donor.name} onChange={set('name')} placeholder={signedIn ? (user?.name ?? t('common.optional')) : undefined} autoComplete="name" />
      </label>
      {!signedIn ? (
        <>
          <div className="row">
            <label className="field" style={{ flex: 1, minWidth: 180 }}>
              <span>{t('donate.email')}</span>
              <input className="input" type="email" value={donor.email} onChange={set('email')} autoComplete="email" />
            </label>
            <label className="field" style={{ flex: 1, minWidth: 160 }}>
              <span>{t('temples.phone')}</span>
              <input className="input" type="tel" value={donor.phone} onChange={set('phone')} autoComplete="tel" />
            </label>
          </div>
          <span className="muted tiny">{t('donate.guestHelp')}</span>
        </>
      ) : null}
      <label className="field">
        <span>{t('donate.message')}</span>
        <textarea className="textarea" rows={2} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('common.optional')} />
      </label>
      <label className="row" style={{ gap: 8 }}>
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
        <span>{t('donate.anonymous')}</span>
      </label>
      {pay.error ? <ErrorState error={pay.error} /> : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={!valid || pay.isPending}>
        {pay.isPending ? t('donate.redirecting') : `${t('donate.give')}${amount >= min ? ` ${money(amount, currency)}` : ''}`}
      </button>
    </form>
  );
}

// ---------- result ----------

export function DonationReturn({ id, token, status: initial }: { id?: string; token?: string; status?: string }) {
  const t = useT();
  const money = useMoney();
  const [polls, setPolls] = useState(0);
  const q = useQuery({
    queryKey: ['donations', 'status', id],
    queryFn: async () => {
      setPolls((n) => n + 1);
      return api<Donation>(`/donations/${id}`, { query: { token } });
    },
    enabled: !!id,
    refetchInterval: (query) => (query.state.data && isFinalDonation(query.state.data.status)) || polls > 40 ? false : 3000,
  });
  const status: DonationStatus = q.data?.status ?? ((['pending', 'succeeded', 'failed', 'cancelled'] as const).find((s) => s === initial) ?? 'pending');
  const msg = status === 'succeeded' ? 'donate.status.paid' : status === 'refunded' ? 'donate.status.refunded' : (`donate.status.${status}` as const);
  return (
    <div className="page">
      <PageHeader title={t('donate.title')} back="/donate" />
      {!id ? (
        <ErrorState error={new Error('missing')} />
      ) : q.error && !q.data ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span aria-hidden="true" style={{ fontSize: '3rem' }}>
            {status === 'succeeded' ? '🙏' : status === 'pending' ? '⏳' : '⚠️'}
          </span>
          <p role="status" aria-live="polite" className={`notice${status === 'succeeded' ? ' notice-success' : status === 'pending' ? '' : ' notice-error'}`}>
            {t(msg)}
          </p>
          {q.data ? (
            <p>
              <strong>{money(q.data.amount, q.data.currency)}</strong>
              {q.data.receiptNo ? <span className="muted small"> · {q.data.receiptNo}</span> : null}
            </p>
          ) : null}
          {status === 'pending' && polls > 40 ? (
            <button type="button" className="btn btn-sm" onClick={() => void q.refetch()}>
              {t('donate.check')}
            </button>
          ) : null}
          <div className="row" style={{ justifyContent: 'center' }}>
            {status === 'succeeded' ? (
              <a className="btn btn-primary" href={`/api/proxy/donations/${id}/receipt${token ? `?token=${encodeURIComponent(token)}` : ''}`} download>
                {t('donate.receipt')}
              </a>
            ) : null}
            <Link className="btn" href="/donate">
              {t('donate.title')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- mine ----------

export function MyDonationsPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('donate.mine')} back="/donate" />
      <RequireAuth>
        <MyDonations />
      </RequireAuth>
    </div>
  );
}

function MyDonations() {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const money = useMoney();
  const q = useQuery({ queryKey: ['donations', 'mine'], queryFn: () => api<Donation[]>('/me/donations') });
  if (q.isPending) return <Loading lines={3} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('donate.noDonations')}</Empty>;
  return (
    <ul className="list">
      {q.data.map((d) => (
        <li key={d.id} className="list-item" style={{ alignItems: 'flex-start' }}>
          <span className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
            <strong>{d.campaignTitle ? pick(d.campaignTitle, locale) : '—'}</strong>
            <span className="muted small">
              {money(d.amount, d.currency)} · {GATEWAY_NAMES[d.gateway] ?? d.gateway} · {f.date(d.paidAt ?? d.createdAt)}
            </span>
            {d.receiptNo ? <span className="muted tiny">{d.receiptNo}</span> : null}
          </span>
          <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
            <span className={`chip${d.status === 'succeeded' ? ' chip-success' : d.status === 'pending' ? ' chip-warn' : ' chip-danger'}`}>{t(`donate.state.${d.status}`)}</span>
            {d.status === 'succeeded' ? (
              <a className="small" href={`/api/proxy/donations/${d.id}/receipt`} download>
                {t('donate.receipt')}
              </a>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}
