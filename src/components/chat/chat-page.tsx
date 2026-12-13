'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { api, apiFetch, ApiError, newIdempotencyKey, toError } from '@/lib/api';
import { applyEvent, citationLabel, fromStored, newTurn, parseSSE, segments, sourceHref, type Conversation, type ConversationDetail, type Turn } from '@/lib/chat';
import { useFormat, useT } from '../locale-provider';
import { Dialog, Empty, ErrorState, Loading, PageHeader, RequireAuth } from '../ui';

const TRADITIONS = ['general', 'vaishnava', 'shaiva', 'shakta', 'smarta', 'advaita', 'dvaita', 'vishishtadvaita'] as const;
const K = { list: ['chat', 'conversations'] as const, one: (id: string) => ['chat', 'conversation', id] as const };

export function ChatPage() {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('chat.title')} subtitle={t('chat.intro')} back="/learn" />
      <RequireAuth>
        <Chat />
      </RequireAuth>
    </div>
  );
}

function Chat() {
  const t = useT();
  const qc = useQueryClient();
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [traditions, setTraditions] = useState<string[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const streaming = turns.some((x) => x.streaming);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [turns.length]);

  const update = (key: string, f: (x: Turn) => Turn) => setTurns((all) => all.map((x) => (x.key === key ? f(x) : x)));

  const ask = async (q: string) => {
    const key = newIdempotencyKey();
    setError(null);
    setTurns((all) => [...all, newTurn(key, q)]);
    const ctrl = new AbortController();
    abort.current = ctrl;
    try {
      const res = await apiFetch('/chat/ask', {
        method: 'POST',
        body: { question: q, conversationId: conversationId ?? undefined, traditions: traditions.length ? traditions : undefined, stream: true },
        headers: { Accept: 'text/event-stream' },
        signal: ctrl.signal,
      });
      if (!res.ok) throw await toError(res);
      if (!res.body) throw new ApiError(0, t('common.error'));
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const { events, rest } = parseSSE(buf + value);
        buf = rest;
        for (const ev of events) {
          update(key, (x) => applyEvent(x, ev));
          if (ev.event === 'meta' || ev.event === 'done') setConversationId(ev.data.conversationId);
        }
      }
      update(key, (x) => (x.streaming ? { ...x, streaming: false, status: x.status ?? (x.text ? 'answered' : 'error') } : x));
      void qc.invalidateQueries({ queryKey: K.list });
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') {
        update(key, (x) => ({ ...x, streaming: false, status: x.status ?? 'error', failed: x.text ? null : t('chat.stopped') }));
        return;
      }
      // Nothing was answered: drop the turn and give the question back.
      setTurns((all) => all.filter((x) => x.key !== key));
      setQuestion(q);
      setError(e);
    } finally {
      if (abort.current === ctrl) abort.current = null;
    }
  };

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const q = question.trim();
    if (q.length < 2 || streaming) return;
    setQuestion('');
    void ask(q);
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };
  const reset = () => {
    abort.current?.abort();
    setTurns([]);
    setConversationId(null);
    setError(null);
  };
  const open = async (id: string) => {
    setHistoryOpen(false);
    abort.current?.abort();
    setError(null);
    try {
      const c = await qc.fetchQuery({ queryKey: K.one(id), queryFn: () => api<ConversationDetail>(`/chat/conversations/${id}`), staleTime: 0 });
      setConversationId(c.id);
      setTurns(c.messages.map((m) => fromStored(m, c.id)));
    } catch (e) {
      setError(e);
    }
  };
  const rateLimited = error instanceof ApiError && error.status === 429;

  return (
    <div className="stack-lg">
      <div className="row">
        <button type="button" className="btn btn-sm" onClick={reset} disabled={!turns.length}>
          {t('chat.new')}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setHistoryOpen(true)}>
          {t('chat.conversations')}
        </button>
      </div>
      {!turns.length ? <p className="notice small">{t('chat.scope')}</p> : null}
      <ol className="chat-log" aria-live="polite" aria-busy={streaming}>
        {turns.map((x) => (
          <TurnView key={x.key} turn={x} onFeedback={(rating) => update(x.key, (y) => ({ ...y, feedback: rating }))} />
        ))}
      </ol>
      <div ref={endRef} />
      {error ? rateLimited ? <p className="notice notice-warn" role="alert">{t('chat.rateLimited')}</p> : <ErrorState error={error} /> : null}
      <form className="card stack chat-composer" onSubmit={submit}>
        <label htmlFor="chat-q" className="sr-only">
          {t('chat.placeholder')}
        </label>
        <textarea
          id="chat-q"
          className="textarea"
          rows={2}
          maxLength={1000}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={onKey}
          placeholder={t('chat.placeholder')}
          aria-describedby="chat-q-h"
        />
        <span id="chat-q-h" className="hint">
          {t('chat.enterHint')}
        </span>
        <details>
          <summary className="small">
            {t('chat.traditions')}
            {traditions.length ? ` (${traditions.length})` : ''}
          </summary>
          <div className="row" role="group" aria-label={t('chat.traditions')} style={{ marginTop: 8 }}>
            {TRADITIONS.map((tr) => {
              const on = traditions.includes(tr);
              return (
                <button key={tr} type="button" className={`chip chip-btn${on ? ' chip-accent' : ''}`} aria-pressed={on} onClick={() => setTraditions((all) => (on ? all.filter((x) => x !== tr) : [...all, tr]))}>
                  {t(`tradition.${tr}`)}
                </button>
              );
            })}
          </div>
        </details>
        <div className="row">
          {streaming ? (
            <button type="button" className="btn" onClick={() => abort.current?.abort()}>
              {t('chat.stop')}
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={question.trim().length < 2}>
              {t('chat.send')}
            </button>
          )}
        </div>
      </form>
      <HistoryDialog open={historyOpen} onClose={() => setHistoryOpen(false)} onOpen={(id) => void open(id)} current={conversationId} onDeleted={(id) => id === conversationId && reset()} />
    </div>
  );
}

