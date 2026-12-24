/* Project Newt: under the surface. One continuous place, and one stone falling through it.
   Every position is worked out from how far you have scrolled, so scrolling up runs it backwards. */
{
const { Scene, View, fmt } = Newt, $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, R = Math.random, TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = x => x * x * (3 - 2 * x), part = (p, a, b) => ease(cl((p - a) / (b - a))), mix = (a, b, t) => a + (b - a) * t;
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const cv = $('seaC'), dive = $('dive'), sea = $('sea'); let g = cv.getContext('2d'), W = 0, H = 0, Z = 0, U = 0, q = 1, last = 0, now = 0, was = 0, speed = 0, ptr = null, sm = false, wide = 0;
let L = {}, far = [], near = {}, dust = [], air = [], silt = [], specks = [], shoal = [], hits = {};

// ---- the shape of the place
function wall(side, base, ledges) { // x of the rock face at depth y. A ledge sticks out sharply on top and curves away below.
  return y => { let x = base(y) + 26 * Math.sin(y * .0043 + side) + 15 * Math.sin(y * .0117 + side * 2) + 6 * Math.sin(y * .031); for (const [top, out, thick] of ledges) { const d = y - top; if (d > -16 && d < thick) x += out * (d < 0 ? ease((d + 16) / 16) : (1 - d / thick) ** 2.2); } return side > 0 ? W - x : x; };
}
function layout() {
  W = innerWidth; H = sea.clientHeight; q = Math.min(2, devicePixelRatio || 1); cv.width = W * q; cv.height = H * q; sm = W < 820; U = Math.max(620, Math.min(H, 940)); wide = Math.min(1240, W);
  const mid = f => W / 2 + (f - .5) * wide, bankEdge = $('bank').getBoundingClientRect().width * 262 / 300;
  $('world').style.height = U * 3.72 + 'px'; cards(); Z = dive.offsetHeight;
  const yA = U * 1.24, yB = U * 2.2, clamW = sm ? Math.min(350, W - 34) : Math.min(600, W * .45), clamX = sm ? W / 2 : Math.max(clamW / 2 + 40, mid(.27)), edgeA = sm ? W * .9 : clamX + clamW * .5 + clamW * .33, pinX = sm ? W * .7 : mid(.84), edgeB = sm ? W * .44 : pinX - 170;
  L = { yA, yB, clamW, clamX, edgeA, pinX, edgeB, bankEdge, mid };
  const left = [[yA, edgeA - 60, U * (sm ? .62 : .42)], [U * 2.86, sm ? W * .42 : mid(.2) + 40, U * .3], [U * 3.42, sm ? W * .5 : mid(.3) + 10, U * .3]], right = [[yB, W - edgeB - 50, U * .36], [U * 3.14, sm ? W * .42 : W - mid(.76), U * .3]];
  const lb = y => mix(bankEdge - 15 * Math.sin(2) - 26 * Math.sin(1) * 0, sm ? 8 : W * .055, ease(cl(y / (U * .9)))), rb = y => (sm ? 6 : W * .05) * cl(y / (U * .7));
  near.l = wall(-1, lb, left); near.r = wall(1, rb, right); const zero = near.l(0) - bankEdge; const raw = near.l; near.l = y => raw(y) - zero * (1 - cl(y / 300)); // meets the bank exactly
  near.lt = left; near.rt = right; near.L = face(near.l, 0); near.Rr = face(near.r, W);
  far = [0, 1].map(k => { const p = new Path2D(), z = Z * (k ? .62 : .42) + H; for (const s of [0, 1]) { p.moveTo(s ? W : 0, -60); for (let y = -60; y <= z; y += 46) { const x = (W * (k ? .15 : .24)) * (.55 + .45 * Math.sin(y * .0021 + k * 2 + s * 2.4)) + 40 * Math.sin(y * .008 + s + k) + W * .12 * ease(cl((Math.sin(y * .0034 + s * 3 + k) - .35) / .6)); p.lineTo(s ? W - x : x, y); } p.lineTo(s ? W : 0, z); p.closePath(); } return { p, f: k ? .62 : .42, c: k ? '#0c4643' : '#10524e' }; });
  specks = Array.from({ length: 95 }, (_, i) => [rnd(i), rnd(i + 300), .3 + rnd(i + 600) * .9, i]); shoal = shoal.length ? shoal : Array.from({ length: sm ? 16 : 34 }, (_, i) => ({ x: W * .7 + R() * 90, y: H * .4 + R() * 90, vx: 30, vy: 0, i }));
  // things that are page elements, set into the scene
  const put = (id, x, y, w) => { const e = $(id); e.style.left = x + 'px'; e.style.top = y + 'px'; if (w) e.style.width = w + 'px'; }; put('clam', clamX - clamW / 2, yA - clamW * .78 + 6, clamW); L.lid = yA - clamW * .6;
  if (sm) { put('capO', 20, yA + 34, W * .66); put('capA', 20, yB - U * .3 - 116, W * .5); put('capL', 20, U * 2.33, W * .6); } else { put('capO', edgeA + 42, yA - clamW * .62, Math.min(380, W - edgeA - 80)); put('capA', mid(.1), yB - 190, 420); put('capL', mid(.5) - 170, U * 2.62, 340); }
  put('th1', sm ? 14 : mid(.03), U * 2.86 - (sm ? 128 : 208)); put('th2', sm ? W - 158 : mid(.79), U * 3.14 - (sm ? 128 : 206)); put('th3', sm ? 14 : mid(.09), U * 3.42 - (sm ? 124 : 196));
}
const CH = 520;
function face(fn, side) { // the rock in pieces, so only what is on screen gets drawn
  const s = side ? 1 : -1, parts = []; for (let top = -20; top < Z + 40; top += CH) {
    const P = { body: new Path2D(), rim: new Path2D(), bands: [], stones: [] }, end = top + CH + 11; let first = true; for (let y = top; y <= end; y += 11) { const x = fn(y); P.body[first ? 'moveTo' : 'lineTo'](x, y); P.rim[first ? 'moveTo' : 'lineTo'](x, y); first = false; } P.body.lineTo(side, end); P.body.lineTo(side, top); P.body.closePath();
    for (let k = 1; k < 6; k++) { const b = new Path2D(); let on = false; for (let y = top; y <= end + 5; y += 13) { const x = fn(y - k * 5), dep = Math.abs(x - side), off = k * (17 + 9 * Math.sin(y * .004 + k)) + 6 * Math.sin(y * .02 + k * 2); if (dep < off + 10) { on = false; continue; } b[on ? 'lineTo' : 'moveTo'](x + s * off, y); on = true; } P.bands.push(b); }
    for (let i = 0; i < 20; i++) { const n = i + top + side, y = top + rnd(n + 50) * CH, dep = Math.abs(fn(y) - side); if (dep > 60) P.stones.push([side - s * rnd(n + 90) * (dep - 40), y, 8 + rnd(n + 7) * 26, rnd(n + 21), rnd(n + 33)]); } let w = 60; for (let y = top; y <= end; y += 11) w = Math.max(w, Math.abs(fn(y) - side)); P.w = Math.ceil(w) + 8; P.top = top; parts.push(P);
  } return parts;
}

// ---- the stone: where it is for a given scroll (in screens, C)
function where(C) {
  const { yA, yB, clamX, clamW, edgeA, pinX, edgeB, lid } = L, Ch = lid / U - .5 * H / U, hit = lid - 10, Cr = Ch + .62, Cl = Math.max(Cr + .5, yB / U - .6 * H / U), x0 = Newt.lastX ?? W * .5, side = clamX + clamW / 2 + (sm ? -30 : 30), o = { Ch, Cr, Cl, spin: C * 7 };
  if (C < Ch) { const k = cl((C + .5) / (Ch + .5)); o.x = mix(x0, clamX, ease(k)) + Math.sin(C * 9) * 16 * (1 - k); o.y = Math.min(hit, C * U + H * .5); o.fall = 1; }
  else if (C < Ch + .2) { const k = (C - Ch) / .2; o.x = mix(clamX, side, k); o.y = mix(hit, yA - 13, k * k) - 150 * k * (1 - k) * 2; }
  else if (C < Cr) { const k = part(C, Ch + .44, Cr); o.x = mix(side, edgeA - 24, k); o.y = yA - 13; o.spin = 2 + k * 5; }
  else if (C < Cl) { const k = (C - Cr) / (Cl - Cr); [o.x, o.y] = arc(k); o.k = k; }
  else if (C < Cl + .24) { const k = (C - Cl) / .24, b = k < .5 ? Math.sin(k * 2 * Math.PI) * 26 : 0; o.x = mix(pinX, edgeB + 26, ease(cl((k - .3) / .7))); o.y = yB - 13 - b; }
  else { const k = cl((C - Cl - .24) / .36); o.x = mix(edgeB + 26, W * .5, ease(k)) + Math.sin(C * 5) * 20 * k; const want = C * U + H * .52; o.y = Math.min(Z - 78, mix(yB - 13, want, k * k * (3 - 2 * k))); o.y = Math.max(o.y, yB - 13); o.fall = 1; }
  return o;
}
const arc = k => [mix(L.edgeA - 24, L.pinX, k), mix(L.yA - 13, L.yB - 13, k * k)];
function rock(x, y, a, s = 1, c = '#ff5b3a', d = '#c93a1c') { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s * .82); g.fillStyle = c; g.beginPath(); [[-16, 2], [-11, -9], [2, -13], [13, -8], [17, 3], [7, 12], [-9, 11]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.fill(); g.fillStyle = d; g.beginPath(); [[-16, 2], [-9, 11], [7, 12], [17, 3], [2, 4]].forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.fill(); g.restore(); }

// ---- drawing
const COL = [[0, [10, 68, 65]], [.16, [8, 56, 55]], [.36, [4, 34, 36]], [.55, [2, 16, 18]], [1, [4, 26, 26]]];
function sky(d) { let i = 0; while (i < COL.length - 2 && d > COL[i + 1][0]) i++; const [a, x] = COL[i], [b, y] = COL[i + 1], t = cl((d - a) / (b - a)); return `rgb(${x.map((v, j) => Math.round(mix(v, y[j], t)))})`; }
function tuft(x, y, n, h, c, seed) { g.strokeStyle = c; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const r = rnd(seed + i), hh = h * (.5 + r * .7), sway = Math.sin(now * 1.1 + seed + i * .7) * hh * .16 + (ptr ? cl((x - ptr[0]) / 120, -1, 1) * cl(1 - Math.abs(x - ptr[0]) / 140) * 26 : 0); g.lineWidth = 3 + r * 5; g.beginPath(); g.moveTo(x + i * 11 - n * 5, y + 5); g.quadraticCurveTo(x + i * 11 - n * 5 - sway * .5, y - hh * .5, x + i * 11 - n * 5 + sway + (r - .5) * 16, y - hh); g.stroke(); } }
function cliff(F, fn, tops, side, cam) {
  const grd = g.createLinearGradient(side, 0, W * .5, 0); grd.addColorStop(0, '#071f1d'); grd.addColorStop(1, '#103d38'); const see = F.slice(Math.max(0, Math.floor((cam + 20 - 30) / CH)), Math.ceil((cam + H + 60) / CH) + 1);
  // each piece is painted once onto its own picture, then only copied
  const screen = g; for (const P of see) { P.used = now; if (P.img) continue; const k = Math.min(q, 1.5), o = P.img = document.createElement('canvas'), w = P.w; o.width = Math.ceil(w * k); o.height = Math.ceil((CH + 24) * k); g = o.getContext('2d'); g.scale(k, k); g.translate(side ? w - W : 0, 10 - P.top); g.fillStyle = grd; g.fill(P.body); g.save(); g.clip(P.body); g.lineWidth = 7; P.bands.forEach((b, i) => { g.strokeStyle = ['#184a43', '#14423b', '#123b35', '#0f3530', '#0c2e2a'][i]; g.stroke(b); });
    for (const [x, y, r, a, b] of P.stones) { if (b > .93) { g.strokeStyle = '#2b6e62'; g.lineWidth = 3.4; g.beginPath(); for (let k = 0; k < 40; k++) { const t = k * .34, rr = r * (.12 + k / 44); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(t) * rr, y + Math.sin(t) * rr); } g.stroke(); continue; } g.fillStyle = a > .5 ? '#174c45' : '#0b2b28'; g.beginPath(); g.ellipse(x, y, r, r * .58, a, 0, TAU); g.fill(); g.fillStyle = '#ffffff0d'; g.beginPath(); g.ellipse(x - r * .15, y - r * .16, r * .7, r * .3, a, 0, TAU); g.fill(); } g.restore();
    g.strokeStyle = '#2a7768'; g.lineWidth = 3; g.stroke(P.rim); }
  g = screen; for (const P of see) g.drawImage(P.img, side ? W - P.w : 0, P.top - 10, P.w, CH + 24); for (const P of F) if (P.img && !see.includes(P) && now - P.used > 6) P.img = null;
  tops.forEach(([y, out], n) => { if (y < cam - 200 || y > cam + H + 260) return; const e = fn(y + 4), a = side ? e + 8 : Math.max(0, e - out), b = side ? Math.min(W, e + out) : e - 8, lit = y < U * 2.5; g.strokeStyle = lit ? '#3f9c5e' : '#1f6a4d'; g.lineWidth = 13; g.beginPath(); for (let x = a; x <= b; x += 14) g[x === a ? 'moveTo' : 'lineTo'](x, y + 3 + Math.sin(x * .05) * 2); g.stroke(); g.strokeStyle = lit ? '#62bd78' : '#2a8460'; g.lineWidth = 4; g.beginPath(); for (let x = a; x <= b; x += 14) g[x === a ? 'moveTo' : 'lineTo'](x, y - 2 + Math.sin(x * .05) * 2); g.stroke(); for (let i = 0; i < 4; i++) tuft(mix(a, b, .06 + rnd(n * 9 + i + side) * .9), y, 3, 46 + rnd(i + n) * 40, i % 2 ? '#1f7a58' : '#2b9468', n * 40 + i * 7 + side); });
}
function draw(cam, C, S) {
  g.setTransform(q, 0, 0, q, 0, 0); const d = cam / Math.max(1, Z - H), f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, sky(cam / Z)); f.addColorStop(1, sky((cam + H) / Z)); g.fillStyle = f; g.fillRect(0, 0, W, H);
  far.forEach((l, i) => { g.save(); g.translate(0, -cam * l.f); g.fillStyle = l.c; g.globalAlpha = (i ? .8 : .55) * cl(1 - d * 1.1, .12); g.fill(l.p); g.restore(); }); g.globalAlpha = 1;
  g.fillStyle = '#c9fff4'; for (const [x, y, z, i] of specks) { const Y = (((y * H - cam * z * .6) % H) + H) % H; g.globalAlpha = .1 + .22 * z * (.6 + .4 * Math.sin(now * 1.5 + i)); g.beginPath(); g.ellipse((x * W + Math.sin(now * .4 + i) * 16 + W) % W, Y, z * 1.6, z * 1.6 + Math.min(20, Math.abs(speed) * .008), 0, 0, TAU); g.fill(); } g.globalAlpha = 1; drawShoal();
  g.save(); g.translate(0, -cam); cliff(near.L, near.l, near.lt, 0, cam); cliff(near.Rr, near.r, near.rt, W, cam);
  // Archer has already marked the landing, before the stone sets off
  const a = part(C, S.Cr - .26, S.Cr - .04) , gone = part(C, S.Cl + .1, S.Cl + .3); if (a > 0 && gone < 1) { g.globalAlpha = 1 - gone; g.strokeStyle = '#ffd98a'; g.lineWidth = 3.5; g.lineCap = 'round'; g.setLineDash([1, 11]); g.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y] = arc(i / 60 * a); g[i ? 'lineTo' : 'moveTo'](x, y); } g.stroke(); g.setLineDash([]); for (let i = 1; i < 6; i++) { const t = i * .155; if (t > a) break; const [x, y] = arc(t), on = S.k != null && S.k >= t; g.globalAlpha = (on ? 1 : .55) * (1 - gone); g.strokeStyle = on ? '#fff' : '#ffd98a'; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 21, 0, TAU); g.stroke(); } const p = part(C, S.Cr - .1, S.Cr), land = C >= S.Cl; if (p > 0) { const x = L.pinX, y = L.yB - 6; g.globalAlpha = p * (1 - gone); g.fillStyle = '#ff5b3a'; g.strokeStyle = '#ffd98a'; g.lineWidth = 7; const w = land ? 34 : 20 + Math.sin(now * 5) * 2; g.beginPath(); g.moveTo(x - w, y - w * .4); g.lineTo(x + w, y + w * .4); g.moveTo(x + w, y - w * .4); g.lineTo(x - w, y + w * .4); g.stroke(); } g.globalAlpha = 1; }
  fishArcher(C, S); floor(cam);
  for (const s of silt) { g.globalAlpha = s.a * .5; g.fillStyle = '#7fb8a4'; g.beginPath(); g.arc(s.x, s.y, s.r, 0, TAU); g.fill(); } g.globalAlpha = 1; g.strokeStyle = '#d6fff6'; g.lineWidth = 1.5; for (const b of air) { g.globalAlpha = .7; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.stroke(); } g.globalAlpha = 1; rock(S.x, S.y, S.spin, sm ? 1.1 : 1.45); g.restore();
}
function drawShoal() { const x = W * (.62 + .25 * Math.sin(now * .21)), y = H * (.45 + .22 * Math.sin(now * .33 + 1)); for (const f of shoal) { const tx = x + Math.cos(f.i * 2.4 + now * .7) * (20 + f.i * 3.4), ty = y + Math.sin(f.i * 1.7 + now * .9) * (12 + f.i * 1.9); let ax = (tx - f.x) * 1.7, ay = (ty - f.y) * 1.7; if (ptr) { const dx = f.x - ptr[0], dy = f.y - ptr[1], r = Math.hypot(dx, dy); if (r < 130) { ax += dx / r * (130 - r) * 26; ay += dy / r * (130 - r) * 26; } } const dt = Math.min(.04, f.dt || .016); f.vx = (f.vx + ax * dt) * .975; f.vy = (f.vy + ay * dt) * .975; if (!calm) { f.x += f.vx * dt; f.y += f.vy * dt - speed * dt * .25; if (f.y < -120) f.y = H + 60; if (f.y > H + 120) f.y = -60; } const s = 7 + f.i % 4 * 2; g.save(); g.translate(f.x, f.y); g.rotate(Math.atan2(f.vy, f.vx)); g.globalAlpha = .8; g.fillStyle = ['#8fe3d6', '#ffd98a', '#c9f2e6', '#ff9a72'][f.i % 4]; g.beginPath(); g.ellipse(0, 0, s, s * .4, 0, 0, TAU); g.fill(); const w = Math.sin(now * 12 + f.i) * .3; g.beginPath(); g.moveTo(-s * .8, 0); g.lineTo(-s * 1.6, s * (-.45 + w)); g.lineTo(-s * 1.6, s * (.45 + w)); g.fill(); g.restore(); } g.globalAlpha = 1; }
const fishImg = new Image(); fishImg.src = 'data:image/svg+xml,' + encodeURIComponent($('aFish').outerHTML.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="440" height="260"'));
function fishArcher(C, S) { if (!fishImg.complete) return; const w = sm ? 116 : 220, [x, y] = sm ? [W * .2, L.yB - U * .15] : [L.mid(.24), L.yB - 330], a = S.k != null ? Math.atan2(S.y - y, S.x - x) : Math.atan2(L.yB - y, L.pinX - x); g.save(); g.translate(x, y + Math.sin(now * 1.6) * 6); g.rotate(cl(a, -.7, .35)); g.drawImage(fishImg, -w * .5, -w * .3, w, w * .59); g.restore(); }
function floor(cam) { if (cam + H < Z - 260) return; const top = x => Z - 74 + Math.sin(x * .004) * 14 + Math.sin(x * .013) * 5; g.fillStyle = '#1c6153'; g.beginPath(); g.moveTo(0, Z + 5); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, top(x)); g.lineTo(W, Z + 5); g.fill(); g.fillStyle = '#103f39'; g.beginPath(); g.moveTo(0, Z + 5); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, top(x + 300) + 30); g.lineTo(W, Z + 5); g.fill(); for (let i = 0; i < W / 40; i++) { const x = rnd(i + 5) * W; g.fillStyle = i % 2 ? '#2d7a6c' : '#17504a'; g.beginPath(); g.ellipse(x, top(x) + 12 + rnd(i) * 36, 8 + rnd(i + 2) * 16, 5 + rnd(i + 2) * 8, 0, 0, TAU); g.fill(); } for (let i = 0; i < 9; i++) tuft((i + .3 + rnd(i) * .5) * W / 9, top(i * W / 9) + 8, 4, 90 + rnd(i + 4) * 110, i % 2 ? '#1f7a58' : '#2b9468', i * 17); const n = Math.min(40, Newt.stones || 0); for (let i = 0; i < n; i++) { const x = W * (.14 + rnd(i + 70) * .72); rock(x, top(x) + 4 + rnd(i) * 20, rnd(i) * 3); } }

