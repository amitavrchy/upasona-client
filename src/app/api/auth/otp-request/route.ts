import { API_URL } from '@/lib/session';
import { visitorIpHeaders } from '@/lib/visitor-ip';

export async function POST(request: Request) {
  const res = await fetch(`${API_URL}/auth/otp/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...visitorIpHeaders(request.headers),
      // The code email/SMS is written in the visitor's language.
      'Accept-Language': request.headers.get('accept-language') ?? 'bn',
    },
    body: await request.text(),
    cache: 'no-store',
  });
  return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
}
