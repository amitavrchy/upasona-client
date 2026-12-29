import type { paths } from '@/generated/api';
import { hasSessionFlag } from './auth';

/**
 * Browser API client. Every call goes through the same-origin BFF (`/api/proxy/*`), which
 * adds the access token from the httpOnly cookie and refreshes it when it has lapsed. A 401
 * that still reaches a signed-in browser triggers one shared silent refresh and a retry, so
 * the user is never sent to sign in while the refresh token is good. Guests call the same
 * routes without a token and get public content.
 */

export class ApiError extends Error {
  constructor(
    /** HTTP status; 0 when the request never reached the server (offline, DNS, CORS). */
    readonly status: number,
    message: string,
    readonly errorCode?: string,
    readonly details?: unknown,
    /** Seconds to wait, from Retry-After on 429/503. */
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isNetwork() {
    return this.status === 0;
  }

  get isAuth() {
    return this.status === 401;
  }

  get isNotFound() {
    return this.status === 404;
  }
}

export type Query = Record<string, string | number | boolean | null | undefined | readonly (string | number)[]>;

export function queryString(query?: Query) {
  if (!query) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) for (const item of v) p.append(k, String(item));
    else p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

export function messageOf(body: unknown, status: number): string {
  const m = (body as { message?: unknown } | null)?.message;
  if (Array.isArray(m)) return m.join('; ');
  if (typeof m === 'string' && m) return m;
  if (status === 0) return 'You appear to be offline.';
  if (status === 403) return 'You do not have access to this.';
  if (status === 404) return 'Not found.';
  if (status === 429) return 'Too many requests. Wait a moment and try again.';
  return `Request failed (${status}).`;
}

/** Hooks the app wires in once (locale for Accept-Language, session-ended handling). */
type ApiConfig = { locale: () => string | null; timezone: () => string | null; onSessionEnded: () => void };
const config: ApiConfig = {
  locale: () => null,
  timezone: () => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone ?? null;
    } catch {
      return null;
    }
  },
  onSessionEnded: () => undefined,
};

export function configureApi(next: Partial<ApiConfig>) {
  Object.assign(config, next);
}

export function newIdempotencyKey() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export type ApiOptions = {
  method?: string;
  body?: unknown;
  query?: Query;
  headers?: Record<string, string>;
  /** `true` generates a key; pass a stored key to make an offline retry safe. */
  idempotencyKey?: string | true;
  signal?: AbortSignal;
};

function headersFor(opts: ApiOptions) {
  const h: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined && !(opts.body instanceof FormData)) h['Content-Type'] = 'application/json';
  const locale = config.locale();
  if (locale) h['Accept-Language'] = locale;
  const tz = config.timezone();
  if (tz) h['X-Timezone'] = tz;
  if (opts.idempotencyKey) h['Idempotency-Key'] = opts.idempotencyKey === true ? newIdempotencyKey() : opts.idempotencyKey;
  return { ...h, ...opts.headers };
}

function send(path: string, opts: ApiOptions) {
  return fetch(`/api/proxy${path}${queryString(opts.query)}`, {
    method: opts.method ?? (opts.body === undefined ? 'GET' : 'POST'),
    headers: headersFor(opts),
    body: opts.body === undefined ? undefined : opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body),
    signal: opts.signal,
    credentials: 'same-origin',
  });
}

export type RefreshResult = 'ok' | 'ended' | 'unavailable';
let refreshing: Promise<RefreshResult> | null = null;

/** One silent refresh for every caller that asks while it runs. */
export function refreshNow(): Promise<RefreshResult> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then((r): RefreshResult => (r.ok ? 'ok' : r.status === 401 || r.status === 403 ? 'ended' : 'unavailable'))
    .catch((): RefreshResult => 'unavailable')
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

const signedInHere = () => typeof document !== 'undefined' && hasSessionFlag(document.cookie);

/** Raw fetch through the proxy; throws ApiError(0) when the network is down. */
export async function apiFetch(path: string, opts: ApiOptions = {}): Promise<Response> {
  try {
    const res = await send(path, opts);
    if (res.status !== 401 || !signedInHere()) return res;
    const body = (await res.clone().json().catch(() => null)) as { errorCode?: string } | null;
    // The BFF already tried the refresh token and the API refused it.
    if (body?.errorCode === 'session_ended') return res;
    const refreshed = await refreshNow();
    if (refreshed === 'ended') return Response.json({ statusCode: 401, message: 'Your session has ended. Sign in again.', errorCode: 'session_ended' }, { status: 401 });
    if (refreshed !== 'ok') return res;
    return await send(path, opts);
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
    throw new ApiError(0, messageOf(null, 0));
  }
}

