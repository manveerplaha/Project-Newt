import { createHash, timingSafeEqual } from 'node:crypto';
const hash = s => createHash('sha256').update(s).digest();
// Checks the "Authorization: Basic ..." header the browser sends after someone types the code.
export function allowed(header, code) {
  if (!code || !header?.startsWith('Basic ')) return false;
  const pair = Buffer.from(header.slice(6), 'base64').toString('utf8');
  return timingSafeEqual(hash(pair.slice(pair.indexOf(':') + 1)), hash(code));
}
