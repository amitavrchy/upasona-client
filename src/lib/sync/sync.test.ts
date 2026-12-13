import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SyncEngine, type KV } from './engine';
import { applyPull, enqueueItem, localView, removeSent, toChanges, type OutboxItem } from './queue';

const item = (domain: string, id: string, at: string, extra: Record<string, unknown> = {}): OutboxItem => ({ domain, record: { id, clientUpdatedAt: at, ...extra } });

describe('queue', () => {
  it('coalesces edits of the same record, newest wins', () => {
    let q: OutboxItem[] = [];
    q = enqueueItem(q, item('a', '1', '2026-01-01T00:00:01Z', { v: 1 }));
    q = enqueueItem(q, item('a', '2', '2026-01-01T00:00:01Z'));
    q = enqueueItem(q, item('a', '1', '2026-01-01T00:00:03Z', { v: 3 }));
    q = enqueueItem(q, item('a', '1', '2026-01-01T00:00:02Z', { v: 2 }));
    expect(q.map((o) => [o.record.id, o.record.v])).toEqual([['2', undefined], ['1', 3]]);
    expect(toChanges(q)).toEqual({ a: [q[0]!.record, q[1]!.record] });
  });

  it('keeps edits made after a batch was taken', () => {
    const sent = [item('a', '1', 't1'), item('a', '2', 't1')];
    const outbox = [item('a', '1', 't2'), item('a', '2', 't1'), item('b', '3', 't1')];
    expect(removeSent(outbox, sent).map((o) => o.record.id)).toEqual(['1', '3']);
  });

  it('merges pulls into the mirror and overlays queued edits', () => {
    const { mirror, changed } = applyPull({ a: { x: { id: 'x', v: 0 }, y: { id: 'y' } } }, { serverTime: 't', changes: { a: { upserts: [{ id: 'x', v: 1 }, { id: 'z' }], deletes: ['y'] }, b: { upserts: [], deletes: [] } } });
    expect(changed).toEqual(['a']);
    expect(Object.keys(mirror.a!).sort()).toEqual(['x', 'z']);
    const view = localView(mirror, [item('a', 'z', 't', { deleted: true }), item('a', 'w', 't', { v: 9 })], 'a');
    expect(view).toEqual([{ id: 'x', v: 1 }, { id: 'w', clientUpdatedAt: 't', v: 9 }]);
  });
});

function memoryKV(): KV & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    data,
    get: async <T,>(k: string) => structuredClone(data.get(k)) as T | undefined,
    set: async (k, v) => void data.set(k, structuredClone(v)),
    del: async (k) => void data.delete(k),
  };
}

type Call = { method: string; url: string; key?: string; body?: unknown };