function TurnView({ turn, onFeedback }: { turn: Turn; onFeedback: (rating: number) => void }) {
  const t = useT();
  const notFound = turn.status === 'not_found' || turn.status === 'refused' || turn.status === 'blocked';
  const failed = turn.status === 'error' || !!turn.failed;
  return (
    <li className="stack" style={{ gap: 8 }}>
      <div className="chat-q">{turn.question}</div>
      <div className={`chat-a${notFound ? ' chat-a-muted' : ''}${failed ? ' chat-a-error' : ''}`}>
        {turn.streaming && !turn.text ? (
          <span className="muted" role="status">
            {t('chat.thinking')}
          </span>
        ) : (
          <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
            {segments(turn.text || turn.failed || '', turn.marks).map((s, i) =>
              'n' in s ? (
                <a key={i} href={`#cite-${turn.key}-${s.n}`} className="chat-cite" aria-label={t('chat.citation', { n: s.n })}>
                  {s.n}
                </a>
              ) : (
                <span key={i}>{s.text}</span>
              ),
            )}
            {turn.streaming ? <span className="chat-caret" aria-hidden="true" /> : null}
          </p>
        )}
        {notFound && !turn.streaming ? <p className="muted small" style={{ margin: '8px 0 0' }}>{t('chat.notFoundHelp')}</p> : null}
        {turn.citations.length ? <Citations turn={turn} /> : null}
        {!turn.streaming && turn.messageId && turn.status !== 'error' ? <Feedback turn={turn} onFeedback={onFeedback} /> : null}
      </div>
    </li>
  );
}

function Citations({ turn }: { turn: Turn }) {
  const t = useT();
  return (
    <section className="stack" style={{ gap: 6, marginTop: 12 }} aria-label={t('chat.sources')}>
      <h3 className="eyebrow">{t('chat.sources')}</h3>
      <ol className="chat-sources">
        {[...turn.citations]
          .sort((a, b) => a.n - b.n)
          .map((c) => {
            const href = sourceHref(c);
            const label = citationLabel(c, t('chat.page'));
            return (
              <li key={c.n} id={`cite-${turn.key}-${c.n}`}>
                <span className="chat-cite" aria-hidden="true">
                  {c.n}
                </span>{' '}
                {href ? (
                  href.startsWith('/') ? (
                    <Link href={href}>{label}</Link>
                  ) : (
                    <a href={href} target="_blank" rel="noopener noreferrer">
                      {label}
                    </a>
                  )
                ) : (
                  <strong>{label}</strong>
                )}
                {c.citedText ? <blockquote className="chat-quote">{c.citedText}</blockquote> : null}
                <span className="muted tiny">
                  {t('common.license')}: {c.license}
                </span>
              </li>
            );
          })}
      </ol>
    </section>
  );
}

