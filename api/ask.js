// Project Newt: the only code that talks to an AI. It keeps the key secret on the server.
// In Vercel set: NEWT_CODE (8+ characters) and GEMINI_API_KEY (or ANTHROPIC_API_KEY).
// Without a Newt code the AI stays off, because the open site can be used by under-18s.
import { allowed } from '../lib/lock.js';
export const config = { maxDuration: 180 };

const RULES = 'You only do the Project Newt task described in the first message: school-friendly visual scenes, explanations, quizzes, the Lantern photo-and-question helper, or Archer predicting what physically happens next in a photo. Keep everything safe for a school. Politely decline anything harmful.';
// Tried in order. If one has used up its free limit or is not available, the next one answers.
const GEMINI = ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];

const hits = new Map(); // simple limit per connection (a school often shares one); resets when Vercel restarts the function
const LIMIT = 40, WINDOW = 10 * 60 * 1000;
function tooMany(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < WINDOW);
  if (hits.size > 5000) hits.clear();
  if (list.length >= LIMIT) return true;
  list.push(now); hits.set(ip, list); return false;
}

// Each returns { r: response, pick: event => text or undefined }
async function gemini(key, messages, image) {
  const past = messages.slice(1, -1), last = messages.at(-1);
  // The conversation is sent as one text, so nothing has to be stored at Google between questions.
  const text = messages.length === 1 ? last.content : `${messages[0].content}\n\nCONVERSATION SO FAR\n${past.map(m => `${m.role === 'user' ? 'USER' : 'YOU'}: ${m.content}`).join('\n\n')}\n\nREPLY TO THIS NOW\n${last.content}`;
  const input = [{ type: 'text', text }]; if (image) input.push({ type: 'image', mime_type: 'image/jpeg', data: image });
  let r;
  for (const model of process.env.NEWT_MODEL ? [process.env.NEWT_MODEL] : GEMINI) {
    r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse', {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ model, input, system_instruction: RULES, stream: true, store: false, generation_config: { max_output_tokens: 24000 } })
    });
    if (r.ok) break;
    console.error('Gemini', model, r.status, (await r.text()).slice(0, 400));
    if (![404, 429, 500, 503].includes(r.status)) break;
  }
  return { r, pick: e => { if (e.event_type === 'error' || e.error) throw new Error(e.error?.message || 'error'); return e.event_type === 'step.delta' && e.delta?.type === 'text' ? e.delta.text : undefined; } };
}
async function claude(key, messages, image) {
  const msgs = messages.map(({ role, content }) => ({ role, content }));
  if (image) msgs[0].content = [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: msgs[0].content }];
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.NEWT_MODEL || 'claude-sonnet-5-6', max_tokens: 16000, stream: true, messages: msgs, system: RULES })
  });
  if (!r.ok) console.error('Claude', r.status, (await r.text()).slice(0, 400));
  return { r, pick: e => { if (e.type === 'error') throw new Error(e.error?.message); return e.type === 'content_block_delta' && e.delta?.type === 'text_delta' ? e.delta.text : undefined; } };
}

export default async function handler(req, res) {
  const { GEMINI_API_KEY: g, ANTHROPIC_API_KEY: a, NEWT_CODE, TEACHER_CODE } = process.env, code = NEWT_CODE || TEACHER_CODE || '';
  res.setHeader('Cache-Control', 'no-store');
  const why = !g && !a ? 'No AI key is set' : code.length < 8 ? 'Set NEWT_CODE to at least 8 characters' : !allowed(req.headers.authorization, code) ? 'The Newt code is needed' : '';
  if (req.method === 'GET') return res.status(200).json(why ? { on: false, why } : { on: true });
  if (req.method !== 'POST') return res.status(405).json({ code: 'bad_request' });
  if (why) return res.status(403).json({ code: 'not_set_up' });

  let from = ''; try { from = new URL(req.headers.origin || '').host; } catch { }
  if (from !== req.headers.host) return res.status(403).json({ code: 'bad_request' });
  if (tooMany(String(req.headers['x-forwarded-for'] || '').split(',')[0].trim())) return res.status(429).json({ code: 'rate_limited' });

  const { messages, image } = req.body || {};
  const ok = Array.isArray(messages) && messages.length && messages.length <= 12 && messages.at(-1)?.role === 'user'
    && messages.every(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content)
    && messages.reduce((n, m) => n + m.content.length, 0) < 90000
    && /^You (turn any question into a visual SCENE for Project Newt|are Newt, |are Lantern, |are Archer, )/.test(messages[0].content)
    && (image == null || (typeof image === 'string' && image.length < 4e6 && /^[A-Za-z0-9+/=]+$/.test(image)));
  if (!ok) return res.status(400).json({ code: 'bad_request' });

  let r, pick;
  try { ({ r, pick } = await (g ? gemini(g, messages, image) : claude(a, messages, image))); } catch (e) { console.error(e?.message); return res.status(502).json({ code: 'no_answer' }); }
  if (!r.ok) { const busy = r.status === 429 || r.status === 529; return res.status(busy ? 429 : 502).json({ code: busy ? 'rate_limited' : 'no_answer' }); }

  res.status(200); res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  const dec = new TextDecoder(); let buf = '';
  try {
    for await (const part of r.body) {
      buf += dec.decode(part, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim(); if (!data.startsWith('{')) continue;
        const t = pick(JSON.parse(data)); if (t) res.write(t);
      }
    }
    res.end();
  } catch (e) { console.error('Stream stopped', e?.message); res.destroy(); }
}