describe('SyncEngine', () => {
  let calls: Call[];
  let failNext: number;
  let serverRows: Record<string, unknown>[];
  beforeEach(() => {
    calls = [];
    failNext = 0;
    serverRows = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit) => {
        const headers = init.headers as Record<string, string>;
        calls.push({ method: init.method!, url, key: headers['Idempotency-Key'], body: init.body ? JSON.parse(String(init.body)) : undefined });
        if (failNext > 0) {
          failNext--;
          throw new TypeError('Failed to fetch');
        }
        if (init.method === 'POST') {
          const changes = JSON.parse(String(init.body)).changes as Record<string, unknown[]>;
          const out = Object.fromEntries(Object.entries(changes).map(([d, rows]) => [d, { applied: rows.length, stale: [], rejected: d === 'bad' ? [{ id: 'r1', reason: 'invalid' }] : [] }]));
          return Response.json(out);
        }
        return Response.json({ serverTime: '2026-12-13T00:00:00.000Z', changes: { upasona_logs: { upserts: serverRows, deletes: [] } } });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('pushes the outbox with an idempotency key, then pulls from the server cursor', async () => {
    const kv = memoryKV();
    const engine = new SyncEngine(kv);
    const changed = vi.fn();
    engine.onChange(changed);
    await engine.enqueue('upasona_logs', { id: 'l1', slot: 'morning' });
    serverRows = [{ id: 'l1', slot: 'morning' }];
    await engine.sync();
    expect(calls.map((c) => c.method)).toEqual(['POST', 'GET']);
    expect(calls[0]!.key).toMatch(/.{8,}/);
    expect(calls[0]!.body).toMatchObject({ changes: { upasona_logs: [{ id: 'l1', slot: 'morning' }] } });
    expect(await engine.outbox()).toEqual([]);
    expect(engine.getStatus()).toMatchObject({ pending: 0, syncing: false, error: null });
    expect((await engine.mirror()).upasona_logs).toEqual({ l1: { id: 'l1', slot: 'morning' } });
    expect(changed).toHaveBeenNthCalledWith(1, ['upasona_logs'], 'local');
    expect(changed).toHaveBeenLastCalledWith(['upasona_logs'], 'remote');

    await engine.sync();
    expect(calls[2]!.url).toContain('since=2026-12-13T00%3A00%3A00.000Z');
  });

  it('retries a failed batch with the same idempotency key', async () => {
    const kv = memoryKV();
    const engine = new SyncEngine(kv);
    await engine.enqueue('scripture_bookmarks', { id: 'b1', verseId: 'v1' });
    failNext = 1;
    await engine.sync(); // offline: swallowed, batch kept
    expect(engine.getStatus().pending).toBe(1);
    expect(engine.getStatus().error).toBeTruthy();
    await engine.enqueue('scripture_bookmarks', { id: 'b2', verseId: 'v2' });
    await engine.sync();
    const posts = calls.filter((c) => c.method === 'POST');
    expect(posts[0]!.key).toBe(posts[1]!.key);
    expect(posts[1]!.body).toMatchObject({ changes: { scripture_bookmarks: [{ id: 'b1' }] } });
    // b2 went in a second, new batch
    expect(posts[2]!.key).not.toBe(posts[0]!.key);
    expect(posts[2]!.body).toMatchObject({ changes: { scripture_bookmarks: [{ id: 'b2' }] } });
    expect(await engine.outbox()).toEqual([]);
  });

  it('records rejections and drops them from the queue', async () => {
    const kv = memoryKV();
    const engine = new SyncEngine(kv);
    await engine.enqueue('bad', { id: 'r1' });
    await engine.sync();
    expect(kv.data.get('rejected')).toMatchObject([{ domain: 'bad', id: 'r1', reason: 'invalid' }]);
    expect(await engine.outbox()).toEqual([]);
  });

  it('coalesces concurrent calls into one follow-up run and resets on sign-out', async () => {
    const kv = memoryKV();
    const engine = new SyncEngine(kv);
    await Promise.all([engine.sync(), engine.sync(), engine.sync()]);
    expect(calls.filter((c) => c.method === 'GET')).toHaveLength(2);
    await engine.enqueue('upasona_logs', { id: 'x' });
    await engine.reset();
    expect(kv.data.size).toBe(0);
    expect(engine.getStatus().pending).toBe(0);
  });
});

describe('SyncEngine mid-run edits', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('pushes an edit queued while a run is in flight', async () => {
    const posts: unknown[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: RequestInit) => {
        if (init.method === 'POST') {
          const changes = JSON.parse(String(init.body)).changes as Record<string, unknown[]>;
          posts.push(changes);
          return Response.json(Object.fromEntries(Object.keys(changes).map((d) => [d, { applied: 1, stale: [], rejected: [] }])));
        }
        await gate; // first pull hangs until the edit is queued
        return Response.json({ serverTime: '2026-12-13T00:00:00.000Z', changes: {} });
      }),
    );
    const engine = new SyncEngine(memoryKV());
    const first = engine.sync();
    await new Promise((r) => setTimeout(r, 0));
    await engine.enqueue('upasona_logs', { id: 'late' });
    const second = engine.sync();
    release();
    await Promise.all([first, second]);
    expect(posts).toEqual([{ upasona_logs: [expect.objectContaining({ id: 'late' })] }]);
    expect(await engine.outbox()).toEqual([]);
  });
});

describe('domains', async () => {
  const { queryRootFor, SYNC_DOMAINS } = await import('./domains');
  it('maps domains to query roots', () => {
    expect(queryRootFor('scripture_bookmarks')).toBe('scripture');
    expect(queryRootFor('name_favorites')).toBe('names');
    expect(queryRootFor('video_favorites')).toBe('videos');
    expect(new Set(SYNC_DOMAINS).size).toBe(SYNC_DOMAINS.length);
  });
});