export async function toError(res: Response): Promise<ApiError> {
  const type = res.headers.get('content-type') ?? '';
  const body = type.includes('json') ? await res.json().catch(() => null) : null;
  const b = body as { errorCode?: string; details?: unknown } | null;
  const ra = Number(res.headers.get('retry-after'));
  return new ApiError(res.status, messageOf(body, res.status), b?.errorCode, b?.details, Number.isFinite(ra) && ra > 0 ? ra : undefined);
}

/** JSON call through the proxy. 204 resolves to undefined. */
export async function api<T = unknown>(path: string, opts: ApiOptions = {}): Promise<T> {
  const res = await apiFetch(path, opts);
  if (!res.ok) {
    const err = await toError(res);
    if (err.isAuth && err.errorCode === 'session_ended') config.onSessionEnded();
    throw err;
  }
  if (res.status === 204) return undefined as T;
  const type = res.headers.get('content-type') ?? '';
  return (type.includes('json') ? await res.json() : await res.text()) as T;
}

// ---- Typed calls from the OpenAPI document --------------------------------------------

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Op<P extends keyof paths, M extends Method> = NonNullable<paths[P][M & keyof paths[P]]>;
/** Paths that support method M. */
export type PathsWith<M extends Method> = { [P in keyof paths]: paths[P] extends Record<M, infer O> ? ([O] extends [never | undefined] ? never : P) : never }[keyof paths];
export type BodyOf<P extends keyof paths, M extends Method> = Op<P, M> extends { requestBody?: { content: { 'application/json': infer B } } } ? B : never;
export type QueryOf<P extends keyof paths, M extends Method> = Op<P, M> extends { parameters: { query?: infer Q } } ? (Q extends undefined ? never : Q) : never;
export type ParamsOf<P extends keyof paths, M extends Method> = Op<P, M> extends { parameters: { path?: infer Q } } ? (Q extends undefined ? never : Q) : never;

/** `/videos/{id}` + { id: 'x' } → `/videos/x`. */
export function fillPath(template: string, params?: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = params?.[k];
    if (v === undefined || v === '') throw new Error(`Missing path parameter "${k}" for ${template}`);
    return encodeURIComponent(String(v));
  });
}

type CallOpts<P extends keyof paths, M extends Method> = Omit<ApiOptions, 'method' | 'body' | 'query'> & {
  params?: ParamsOf<P, M> extends never ? never : ParamsOf<P, M>;
  query?: QueryOf<P, M> extends never ? never : QueryOf<P, M>;
  body?: BodyOf<P, M> extends never ? never : BodyOf<P, M>;
};

/**
 * Typed call: the path, params, query and body are checked against the OpenAPI document;
 * the response type comes from the caller (the API does not publish response schemas).
 */
export function call<T = unknown, M extends Method = Method, P extends PathsWith<M> = PathsWith<M>>(method: M, path: P, opts: CallOpts<P, M> = {} as CallOpts<P, M>) {
  const { params, query, body, ...rest } = opts as ApiOptions & { params?: Record<string, string | number> };
  return api<T>(fillPath(path as string, params), { ...rest, method: method.toUpperCase(), query: query as Query | undefined, body });
}

// ---- Cursor pagination ---------------------------------------------------------------

export type Page<T> = { items: T[]; nextCursor: string | null };

/** For useInfiniteQuery: `getNextPageParam: nextCursor`. */
export const nextCursor = <T,>(page: Page<T>) => page.nextCursor ?? undefined;

/** Flatten useInfiniteQuery pages, dropping duplicates by id when items have one. */
export function flattenPages<T>(pages: readonly Page<T>[] | undefined): T[] {
  const out: T[] = [];
  const seen = new Set<unknown>();
  for (const p of pages ?? []) {
    for (const item of p.items) {
      const id = (item as { id?: unknown } | null)?.id;
      if (id !== undefined) {
        if (seen.has(id)) continue;
        seen.add(id);
      }
      out.push(item);
    }
  }
  return out;
}

/** Walk every page (bounded) — for small lists such as sync or offline manifests. */
export async function collectPages<T>(fetchPage: (cursor: string | undefined) => Promise<Page<T>>, maxPages = 20): Promise<T[]> {
  const pages: Page<T>[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const page = await fetchPage(cursor);
    pages.push(page);
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  return flattenPages(pages);
}
