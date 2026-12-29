import { redirect } from 'next/navigation';
import { currentAdmin } from './http.ts';

/** Every admin page checks for itself. A layout alone does not protect the pages under it. */
export async function requireAdmin() {
  return (await currentAdmin()) ?? redirect('/admin/login');
}