// ---- the newt swims after the stone, and sits down at the bottom
const swim = $('newt').cloneNode(true); swim.id = 'swim'; swim.removeAttribute('class'); swim.querySelectorAll('[id]').forEach(e => { e.setAttribute('class', 's-' + e.id); e.removeAttribute('id'); }); sea.append(swim); let sx = null, sy = 0, dir = 1;
function chase(dt, cam, S, C) {
  const end = cam > Z - H - 4, rest = !S.fall && S.k == null && C < S.Cr, tx = end ? W * .2 : rest ? L.edgeA - (sm ? 40 : 74) : cl(S.x - 120, 70, W - 90), ty = end ? H - 74 - (sm ? 34 : 50) : cl(S.y - cam - (rest ? 250 : 96), 60, H - 90); if (sx == null) { sx = tx; sy = -140; } const ox = sx, oy = sy, k = calm ? 1 : 1 - Math.exp(-dt * 2.3); sx += (tx - sx) * k; sy += (ty - sy) * k - (calm ? 0 : speed * dt * .3); sy = cl(sy, -200, H + 200); const vx = (sx - ox) / (dt || 1), vy = (sy - oy) / (dt || 1) + speed * .5; if (Math.abs(vx) > 22) dir = vx > 0 ? 1 : -1; if (end) dir = 1;
  swim.style.transform = `translate(${sx - (sm ? 52 : 84)}px,${sy - (sm ? 30 : 48)}px) scaleX(${dir}) rotate(${end && Math.abs(vy) < 40 ? 0 : cl(vy * .05, -34, 42) + Math.sin(now * 2.6) * 4}deg)`;
}

