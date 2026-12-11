import { signInWith } from '@/lib/session';

export function POST(request: Request) {
  return signInWith('/auth/apple', request);
}
