import { api, ApiError, newIdempotencyKey } from '@/lib/api';
import { applyPull, enqueueItem, rejectedOf, removeSent, takeBatch, toChanges, type Batch, type Mirror, type OutboxItem, type PullResponse, type PushResult, type SyncRecord } from './queue';

/** Minimal async key-value store (IndexedDB in the browser, a Map in tests). */
export type KV = { get<T>(key: string): Promise<T | undefined>; set(key: string, value: unknown): Promise<void>; del(key: string): Promise<void> };

const K = { outbox: 'outbox', batch: 'batch', cursor: 'cursor', mirror: 'mirror', rejected: 'rejected', last: 'lastSyncedAt' } as const;

export type SyncStatus = { pending: number; syncing: boolean; lastSyncedAt: string | null; error: string | null };
/** `local`: an edit was queued on this device; `remote`: a pull brought server changes. */
type Listener = (changedDomains: string[], source: 'local' | 'remote') => void;

/** Domain → key column when rows have no `id` (scripture reads are keyed by verse). */
const ID_FIELD: Record<string, string> = { scripture_reads: 'verseId', upasona_settings: 'userId' };

/**
 * Offline-first sync with the API:
 * - edits go to an outbox (IndexedDB) and are pushed in batches with a stable Idempotency-Key,
 *   kept with the batch so a retry after a crash or timeout never applies twice;
 * - pulls are incremental from the server's clock (`serverTime`) and merged into a local mirror;
 * - listeners hear which domains changed so screens can refetch.
 */
export class SyncEngine {
  private running: Promise<void> | null = null;
  private listeners = new Set<Listener>();
  private statusListeners = new Set<() => void>();
  private status: SyncStatus = { pending: 0, syncing: false, lastSyncedAt: null, error: null };
  private chain: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly kv: KV,
    private readonly opts: { pushSize?: number; domains?: string[] } = {},
  ) {}

  /** Serialise read-modify-write on the store (several tabs/components enqueue at once). */
  private locked<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.catch(() => undefined);
    return run;
  }

  getStatus = () => this.status;
  subscribeStatus = (fn: () => void) => (this.statusListeners.add(fn), () => void this.statusListeners.delete(fn));
  onChange(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private setStatus(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch };
    for (const fn of this.statusListeners) fn();
  }

  async init() {
    const [outbox, last] = await Promise.all([this.kv.get<OutboxItem[]>(K.outbox), this.kv.get<string>(K.last)]);
    this.setStatus({ pending: outbox?.length ?? 0, lastSyncedAt: last ?? null });
  }

  /** Queue an edit. `clientUpdatedAt` defaults to now. Returns the stored record. */
  async enqueue(domain: string, record: Omit<SyncRecord, 'clientUpdatedAt'> & { clientUpdatedAt?: string }) {
    const full = { ...record, clientUpdatedAt: record.clientUpdatedAt ?? new Date().toISOString() } as SyncRecord;
    const pending = await this.locked(async () => {
      const outbox = enqueueItem((await this.kv.get<OutboxItem[]>(K.outbox)) ?? [], { domain, record: full });
      await this.kv.set(K.outbox, outbox);
      return outbox.length;
    });
    this.setStatus({ pending });
    for (const fn of this.listeners) fn([domain], 'local');
    return full;
  }

  async outbox() {
    return (await this.kv.get<OutboxItem[]>(K.outbox)) ?? [];
  }

  async mirror() {
    return (await this.kv.get<Mirror>(K.mirror)) ?? {};
  }

  private again = false;

  /**
   * Push everything queued, then pull. Calls during a run share it and schedule one more run,
   * so an edit queued mid-run is still sent right away.
   */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.again = false;
        await this.run();
      } while (this.again);
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async run() {
    this.setStatus({ syncing: true, error: null });
    try {
      await this.pushAll();
      await this.pull();
      const now = new Date().toISOString();
      await this.kv.set(K.last, now);
      this.setStatus({ lastSyncedAt: now });
    } catch (e) {
      this.setStatus({ error: e instanceof ApiError ? e.message : String(e) });
      if (!(e instanceof ApiError && (e.isNetwork || e.isAuth))) throw e;
    } finally {
      this.setStatus({ syncing: false, pending: (await this.outbox()).length });
    }
  }

  private async pushAll() {
    for (let guard = 0; guard < 50; guard++) {
      // Reuse an unfinished batch (and its key) before taking a new one.
      let batch = await this.kv.get<Batch>(K.batch);
      if (!batch) {
        const items = takeBatch(await this.outbox(), this.opts.pushSize ?? 200);
        if (!items.length) return;
        batch = { key: newIdempotencyKey(), items };
        await this.kv.set(K.batch, batch);
      }
      let result: PushResult;
      try {
        result = await api<PushResult>('/sync', { method: 'POST', body: { changes: toChanges(batch.items) }, idempotencyKey: batch.key });
      } catch (e) {
        // A 4xx for the whole batch will never succeed: park it rather than retrying forever.
        if (e instanceof ApiError && e.status >= 400 && e.status < 500 && !e.isAuth && e.status !== 429 && e.status !== 409) {
          await this.park(batch, e.message);
          continue;
        }
        throw e;
      }
      const sent = batch.items;
      await this.locked(async () => {
        await this.kv.set(K.outbox, removeSent(await this.outbox(), sent));
        await this.kv.del(K.batch);
      });
      const rejected = rejectedOf(result);
      if (rejected.length) await this.kv.set(K.rejected, [...((await this.kv.get<unknown[]>(K.rejected)) ?? []), ...rejected.map((r) => ({ ...r, at: new Date().toISOString() }))].slice(-100));
      this.setStatus({ pending: (await this.outbox()).length });
    }
  }

  private async park(batch: Batch, reason: string) {
    await this.locked(async () => {
      await this.kv.set(K.rejected, [...((await this.kv.get<unknown[]>(K.rejected)) ?? []), ...batch.items.map((i) => ({ domain: i.domain, id: i.record.id, reason, at: new Date().toISOString() }))].slice(-100));
      await this.kv.set(K.outbox, removeSent(await this.outbox(), batch.items));
      await this.kv.del(K.batch);
    });
  }

  async pull() {
    const since = await this.kv.get<string>(K.cursor);
    const res = await api<PullResponse>('/sync', { query: { since, domains: this.opts.domains?.join(',') } });
    const changed = await this.locked(async () => {
      const { mirror, changed } = applyPull(await this.mirror(), res, (domain, row) => {
        const v = row[ID_FIELD[domain] ?? 'id'];
        return typeof v === 'string' ? v : undefined;
      });
      await this.kv.set(K.mirror, mirror);
      await this.kv.set(K.cursor, res.serverTime);
      return changed;
    });
    if (changed.length) for (const fn of this.listeners) fn(changed, 'remote');
    return changed;
  }

  /** Forget everything (sign-out). Unsent edits of that account are dropped with it. */
  async reset() {
    await this.locked(async () => {
      for (const k of Object.values(K)) await this.kv.del(k);
    });
    this.setStatus({ pending: 0, syncing: false, lastSyncedAt: null, error: null });
  }
}
