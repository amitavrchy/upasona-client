'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import Image from 'next/image';
import logo from '../../public/logo.svg';
import { COUNTRIES, isEmail, maskDestination, safeNext, toE164 } from '@/lib/auth';
import { LanguageSelect } from './language-select';
import { useT } from './locale-provider';
import { notifySessionChanged } from './session';
import { LegalLinks, OrgMark, PoweredBy } from './site';
import { SocialSignIn } from './social-sign-in';
import { ThemeToggle } from './theme-toggle';

type Channel = 'email' | 'sms';
type Sent = { channel: Channel; destination: string; at: number };

async function post(path: string, body: unknown, locale?: string) {
  const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(locale ? { 'Accept-Language': locale } : {}) }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { message?: string | string[]; isNewUser?: boolean };
  if (!res.ok) {
    const m = Array.isArray(data.message) ? data.message.join('; ') : data.message;
    throw Object.assign(new Error(m || `Request failed (${res.status})`), { status: res.status });
  }
  return data;
}

const RESEND_AFTER = 30;

export function LoginScreen() {
  const t = useT();
  const router = useRouter();
  const qc = useQueryClient();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));

  const [channel, setChannel] = useState<Channel>('email');
  const [email, setEmail] = useState('');
  const [dial, setDial] = useState(COUNTRIES[0]!.dial);
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState<Sent | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!sent) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sent]);
  const wait = sent ? Math.max(0, RESEND_AFTER - Math.floor((now - sent.at) / 1000)) : 0;

  const lang = typeof document === 'undefined' ? undefined : document.documentElement.lang;

  function failMessage(e: unknown) {
    const status = (e as { status?: number }).status;
    if (status === undefined || status >= 500) return t('common.error');
    return (e as Error).message;
  }

  async function finish(isNewUser?: boolean) {
    await qc.invalidateQueries();
    notifySessionChanged();
    // New accounts land on their profile to pick region and tradition.
    router.replace(isNewUser ? `/profile?welcome=1` : next);
  }

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    const destination = channel === 'email' ? email.trim().toLowerCase() : toE164(phone, dial);
    if (channel === 'email' && !isEmail(email)) return setError(t('auth.invalidEmail'));
    if (channel === 'sms' && !destination) return setError(t('auth.invalidPhone'));
    setBusy(true);
    try {
      await post('/api/auth/otp-request', { channel, destination }, lang);
      setSent({ channel, destination: destination!, at: Date.now() });
      setNow(Date.now());
      setCode('');
    } catch (err) {
      setError(failMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!sent) return;
    setError(null);
    const digits = code.replace(/\D/g, '');
    if (digits.length !== 6) return setError(t('auth.invalidCode'));
    setBusy(true);
    try {
      const out = await post('/api/auth/otp-verify', { channel: sent.channel, destination: sent.destination, code: digits, ...(name.trim() ? { name: name.trim() } : {}) });
      await finish(out.isNewUser);
    } catch (err) {
      setError(failMessage(err));
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="row" style={{ justifyContent: 'flex-end', gap: 4 }}>
        <LanguageSelect />
        <ThemeToggle />
      </div>
      <main id="main" className="login-card card stack-lg">
        <div className="stack" style={{ gap: 4, alignItems: 'center', textAlign: 'center' }}>
          <Image src={logo} alt="" width={64} height={64} style={{ borderRadius: 16 }} unoptimized preload />
          <p className="brand-text" style={{ fontWeight: 700, fontSize: '1.25rem', alignItems: 'center' }}>
            {t('app.name')}
            <small style={{ display: 'block' }}>{t('app.by')}</small>
          </p>
          <span className="login-eyebrow">{t('auth.eyebrow')}</span>
          <h1>{t('auth.title')}</h1>
          <p className="muted">{t('auth.subtitle')}</p>
        </div>

        {params.get('next') && !sent ? <p className="notice">{t('auth.required')}</p> : null}

        {error ? (
          <div className="notice notice-error" role="alert">
            {error}
          </div>
        ) : null}

        {!sent ? (
          <form className="stack" onSubmit={requestCode} noValidate>
            <fieldset className="segmented" style={{ alignSelf: 'center' }} aria-label={t('auth.title')}>
              {(['email', 'sms'] as const).map((c) => (
                <label key={c} className="segmented-item">
                  <input type="radio" name="channel" checked={channel === c} onChange={() => (setChannel(c), setError(null))} />
                  <span>{c === 'email' ? t('auth.useEmail') : t('auth.usePhone')}</span>
                </label>
              ))}
            </fieldset>
            {channel === 'email' ? (
              <label className="field">
                <span>{t('auth.email')}</span>
                <input className="input" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
            ) : (
              <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'flex-end' }}>
                <label className="field" style={{ width: '9.5rem', flex: 'none' }}>
                  <span>{t('auth.country')}</span>
                  <select className="select" value={dial} onChange={(e) => setDial(e.target.value)}>
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.dial}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field" style={{ flex: 1 }}>
                  <span>{t('auth.phone')}</span>
                  <input className="input" type="tel" inputMode="tel" autoComplete="tel-national" required value={phone} onChange={(e) => setPhone(e.target.value)} />
                </label>
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? t('common.loading') : t('auth.sendCode')}
            </button>
          </form>
        ) : (
          <form className="stack" onSubmit={verify} noValidate>
            <p>{t('auth.codeSent', { to: maskDestination(sent.destination) })}</p>
            <label className="field">
              <span>{t('auth.code')}</span>
              <input
                className="input otp-input"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                required
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d০-৯०-९]/g, '').replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6)).replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966)))}
              />
            </label>
            <label className="field">
              <span>
                {t('auth.name')} <span className="muted">({t('common.optional')})</span>
              </span>
              <input className="input" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
              <span className="hint">{t('auth.nameHelp')}</span>
            </label>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? t('common.loading') : t('auth.verify')}
            </button>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setSent(null), setError(null))}>
                {t('auth.changeDestination')}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={wait > 0 || busy} onClick={() => void requestCode()}>
                {wait > 0 ? t('auth.resendIn', { n: wait }) : t('auth.resend')}
              </button>
            </div>
          </form>
        )}

        <SocialSignIn onSignedIn={finish} onError={(m) => setError(m ?? t('auth.providerFailed'))} />

        <p className="muted small" style={{ textAlign: 'center' }}>
          {t('legal.agree')}
        </p>

        <OrgMark className="login-org" />
      </main>
      <footer className="login-foot stack" style={{ gap: 8 }}>
        <LegalLinks />
        <PoweredBy />
      </footer>
    </div>
  );
}
