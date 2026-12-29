// The visitor's address for server-side API calls, so per-visitor rate limits work behind nginx.

type HeaderSource = { get(name: string): string | null };

const IP = /^[0-9a-fA-F:.]{2,45}$/;
const clean = (v: string | null | undefined) => {
  const s = v?.trim().replace(/^\[|\]$/g, '');
  return s && IP.test(s) ? s : null;
};

/**
 * X-Forwarded-For / X-Real-IP to send upstream. The incoming chain is passed on unchanged
 * (the API reads it right to left, skipping its trusted proxies); X-Real-IP is nginx's value,
 * or else the hop nginx appended last.
 */
export function visitorIpHeaders(incoming: HeaderSource): Record<string, string> {
  const chain = (incoming.get('x-forwarded-for') ?? '')
    .split(',')
    .map((s) => clean(s))
    .filter((s): s is string => !!s);
  const real = clean(incoming.get('x-real-ip')) ?? chain.at(-1) ?? null;
  if (!real) return {};
  return { 'X-Forwarded-For': chain.length ? chain.join(', ') : real, 'X-Real-IP': real };
}