// ---- Otter's clam: the stone hits it, it opens, and the problem inside is already running
const oc = $('oC'), ov = new View(oc), os = new Scene({ ...Newt.otterExample, view: { x: [-.5, 8.8], y: [-.35, 5.7], equal: true, axes: false } }); os.solve(); let ot = 0; const ang = os.params.find(p => p.name === 'A'); ov.col.paper = '#062422';
$('oA').oninput = e => { ang.value = +e.target.value; os.solve(); ot = 0; $('oAv').textContent = `${e.target.value}°`; };
function clam(C, S, dt) { const o = part(C, S.Ch, S.Ch + .3), knock = C > S.Ch - .02 && C < S.Ch + .06 ? Math.sin((C - S.Ch) * 180) * 3 : 0; $('top2').style.transform = `translateY(${-127 * o}%) rotate(${knock}deg) scaleY(${1 - o * .5})`; const I = $('inside').style; I.clipPath = `inset(${(1 - o) * 100}% 0 0 0)`; I.visibility = o > .02 ? 'visible' : 'hidden'; const pk = part(C, S.Ch + (sm ? .26 : .06), S.Ch + (sm ? .42 : .36)); $('oOtter').style.opacity = sm ? pk : 1; $('oOtter').style.transform = `translate${sm ? 'Y' : 'X'}(${(1 - pk) * (sm ? -30 : -88)}%) rotate(${Math.sin(now * 1.4) * 2}deg)`; $('capO').classList.toggle('on', o > .5); if (o > .1) { ot += dt; if (ot > os.D + 1) ot = 0; ov.draw(os, calm ? os.D * .4 : Math.min(ot, os.D)); $('oE1').textContent = fmt(os.E[os.vars.get('acc').slot], 2) + ' m/s²'; $('oE2').textContent = fmt(os.E[os.vars.get('T').slot], 1) + ' N'; } }

