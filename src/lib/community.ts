// Community (F14): pandits, donations, events, forum. Types and pure helpers (unit-tested).
import type { PaymentAccount } from './membership';
import type { LocalizedText } from './i18n';

type L = Partial<LocalizedText> & { bn: string };

// ---------- pandits ----------

export type PanditService = { key: string; name: L; durationMinutes: number; fee?: number | null; currency?: string | null; online?: boolean };
export type WeeklyHours = { day: number; start: string; end: string };
export type Pandit = {
  id: string;
  slug: string;
  name: L;
  bio: L | null;
  photoUrl: string | null;
  tradition: string;
  languages: string[];
  services: PanditService[];
  city: string | null;
  country: string;
  timezone: string;
  weeklyHours: WeeklyHours[];
  acceptingBookings: boolean;
  verified: boolean;
  ratingAvg: number;
  ratingCount: number;
  distanceM?: number | null;
  license?: string;
  attribution?: string | null;
  reviews?: { rating: number; comment: string | null; createdAt: string; name: string | null }[];
};
export type BookingStatus = 'requested' | 'accepted' | 'declined' | 'cancelled' | 'completed';
export type Booking = {
  id: string;
  panditId: string;
  serviceKey: string;
  serviceName: L;
  date: string;
  startTime: string;
  startsAt: string;
  endsAt: string;
  mode: 'in_person' | 'online';
  address: string | null;
  notes: string | null;
  contactPhone: string | null;
  status: BookingStatus;
  declineReason: string | null;
  pandit?: { id: string; slug: string; name: L; phone: string | null; email: string | null };
  userName?: string | null;
};
export type Availability = { timezone: string; weeklyHours: WeeklyHours[]; acceptingBookings: boolean; busy: { startsAt: string; endsAt: string }[] };

const hm = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const pad = (n: number) => String(n).padStart(2, '0');

/** Offset (minutes, east positive) of a timezone at an instant. */
export function tzOffset(timeZone: string, at: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour % 24, +parts.minute, +parts.second);
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** The instant of a wall-clock date + time in a timezone. */
export function zonedInstant(date: string, time: string, timeZone: string) {
  const guess = new Date(`${date}T${time.slice(0, 5)}:00Z`);
  const first = new Date(guess.getTime() - tzOffset(timeZone, guess) * 60_000);
  return new Date(guess.getTime() - tzOffset(timeZone, first) * 60_000);
}

/**
 * Bookable start times (HH:MM, pandit's timezone) on a date: inside the weekly hours (none = 06:00-20:00),
 * at least `leadMs` from now, and not overlapping busy intervals.
 */
