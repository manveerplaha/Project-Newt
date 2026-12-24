/* Project Newt: skipping stones, the Otter example, and the maths behind Archer. */
{
const P = (name, label, value, min, max, step, unit) => ({ name, label, value, min, max, step, unit });
const S = (name, init, rate) => ({ name, init, rate });
const E = (eq, why, value, unit) => ({ eq, why, value, unit });

// A stone skipping on water. The home page and the studio both use this one scene.
Newt.skip = (o = {}) => ({
  title: 'A stone skipping on water', answer: 'Water pushes back hard when something hits it fast and flat. Each skip costs some speed. When the stone is too slow, or comes in too steeply, the water can no longer hold it up and it sinks.',
  params: [P('v0', 'Throw speed', o.v ?? 14, 1, 25, .1, 'm/s'), P('ang', 'Throw angle', o.angle ?? 18, 0, 80, 1, '°'), P('h0', 'Release height', o.h ?? .6, 0, 3, .05, 'm'), P('amax', 'Steepest angle that skips', 42, 10, 60, 1, '°'), P('vmin', 'Slowest speed that skips', 2.5, .5, 8, .1, 'm/s'), P('keep', 'Speed kept each skip', .84, .5, .98, .01, ''), P('e', 'Bounce', o.e ?? .72, .3, .9, .01, ''), P('dep', 'Water depth', o.depth ?? 4, 1, 15, .1, 'm')],
  defs: [{ name: 'hit', expr: 'deg(atan2(abs(vy),abs(vx)+0.0001))' }, { name: 'ok', expr: 'vx>vmin&&hit<amax&&e*abs(vy)>0.35' }],
  state: [S('x', 0, 'vx'), S('y', 'h0', 'vy'), S('vx', 'v0*cos(rad(ang))', '-w*5*vx'), S('vy', 'v0*sin(rad(ang))', 'w?-4*(vy+1.6):-9.81'), S('w', 0), S('n', 0)],
  events: [{ when: 'y', if: 'w==0&&ok', set: { vx: 'keep*vx', vy: 'e*abs(vy)', n: 'n+1' }, mark: { x: 'x', y: 0, label: '{n|0}' } }, { when: 'y', if: 'w==0&&!ok', set: { vx: '0.5*vx', vy: '0.45*vy', w: 1 }, mark: { x: 'x', y: 0, label: 'sinks' } }, { when: 'y+dep', if: 'w==1', stop: true }],
  duration: 40, view: { y: ['-dep*1.15', 'max(h0,h0+(v0*sin(rad(ang)))^2/19.62)*1.25+0.6'] },
  draw: [{ type: 'region', f: 'y<0&&y>-dep', color: 'teal' }, { type: 'line', x1: -9999, y1: 0, x2: 9999, y2: 0, color: 'teal', width: 3 }, { type: 'line', x1: -9999, y1: '-dep', x2: 9999, y2: '-dep', color: 'grey', width: 4 }, { type: 'vector', x: 'x', y: 'y', dx: 'vx*0.18', dy: 'vy*0.18', color: 'blue', label: 'velocity', show: 'w==0' }, { type: 'point', x: 'x', y: 'y', r: 9, color: 'red', trail: true }],
  charts: [{ title: 'Speed (m/s)', xlabel: 'time (s)', series: [{ label: 'Speed', y: 'hypot(vx,vy)', color: 'red' }] }],
  readouts: [{ label: 'Skips', expr: 'n', digits: 0 }, { label: 'Distance', expr: 'x', unit: 'm' }, { label: 'Speed', expr: 'hypot(vx,vy)', unit: 'm/s' }, { label: 'Angle to the water', expr: 'hit', unit: '°', digits: 0 }],
  equations: [E('x = v₀ cos θ · t', 'Nothing pushes sideways in the air'), E('y = h + v₀ sin θ · t − ½gt²', 'Gravity bends the path into a parabola'), E('θ_hit = tan⁻¹(|v_y| / v_x)', 'The angle at which it meets the water', 'hit', '°'), E('skips if v_x > v_min and θ_hit < θ_max', 'Fast and flat skips, slow or steep sinks')],
  steps: ['In the air only gravity acts, so every hop is a parabola.', 'At the surface Newt checks the speed and the angle. Fast and flat: it skips. Slow or steep: it sinks.', 'Each skip keeps a share of the speed, so the hops get shorter.', 'Under water, drag takes over and the stone settles to a slow, steady sink.'],
  assumptions: ['A simple model: real skips also depend on the stone\'s spin, tilt and shape', 'Flat water and no wind']
});

Newt.otterExample = {
  title: 'Block on a slope, pulled by a hanging weight', answer: 'The hanging weight pulls harder than gravity and friction hold the block back, so the block slides up the slope and both speed up together.',
  read: [{ label: 'Block on the slope', value: '3 kg', sure: true }, { label: 'Hanging weight', value: '4 kg', sure: true }, { label: 'Slope angle', value: '30°', sure: true }, { label: 'Friction', value: 'μ = 0.2', sure: true }, { label: 'Find', value: 'acceleration and tension', sure: true }],
  params: [P('m1', 'Block', 3, .5, 10, .1, 'kg'), P('m2', 'Hanging weight', 4, .5, 10, .1, 'kg'), P('A', 'Slope angle', 30, 10, 45, 1, '°'), P('mu', 'Friction', .2, 0, 1, .01, ''), P('g', 'Gravity', 9.81, 1, 25, .01, 'm/s²')],
  defs: [{ name: 'c', expr: 'cos(rad(A))' }, { name: 'q', expr: 'sin(rad(A))' }, { name: 'pull', expr: 'm2*g-m1*g*q' }, { name: 'fr', expr: 'mu*m1*g*c' }, { name: 'acc', expr: 'abs(pull)>fr?(pull-sign(pull)*fr)/(m1+m2):0' }, { name: 'T', expr: 'm2*(g-acc)' }, { name: 'L', expr: 8 }, { name: 'd', expr: '3.4+s' }, { name: 'bx', expr: 'd*c-0.5*q' }, { name: 'by', expr: 'd*q+0.5*c' }, { name: 'hx', expr: 'L*c+0.65' }, { name: 'hy', expr: 'L*q-0.4-s+max(0,2.6-L*q)' }],
  state: [S('s', 0, 'v'), S('v', 0, 'acc')], events: [{ when: 'abs(s)-min(2.4,L*sin(rad(A))-1.2)', dir: 1, stop: true }], duration: 6, play: 4, view: { x: [-1, 10], y: [-1, 7], equal: true },
  draw: [{ type: 'ground', y: 0 }, { type: 'poly', points: [[0, 0], ['L*c', 0], ['L*c', 'L*q']], closed: true, fill: 'light', color: 'teal' }, { type: 'angle', x: 0, y: 0, from: 0, to: 'A', r: 1.5, label: '{A|0}°' }, { type: 'line', x1: 'bx+0.7*c', y1: 'by+0.7*q', x2: 'L*c-0.12*c', y2: 'L*q+0.5', color: 'grey', width: 2 }, { type: 'line', x1: 'hx', y1: 'L*q+0.2', x2: 'hx', y2: 'hy', color: 'grey', width: 2 }, { type: 'circle', x: 'L*c+0.25', y: 'L*q+0.2', r: .4, color: 'ink' }, { type: 'rect', x: 'bx', y: 'by', w: 1.4, h: 1, angle: 'A', color: 'red', fill: true }, { type: 'rect', x: 'hx', y: 'hy-0.45', w: .8, h: .9, color: 'blue', fill: true }, { type: 'vector', x: 'bx', y: 'by', dx: 0, dy: '-m1*g*0.05', color: 'ink', label: 'm₁g' }, { type: 'vector', x: 'bx+0.7*c', y: 'by+0.7*q', dx: 'T*0.05*c', dy: 'T*0.05*q', color: 'green', label: 'T' }, { type: 'vector', x: 'hx', y: 'hy-0.9', dx: 0, dy: '-m2*g*0.03', color: 'ink', label: 'm₂g' }],
  charts: [{ title: 'Speed (m/s)', xlabel: 'time (s)', series: [{ label: 'v', y: 'v', color: 'red' }] }], readouts: [{ label: 'Acceleration', expr: 'acc', unit: 'm/s²' }, { label: 'Tension', expr: 'T', unit: 'N' }, { label: 'Speed', expr: 'v', unit: 'm/s' }],
  equations: [E('T − m₁g sin θ − μm₁g cos θ = m₁a', 'Newton\'s second law for the block, along the slope'), E('m₂g − T = m₂a', 'Newton\'s second law for the hanging weight'), E('a = g(m₂ − m₁ sin θ − μm₁ cos θ) / (m₁ + m₂)', 'Add the two equations and T cancels', 'acc', 'm/s²'), E('T = m₂(g − a)', 'Put a back into the second equation', 'T', 'N')],
  steps: ['Draw the forces on each object.', 'The string is the same length all the time, so both objects have the same acceleration.', 'Write F = ma for each, then add them to remove the tension.', 'Check: the tension must be less than the hanging weight, or it would not fall.'], assumptions: ['Light string and a pulley without friction', 'The same friction whether still or sliding']
};

// Main equations for some ready-made scenes. The rest show the solver's own equations.
const eqs = { 0: [E('v₀ = √(2E / m)', 'All the launch energy is motion', 'v0', 'm/s'), E('y = h + v₀ sin θ · t − ½gt²', 'Height during the first flight'), E('v_y → e · v_y', 'Each landing keeps a share e of the upward speed'), E('Δv_x = μ(1 + e)|v_y|', 'Ground friction trims the forward speed at each landing'), E('E = ½mv² + mgy', 'Total energy right now', 'E', 'J')],
  3: [E('m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂', 'Momentum is conserved', 'p', 'kg·m/s'), E('v₂ − v₁ = e(u₁ − u₂)', 'Bounciness sets how fast they separate')], 4: [E('F = GMm / r²', 'Gravity pulls towards the Sun'), E('a = GM / r²', 'The planet\'s mass cancels out')] };
for (const [i, e] of Object.entries(eqs)) Newt.presets[i].s.equations = e;
const by = (re, e) => { const p = Newt.presets.find(p => re.test(p.q)); if (p) p.s.equations = e; };
by(/block on a spring/, [E('ma = −kx − bv', 'Spring force plus friction'), E('T = 2π√(m / k)', 'Time for one swing without friction', '2*pi*sqrt(m/k)', 's')]);
by(/slide down a slope/, [E('a = g(sin θ − μ cos θ)', 'Gravity along the slope minus friction', 'acc', 'm/s²'), E('tan θ > μ', 'The condition for it to slide')]);
by(/air resistance/, [E('ma = −mg − k v|v|', 'Gravity plus drag, which grows with speed squared')]);
by(/lens form/, [E('1/f = 1/u + 1/v', 'The lens equation'), E('M = −v / u', 'Magnification', 'M', '×')]);
by(/light bend/, [E('n₁ sin θ₁ = n₂ sin θ₂', 'Snell\'s law'), E('θ_c = sin⁻¹(n₂ / n₁)', 'Critical angle, when going to a lower index', 'deg(asin(n2/n1))', '°')]);
by(/half-life/, [E('N = N₀ · ½^(t / T)', 'Expected number left', '144*2^(-t/H)', 'atoms')]);
Newt.presets.splice(1, 0, { cat: 'Motion', at: .5, k: /skip.*(stone|rock)|(stone|rock).*(skip|water|pond|lake)/, q: 'Why does a flat stone skip on water?', s: Newt.skip() });

// ---- Archer: from a few seen positions to the landing point.
// Picture coordinates: x to the right, y DOWN. pts = [{x, y, t?}], ground = y of the ground.
const solve3 = (M, b) => { for (let i = 0; i < 3; i++) { let p = i; for (let r = i + 1; r < 3; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; [b[i], b[p]] = [b[p], b[i]]; if (Math.abs(M[i][i]) < 1e-12) return null; for (let r = 0; r < 3; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c < 3; c++) M[r][c] -= f * M[i][c]; b[r] -= f * b[i]; } } return b.map((v, i) => v / M[i][i]); };
function quad(u, w) { // least squares w = A u² + B u + C, worked out around the middle so it stays accurate
  const n = u.length, m = u.reduce((a, b) => a + b, 0) / n, s = Math.max(...u.map(v => Math.abs(v - m))) || 1, z = u.map(v => (v - m) / s), S = [0, 0, 0, 0, 0], T = [0, 0, 0];
  z.forEach((v, i) => { let p = 1; for (let k = 0; k < 5; k++) { S[k] += p; if (k < 3) T[k] += p * w[i]; p *= v; } });
  const r = solve3([[S[4], S[3], S[2]], [S[3], S[2], S[1]], [S[2], S[1], S[0]]], [T[2], T[1], T[0]]); if (!r) return null;
  const [a, b, c] = r; return [a / s / s, b / s - 2 * a * m / s / s, c - b * m / s + a * m * m / s / s];
}
function line(u, w) { const n = u.length, a = u.reduce((x, y) => x + y, 0) / n, b = w.reduce((x, y) => x + y, 0) / n; let p = 0, q = 0; u.forEach((v, i) => { p += (v - a) * (w[i] - b); q += (v - a) ** 2; }); const k = q ? p / q : 0; return [k, b - k * a]; }
function once(pts, G, timed, dir) {
  if (timed) {
    const T = pts.map(p => p.t), y = quad(T, pts.map(p => p.y)), x = line(T, pts.map(p => p.x)); if (!y || !(y[0] > 0)) return null;
    const D = y[1] ** 2 - 4 * y[0] * (y[2] - G); if (D < 0) return null; const t = (-y[1] + Math.sqrt(D)) / (2 * y[0]);
    return { X: x[0] * t + x[1], t, at: q => [x[0] * q + x[1], y[0] * q * q + y[1] * q + y[2]], gpx: 2 * y[0], vx: x[0], y };
  }
  const y = quad(pts.map(p => p.x), pts.map(p => p.y)); if (!y || !(y[0] > 0)) return null; const D = y[1] ** 2 - 4 * y[0] * (y[2] - G); if (D < 0) return null;
  return { X: (-y[1] + dir * Math.sqrt(D)) / (2 * y[0]), y, f: x => y[0] * x * x + y[1] * x + y[2] };
}
Newt.landing = (pts, G, { size = 900, ppm = null, g = 9.81 } = {}) => {
  if (pts.length < 3) return { need: 3 - pts.length };
  const timed = pts.every(p => p.t != null), a = pts[0], z = pts.at(-1), dir = Math.sign(z.x - a.x) || 1;
  if (!timed && Math.abs(z.x - a.x) < size * .02) return { bad: 'These points are almost straight above each other. Use a video, or pick points that are further apart.' };
  const F = once(pts, G, timed, dir); if (!F) return { bad: 'These points do not curve like a throw. Check that each one is on the ball, that the ball is in free flight, and that the ground line is below them.' };
  const off = pts.map(p => timed ? Math.hypot(F.at(p.t)[0] - p.x, F.at(p.t)[1] - p.y) : Math.abs(F.f(p.x) - p.y)), rms = Math.sqrt(off.reduce((s, v) => s + v * v, 0) / Math.max(1, pts.length - 3)), sd = Math.max(rms, size * .0025);
  let k = 1; const rnd = () => { const s = Math.sin(k++ * 91.7) * 43758.5453; return s - Math.floor(s); }, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.28318 * rnd()), X = [];
  // How sure is it? Shake every point by the size of a tapping mistake, 300 times, and see where the landing goes.
  for (let i = 0; i < 300; i++) { const r = once(pts.map(p => ({ ...p, x: p.x + gauss() * sd, y: p.y + gauss() * sd })), G, timed, dir); if (r && isFinite(r.X)) X.push(r.X); }
  X.sort((p, q) => p - q); const lo = X[Math.floor(X.length * .05)], hi = X[Math.floor(X.length * .95)];
  const out = { X: F.X, lo, hi, dir, timed, fit: F, weak: X.length < 260 || hi - lo > size * .5, sd };
  if (timed) { out.ppm = F.gpx / g; out.vx = F.vx / out.ppm; out.vy = -(2 * F.y[0] * a.t + F.y[1]) / out.ppm; out.tLand = F.t; }
  else if (ppm) { out.ppm = ppm; out.vx = dir * Math.sqrt(g / (2 * F.y[0] * ppm)); out.vy = -(2 * F.y[0] * a.x + F.y[1]) * out.vx; }
  if (out.ppm) { out.speed = Math.hypot(out.vx, out.vy); out.angle = Math.atan2(out.vy, Math.abs(out.vx)) * 180 / Math.PI; out.height = (G - a.y) / out.ppm; out.dist = Math.abs(F.X - z.x) / out.ppm; out.spread = (hi - lo) / 2 / out.ppm; out.left = out.timed ? F.t - z.t : Math.abs((F.X - z.x) / out.ppm / out.vx); }
  return out;
};
// Follows the ball through frames. grab(i) gives {data,width,height}; returns [{i,x,y}] in that picture's pixels.
Newt.follow = async (grab, i0, x0, y0, n, G) => {
  const r = 8, H = []; let img = await grab(i0), x = Math.round(x0), y = Math.round(y0), vx = 0, vy = 0, out = [{ i: i0, x: x0, y: y0 }];
  const W = img.width, Hh = img.height, px = (d, a, b) => (Math.min(Hh - 1, Math.max(0, b)) * W + Math.min(W - 1, Math.max(0, a))) * 4;
  const cut = (d, a, b) => { const o = []; for (let j = -r; j <= r; j += 2) for (let i = -r; i <= r; i += 2) { if (i * i + j * j > r * r) continue; const k = px(d, a + i, b + j); o.push(i, j, d[k], d[k + 1], d[k + 2]); } return o; };
  let T = cut(img.data, x, y);
  for (let i = i0 + 1; i < n && out.length < 80; i++) {
    const now = await grab(i), d = now.data, old = img.data, R = out.length < 3 ? 60 : 26, cx = Math.round(x + vx), cy = Math.round(y + vy); let best = [1e9];
    const score = (a, b) => { let s = 0, m = 0; for (let k = 0; k < T.length; k += 5) { const q = px(d, a + T[k], b + T[k + 1]); s += Math.abs(d[q] - T[k + 2]) + Math.abs(d[q + 1] - T[k + 3]) + Math.abs(d[q + 2] - T[k + 4]); m += Math.abs(d[q] - old[q]) + Math.abs(d[q + 1] - old[q + 1]) + Math.abs(d[q + 2] - old[q + 2]); } const c = T.length / 5 * 3; return [s / c - .35 * Math.min(60, m / c), s / c, m / c]; };
    for (let b = cy - R; b <= cy + R; b += 2) for (let a = cx - R; a <= cx + R; a += 2) { if (a < 2 || b < 2 || a > W - 3 || b > Hh - 3) continue; const s = score(a, b); if (s[0] < best[0]) best = [s[0], a, b, s]; }
    if (best.length < 3) break; const [, a0, b0] = best; for (let b = b0 - 1; b <= b0 + 1; b++) for (let a = a0 - 1; a <= a0 + 1; a++) { const s = score(a, b); if (s[0] < best[0]) best = [s[0], a, b, s]; }
    if (best[3][1] > 48 || best[3][2] < 3) break; // lost it, or it has stopped moving
    vx = best[1] - x; vy = best[2] - y; x = best[1]; y = best[2]; if (G && y > G - 6) break; out.push({ i, x, y }); img = now; const N = cut(d, x, y); for (let k = 2; k < T.length; k++) if (k % 5 > 1) T[k] = T[k] * .8 + N[k] * .2;
  }
  return out;
};
}
