import crypto from 'crypto';
import { cookies } from 'next/headers';

const COOKIE = 'admin_session';

export function adminToken() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error('ADMIN_PASSWORD is not set');
  return crypto.createHash('sha256').update(`admin:${password}`).digest('hex');
}

export function isAdminAuthenticated() {
  return cookies().get(COOKIE)?.value === adminToken();
}

export function adminCookieOptions() {
  return {
    name: COOKIE,
    value: adminToken(),
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/admin',
    maxAge: 60 * 60 * 24 * 30,
  };
}
