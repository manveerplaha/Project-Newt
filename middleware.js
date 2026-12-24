// Project Newt: the lock on the teacher site.
// If NEWT_CODE is set in Vercel, every page asks for it (any user name, the code as the password).
// If it is not set, this does nothing and the site is open, with the AI switched off.
import { allowed } from './lib/lock.js';
export const config = { runtime: 'nodejs' };
export default function middleware(request) {
  const code = process.env.NEWT_CODE || process.env.TEACHER_CODE; // the second is the old name
  if (!code || allowed(request.headers.get('authorization'), code)) return new Response(null, { headers: { 'x-middleware-next': '1' } });
  return new Response('Project Newt for teachers. Enter the Newt code to continue.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Project Newt for teachers", charset="UTF-8"', 'Cache-Control': 'no-store' } });
}
