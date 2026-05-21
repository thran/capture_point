import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { adminCookieOptions } from '@/lib/admin-auth';

export async function POST(request: Request) {
  const form = await (request as Request & { formData(): Promise<FormData> }).formData();
  const password = form.get('password');
  const from = (form.get('from') as string | null) ?? '/admin';

  if (!process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD) {
    const params = new URLSearchParams({ error: '1' });
    if (from !== '/admin') params.set('from', from);
    redirect(`/admin/login?${params}`);
  }

  cookies().set(adminCookieOptions());
  redirect(from);
}