// ---- Lantern: past here there is no daylight, so you carry the light
const things = ['th1', 'th2', 'th3'].map($), dark = $('dark'); let lx = null, ly = 0, idle = 9; const lf = $('lFish');
function light(C, dt, cam) {
  const k = Math.min(part(C, L.yB / U - .28, L.yB / U + .12), 1 - part(C, 3.42, 3.74)); dark.style.visibility = lf.style.visibility = k > .01 ? 'visible' : 'hidden'; if (k <= .01) { things.forEach(t => t.classList.remove('lit')); return; } idle += dt;
  const at = things.map(t => { const s = t.firstElementChild; return [t.offsetLeft + s.clientWidth * .5, t.offsetTop + s.clientHeight * .5 - cam, s.clientWidth]; }), near = at.reduce((a, b) => Math.abs(b[1] - H * .5) < Math.abs(a[1] - H * .5) ? b : a), T = idle < 3 && ptr ? ptr : [near[0] - near[2] * .42, cl(near[1] + 18, H * .2, H * .8)], m = calm ? 1 : 1 - Math.exp(-dt * 6); if (lx == null) { [lx, ly] = T; } lx += (T[0] - lx) * m; ly += (T[1] - ly) * m;
  const r = Math.max(150, Math.min(W, H) * .3) * (1 + Math.sin(now * 3) * .015); dark.style.opacity = k; dark.style.background = `radial-gradient(circle ${r * 1.6}px at ${lx}px ${ly}px,rgba(255,217,138,.13) 0,rgba(255,200,110,.06) 40%,rgba(1,9,9,.62) 72%,rgba(1,9,9,.9) 100%)`; lf.style.opacity = k; lf.style.transform = `translate(${lx - (sm ? 106 : 150)}px,${ly - (sm ? 32 : 46) + Math.sin(now * 2) * 5}px)`; things.forEach((t, i) => t.classList.toggle('lit', k > .5 && Math.hypot(at[i][0] - lx, at[i][1] - ly) < r * .95));
}

