// Staff tools that the mobile app also has (payment review, messaging people). Pure; unit-tested.

/** Module name to allowed actions, from `GET /admin/rbac/me`. Empty for everyone else. */
export type StaffPermissions = Record<string, string[]>;

export function parsePermissions(body: unknown): StaffPermissions {
  const p = (body as { permissions?: unknown } | null)?.permissions;
  if (!p || typeof p !== 'object') return {};
  const out: StaffPermissions = {};
  for (const [k, v] of Object.entries(p)) if (Array.isArray(v)) out[k] = v.map(String);
  return out;
}

const has = (p: StaffPermissions, module: string, action: string) => p[module]?.includes(action) ?? false;
export const canMessage = (p: StaffPermissions) => has(p, 'messaging', 'read');
export const canReviewPayments = (p: StaffPermissions) => has(p, 'payments', 'review');
export const isStaffRole = (role: string | null | undefined) => !!role && role !== 'user';

// ---- The narrow set of admin API routes the BFF lets through (the API still checks the role) ---

const UUID = '[0-9a-fA-F-]{36}';
const STAFF_ROUTES: { method: string; path: RegExp }[] = [
  { method: 'GET', path: /^admin\/rbac\/me$/ },
  { method: 'GET', path: /^admin\/messaging\/(recipients|templates\/active|log)$/ },
  { method: 'POST', path: /^admin\/messaging\/log$/ },
  { method: 'GET', path: /^admin\/(donations|membership\/payments)$/ },
  { method: 'POST', path: new RegExp(`^admin/(donations|membership/payments)/${UUID}/(verify|reject)$`) },
];

export const isStaffApiRoute = (method: string, path: string) => STAFF_ROUTES.some((r) => r.method === method.toUpperCase() && r.path.test(path));

// ---- Messaging: the staff member's own SMS app or WhatsApp opens with the text filled in ----

export type Channel = 'sms' | 'whatsapp';
export const AUDIENCES = ['members', 'owing', 'pending', 'staff', 'all'] as const;
export type Audience = (typeof AUDIENCES)[number];
/** Placeholders a message can use; the first four differ per person. */
export const PLACEHOLDERS = ['name', 'memberNo', 'owed', 'months', 'org'] as const;
const PERSONAL = new Set(['name', 'memberNo', 'owed', 'months']);

export type MessagingSettings = { sms: boolean; whatsapp: boolean; signature: string; org: string };
export type Recipient = { userId: string; name: string | null; phone: string; whatsapp: string | null; memberNo: string | null; owedMonths: number; vars: Record<string, string> };
export type Template = { id: string; name: string; body: string; channel: 'any' | Channel };
export type LogEntry = { channel: string; phone: string; body: string; createdAt: string; userName?: string | null; sentBy?: string | null; template?: string | null };

export function settingsOf(j: Partial<MessagingSettings> | null | undefined): MessagingSettings {
  return { sms: j?.sms ?? true, whatsapp: j?.whatsapp ?? true, signature: j?.signature ?? '', org: j?.org ?? '' };
}
export const channelsOf = (s: MessagingSettings): Channel[] => [...(s.sms ? (['sms'] as const) : []), ...(s.whatsapp ? (['whatsapp'] as const) : [])];

export function recipientOf(j: Record<string, unknown>): Recipient {
  const vars: Record<string, string> = {};
  for (const [k, v] of Object.entries((j.vars as Record<string, unknown>) ?? {})) vars[k] = v == null ? '' : String(v);
  return {
    userId: String(j.userId),
    name: (j.name as string) ?? null,
    phone: String(j.phone ?? ''),
    whatsapp: (j.whatsapp as string) ?? null,
    memberNo: (j.memberNo as string) ?? null,
    owedMonths: Number(j.owedMonths ?? 0) || 0,
    vars,
  };
}

export const fits = (t: Template, c: Channel) => !t.channel || t.channel === 'any' || t.channel === c;

/** Fill `{placeholders}`; unknown or empty ones stay visible so a typo shows. */
export const render = (body: string, vars: Record<string, string>) => body.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] || m);

/** The message for one person, with the organisation's signature when it has one. */
export function messageFor(body: string, vars: Record<string, string>, signature: string) {
  const text = render(body, vars).trim();
  const sig = signature.trim();
  return sig && !text.endsWith(sig) ? `${text}\n${sig}` : text;
}

/** Placeholders left in a text (empty values or typos). */
export const unfilled = (text: string) => new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!));
/** Placeholders in a text that are not known at all. */
export const unknownPlaceholders = (text: string) => [...unfilled(text)].filter((k) => !(PLACEHOLDERS as readonly string[]).includes(k));
/** The same text suits everyone: it can go as one group SMS. */
export const isSameForAll = (body: string) => ![...unfilled(body)].some((k) => PERSONAL.has(k));

/** `sms:` link; several numbers make a group message where the phone supports it. iOS reads `&body=`. */
export function smsUri(phones: string[], text: string, ios = false) {
  const to = phones.map((p) => p.replace(/[^\d+]/g, '')).join(',');
  return `sms:${to}${ios ? '&' : '?'}body=${encodeURIComponent(text)}`;
}
export const whatsappUri = (number: string, text: string) => `https://wa.me/${number.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

// ---- Payments people reported, waiting for staff to find them in the statement ----

export type PaymentKind = 'donation' | 'dues';
export type PendingPayment = {
  kind: PaymentKind;
  id: string;
  amount: number;
  currency: string;
  who: string;
  contact: string | null;
  what: string | null;
  method: string | null;
  transactionId: string | null;
  payerAccount: string | null;
  paidOn: string | null;
  note: string | null;
};

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);

export function donationOf(r: Row, campaignTitle: (t: unknown) => string | null): PendingPayment {
  return {
    kind: 'donation',
    id: String(r.id),
    amount: Number(r.amount),
    currency: str(r.currency) ?? 'BDT',
    who: str(r.donorName) ?? '—',
    contact: [str(r.donorPhone), str(r.donorEmail)].filter(Boolean).join(' · ') || null,
    what: campaignTitle(r.campaignTitle),
    method: str(r.method),
    transactionId: str(r.transactionId),
    payerAccount: str(r.payerAccount),
    paidOn: str(r.paidOn),
    note: str(r.message),
  };
}

export function duesOf(r: Row): PendingPayment {
  return {
    kind: 'dues',
    id: String(r.id),
    amount: Number(r.amount),
    currency: str(r.currency) ?? 'BDT',
    who: str(r.fullName) ?? '—',
    contact: str(r.memberNo),
    what: Array.isArray(r.periods) ? r.periods.map(String).join(', ') || null : null,
    method: str(r.method),
    transactionId: str(r.transactionId),
    payerAccount: str(r.payerAccount),
    paidOn: str(r.paidOn),
    note: str(r.note),
  };
}

export const reviewBase = (p: Pick<PendingPayment, 'kind' | 'id'>) => (p.kind === 'donation' ? `/admin/donations/${p.id}` : `/admin/membership/payments/${p.id}`);
