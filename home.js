/* Project Newt: the rock on the home page. You pull it back like a slingshot; the same engine solves the throw. */
{
const { Scene, View, fmt } = Newt, $ = id => document.getElementById(id), cv = $('air'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, GR = 9.81;
let W, H, k, x0, y0, run = null, t = 0, last = 0, aim = null, shown = null, ink = '#000', dirty = true, mine = false;
const val = (s, n) => s.E[s.vars.get(n).slot];
function size() {
  const r = $('hero').getBoundingClientRect(); if (!r.width) return; const q = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * q; cv.height = H * q; g.setTransform(q, 0, 0, q, 0, 0);
  const n = $('newt').getBoundingClientRect(); x0 = n.right - r.left + 26; y0 = H * .83 - 15; k = Math.max(6, (W - x0) / 62); ink = getComputedStyle($('hero')).color; dirty = true; place();
}
function place() { let x = x0, y = y0; if (aim) { x += aim[0]; y += aim[1]; } else if (run) { run.s.seek(Math.min(t, run.s.D)); x = x0 + val(run.s, 'x') * k; y = y0 - val(run.s, 'y') * k; } shown = [x, y]; $('rock').style.left = Math.min(W - 24, x) + 'px'; $('rock').style.top = y + 'px'; $('eye').setAttribute('cx', 183 + 4.5 * Math.cos(Math.atan2(y - y0 + 60, x - x0 + 40))); $('eye').setAttribute('cy', 48 + 4.5 * Math.sin(Math.atan2(y - y0 + 60, x - x0 + 40))); }
const most = () => Math.sqrt(.40 * (W - x0) / k * GR);
const shot = () => { const d = Math.hypot(...aim), a = Math.max(0, Math.min(89, Math.atan2(aim[1], -aim[0]) * 180 / Math.PI)); return { v: Math.min(1, d / 120) * most(), a }; };
function toss(v, a) { v = +v.toFixed(1); a = Math.round(a); const s = new Scene(Newt.rock({ v, angle: a, mu: .22 })); s.solve(); run = { s, v, a }; t = calm ? s.D : 0; last = 0; aim = null; dirty = true; tell(); }
function tell() { if (!run) return; const s = run.s, end = t >= s.D, who = mine ? 'You threw it' : 'Thrown'; s.seek(Math.min(t, s.D)); $('toldT').textContent = end ? `${who} at ${run.a}° and ${fmt(run.v)} m/s. ${s.marks.length - 1} bounces, ${fmt(val(s, 'x'), 1)} m. Pull the rock back to try again.` : `${run.a}° at ${fmt(run.v)} m/s. Energy left ${fmt(val(s, 'E') / val(s, 'Etot') * 100, 0)}%`; $('seeIt').hidden = false; }
function draw() {
  g.clearRect(0, 0, W, H); g.lineCap = 'round';
  if (run && !aim) {
    const s = run.s, P = s.items.find(i => i.d.trail).paths[0], T = s.trailT; g.strokeStyle = '#ff5b3a'; g.lineWidth = 3; g.setLineDash([1, 9]); g.beginPath(); let on = 0; for (let i = 0; i < P.length && T[i] <= t; i++) g[on++ ? 'lineTo' : 'moveTo'](x0 + P[i][0] * k, y0 - P[i][1] * k); g.stroke(); g.setLineDash([]);
    let lx = -99; g.font = '700 16px "Atkinson Hyperlegible", system-ui, sans-serif'; g.textAlign = 'center';
    for (const m of s.marks) { if (m.t > t) break; const x = x0 + m.x * k, u = Math.min(1, (t - m.t) / .5); g.strokeStyle = '#f2fffb'; if (u < 1) { g.globalAlpha = 1 - u; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y0 + 14, 8 + 34 * u, 2 + 7 * u, 0, 0, 7); g.stroke(); g.globalAlpha = 1; } if (x - lx > 48 && m.label !== 'At rest') { g.fillStyle = ink; g.fillText(m.label, x, y0 - 22); lx = x; } }
  }
  if (aim) { const { v, a } = shot(), r = a * Math.PI / 180; g.fillStyle = ink; for (let i = 1; i < 14; i++) { const w = i * .09, x = v * Math.cos(r) * w, y = v * Math.sin(r) * w - GR * w * w / 2; if (y < 0) break; g.globalAlpha = 1 - i / 15; g.beginPath(); g.arc(x0 + x * k, y0 - y * k, 4, 0, 7); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#ff5b3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + aim[0], y0 + aim[1]); g.stroke(); }
  const [x, y] = shown; g.save(); g.translate(x, y); if (run && !aim) g.rotate((x - x0) / 22); g.beginPath(); [[-15, 2], [-10, -11], [3, -15], [14, -7], [15, 6], [5, 14], [-9, 13]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = '#ff5b3a'; g.fill(); g.beginPath(); [[-15, 2], [-9, 13], [5, 14], [15, 6], [3, 4]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = '#c93a1c'; g.fill(); g.restore();
}
function loop(now) {
  requestAnimationFrame(loop); if ($('home').hidden || scrollY > H) { last = 0; return; }
  if (run && !aim && t < run.s.D) { if (last) t += Math.min(.05, (now - last) / 1000); last = now; place(); tell(); dirty = true; } else last = 0;
  if (dirty) { dirty = false; draw(); }
}
const R = $('rock'); let from = null;
R.onpointerdown = e => { R.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; };
R.onpointermove = e => { if (!from) return; const d = [e.clientX - from[0], e.clientY - from[1]], n = Math.hypot(...d); if (n < 5 && !aim) return; const m = Math.min(1, 120 / n); aim = [d[0] * m, Math.min(d[1] * m, H - y0 - 16)]; run = null; $('seeIt').hidden = true; const s = shot(); $('toldT').textContent = `${Math.round(s.a)}° at ${fmt(s.v, 1)} m/s. Let go to throw.`; place(); dirty = true; };
R.onpointerup = () => { if (aim) { const s = shot(); if (s.v > 1) { mine = true; toss(s.v, s.a); } else { aim = null; place(); dirty = true; $('toldT').textContent = 'Pull the rock back and let go.'; } } from = null; };
R.onpointercancel = () => { from = aim = null; place(); dirty = true; };
R.onclick = e => { if (e.detail === 0) { mine = true; toss(most() * (.6 + .4 * Math.random()), 20 + 40 * Math.random()); } }; // keyboard: a random throw
$('seeIt').onclick = () => run && Newt.open(Newt.rock({ v: run.v, angle: run.a, mu: .22 }), `I throw a rock at ${run.a} degrees and ${run.v} m/s`);
const ro = new ResizeObserver(size); ro.observe($('hero')); size();
new MutationObserver(size).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', size);
toss(most() * .82, 30); requestAnimationFrame(loop);
}
