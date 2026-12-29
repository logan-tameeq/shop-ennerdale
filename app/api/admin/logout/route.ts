import { cookies } from 'next/headers';
import { COOKIE, endSession } from '@/lib/auth';
import { action, setSession } from '@/lib/http';

export const POST = action(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token) await endSession(token);
  await setSession(null);
});
