/* Project Newt: lets the same page run on your own website.
   On claude.ai the page is given AI, saving and speech. Here this file provides them instead. */
if (!window.claude) {
  const fail = code => Object.assign(new Error(code), { code });
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
  const sample = async (input, o = {}) => {
    const messages = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
    const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: o.signal, body: JSON.stringify({ messages, image: o.images?.[0] ? await b64(o.images[0]) : undefined }) });
    if (!r.ok) throw fail((await r.json().catch(() => ({}))).code || 'no_answer');
    const rd = r.body.getReader(), d = new TextDecoder(); let text = '';
    for (;;) { const { done, value } = await rd.read(); if (done) break; const delta = d.decode(value, { stream: true }); text += delta; o.onText?.({ text, delta }); }
    if (!text) throw fail('no_answer'); return { text, truncated: false };
  };
  sample.limits = async () => ({ images: true });
  const downloads = { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/csv' })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } };
  const speech = () => {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return null;
    const on = {}, rec = new R(); rec.interimResults = true; rec.lang = navigator.language || 'en-IN';
    rec.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) on[e.results[i].isFinal ? 'final' : 'partial']?.({ text: e.results[i][0].transcript }); };
    rec.onstart = () => on.state?.({ state: 'listening' }); rec.onend = () => on.state?.({ state: 'idle' });
    return { start: async () => rec.start(), stop: async () => rec.stop(), onPartial: f => on.partial = f, onFinal: f => on.final = f, onState: f => on.state = f };
  };
  window.claude = { use: async n => n === 'downloads' ? downloads : n === 'dictation' ? speech() : n === 'sample' ? await ai() : null };
  // The AI is only on for the teacher site. Say plainly that it is an AI and what not to type.
  const ai = async () => { if (!(await fetch('/api/ask').then(r => r.json()).catch(() => ({}))).on) return null; document.querySelectorAll('.aiNote').forEach(e => e.hidden = false); return sample; };
}
