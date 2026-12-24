/* Project Newt: the pond on the home page.
   The stone's flight comes from the same engine and scene as "Why does a flat stone skip on water?".
   The water surface is a row of tiny springs: each one pulls on its neighbours, so a splash spreads out as waves. */
{
const { Scene, fmt, skip } = Newt, $ = id => document.getElementById(id), hero = $('hero'), cv = $('air'), cf = $('airF'), back2 = cv.getContext('2d'), front = cf.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const R = Math.random, TAU = Math.PI * 2, DX = 5;
let g = back2, W = 0, H = 0, ys, yb, k, x0, y0, N, h, v, run = null, t = 0, last = 0, now = 0, aim = null, seenMarks = 0, dirty = true, best = 0, moon = [0, 0, 60], ptr = null, wait = 0, fill, pads = [], drops = [], rings = [], bubbles = [], fish = [], weeds = [], jet = [], letters = [], big = 0;
try { best = +localStorage.getItem('newt.skips') || 0; } catch { }
const val = (s, n) => s.E[s.vars.get(n).slot];
const surf = x => { const i = Math.max(0, Math.min(N - 1, x / DX)), a = Math.floor(i), b = Math.min(N - 1, a + 1); return ys + h[a] + (h[b] - h[a]) * (i - a) + (calm ? 0 : Math.sin(x * .012 + now * 1.1) * 2.2 + Math.sin(x * .031 - now * 1.7) * 1.1); };

function size() {
  const r = hero.getBoundingClientRect(); if (!r.width) return;
  const nh = $('newt').getBoundingClientRect().height, need = $('heroIn').offsetHeight + nh * .86 + 14; W = r.width; hero.style.minHeight = Math.ceil(need + 178) + 'px'; H = hero.getBoundingClientRect().height;
  const q = Math.min(2, devicePixelRatio || 1); for (const [c, x] of [[cv, back2], [cf, front]]) { c.width = W * q; c.height = H * q; x.setTransform(q, 0, 0, q, 0, 0); }
  ys = Math.max(need, Math.min(H * .72, H - 178)); yb = H - 8; hero.style.setProperty('--ys', ys + 'px');
  N = Math.ceil(W / DX) + 2; h = new Float32Array(N); v = new Float32Array(N);
  const n = $('newt').getBoundingClientRect(); x0 = n.right - r.left + 24; y0 = ys - 30; k = Math.max(5.5, (W - x0) / 58);
  const m = $('moon').getBoundingClientRect(); moon = [m.left - r.left + m.width / 2, m.top - r.top + m.height / 2, m.width / 2];
  fill = back2.createLinearGradient(0, ys, 0, H); fill.addColorStop(0, '#1b7f79'); fill.addColorStop(.16, '#115e5b'); fill.addColorStop(.5, '#0c4c49'); fill.addColorStop(1, '#0a4441');
  pads = [...document.querySelectorAll('.pad')].map(el => ({ el, x: +el.dataset.x * (W - x0) + x0, w: el.offsetWidth }));
  const cols = ['#ff8a5c', '#ffd98a', '#8fe3d6', '#ff6a45', '#c9f2e6'], nf = Math.round(Math.max(4, Math.min(9, W / 150)));
  fish = Array.from({ length: nf }, (_, i) => ({ x: R() * W, y: ys + 40 + R() * (yb - ys - 60), d: R() < .5 ? 1 : -1, s: 16 + R() * 20, sp: 14 + R() * 22, c: cols[i % 5], p: R() * 9, dy: 0, air: null }));
  weeds = Array.from({ length: 0 }, () => ({ x: R() * W, h: 22 + R() * (yb - ys) * .5, p: R() * 9, c: R() < .5 ? '#0f5b50' : '#17766a' }));
  // The name stands in the pond: one picture per letter, so each can float on its own patch of water.
  const F = f => `800 ${f}px Gabarito, "Arial Black", system-ui, sans-serif`; g = back2; g.font = F(100); const room = W - x0 - Math.max(20, W * .03), wide = g.measureText('Newt').width / 100, top = $('heroIn').offsetHeight + 6; big = Math.min(room / wide, (ys - top) / .62, 620); let lx = x0 + (room - big * wide) / 2 + 6;
  letters = W < 620 ? [] : [...'Newt'].map((c, i) => { g.font = F(big); const w = g.measureText(c).width, o = document.createElement('canvas'), H2 = big * 1.05; o.width = Math.ceil((w + 20) * q); o.height = Math.ceil(H2 * q); const x = o.getContext('2d'); x.scale(q, q); x.font = F(big); x.fillStyle = '#eef7e4'; x.fillText(c, 10, big * .8); x.globalCompositeOperation = 'source-atop'; const s = x.createLinearGradient(0, big * .1, w * .5, big * .85); s.addColorStop(.45, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(94,170,158,.75)'); x.fillStyle = s; x.fillRect(0, 0, w + 20, H2); const L = { o, x: lx, w, h: H2, a: 0, y: 0, va: 0, vy: 0, i }; lx += w; return L; }); dirty = true; place();
}

// ---- water
function push(x, p, w = 3) { const c = Math.round(x / DX); for (let i = -w; i <= w; i++) if (c + i >= 0 && c + i < N) v[c + i] += p * (1 - Math.abs(i) / (w + 1)); }
function splash(x, p, sink) { // p: 0 to about 1
  push(x, (5 + p * 9) * Math.min(1, .35 + W / 1500), sink ? 5 : 3); rings.push({ x, a: 0, p }); if (calm) return;
  const n = Math.round((sink ? 26 : 12) + p * 26); for (let i = 0; i < n && drops.length < 320; i++) { const s = R() < .5 ? -1 : 1, up = 70 + R() * (150 + p * 260); drops.push({ x: x + s * R() * 12, y: ys - 2, vx: s * (15 + R() * (60 + p * 130)) + (sink ? 0 : 50 * p), vy: -up, r: 1 + R() * (1.6 + p * 2.2) }); }
  if (sink) jet.push({ x, t: -.16, p }); // a moment later the hole closes and throws up a tall column
}
function water(dt) {
  for (let s = 0; s < 2; s++) { for (let i = 0; i < N; i++) { const a = h[Math.max(0, i - 1)], b = h[Math.min(N - 1, i + 1)]; v[i] += (a + b - 2 * h[i]) * .24 - h[i] * .006; v[i] *= .988; } for (let i = 0; i < N; i++) h[i] = Math.max(-60, Math.min(60, h[i] + v[i] * .5)); }
  for (const d of drops) { d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.vy > 0 && d.y > surf(d.x)) { d.dead = 1; push(d.x, d.r * .35, 0); } } drops = drops.filter(d => !d.dead && d.x > -20 && d.x < W + 20);
  for (const j of jet) { const was = j.t; j.t += dt; if (was < 0 && j.t >= 0) { push(j.x, -9 - 8 * j.p, 2); for (let i = 0; i < 16 + j.p * 16; i++) drops.push({ x: j.x + (R() - .5) * 8, y: ys - 4, vx: (R() - .5) * 34, vy: -(120 + R() * (190 + 230 * j.p)), r: 1.3 + R() * 2.8 }); } } jet = jet.filter(j => j.t < 0);
  for (const r of rings) r.a += dt; rings = rings.filter(r => r.a < 1.1);
  for (const b of bubbles) { b.y -= b.s * dt; b.x += Math.sin(now * 5 + b.p) * 9 * dt; if (b.y < surf(b.x)) { b.dead = 1; push(b.x, -.5, 0); } } bubbles = bubbles.filter(b => !b.dead);
}
function floatLetters(dt) { for (const L of letters) { const c = L.x + L.w / 2, m = L.w * .32, y = (surf(c - m) + surf(c) + surf(c + m)) / 3, a = Math.atan2(surf(c + m) - surf(c - m), 2 * m) * .8; L.vy += ((y - L.y) * 60 - L.vy * 7) * dt; L.va += ((a - L.a) * 50 - L.va * 6) * dt; L.y += L.vy * dt; L.a += L.va * dt; if (Math.abs(L.y - ys) > 90) { L.y = ys; L.vy = 0; } } }
function swim(dt, stone) {
  for (const f of fish) {
    if (f.air) { f.vy += 620 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.vy > 0 && f.y > ys + 6) { f.air = null; splash(f.x, .35); f.dy = 60; f.fast = 1; } continue; }
    let sp = f.sp; for (const e of [stone, ptr]) if (e && e[1] > ys) { const dx = f.x - e[0], dy = f.y - e[1], q = Math.hypot(dx, dy); if (q < 110) { f.d = dx > 0 ? 1 : -1; f.fast = 1; f.dy += dy / (q + 1) * 160 * dt; } }
    f.fast = Math.max(0, (f.fast || 0) - dt * .7); sp += f.fast * 170; f.x += f.d * sp * dt; f.dy += (Math.sin(now * .6 + f.p) * 7 - f.dy) * dt; f.y += f.dy * dt; f.y = Math.max(ys + 28, Math.min(yb - 14, f.y)); if (f.x < -50) f.d = 1; if (f.x > W + 50) f.d = -1; if (R() < dt * .12) f.d *= -1;
  }
}
function leap(f = fish[Math.floor(R() * fish.length)]) { if (!f || f.air || f.x < x0 || f.x > W - 40) return; f.air = 1; f.y = ys; f.vx = f.d * (70 + R() * 60); f.vy = -(260 + R() * 90); splash(f.x, .3); }

// ---- the throw
const most = () => Math.sqrt(.36 * (W - x0) / k * 9.81), tip = 'Pull the stone back, then let go.';
const shot = () => { const d = Math.hypot(...aim); return { v: Math.max(1, Math.min(1, d / 120) * most()), a: Math.max(0, Math.min(80, Math.atan2(aim[1], -aim[0]) * 180 / Math.PI)) }; };
const spec = (v, a) => skip({ e: .8, v: +v.toFixed(1), angle: Math.round(a), h: +((ys - y0) / k).toFixed(2), depth: +Math.max(1, (yb - ys) / k).toFixed(1) });
function toss(v, a, auto) {
  const p = spec(v, a), s = new Scene(p); s.solve(); run = { s, p, v, a: Math.round(a), auto }; t = 0; seenMarks = 0; wait = 0; aim = null; $('newt').classList.remove('go', 'yay'); void $('newt').getBoundingClientRect(); $('newt').classList.add('go'); $('rock').hidden = true; $('seeIt').hidden = true; say(`${run.a}° at ${fmt(v, 1)} m/s`);
  if (calm) { t = s.D; land(); } dirty = true;
}
const say = m => $('toldT').textContent = m, best_ = () => $('best').textContent = best ? `Best: ${best} skips` : '';
function land() {
  const s = run.s; s.seek(s.D); const n = val(s, 'n'), hit = s.marks.at(-1), first = s.marks[0]; if (!run.auto) Newt.stones = (Newt.stones || 0) + 1;
  const rec = n > best && !run.auto; if (rec) { best = n; try { localStorage.setItem('newt.skips', n); } catch { } best_(); }
  if (n > 5) { $('newt').classList.add('yay'); leap(); leap(); }
  say(n === 0 ? `Straight down! ${run.a > 40 ? 'Too steep, so the water could not hold it. Try a flatter throw.' : 'Too slow to skip. Pull back further.'}` : `${n} skip${n > 1 ? 's' : ''} from a ${run.a}° throw${rec ? '. New best!' : '.'} ${n < 6 ? 'Flatter and faster skips more.' : ''}`);
  Newt.lastX = Math.min(W - 40, x0 + val(s, 'x') * k); $('seeIt').hidden = false; run.done = 1; wait = calm ? 0 : .9; if (calm) back(); dirty = true;
}
function back() { $('rock').hidden = false; run.gone = 1; place(); }
const spotOf = () => { run.s.seek(Math.min(t, run.s.D)); return [x0 + val(run.s, 'x') * k, ys - val(run.s, 'y') * k]; };
function place() { const r = $('rock'); if (r.hidden) return; r.style.left = x0 + (aim ? aim[0] : 0) + 'px'; r.style.top = y0 + (aim ? aim[1] : 0) + 'px'; }
function look(x, y) { const a = Math.atan2(y - y0 + 50, x - x0 + 40); $('eye').setAttribute('cx', 183 + 4.5 * Math.cos(a)); $('eye').setAttribute('cy', 48 + 4.5 * Math.sin(a)); }

// ---- drawing
function stone(x, y, a) { g.save(); g.translate(x, y); g.rotate(a); g.scale(1, .72); g.beginPath(); [[-16, 2], [-11, -9], [2, -13], [13, -8], [17, 3], [7, 12], [-9, 11]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = '#ff5b3a'; g.fill(); g.beginPath(); [[-16, 2], [-9, 11], [7, 12], [17, 3], [2, 4]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.fillStyle = '#c93a1c'; g.fill(); g.restore(); }
function edge(dy = 0) { g.beginPath(); for (let i = 0; i < N; i++) g[i ? 'lineTo' : 'moveTo'](i * DX, surf(i * DX) + dy); }
function draw() {
  for (const c of [back2, front]) { c.globalAlpha = 1; c.clearRect(0, 0, W, H); c.lineCap = c.lineJoin = 'round'; } g = back2; const S = run && !run.gone ? spotOf() : null;
  // far side of the pond, then the cut-away water
  g.beginPath(); g.moveTo(0, H); for (let i = 0; i < N; i++) g.lineTo(i * DX, surf(i * DX) - 11 - h[i] * .4); g.lineTo(W, H); g.fillStyle = '#2b9a90'; g.fill();
  for (const L of letters) { const c = L.x + L.w / 2; g.save(); g.translate(c, L.y); g.rotate(L.a); g.drawImage(L.o, -L.w / 2 - 10, -big * .68, L.w + 20, L.h); g.restore(); }
  edge(); g.lineTo(W + 9, H); g.lineTo(0, H); g.closePath(); g.fillStyle = fill; g.fill();
  g.save(); g.clip(); const shaft = g.createLinearGradient(0, ys, 0, H); shaft.addColorStop(0, 'rgba(232,255,240,.075)'); shaft.addColorStop(1, 'rgba(232,255,240,0)');
  for (let i = 0; i < 4; i++) { const x = moon[0] - 330 + i * 150 + Math.sin(now * .25 + i) * 20; g.globalAlpha = 1; g.fillStyle = shaft; g.beginPath(); g.moveTo(x, ys - 40); g.lineTo(x + 50, ys - 40); g.lineTo(x - 60, H); g.lineTo(x - 190, H); g.fill(); } g.globalAlpha = 1;
  // the part of each letter under water, bent by the ripples
  for (const L of letters) { const from = big * .68, rows = 34, dh = (L.h - from) / rows; for (let j = 0; j < rows; j++) { const sy0 = from + j * dh, y = ys + j * dh * 1.12, dx = Math.sin(j * .55 + now * 2.6 + L.i) * (1.5 + j * .28) + (surf(L.x + L.w / 2 + j * 6) - ys) * .5; g.globalAlpha = .5 * (1 - j / rows); g.drawImage(L.o, 0, sy0 / L.h * L.o.height, L.o.width, dh / L.h * L.o.height + 1, L.x - 10 + dx, y, L.w + 20, dh * 1.12 + .6); } } g.globalAlpha = 1;
  g.lineWidth = 5; for (const w of weeds) { g.strokeStyle = w.c; g.beginPath(); g.moveTo(w.x, H + 12); const q = Math.sin(now * .9 + w.p) * 12; g.quadraticCurveTo(w.x - q * .6, H - w.h * .5, w.x + q, H - w.h); g.stroke(); }
  for (const f of fish) if (!f.air) drawFish(f); g.restore();
  g.strokeStyle = '#c9fff4'; g.lineWidth = 1.3; for (const b of bubbles) { g.globalAlpha = .7; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); } g.globalAlpha = 1;
  // moonlight lying on the surface
  g.strokeStyle = '#f4f1d8'; for (let j = 0; j < 8; j++) { const w = (moon[2] * (1.1 - j * .1)) * (.65 + .35 * Math.sin(now * 2.1 + j * 1.9)), y = surf(moon[0]) - 9 + j * 5.5, dx = Math.sin(now * 1.3 + j) * 6; g.globalAlpha = .62 - j * .07; g.lineWidth = 2.6; g.beginPath(); g.moveTo(moon[0] - w + dx, y); g.lineTo(moon[0] + w + dx, y); g.stroke(); } g.globalAlpha = 1;
  edge(1); g.strokeStyle = '#8ff0e2'; g.lineWidth = 2.6; g.stroke(); edge(7); g.globalAlpha = .28; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
  for (const r of rings) { const u = r.a / 1.1; g.globalAlpha = (1 - u) * .8; g.strokeStyle = '#dffff8'; g.lineWidth = 2.4 * (1 - u) + .4; for (const q of [1, .55]) { g.beginPath(); g.ellipse(r.x, surf(r.x) - 3, (12 + 105 * u * (.5 + r.p)) * q, (3 + 11 * u) * q, 0, 0, TAU); g.stroke(); } } g.globalAlpha = 1;
  g = front; for (const f of fish) if (f.air) drawFish(f);
  if (run && !aim && (!run.gone || !run.faded)) { // where it has been, with the skips counted
    const s = run.s, P = s.items.find(i => i.d.trail).paths[0], T = s.trailT; g.globalAlpha = run.done ? .4 : .9; g.strokeStyle = '#ff8a5c'; g.lineWidth = 2.6; g.setLineDash([1, 8]); g.beginPath(); let on = 0; for (let i = 0; i < P.length && T[i] <= t; i++) if (P[i][1] >= -.02) g[on++ ? 'lineTo' : 'moveTo'](x0 + P[i][0] * k, ys - P[i][1] * k); g.stroke(); g.setLineDash([]);
    g.font = '800 19px Gabarito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.globalAlpha = 1; let lx = -99; for (const m of s.marks) { if (m.t > t || m.label === 'sinks') break; const x = x0 + m.x * k; if (x - lx > 22) { g.fillText(m.label, x, ys + 38); lx = x; } }
  }
  g.fillStyle = '#c9fff4'; for (const d of drops) { const l = Math.min(3, Math.hypot(d.vx, d.vy) / 160); g.beginPath(); g.ellipse(d.x, d.y, d.r * (1 + l * .5), d.r, Math.atan2(d.vy, d.vx), 0, TAU); g.fill(); }
  if (S) stone(S[0], S[1], val(run.s, 'w') ? Math.sin(t * 5) * .5 : Math.sin(t * 9) * .16);
  if (aim) { const { v, a } = shot(), r = a * Math.PI / 180; g.fillStyle = '#e6f5f1'; for (let i = 1; i < 16; i++) { const w = i * .075, x = v * Math.cos(r) * w, y = v * Math.sin(r) * w - 4.905 * w * w; if (y0 - y * k > ys) break; g.globalAlpha = 1 - i / 17; g.beginPath(); g.arc(x0 + x * k, y0 - y * k, 4, 0, TAU); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#ff5b3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + aim[0], y0 + aim[1]); g.stroke(); }
  if (!S || aim) stone(x0 + (aim ? aim[0] : 0), y0 + (aim ? aim[1] : 0), 0);
  // things that float
  for (const p of pads) { const y = surf(p.x), a = Math.max(-.22, Math.min(.22, Math.atan2(surf(p.x + 22) - surf(p.x - 22), 44))); p.el.style.transform = `translate(${p.x - p.w / 2}px,${y}px)`; p.el.firstElementChild.style.transform = `rotate(${a}rad)`; }
  const bx = W * .985 - 60; $('boat').style.transform = `translate(${bx}px,${surf(bx) - 52}px) rotate(${Math.atan2(surf(bx + 30) - surf(bx - 30), 60)}rad)`; if (S) look(...S); else if (ptr) look(...ptr);
}
function drawFish(f) { const s = f.s, w = Math.sin(now * (6 + (f.fast || 0) * 14) + f.p) * .35; g.save(); g.translate(f.x, f.y); if (f.air) g.rotate(Math.atan2(f.vy, f.vx)); else g.scale(f.d, 1); g.globalAlpha = f.air ? 1 : .8; g.fillStyle = f.c; g.beginPath(); g.ellipse(0, 0, s * .62, s * .26, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-s * .5, 0); g.lineTo(-s, -s * .3 + w * s * .5); g.lineTo(-s, s * .3 + w * s * .5); g.fill(); g.fillStyle = '#04211f'; g.beginPath(); g.arc(s * .36, -s * .05, s * .06, 0, TAU); g.fill(); g.restore(); }

function loop(ms) {
  requestAnimationFrame(loop); if ($('home').hidden || scrollY > H || document.hidden || !W) { last = 0; return; } if (calm && !dirty) return;
  const dt = last ? Math.min(.04, (ms - last) / 1000) : .016; last = ms; now += calm ? 0 : dt; dirty = false; let st = null;
  if (run && !run.done && !aim) {
    const s = run.s; s.seek(Math.min(t, s.D)); t += dt * (val(s, 'w') ? 2.6 : 1.15); st = spotOf(); while (seenMarks < s.marks.length && s.marks[seenMarks].t <= t) { const m = s.marks[seenMarks++], x = x0 + m.x * k, sink = m.label === 'sinks'; splash(x, sink ? Math.min(1, run.v / 14) : Math.max(.12, .75 * .84 ** seenMarks), sink); if (!sink) say(`${m.label} skip${m.label === '1' ? '' : 's'}…`); }
    if (val(s, 'w') && R() < dt * 26) bubbles.push({ x: st[0] + (R() - .5) * 10, y: st[1], s: 40 + R() * 50, r: 1.5 + R() * 4, p: R() * 9 }); if (t >= s.D) land();
  } else if (run?.done && !run.gone && (wait -= dt) <= 0) back();
  if (!calm) { water(dt); floatLetters(dt); swim(dt, st); if (R() < dt * .05) leap(); if (R() < dt * .5 && weeds.length) { const w = weeds[Math.floor(R() * weeds.length)]; bubbles.push({ x: w.x, y: yb, s: 24 + R() * 20, r: 1 + R() * 2.5, p: R() * 9 }); } }
  draw();
}
const rock = $('rock'); let from = null;
rock.onpointerdown = e => { rock.setPointerCapture(e.pointerId); from = [e.clientX, e.clientY]; };
rock.onpointermove = e => { if (!from) return; const d = [e.clientX - from[0], e.clientY - from[1]], n = Math.hypot(...d); if (n < 5 && !aim) return; const m = Math.min(1, 120 / n); aim = [Math.min(30, d[0] * m), Math.max(-20, Math.min(d[1] * m, H - y0 - 20))]; const s = shot(); $('seeIt').hidden = true; say(`${Math.round(s.a)}° at ${fmt(s.v, 1)} m/s. ${s.a > 40 ? 'Steep! That will sink.' : 'Let go to throw.'}`); place(); dirty = true; };
rock.onpointerup = () => { if (aim) { const s = shot(); if (s.v > 2) toss(s.v, s.a); else { aim = null; place(); say(tip); dirty = true; } } from = null; };
rock.onpointercancel = () => { from = aim = null; place(); dirty = true; };
rock.onclick = e => { if (e.detail === 0) toss(most() * (.65 + .35 * R()), 5 + 28 * R()); }; // keyboard: a random throw
const at = e => { const r = hero.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
hero.addEventListener('pointermove', e => { const p = at(e); if (ptr && h && !from && !calm && Math.abs(p[1] - ys) < 26) push(p[0], Math.max(-3, Math.min(3, (p[1] - ptr[1]) * .3)) || Math.min(1.2, Math.abs(p[0] - ptr[0]) * .05), 1); ptr = p; if (!calm) { $('far').style.transform = `translateX(${(p[0] / W - .5) * -14}px)`; $('mid').style.transform = `translateX(${(p[0] / W - .5) * -30}px)`; } });
hero.addEventListener('pointerleave', () => ptr = null);
hero.addEventListener('pointerdown', e => { if (e.target.closest('button,textarea,form')) return; const p = at(e); const hitL = letters.find(L => p[0] > L.x && p[0] < L.x + L.w && p[1] > L.y - big * .7 && p[1] < L.y); if (hitL && !calm) { hitL.vy += 260; hitL.va += (p[0] > hitL.x + hitL.w / 2 ? 1 : -1) * 1.6; splash(hitL.x + 14, .3); splash(hitL.x + hitL.w - 14, .3); } else if (p[1] > ys - 30) { splash(p[0], .3); if (!calm) for (let i = 0; i < 5; i++) bubbles.push({ x: p[0] + (R() - .5) * 16, y: Math.max(ys + 10, p[1]) + R() * 14, s: 40 + R() * 40, r: 1.5 + R() * 3, p: R() * 9 }); dirty = true; } });
$('seeIt').onclick = () => run && Newt.open(run.p, `Skip a stone on water at ${run.a} degrees and ${fmt(run.v, 1)} m/s`);
const ro = new ResizeObserver(() => { const w = hero.clientWidth; if (w && (w !== W || $('heroIn').offsetHeight !== size.h)) { size.h = $('heroIn').offsetHeight; size(); } }); ro.observe(hero); ro.observe($('heroIn'));
document.fonts?.load('800 100px Gabarito', 'Newt').then(size, () => { });
// The question box types out examples while it is empty
const EG = ['What happens if I drop a feather on the Moon?', 'Why does a spinning top stay up?', 'How fast must a car go to loop the loop?', 'Draw a point equidistant from a line and two points', 'What if Earth had two moons?']; let eg = 0, ch = EG[0].length, go = -1, hold = 60;
if (!calm) setInterval(() => { const Q = $('q'); if ($('home').hidden || Q.value || document.activeElement === Q || document.hidden) return; if (hold > 0) { hold--; return; } ch += go; if (ch <= 0) { go = 1; eg = (eg + 1) % EG.length; ch = 0; } else if (ch >= EG[eg].length) { go = -1; hold = 55; } Q.placeholder = EG[eg].slice(0, ch) || ' '; }, 38);
document.fonts?.ready.then(size); size(); best_(); requestAnimationFrame(loop); setTimeout(() => { if (!run && !from && !calm) toss(most() * .92, 24, true); }, 900);
}
