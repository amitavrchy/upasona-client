// Pure offline-queue logic (unit-tested). Records follow the API's sync contract: each has an
// `id` (uuid) and `clientUpdatedAt` (ISO time of the edit); `deleted: true` removes it.

export type SyncRecord = { id: string; clientUpdatedAt: string; deleted?: boolean; [k: string]: unknown };
export type OutboxItem = { domain: string; record: SyncRecord };
export type Batch = { key: string; items: OutboxItem[] };
export type PushResult = Record<string, { applied: number; stale: string[]; rejected: { id?: string; reason: string }[] }>;
export type PullResponse = { serverTime: string; changes: Record<string, { upserts: Record<string, unknown>[]; deletes: string[] }> };
export type Mirror = Record<string, Record<string, unknown>>;

const same = (a: OutboxItem, b: OutboxItem) => a.domain === b.domain && a.record.id === b.record.id;

/** Add an edit; an older queued edit of the same record is replaced (last write wins locally too). */
export function enqueueItem(outbox: OutboxItem[], item: OutboxItem): OutboxItem[] {
  const existing = outbox.find((o) => same(o, item));
  if (existing && existing.record.clientUpdatedAt > item.record.clientUpdatedAt) return outbox;
  return [...outbox.filter((o) => !same(o, item)), item];
}

/** Up to `max` items in queue order. */
export function takeBatch(outbox: OutboxItem[], max = 200): OutboxItem[] {
  return outbox.slice(0, max);
}

/** `{ domain: records[] }` body for POST /sync. */
export function toChanges(items: OutboxItem[]) {
  const changes: Record<string, SyncRecord[]> = {};
  for (const i of items) (changes[i.domain] ??= []).push(i.record);
  return changes;
}

/** Drop sent items, keeping any edit made to the same record after the batch was taken. */
export function removeSent(outbox: OutboxItem[], sent: OutboxItem[]): OutboxItem[] {
  return outbox.filter((o) => !sent.some((s) => same(s, o) && s.record.clientUpdatedAt === o.record.clientUpdatedAt));
}

/** Rejections worth keeping for the user/support (stale writes are expected and dropped). */
export function rejectedOf(result: PushResult) {
  return Object.entries(result).flatMap(([domain, r]) => (r.rejected ?? []).map((x) => ({ domain, ...x })));
}

/** Merge a pull into the local mirror; returns the domains that changed. */
export function applyPull(mirror: Mirror, pull: PullResponse, idOf: (domain: string, row: Record<string, unknown>) => string | undefined = (_, r) => (typeof r.id === 'string' ? r.id : undefined)) {
  const next: Mirror = { ...mirror };
  const changed: string[] = [];
  for (const [domain, { upserts, deletes }] of Object.entries(pull.changes)) {
    if (!upserts.length && !deletes.length) continue;
    const rows = { ...(next[domain] ?? {}) } as Record<string, Record<string, unknown>>;
    for (const row of upserts) {
      const id = idOf(domain, row);
      if (id) rows[id] = row;
    }
    for (const id of deletes) delete rows[id];
    next[domain] = rows;
    changed.push(domain);
  }
  return { mirror: next, changed };
}

/** Local view of a domain: mirror rows overlaid with queued (not yet pushed) edits. */
export function localView<T = Record<string, unknown>>(mirror: Mirror, outbox: OutboxItem[], domain: string): T[] {
  const rows = { ...((mirror[domain] ?? {}) as Record<string, Record<string, unknown>>) };
  for (const o of outbox) {
    if (o.domain !== domain) continue;
    if (o.record.deleted) delete rows[o.record.id];
    else rows[o.record.id] = { ...rows[o.record.id], ...o.record };
  }
  return Object.values(rows) as T[];
}
