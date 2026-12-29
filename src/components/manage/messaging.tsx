'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import { api } from '@/lib/api';
import {
  AUDIENCES,
  channelsOf,
  fits,
  isSameForAll,
  messageFor,
  PLACEHOLDERS,
  recipientOf,
  settingsOf,
  smsUri,
  unknownPlaceholders,
  whatsappUri,
  type Audience,
  type Channel,
  type LogEntry,
  type MessagingSettings,
  type Recipient,
  type Template,
} from '@/lib/staff';
import { useFormat, useT } from '../locale-provider';
import { Empty, ErrorState, Loading, PageHeader } from '../ui';
import { StaffOnly } from './staff';

const CHANNEL_NAME: Record<Channel, string> = { sms: 'SMS', whatsapp: 'WhatsApp' };
const isIos = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);

/** Opens the phone's SMS app (same tab, the browser hands it over) or WhatsApp (new tab). */
function openLink(url: string) {
  if (url.startsWith('sms:')) window.location.href = url;
  else window.open(url, '_blank', 'noopener,noreferrer');
}

function Composer() {
  const t = useT();
  const [audience, setAudience] = useState<Audience>('members');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [pickedChannel, setChannel] = useState<Channel | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [body, setBody] = useState('');
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const [warn, setWarn] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const data = useQuery({
    queryKey: ['staff', 'messaging', 'recipients', audience, q],
    queryFn: async () => {
      const j = await api<{ settings?: Partial<MessagingSettings>; recipients?: Record<string, unknown>[] }>('/admin/messaging/recipients', { query: { audience, q: q.trim(), limit: 500 } });
      return { settings: settingsOf(j.settings), people: (j.recipients ?? []).map(recipientOf) };
    },
  });
  const templates = useQuery({ queryKey: ['staff', 'messaging', 'templates'], queryFn: () => api<Template[]>('/admin/messaging/templates/active'), staleTime: 5 * 60_000 });

  const settings = data.data?.settings;
  const channels = settings ? channelsOf(settings) : (['sms', 'whatsapp'] as Channel[]);
  const channel = pickedChannel && channels.includes(pickedChannel) ? pickedChannel : (channels[0] ?? null);
  const people = data.data?.people ?? [];
  const usable = (templates.data ?? []).filter((x) => !channel || fits(x, channel));
  const ready = !!body.trim() && !!channel;
  const unknown = unknownPlaceholders(body);

  function insert(key: string) {
    const el = area.current;
    const token = `{${key}}`;
    const at = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    setBody(body.slice(0, at) + token + body.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(at + token.length, at + token.length);
    });
  }

  function log(c: Channel, entries: { userId?: string; phone: string; body: string }[]) {
    // The message itself goes through the phone; a missed log line is not worth stopping for.
    void api('/admin/messaging/log', { method: 'POST', body: { channel: c, ...(template ? { templateId: template.id } : {}), entries } }).catch(() => undefined);
  }

  function sendTo(r: Recipient, c: Channel, s: MessagingSettings) {
    setWarn(null);
    const text = messageFor(body, r.vars, s.signature);
    if (c === 'whatsapp' && !r.whatsapp) return setWarn(t('staff.noWhatsApp'));
    openLink(c === 'sms' ? smsUri([r.phone], text, isIos()) : whatsappUri(r.whatsapp!, text));
    setDone((d) => new Set(d).add(r.userId));
    log(c, [{ userId: r.userId, phone: r.phone, body: text }]);
  }

  function sendGroup(s: MessagingSettings) {
    const text = messageFor(body, { org: s.org }, s.signature);
    openLink(smsUri(people.map((r) => r.phone), text, isIos()));
    setDone((d) => new Set([...d, ...people.map((r) => r.userId)]));
    log('sms', people.map((r) => ({ userId: r.userId, phone: r.phone, body: text })));
  }

  const onSearch = (e: FormEvent) => (e.preventDefault(), setQ(search));

  return (
    <div className="stack-lg">
      <p className="notice" role="note">
        {t('staff.howItWorks')}
      </p>
      <fieldset className="stack" style={{ gap: 6, border: 0, padding: 0, margin: 0 }}>
        <legend className="small" style={{ fontWeight: 600, marginBottom: 6 }}>
          {t('staff.sendTo')}
        </legend>
        <div className="row" role="radiogroup" aria-label={t('staff.sendTo')}>
          {AUDIENCES.map((a) => (
            <button key={a} type="button" role="radio" aria-checked={audience === a} className={`chip${audience === a ? ' chip-accent' : ''}`} onClick={() => setAudience(a)}>
              {t(`staff.audience.${a}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <form role="search" className="row" style={{ flexWrap: 'nowrap' }} onSubmit={onSearch}>
        <label className="field" style={{ flex: 1 }}>
          <span className="sr-only">{t('staff.searchPeople')}</span>
          <input className="input" type="search" placeholder={t('staff.searchPeople')} value={search} onChange={(e) => (setSearch(e.target.value), e.target.value ? null : setQ(''))} />
        </label>
        <button type="submit" className="btn">
          {t('common.search')}
        </button>
      </form>

      {settings && !channels.length ? (
        <p className="notice notice-warn">{t('staff.messagingOff')}</p>
      ) : (
        <div className="stack">
          {channels.length > 1 ? (
            <fieldset className="segmented" style={{ alignSelf: 'flex-start' }} aria-label={t('staff.channel')}>
              {channels.map((c) => (
                <label key={c} className="segmented-item">
                  <input type="radio" name="channel" checked={channel === c} onChange={() => setChannel(c)} />
                  <span>{CHANNEL_NAME[c]}</span>
                </label>
              ))}
            </fieldset>
          ) : null}
          {usable.length ? (
            <label className="field">
              <span>{t('staff.template')}</span>
              <select
                className="select"
                value={template?.id ?? ''}
                onChange={(e) => {
                  const x = usable.find((u) => u.id === e.target.value) ?? null;
                  setTemplate(x);
                  if (x) setBody(x.body);
                }}
              >
                <option value="">{t('staff.chooseTemplate')}</option>
                {usable.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="field">
            <span>{t('staff.message')}</span>
            <textarea ref={area} className="input" rows={5} value={body} onChange={(e) => setBody(e.target.value)} />
          </label>
          <div className="row" aria-label={t('staff.insert')} role="group" style={{ gap: 6 }}>
            {PLACEHOLDERS.map((p) => (
              <button key={p} type="button" className="chip" onClick={() => insert(p)}>
                {`{${p}}`}
              </button>
            ))}
          </div>
          {unknown.length ? <p className="small notice-warn notice">{t('staff.unknownPlaceholders', { list: unknown.map((k) => `{${k}}`).join(', ') })}</p> : null}
          {settings?.signature.trim() ? <p className="muted small">{t('staff.signatureAdded', { signature: settings.signature.trim() })}</p> : null}
          {channel === 'sms' && ready && settings && people.length > 1 && isSameForAll(body) ? (
            <button type="button" className="btn self-start" onClick={() => sendGroup(settings)}>
              {t('staff.groupSms', { n: people.length })}
            </button>
          ) : null}
        </div>
      )}

      {warn ? (
        <p className="notice notice-warn" role="alert">
          {warn}
        </p>
      ) : null}

      <section className="stack" aria-labelledby="msg-people-h">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 id="msg-people-h" style={{ fontSize: '1.05rem' }}>
            {t('staff.people', { n: people.length })}
          </h2>
          {done.size ? <span className="muted small">{t('staff.opened', { n: done.size })}</span> : null}
        </div>
        {data.isPending ? (
          <Loading lines={4} />
        ) : data.error ? (
          <ErrorState error={data.error} onRetry={() => void data.refetch()} />
        ) : !people.length ? (
          <Empty>{t('staff.noPeople')}</Empty>
        ) : (
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
            {people.map((r) => {
              const can = ready && settings && (channel === 'sms' || !!r.whatsapp);
              return (
                <li key={r.userId} className="card row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <span className="stack" style={{ gap: 2 }}>
                    <strong>
                      {done.has(r.userId) ? <span aria-label={t('staff.openedOne')}>✓ </span> : null}
                      {r.name || r.phone}
                    </strong>
                    <span className="muted small">{[r.phone, r.memberNo, r.owedMonths > 0 && r.vars.owed ? t('staff.owes', { amount: r.vars.owed }) : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  {channel ? (
                    <button type="button" className="btn btn-sm btn-primary" disabled={!can} onClick={() => settings && sendTo(r, channel, settings)}>
                      {t(channel === 'sms' ? 'staff.sendSms' : 'staff.sendWhatsApp')}
                    </button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

/** `/manage/messages`: pick people, write or pick a message, and open SMS or WhatsApp for each. */
export function MessagingPage() {
  const t = useT();
  return (
    <StaffOnly allow="message">
      <div className="page">
        <PageHeader
          title={t('staff.messagePeople')}
          back="/sangathan"
          actions={
            <Link href="/manage/messages/log" className="btn btn-sm">
              {t('staff.messageLog')}
            </Link>
          }
        />
        <Composer />
      </div>
    </StaffOnly>
  );
}

function Log() {
  const t = useT();
  const f = useFormat();
  const q = useQuery({ queryKey: ['staff', 'messaging', 'log'], queryFn: () => api<LogEntry[]>('/admin/messaging/log', { query: { limit: 200 } }) });
  if (q.isPending) return <Loading lines={5} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (!q.data.length) return <Empty>{t('staff.noMessages')}</Empty>;
  return (
    <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, gap: 8 }}>
      {q.data.map((e, i) => (
        <li key={i} className="card stack" style={{ gap: 4 }}>
          <strong>
            {e.channel === 'whatsapp' ? 'WhatsApp' : 'SMS'} · {e.userName ? `${e.userName} · ${e.phone}` : e.phone}
          </strong>
          <span style={{ whiteSpace: 'pre-line' }}>{e.body}</span>
          <span className="muted small">
            {[`${f.date(e.createdAt)} ${f.time(e.createdAt)}`, e.sentBy ? t('staff.sentBy', { name: e.sentBy }) : null].filter(Boolean).join(' · ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** `/manage/messages/log`: messages staff opened their phone for, newest first. */
export function MessageLogPage() {
  const t = useT();
  return (
    <StaffOnly allow="message">
      <div className="page">
        <PageHeader title={t('staff.messageLog')} back="/manage/messages" />
        <Log />
      </div>
    </StaffOnly>
  );
}
