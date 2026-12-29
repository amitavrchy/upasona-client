import { isEmailOtpBody } from '@/lib/auth';
import { signInWith } from '@/lib/session';

/** Email codes only (see otp-request). */
export async function POST(request: Request) {
  const body = await request
    .clone()
    .json()
    .catch(() => null);
  if (!isEmailOtpBody(body)) return Response.json({ statusCode: 400, message: 'Sign in with your email address.', errorCode: 'email_only' }, { status: 400 });
  return signInWith('/auth/otp/verify', request);
}