export function freeSlots(a: Pick<Availability, 'timezone' | 'weeklyHours' | 'busy'>, date: string, durationMinutes: number, now = Date.now(), step = 30, leadMs = 2 * 3600_000) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const windows = a.weeklyHours.length ? a.weeklyHours.filter((h) => h.day === day) : [{ day, start: '06:00', end: '20:00' }];
  const busy = a.busy.map((b) => [new Date(b.startsAt).getTime(), new Date(b.endsAt).getTime()] as const);
  const out: string[] = [];
  for (const w of windows) {
    for (let m = hm(w.start); m + durationMinutes <= hm(w.end); m += step) {
      const time = `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
      const s = zonedInstant(date, time, a.timezone).getTime();
      const e = s + durationMinutes * 60_000;
      if (s < now + leadMs) continue;
      if (busy.some(([bs, be]) => bs < e && be > s)) continue;
      if (!out.includes(time)) out.push(time);
    }
  }
  return out.sort();
}

export const canCancelBooking = (b: Pick<Booking, 'status' | 'startsAt'>, now = Date.now()) => (b.status === 'requested' || b.status === 'accepted') && new Date(b.startsAt).getTime() > now;

/** "★ 4.6 (12)" style rating; null when unrated. */
export const ratingLabel = (avg: number, count: number) => (count ? `★ ${avg.toFixed(1)} (${count})` : null);

// ---------- donations ----------

/** How a donor paid: they send money to the organisation's account, then report the transaction ID. */
export type DonationMethod = 'bkash' | 'nagad' | 'rocket' | 'upay' | 'bank' | 'other';
export const DONATION_METHODS: DonationMethod[] = ['bkash', 'nagad', 'rocket', 'upay', 'bank', 'other'];
export type DonationStatus = 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'refunded';
export type Campaign = {
  id: string;
  slug: string;
  title: L;
  description: L | null;
  beneficiary: string;
  registrationInfo: string | null;
  currency: string;
  acceptedCurrencies: string[];
  goalAmount: number | null;
  presetAmounts: number[];
  endsAt: string | null;
  coverUrl: string | null;
  raised: number;
  donors: number;
  progress: number | null;
  recentDonors?: { name: string | null; amount: number; currency: string; paidAt: string }[];
};
export type DonationOptions = { methods: DonationMethod[]; accounts: PaymentAccount[]; minimum: Record<string, number> };
export type Donation = {
  id: string;
  campaignId: string;
  amount: number;
  currency: string;
  /** Old gateway donations carry the gateway name here. */
  method: string | null;
  transactionId: string | null;
  status: DonationStatus;
  /** Why a moderator rejected it. */
  reason: string | null;
  receiptNo: string | null;
  anonymous: boolean;
  paidOn: string | null;
  paidAt: string | null;
  createdAt: string;
  campaignTitle?: L;
};
export type SentDonation = Donation & { donationId: string; accessToken: string };

const ZERO_DECIMAL = new Set(['JPY']);
/** Minor units per major unit. */
export const minorFactor = (currency: string) => (ZERO_DECIMAL.has(currency) ? 1 : 100);
export const toMinor = (major: number, currency: string) => Math.round(major * minorFactor(currency));
/** Minimums the backend enforces, in minor units. */
export const minimumMinor = (currency: string) => ({ BDT: 1000, INR: 1000, JPY: 100 })[currency] ?? 100;

export function formatMoney(minor: number, currency: string, tag = 'en-IN') {
  const f = minorFactor(currency);
  return new Intl.NumberFormat(tag, { style: 'currency', currency, maximumFractionDigits: f === 1 ? 0 : 2, minimumFractionDigits: 0 }).format(minor / f);
}

const METHOD_NAMES: Record<string, string> = { bkash: 'bKash', nagad: 'Nagad', rocket: 'Rocket', upay: 'Upay', bank: 'Bank', other: 'Other', sslcommerz: 'SSLCommerz', stripe: 'Stripe', razorpay: 'Razorpay' };
export const methodName = (m: string | null) => (m ? (METHOD_NAMES[m] ?? m) : '—');

// ---------- events ----------

export type RsvpStatus = 'going' | 'interested' | 'not_going' | 'waitlist';
export const EVENT_KINDS = ['sadhay', 'onusthan', 'satsang', 'kirtan', 'festival', 'class', 'seva', 'retreat', 'other'] as const;
export type CommunityEvent = {
  id: string;
  slug: string;
  title: L;
  description: L | null;
  kind: (typeof EVENT_KINDS)[number];
  organizer: string | null;
  startsAt: string;
  endsAt: string;
  timezone: string;
  venue: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  onlineUrl: string | null;
  capacity: number | null;
  coverUrl: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  going: number;
  interested: number;
  seatsLeft: number | null;
  myRsvp?: { status: RsvpStatus; guests: number; reminderMinutes: number | null } | null;
  /** Onusthan: the programme, news posted on it, and the caller's invitation with its contribution. */
  timeline?: TimelineItem[];
  updates?: EventUpdate[];
  myInvite?: EventInvite | null;
  inviteOnly?: boolean;
  contributionAmount?: number | null;
  contributionNote?: L | null;
  currency?: string | null;
};
export type TimelineItem = { date?: string | null; time: string; title: L; description?: L | null };
export type EventUpdate = { id: string; body: L; imageUrl?: string | null; createdAt: string };
export type InviteStatus = 'invited' | 'accepted' | 'declined';
export type ContributionStatus = 'none' | 'submitted' | 'confirmed' | 'rejected' | 'waived';
export type EventInvite = { status: InviteStatus; contributionAmount: number | null; contributionStatus: ContributionStatus; paidAmount?: number | null; transactionId?: string | null; reviewNote?: string | null };
export type MyInvite = { event: Pick<CommunityEvent, 'id' | 'slug' | 'title' | 'kind' | 'startsAt' | 'endsAt' | 'venue' | 'coverUrl'> & { currency?: string | null }; invite: EventInvite; needsContribution: boolean };

/** The invitee still has to pay: an amount is asked and nothing (accepted) was sent yet. */
export const owesContribution = (i: Pick<EventInvite, 'contributionAmount' | 'contributionStatus'>) => (i.contributionAmount ?? 0) > 0 && (i.contributionStatus === 'none' || i.contributionStatus === 'rejected');

/** Days / hours / minutes left until a start time (all zero once started). */
export function countdown(target: string, now = Date.now()) {
  const ms = Math.max(0, Date.parse(target) - now);
  const m = Math.floor(ms / 60_000);
  return { days: Math.floor(m / 1440), hours: Math.floor((m % 1440) / 60), minutes: m % 60 };
}
export type MyEvent = { rsvp: { status: RsvpStatus; guests: number }; event: Omit<CommunityEvent, 'going' | 'interested' | 'seatsLeft' | 'coverUrl'> };

/** Groups events by local calendar day (YYYY-MM-DD), keeping order. */
export function byDay<T extends { startsAt: string }>(list: T[], timeZone?: string) {
  const key = (d: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d));
  const out: { day: string; items: T[] }[] = [];
  for (const e of list) {
    const k = key(e.startsAt);
    const last = out[out.length - 1];
    if (last?.day === k) last.items.push(e);
    else out.push({ day: k, items: [e] });
  }
  return out;
}

export const eventEnded = (e: Pick<CommunityEvent, 'endsAt'>, now = Date.now()) => new Date(e.endsAt).getTime() < now;

// ---------- forum ----------

export type ForumSort = 'active' | 'new' | 'top' | 'unanswered';
export type ReportReason = 'spam' | 'hate' | 'harassment' | 'off_topic' | 'misinformation' | 'other';
export const REPORT_REASONS: ReportReason[] = ['spam', 'hate', 'harassment', 'off_topic', 'misinformation', 'other'];
export type Author = { id: string; name: string | null; avatarKey?: string | null };
export type ForumCategory = { id: string; slug: string; name: L; description: L | null; locked: boolean; posts: number };
export type ForumPostItem = { id: string; categoryId: string; title: string; excerpt: string; tags: string[]; answerCount: number; score: number; accepted: boolean; pinned: boolean; locked: boolean; createdAt: string; lastActivityAt: string; author: Author };
export type ForumAnswer = { id: string; postId: string; userId: string; body: string; status: string; score: number; editedAt: string | null; createdAt: string; author: Author; accepted: boolean; myVote: number };
export type ForumPost = {
  id: string;
  categoryId: string;
  userId: string;
  title: string;
  body: string;
  tags: string[];
  status: string;
  answerCount: number;
  score: number;
  acceptedAnswerId: string | null;
  pinned: boolean;
  lockedAt: string | null;
  editedAt: string | null;
  createdAt: string;
  author: Author;
  myVote: number;
  answers: ForumAnswer[];
};

/** "Ab, ab ,x,,cd" → ["ab", "cd"] (2-30 chars, max 5). */
export const parseTags = (s: string) => [...new Set(s.split(',').map((x) => x.trim().toLowerCase().slice(0, 30)).filter((x) => x.length >= 2))].slice(0, 5);

/** Clicking the same vote again clears it. */
export const nextVote = (current: number, clicked: 1 | -1): -1 | 0 | 1 => (current === clicked ? 0 : clicked);
