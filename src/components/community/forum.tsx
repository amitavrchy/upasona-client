'use client';

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { api, newIdempotencyKey } from '@/lib/api';
import { nextVote, parseTags, REPORT_REASONS, type ForumCategory, type ForumPost, type ForumPostItem, type ForumSort, type ReportReason } from '@/lib/community';
import { pick } from '@/lib/i18n';
import { useFormat, useLocale, useT } from '../locale-provider';
import { useSession } from '../session';
import { Dialog, Empty, ErrorState, Loading, PageHeader, RequireAuth, SignInPrompt, useHydrated } from '../ui';

const PAGE = 20;
const SORTS: ForumSort[] = ['active', 'new', 'top', 'unanswered'];

function useCategories() {
  return useQuery({ queryKey: ['forum', 'categories'], queryFn: () => api<ForumCategory[]>('/forum/categories'), staleTime: 10 * 60_000 });
}

// ---------- list ----------

export function ForumHome() {
  const t = useT();
  const locale = useLocale();
  const f = useFormat();
  const hydrated = useHydrated();
  const { signedIn } = useSession();
  const cats = useCategories();
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState<ForumSort>('active');
  const [q, setQ] = useState('');
  const [tag, setTag] = useState('');
  const term = useDeferredValue(q.trim().length >= 2 ? q.trim() : '');
  const list = useInfiniteQuery({
    queryKey: ['forum', 'posts', category, sort, term, tag],
    queryFn: ({ pageParam }) => api<ForumPostItem[]>('/forum/posts', { query: { category: category || undefined, sort, q: term || undefined, tag: tag || undefined, limit: PAGE, offset: pageParam } }),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
    enabled: hydrated,
  });
  const items = list.data?.pages.flat() ?? [];
  const catName = (id: string) => {
    const c = cats.data?.find((x) => x.id === id);
    return c ? pick(c.name, locale) : '';
  };
  return (
    <div className="page">
      <PageHeader
        title={t('forum.title')}
        subtitle={t('forum.subtitle')}
        back="/sangathan"
        actions={
          hydrated && signedIn ? (
            <Link href={`/forum/new${category ? `?category=${encodeURIComponent(category)}` : ''}`} className="btn btn-sm btn-primary">
              {t('forum.newPost')}
            </Link>
          ) : null
        }
      />
      <div className="stack">
        <div className="chips-scroll row" role="group" aria-label={t('forum.category')}>
          <button type="button" className={`chip chip-btn${!category ? ' chip-accent' : ''}`} aria-pressed={!category} onClick={() => setCategory('')}>
            {t('common.all')}
          </button>
          {(hydrated ? cats.data : undefined)?.map((c) => (
            <button key={c.id} type="button" className={`chip chip-btn${category === c.slug ? ' chip-accent' : ''}`} aria-pressed={category === c.slug} onClick={() => setCategory(c.slug)}>
              {pick(c.name, locale)} <span className="muted tiny">{f.number(c.posts)}</span>
            </button>
          ))}
        </div>
        <div className="row">
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('forum.search')} aria-label={t('forum.search')} style={{ flex: 2, minWidth: 180 }} />
          <select className="select" value={sort} onChange={(e) => setSort(e.target.value as ForumSort)} aria-label={t('forum.sortLabel')} style={{ flex: 1, minWidth: 120 }}>
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {t(`forum.sort.${s}`)}
              </option>
            ))}
          </select>
        </div>
        {tag ? (
          <button type="button" className="chip chip-btn chip-accent" style={{ alignSelf: 'flex-start' }} onClick={() => setTag('')} aria-label={`${t('common.close')} #${tag}`}>
            #{tag} ✕
          </button>
        ) : null}
        {!hydrated || list.isPending ? (
          <Loading lines={4} />
        ) : list.error ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : !items.length ? (
          <Empty>{t('forum.empty')}</Empty>
        ) : (
          <>
            <ul className="list" aria-live="polite">
              {items.map((p) => (
                <li key={p.id} className="list-item stack" style={{ alignItems: 'stretch', gap: 4 }}>
                  <Link href={`/forum/${p.id}`} style={{ color: 'inherit' }}>
                    <strong>
                      {p.pinned ? '📌 ' : ''}
                      {p.title}
                    </strong>
                  </Link>
                  <span className="muted small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                    {p.excerpt}
                  </span>
                  <span className="row muted tiny" style={{ gap: 8 }}>
                    <span>▲ {p.score}</span>
                    <span className={p.accepted ? 'chip chip-success tiny' : undefined}>{t('forum.answers', { n: p.answerCount })}</span>
                    <span>{catName(p.categoryId)}</span>
                    <span>
                      {p.author.name ?? '—'} · {f.date(p.lastActivityAt, { day: 'numeric', month: 'short' })}
                    </span>
                    {p.locked ? <span>🔒</span> : null}
                    {p.tags.map((tg) => (
                      <button key={tg} type="button" className="chip chip-btn tiny" onClick={() => setTag(tg)}>
                        #{tg}
                      </button>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
            {list.hasNextPage ? (
              <button type="button" className="btn btn-ghost" onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>
                {list.isFetchingNextPage ? t('common.loading') : t('common.loadMore')}
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

// ---------- new / edit ----------

export function NewPostPage({ category }: { category?: string }) {
  const t = useT();
  return (
    <div className="page">
      <PageHeader title={t('forum.newPost')} back="/forum" />
      <RequireAuth>
        <PostForm initialCategory={category} />
      </RequireAuth>
    </div>
  );
}

function PostForm({ initialCategory, edit, onDone }: { initialCategory?: string; edit?: ForumPost; onDone?: () => void }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const qc = useQueryClient();
  const cats = useCategories();
  const open = cats.data?.filter((c) => !c.locked) ?? [];
  const [categoryId, setCategoryId] = useState(edit?.categoryId ?? '');
  const [title, setTitle] = useState(edit?.title ?? '');
  const [body, setBody] = useState(edit?.body ?? '');
  const [tags, setTags] = useState(edit?.tags.join(', ') ?? '');
  const [key] = useState(newIdempotencyKey);
  const chosen = categoryId || open.find((c) => c.slug === initialCategory || c.id === initialCategory)?.id || open[0]?.id || '';
  const save = useMutation({
    mutationFn: () =>
      edit
        ? api<ForumPost>(`/forum/posts/${edit.id}`, { method: 'PATCH', body: { title: title.trim(), body: body.trim(), tags: parseTags(tags) } })
        : api<ForumPost & { moderation: string }>('/forum/posts', { method: 'POST', idempotencyKey: key, body: { categoryId: chosen, title: title.trim(), body: body.trim(), tags: parseTags(tags), locale } }),
    onSuccess: (p) => {
      void qc.invalidateQueries({ queryKey: ['forum'] });
      if (onDone) onDone();
      else router.push(`/forum/${p.id}`);
    },
  });
  const valid = title.trim().length >= 8 && body.trim().length >= 10 && (!!edit || !!chosen);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) save.mutate();
  };
  if (!edit && cats.isPending) return <Loading lines={3} />;
  return (
    <form className="card stack" onSubmit={onSubmit}>
      {!edit ? (
        <label className="field">
          <span>{t('forum.category')}</span>
          <select className="select" value={chosen} onChange={(e) => setCategoryId(e.target.value)} required>
            {open.map((c) => (
              <option key={c.id} value={c.id}>
                {pick(c.name, locale)}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <label className="field">
        <span>{t('forum.postTitle')}</span>
        <input className="input" required minLength={8} maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('forum.postBody')}</span>
        <textarea className="textarea" required minLength={10} maxLength={10_000} rows={8} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      <label className="field">
        <span>{t('forum.tags')}</span>
        <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder={t('common.optional')} />
      </label>
      <p className="muted tiny">{t('forum.guidelines')}</p>
      {save.error ? <ErrorState error={save.error} /> : null}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={!valid || save.isPending}>
          {save.isPending ? t('common.loading') : edit ? t('common.save') : t('common.submit')}
        </button>
        {onDone ? (
          <button type="button" className="btn btn-ghost" onClick={onDone}>
            {t('common.cancel')}
          </button>
        ) : null}
      </div>
    </form>
  );
}

// ---------- thread ----------

function Votes({ type, id, score, myVote, disabled }: { type: 'post' | 'answer'; id: string; score: number; myVote: number; disabled: boolean }) {
  const t = useT();
  const [state, setState] = useState({ score, myVote });
  const vote = useMutation({
    mutationFn: (value: -1 | 0 | 1) => api<{ score: number; myVote: number }>(`/forum/${type}/${id}/vote`, { method: 'PUT', body: { value } }),
    onSuccess: (r) => setState(r),
  });
  return (
    <div className="stack" style={{ alignItems: 'center', gap: 0, minWidth: 40 }}>
      <button type="button" className="icon-btn" aria-label={t('forum.upvote')} aria-pressed={state.myVote === 1} disabled={disabled || vote.isPending} onClick={() => vote.mutate(nextVote(state.myVote, 1))} style={state.myVote === 1 ? { color: 'var(--accent)' } : undefined}>
        ▲
      </button>
      <span aria-label={t('forum.score', { n: state.score })}>{state.score}</span>
      <button type="button" className="icon-btn" aria-label={t('forum.downvote')} aria-pressed={state.myVote === -1} disabled={disabled || vote.isPending} onClick={() => vote.mutate(nextVote(state.myVote, -1))} style={state.myVote === -1 ? { color: 'var(--accent)' } : undefined}>
        ▼
      </button>
    </div>
  );
}

function ReportButton({ type, id }: { type: 'post' | 'answer'; id: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>('spam');
  const [note, setNote] = useState('');
  const report = useMutation({ mutationFn: () => api(`/forum/${type}/${id}/report`, { method: 'POST', body: { reason, note: note.trim() || undefined } }) });
  if (report.isSuccess)
    return (
      <span className="muted tiny" role="status">
        {t('forum.reported')}
      </span>
    );
  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(true)}>
        {t('forum.report')}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t('forum.report')}>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            report.mutate(undefined, { onSuccess: () => setOpen(false) });
          }}
        >
          <label className="field">
            <span>{t('forum.reportReason')}</span>
            <select className="select" value={reason} onChange={(e) => setReason(e.target.value as ReportReason)}>
              {REPORT_REASONS.map((r) => (
                <option key={r} value={r}>
                  {t(`forum.reason.${r}`)}
                </option>
              ))}
            </select>
          </label>
          <textarea className="textarea" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('common.optional')} aria-label={t('forum.reportReason')} />
          {report.error ? <ErrorState error={report.error} /> : null}
          <button type="submit" className="btn btn-primary" disabled={report.isPending}>
            {t('common.submit')}
          </button>
        </form>
      </Dialog>
    </>
  );
}

export function ThreadPage({ id }: { id: string }) {
  const t = useT();
  const f = useFormat();
  const hydrated = useHydrated();
  const router = useRouter();
  const qc = useQueryClient();
  const { signedIn, user } = useSession();
  const [editing, setEditing] = useState(false);
  const q = useQuery({ queryKey: ['forum', 'post', id, signedIn], queryFn: () => api<ForumPost>(`/forum/posts/${id}`), enabled: hydrated });
  const p = hydrated ? q.data : undefined;
  const refresh = () => void qc.invalidateQueries({ queryKey: ['forum', 'post', id] });
  const del = useMutation({
    mutationFn: () => api(`/forum/posts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['forum'] });
      router.push('/forum');
    },
  });
  const accept = useMutation({ mutationFn: (answerId: string) => api(`/forum/posts/${id}/accepted`, { method: 'PUT', body: { answerId } }), onSuccess: refresh });
  const mine = !!p && !!user && p.userId === user.id;
  const locked = !!p?.lockedAt;
  return (
    <div className="page">
      <PageHeader title={t('forum.title')} back="/forum" />
      {!p && (!hydrated || q.isPending) ? (
        <Loading lines={5} />
      ) : q.error || !p ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="stack-lg">
          {p.status === 'pending' ? <p className="notice">{t('forum.held')}</p> : null}
          {editing ? (
            <PostForm edit={p} onDone={() => (setEditing(false), refresh())} />
          ) : (
            <article className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
              <Votes type="post" id={p.id} score={p.score} myVote={p.myVote} disabled={!signedIn || mine} />
              <div className="stack" style={{ flex: 1, minWidth: 0, gap: 6 }}>
                <h1 style={{ fontSize: '1.3rem', margin: 0 }}>{p.title}</h1>
                <span className="muted tiny">
                  {p.author.name ?? '—'} · {f.date(p.createdAt)}
                  {p.editedAt ? ` · ${t('forum.edited')}` : ''}
                </span>
                <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: 0 }}>{p.body}</p>
                {p.tags.length ? (
                  <span className="row tiny" style={{ gap: 6 }}>
                    {p.tags.map((tg) => (
                      <span key={tg} className="chip">
                        #{tg}
                      </span>
                    ))}
                  </span>
                ) : null}
                <div className="row">
                  {mine ? (
                    <>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>
                        {t('common.edit')}
                      </button>
                      <button type="button" className="btn btn-sm btn-ghost" disabled={del.isPending} onClick={() => window.confirm(t('forum.deleteConfirm')) && del.mutate()}>
                        {t('common.delete')}
                      </button>
                    </>
                  ) : signedIn ? (
                    <ReportButton type="post" id={p.id} />
                  ) : null}
                </div>
                {del.error ? <ErrorState error={del.error} /> : null}
              </div>
            </article>
          )}
          <section className="stack" aria-labelledby="fr-ans-h">
            <h2 id="fr-ans-h" className="eyebrow">
              {t('forum.answers', { n: p.answers.length })}
            </h2>
            {!p.answers.length ? <p className="muted small">{t('forum.noAnswers')}</p> : null}
            <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {p.answers.map((a) => (
                <li key={a.id} className="card row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', borderColor: a.accepted ? 'var(--success)' : undefined }}>
                  <Votes type="answer" id={a.id} score={a.score} myVote={a.myVote} disabled={!signedIn || a.userId === user?.id} />
                  <div className="stack" style={{ flex: 1, minWidth: 0, gap: 6 }}>
                    {a.accepted ? <span className="chip chip-success" style={{ alignSelf: 'flex-start' }}>✓ {t('forum.accepted')}</span> : null}
                    {a.status === 'pending' ? <span className="chip chip-warn" style={{ alignSelf: 'flex-start' }}>{t('forum.pending')}</span> : null}
                    <AnswerBody answer={a} mine={a.userId === user?.id} onChange={refresh} />
                    <span className="muted tiny">
                      {a.author.name ?? '—'} · {f.date(a.createdAt)}
                    </span>
                    <div className="row">
                      {mine && !a.accepted && a.userId !== user?.id ? (
                        <button type="button" className="btn btn-sm" disabled={accept.isPending} onClick={() => accept.mutate(a.id)}>
                          {t('forum.accept')}
                        </button>
                      ) : null}
                      {signedIn && a.userId !== user?.id ? <ReportButton type="answer" id={a.id} /> : null}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {accept.error ? <ErrorState error={accept.error} /> : null}
          </section>
          {locked ? <p className="notice">{t('forum.locked')}</p> : signedIn ? <AnswerForm postId={p.id} onDone={refresh} /> : <SignInPrompt message="forum.signInToAnswer" />}
        </div>
      )}
    </div>
  );
}

function AnswerBody({ answer, mine, onChange }: { answer: ForumPost['answers'][number]; mine: boolean; onChange: () => void }) {
  const t = useT();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(answer.body);
  const save = useMutation({ mutationFn: () => api(`/forum/answers/${answer.id}`, { method: 'PATCH', body: { body: body.trim() } }), onSuccess: () => (setEditing(false), onChange()) });
  const del = useMutation({ mutationFn: () => api(`/forum/answers/${answer.id}`, { method: 'DELETE' }), onSuccess: onChange });
  if (editing)
    return (
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (body.trim().length >= 2) save.mutate();
        }}
      >
        <textarea className="textarea" rows={4} maxLength={10_000} value={body} onChange={(e) => setBody(e.target.value)} aria-label={t('forum.answer')} />
        {save.error ? <ErrorState error={save.error} /> : null}
        <div className="row">
          <button type="submit" className="btn btn-sm btn-primary" disabled={save.isPending}>
            {t('common.save')}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </button>
        </div>
      </form>
    );
  return (
    <>
      <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', margin: 0 }}>{answer.body}</p>
      {mine ? (
        <div className="row">
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setEditing(true)}>
            {t('common.edit')}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" disabled={del.isPending} onClick={() => window.confirm(t('forum.deleteConfirm')) && del.mutate()}>
            {t('common.delete')}
          </button>
        </div>
      ) : null}
      {del.error ? <ErrorState error={del.error} /> : null}
    </>
  );
}

function AnswerForm({ postId, onDone }: { postId: string; onDone: () => void }) {
  const t = useT();
  const [body, setBody] = useState('');
  const [key, setKey] = useState(newIdempotencyKey);
  const post = useMutation({
    mutationFn: () => api<{ moderation: string }>(`/forum/posts/${postId}/answers`, { method: 'POST', idempotencyKey: key, body: { body: body.trim() } }),
    onSuccess: () => {
      setBody('');
      setKey(newIdempotencyKey());
      onDone();
    },
  });
  return (
    <form
      className="card stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim().length >= 2) post.mutate();
      }}
    >
      <label className="field">
        <span>{t('forum.answer')}</span>
        <textarea className="textarea" rows={4} required minLength={2} maxLength={10_000} value={body} onChange={(e) => setBody(e.target.value)} />
      </label>
      {post.data?.moderation === 'held_for_review' ? (
        <p className="notice" role="status">
          {t('forum.held')}
        </p>
      ) : null}
      {post.error ? <ErrorState error={post.error} /> : null}
      <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }} disabled={body.trim().length < 2 || post.isPending}>
        {post.isPending ? t('common.loading') : t('forum.postAnswer')}
      </button>
    </form>
  );
}
