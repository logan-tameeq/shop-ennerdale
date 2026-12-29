import { limit, login, startSession } from '@/lib/auth';
import { action, body, setSession, visitor } from '@/lib/http';
import { email } from '@/lib/validate';

export const POST = action(async (req) => {
  const b = await body(req), mail = email(b.email);
  await limit('login', visitor(req), 10, 15);
  await limit('login-email', mail, 20, 15);
  const admin = await login(mail, String(b.password ?? '').slice(0, 200));
  await setSession(await startSession(admin.id));
});