function Feedback({ turn, onFeedback }: { turn: Turn; onFeedback: (rating: number) => void }) {
  const t = useT();
  const [flagOpen, setFlagOpen] = useState(false);
  const [reason, setReason] = useState('');
  const rate = useMutation({
    mutationFn: (rating: 1 | -1) => api(`/chat/messages/${turn.messageId}/feedback`, { method: 'POST', body: { rating } }),
    onSuccess: (_d, rating) => onFeedback(rating),
  });
  const flag = useMutation({
    mutationFn: () => api(`/chat/messages/${turn.messageId}/flag`, { method: 'POST', body: { reason: reason.trim() } }),
    onSuccess: () => setFlagOpen(false),
  });
  return (
    <div className="row" style={{ marginTop: 10, gap: 6 }}>
      {([1, -1] as const).map((r) => (
        <button key={r} type="button" className={`btn btn-sm${turn.feedback === r ? ' btn-primary' : ' btn-ghost'}`} aria-pressed={turn.feedback === r} disabled={rate.isPending} onClick={() => rate.mutate(r)}>
          {r === 1 ? `👍 ${t('chat.helpful')}` : `👎 ${t('chat.notHelpful')}`}
        </button>
      ))}
      {flag.isSuccess ? (
        <span role="status" className="muted small">
          {t('chat.flagged')}
        </span>
      ) : (
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setFlagOpen(true)}>
          {t('chat.flag')}
        </button>
      )}
      {rate.error ? <span className="small" role="alert" style={{ color: 'var(--danger)' }}>{t('common.error')}</span> : null}
      <Dialog open={flagOpen} onClose={() => setFlagOpen(false)} title={t('chat.flag')}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length >= 2) flag.mutate();
          }}
        >
          <label className="field">
            <span>{t('chat.flagReason')}</span>
            <textarea className="textarea" rows={3} minLength={2} maxLength={500} required value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
          {flag.error ? <ErrorState error={flag.error} /> : null}
          <button type="submit" className="btn btn-primary" disabled={flag.isPending || reason.trim().length < 2} style={{ alignSelf: 'flex-start' }}>
            {t('common.submit')}
          </button>
        </form>
      </Dialog>
    </div>
  );
}

function HistoryDialog({ open, onClose, onOpen, current, onDeleted }: { open: boolean; onClose: () => void; onOpen: (id: string) => void; current: string | null; onDeleted: (id: string) => void }) {
  const t = useT();
  const f = useFormat();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: K.list, queryFn: () => api<Conversation[]>('/chat/conversations'), enabled: open });
  const del = useMutation({
    mutationFn: (id: string) => api(`/chat/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: (_d, id) => {
      qc.setQueryData<Conversation[]>(K.list, (old) => old?.filter((c) => c.id !== id));
      onDeleted(id);
    },
  });
  return (
    <Dialog open={open} onClose={onClose} title={t('chat.conversations')}>
      {q.isPending ? (
        <Loading lines={3} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.length ? (
        <Empty>{t('chat.noConversations')}</Empty>
      ) : (
        <ul className="list">
          {q.data.map((c) => (
            <li key={c.id} className="list-item" style={{ gap: 6 }}>
              <button type="button" className="chat-hist" onClick={() => onOpen(c.id)} aria-current={c.id === current ? 'true' : undefined}>
                <span>{c.title || t('chat.untitled')}</span>
                <span className="muted tiny">{f.date(c.updatedAt, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
              </button>
              <button type="button" className="icon-btn" aria-label={`${t('common.delete')}: ${c.title || t('chat.untitled')}`} disabled={del.isPending} onClick={() => del.mutate(c.id)}>
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
