import { API_URL } from '@/lib/session';

export async function POST(request: Request) {
  const res = await fetch(`${API_URL}/auth/otp/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': request.headers.get('x-forwarded-for') ?? '',
      // The code email/SMS is written in the visitor's language.
      'Accept-Language': request.headers.get('accept-language') ?? 'bn',
    },
    body: await request.text(),
    cache: 'no-store',
  });
  return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
}