// ---- every scene is a bubble. They float, bump and get out of your way.
const field = $('cards'); let B = [], set = '';
function cards() {
  const all = [...field.children], on = all.filter(b => !b.hidden), w = field.clientWidth; if (!w) return; const base = sm ? Math.min(150, w / 2.5) : cl(w / 7.1, 130, 178), per = Math.max(2, Math.floor(w / (base * 1.12))), old = new Map(B.map(b => [b.el, b]));
  B = on.map((el, i) => { const row = Math.floor(i / per), inRow = Math.min(per, on.length - row * per), d = base * [1.12, .9, 1, .84, 1.08][all.indexOf(el) % 5], x = w / 2 + (i % per - (inRow - 1) / 2) * w / per + (row % 2 && inRow === per ? 1 : -1) * w / per * .16, y = base * .62 + row * base * 1.13, o = old.get(el) || { x, y: y + 260 + R() * 200, vx: 0, vy: 0, p: R() * 9 }; if (el.style.width !== d + 'px') { el.style.width = el.style.height = d + 'px'; } return Object.assign(o, { el, d, hx: x, hy: y }); }); field.style.height = Math.max(base * 1.4, Math.ceil(all.length / per) * base * 1.13 + 30) + 'px'; set = on.length + '|' + on[0]?.title + w;
}
function bubbles(dt, S, cam) {
  const vis = [...field.children].filter(b => !b.hidden), key = vis.length + '|' + vis[0]?.title + field.clientWidth; if (key !== set) cards(); // the loop notices the new height and redraws the cliff to match
  const r = field.getBoundingClientRect(); if (r.top > H + 200 || r.bottom < -100) return; const px = ptr && [ptr[0] - r.left, ptr[1] - r.top], st = [S.x - r.left, S.y - cam - r.top];
  for (const b of B) { let ax = (b.hx - b.x) * 9, ay = (b.hy + Math.sin(now * .9 + b.p) * 7 - b.y) * 9 - speed * .5; for (const [o, far, pow] of [[px, 1, 0], [st, .5, 60]]) if (o) { const dx = b.x - o[0], dy = b.y - o[1], h = Math.hypot(dx, dy) || 1, m = b.d * .5 + 34; if (pow && h < m) { ax += dx / h * (m - h) * pow; ay += dy / h * (m - h) * pow; } else if (!pow && h > b.d * .5 && h < b.d * .5 + 90) { ax += dx / h * (b.d * .5 + 90 - h) * 7; ay += dy / h * (b.d * .5 + 90 - h) * 7; } } b.vx += ax * dt; b.vy += ay * dt; }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i], b = B[j], dx = b.x - a.x, dy = b.y - a.y, m = (a.d + b.d) / 2 + 5; if (Math.abs(dx) > m || Math.abs(dy) > m) continue; const h = Math.hypot(dx, dy) || 1; if (h < m) { const p = (m - h) * .5, nx = dx / h, ny = dy / h; a.x -= nx * p * .5; a.y -= ny * p * .5; b.x += nx * p * .5; b.y += ny * p * .5; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { a.vx += nx * v * .7; a.vy += ny * v * .7; b.vx -= nx * v * .7; b.vy -= ny * v * .7; } } }
  for (const b of B) { const f = Math.exp(-dt * 3.2); b.vx *= f; b.vy *= f; if (calm) { b.x = b.hx; b.y = b.hy; } else { b.x += b.vx * dt; b.y += b.vy * dt; } const s = Math.min(.1, Math.hypot(b.vx, b.vy) / 5200), t = Math.atan2(b.vy, b.vx); b.el.style.transform = `translate(${b.x - b.d / 2}px,${b.y - b.d / 2}px) rotate(${t}rad) scale(${1 + s},${1 - s}) rotate(${-t}rad)`; }
}

