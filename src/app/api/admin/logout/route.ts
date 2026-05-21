import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export async function POST() {
  cookies().set('admin_session', '', { path: '/admin', maxAge: 0 });
  redirect('/admin/login');
}
