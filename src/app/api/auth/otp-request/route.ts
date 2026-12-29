import { isEmailOtpBody } from '@/lib/auth';
import { API_URL } from '@/lib/session';
import { visitorIpHeaders } from '@/lib/visitor-ip';

const emailOnly = () => Response.json({ statusCode: 400, message: 'Sign in with your email address.', errorCode: 'email_only' }, { status: 400 });

/** Email codes only: there is no SMS provider, so phone sign-in is refused here. */
export async function POST(request: Request) {
  const text = await request.text();
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    return emailOnly();
  }
  if (!isEmailOtpBody(body)) return emailOnly();
  const res = await fetch(`${API_URL}/auth/otp/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...visitorIpHeaders(request.headers),
      // The code email is written in the visitor's language.
      'Accept-Language': request.headers.get('accept-language') ?? 'bn',
    },
    body: text,
    cache: 'no-store',
  });
  return new Response(await res.text(), { status: res.status, headers: { 'Content-Type': 'application/json' } });
}