function burst(x, y, n, p) { if (calm) return; for (let i = 0; i < n; i++) { silt.push({ x: x + (R() - .5) * 30, y, vx: (R() - .5) * p, vy: -R() * p * .5, r: 4 + R() * 11, a: 1 }); if (i % 2) air.push({ x: x + (R() - .5) * 40, y, s: 50 + R() * 80, r: 2 + R() * 6, p: R() * 9 }); } }
function loop(ms) {
  requestAnimationFrame(loop); if ($('home').hidden || document.hidden) { last = 0; return; }
  const top = dive.getBoundingClientRect().top; if (innerWidth !== W || sea.clientHeight !== H) { if (sea.clientHeight) layout(); } if (Math.abs(dive.offsetHeight - Z) > 3) layout(); if (top > innerHeight) { last = 0; was = scrollY; return; }
  const dt = last ? Math.min(.04, (ms - last) / 1000) : .016; last = ms; now += calm ? 0 : dt; speed += (cl((scrollY - was) / dt, -4000, 4000) - speed) * .2; was = scrollY; shoal.forEach(f => f.dt = dt);
  const cam = cl(-top, 0, Z - H), C = -top / U, S = where(C); for (const [k, c, x, y] of [['a', S.Ch, L.clamX, L.lid], ['b', S.Cl, L.pinX, L.yB - 8]]) { const on = C >= c; if (on && !hits[k] && C < c + .3) burst(x, y, 22, 190); hits[k] = on; }
  if (!calm) { for (const s of silt) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .95; s.vy *= .95; s.r += 14 * dt; s.a -= dt * .8; } silt = silt.filter(s => s.a > 0); for (const b of air) { b.y -= b.s * dt; b.x += Math.sin(now * 5 + b.p) * 14 * dt; } air = air.filter(b => b.y > cam - 40); if (S.fall && R() < dt * (3 + Math.abs(speed) * .03) && air.length < 120) air.push({ x: S.x + (R() - .5) * 18, y: S.y - 12, s: 40 + R() * 70, r: 1.5 + R() * 4.5, p: R() * 9 }); }
  draw(cam, C, S); chase(dt, cam, S, C); clam(C, S, dt); $('capA').classList.toggle('on', C > S.Cr - .3); $('told2').classList.toggle('on', C > S.Cl + .02); light(C, dt, cam); $('capL').classList.toggle('on', C > L.yB / U - .1); bubbles(dt, S, cam);
}
addEventListener('pointermove', e => { ptr = e.pointerType === 'touch' ? null : [e.clientX, e.clientY]; idle = 0; }); addEventListener('touchmove', e => { const t = e.touches[0]; ptr = [t.clientX, t.clientY]; idle = 2; }, { passive: true }); addEventListener('touchend', () => ptr = null); document.addEventListener('pointerleave', () => ptr = null);
dive.addEventListener('pointerdown', e => { if (e.target.closest('button,input,a') || calm) return; const y = e.clientY - dive.getBoundingClientRect().top; for (let i = 0; i < 12; i++) air.push({ x: e.clientX + (R() - .5) * 26, y: y + R() * 16, s: 60 + R() * 70, r: 2 + R() * 7, p: R() * 9 }); shoal.forEach(f => { const dx = f.x - e.clientX, dy = f.y - e.clientY, r = Math.hypot(dx, dy) || 1; if (r < 320) { f.vx += dx / r * 420; f.vy += dy / r * 420; } }); });
$('again').onclick = () => { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); setTimeout(() => $('q').focus({ preventScroll: true }), calm ? 0 : 900); };
layout(); requestAnimationFrame(loop);
}
