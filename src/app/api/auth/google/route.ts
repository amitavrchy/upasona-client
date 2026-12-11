import { signInWith } from '@/lib/session';

export function POST(request: Request) {
  return signInWith('/auth/google', request);
}
