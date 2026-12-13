'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { pick } from '@/lib/i18n';
import { PIN_RE, type Challenge, type GatePass } from '@/lib/kids';
import { useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { ErrorState, Loading } from '../ui';
import { useKidsSettings } from './data';

/** Parental gate: the parent PIN when one is set, otherwise a grown-up arithmetic question. */
export function ParentalGate({ onPass }: { onPass: (pass: GatePass) => void }) {
  const { signedIn } = useSession();
  const settings = useKidsSettings();
  if (signedIn && settings.isPending) return <Loading lines={2} />;
  // With a PIN set, only the PIN opens the gate (a child may solve the sum).
  return signedIn && settings.data?.hasPin ? <PinGate onPass={onPass} /> : <ChallengeGate onPass={onPass} />;
}

function ChallengeGate({ onPass }: { onPass: (pass: GatePass) => void }) {
  const t = useT();
  const locale = useLocale();
  const [answer, setAnswer] = useState('');
  // A challenge is good for one try: fetch a fresh one after each wrong answer.
  const c = useQuery({ queryKey: ['kids', 'gate', 'challenge'], queryFn: () => api<Challenge>('/kids/gate/challenge'), staleTime: 0, gcTime: 0, refetchOnWindowFocus: false });
  const verify = useMutation({
    mutationFn: () => api<GatePass>('/kids/gate/challenge/verify', { method: 'POST', body: { challengeId: c.data!.challengeId, answer: Number(answer) } }),
    onSuccess: onPass,
    onError: () => {
      setAnswer('');
      void c.refetch();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (answer.trim() && c.data) verify.mutate();
  };
  if (c.isPending || c.isFetching) return <Loading lines={2} />;
  if (c.error) return <ErrorState error={c.error} onRetry={() => void c.refetch()} />;
  return (
    <form className="stack" onSubmit={submit}>
      <p className="small">{t('kids.gateHelp')}</p>
      <label className="field">
        <span className="gate-question">{pick(c.data.question, locale)}</span>
        <input className="input" inputMode="numeric" autoComplete="off" value={answer} onChange={(e) => setAnswer(e.target.value.replace(/[^\d-]/g, ''))} aria-label={t('kids.answer')} required style={{ maxWidth: 160 }} />
      </label>
      {verify.error ? (
        <p className="notice notice-error small" role="alert">
          {t('kids.wrongAnswer')}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={verify.isPending || !answer}>
        {t('common.submit')}
      </button>
    </form>
  );
}

function PinGate({ onPass }: { onPass: (pass: GatePass) => void }) {
  const t = useT();
  const [pin, setPin] = useState('');
  const verify = useMutation({
    mutationFn: () => api<GatePass>('/me/kids/gate/pin', { method: 'POST', body: { pin } }),
    onSuccess: onPass,
    onError: () => setPin(''),
  });
  const err = verify.error instanceof ApiError ? verify.error : null;
  const left = (err?.details as { attemptsLeft?: number } | undefined)?.attemptsLeft;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (PIN_RE.test(pin)) verify.mutate();
      }}
    >
      <label className="field">
        <span>{t('kids.pin')}</span>
        <input className="input" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} required style={{ maxWidth: 160 }} />
      </label>
      {err ? (
        <p className="notice notice-error small" role="alert">
          {err.status === 429 ? t('kids.pinLocked') : left != null ? t('kids.wrongPin', { n: left }) : err.message}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={verify.isPending || !PIN_RE.test(pin)}>
        {t('common.submit')}
      </button>
    </form>
  );
}
