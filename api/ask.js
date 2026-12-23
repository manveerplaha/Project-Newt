// Project Newt: the only code that runs on the server. It keeps your Claude API key secret and
// passes a question from the page to Claude. Set ANTHROPIC_API_KEY in Vercel; never put it in a file.
export const config = { maxDuration: 180 };

const hits = new Map(); // simple limit per visitor; resets when Vercel restarts the function
const LIMIT = 15, WINDOW = 10 * 60 * 1000;
function tooMany(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < WINDOW);
  if (hits.size > 5000) hits.clear();
  if (list.length >= LIMIT) return true;
  list.push(now); hits.set(ip, list); return false;
}

export default async function handler(req, res) {
  const key = process.env.ANTHROPIC_API_KEY;
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ on: !!key });
  if (req.method !== 'POST') return res.status(405).json({ code: 'bad_request' });
  if (!key) return res.status(503).json({ code: 'not_set_up' });

  let from = ''; try { from = new URL(req.headers.origin || '').host; } catch { }
  if (from !== req.headers.host) return res.status(403).json({ code: 'bad_request' });
  if (tooMany(String(req.headers['x-forwarded-for'] || '').split(',')[0].trim())) return res.status(429).json({ code: 'rate_limited' });

  const { messages, image } = req.body || {};
  const ok = Array.isArray(messages) && messages.length && messages.length <= 12 && messages.at(-1).role === 'user'
    && messages.every(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content)
    && messages.reduce((n, m) => n + m.content.length, 0) < 90000
    && /^You (turn any question into a visual SCENE for Project Newt|are Newt, )/.test(messages[0].content)
    && (image == null || (typeof image === 'string' && image.length < 4e6 && /^[A-Za-z0-9+/=]+$/.test(image)));
  if (!ok) return res.status(400).json({ code: 'bad_request' });

  const msgs = messages.map(({ role, content }) => ({ role, content }));
  if (image) msgs[0].content = [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: msgs[0].content }];

  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.NEWT_MODEL || 'claude-sonnet-5-6', max_tokens: 16000, stream: true, messages: msgs,
        system: 'You only do the Project Newt task described in the first message: school-friendly visual scenes, explanations and quizzes. Politely decline anything unrelated.' })
    });
  } catch { return res.status(502).json({ code: 'no_answer' }); }
  if (!r.ok) { console.error('Claude API', r.status, (await r.text()).slice(0, 500)); return res.status(r.status === 429 || r.status === 529 ? 429 : 502).json({ code: r.status === 429 || r.status === 529 ? 'rate_limited' : 'no_answer' }); }

  res.status(200); res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  const dec = new TextDecoder(); let buf = '';
  try {
    for await (const part of r.body) {
      buf += dec.decode(part, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue;
        const e = JSON.parse(line.slice(5));
        if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') res.write(e.delta.text);
        if (e.type === 'error') throw new Error(e.error?.message);
      }
    }
    res.end();
  } catch (e) { console.error('Stream stopped', e?.message); res.destroy(); }
}
