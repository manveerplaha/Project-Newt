/* Project Newt: drawing
   Scene = Model + the list of things to draw. View paints it on a canvas in 2D or 3D. */
{
const { Model, fmt } = Newt;
// Which fields of each drawing are maths. [field, default, extra variables]
const G = {
  point: [['x'], ['y'], ['z', 0], ['r', 7]], line: [['x1'], ['y1'], ['z1', 0], ['x2'], ['y2'], ['z2', 0]],
  vector: [['x'], ['y'], ['z', 0], ['dx'], ['dy'], ['dz', 0]], circle: [['x'], ['y'], ['r']], rect: [['x'], ['y'], ['w'], ['h'], ['angle', 0]],
  poly: [], text: [['x'], ['y'], ['z', 0]], ground: [['y', 0]], spring: [['x1'], ['y1'], ['x2'], ['y2']],
  angle: [['x'], ['y'], ['from'], ['to'], ['r', 1]], func: [['y', undefined, ['x']], ['from', null], ['to', null]],
  param: [['x', undefined, ['s']], ['y', undefined, ['s']], ['z', 0, ['s']], ['from', 0], ['to', 1]],
  implicit: [['f', undefined, ['x', 'y']]], region: [['f', undefined, ['x', 'y']]], heatmap: [['f', undefined, ['x', 'y']], ['lo', -1], ['hi', 1]],
  field: [['dx', undefined, ['x', 'y']], ['dy', undefined, ['x', 'y']]], intersect: [['f', undefined, ['x', 'y']], ['g', undefined, ['x', 'y']], ['circle', null, ['x', 'y']], ['r', 6]],
  surface: [['x', 'u', ['u', 'v']], ['y', 'v', ['u', 'v']], ['z', undefined, ['u', 'v']]]
};
class Scene extends Model {
  constructor(spec) {
    super(spec); const at0 = i => `draw[${i}]`;
    if (!Array.isArray(spec.draw) || !spec.draw.length) this.errors.push('draw: needs at least one item');
    this.items = (Array.isArray(spec.draw) ? spec.draw : []).map((d, i) => {
      const at = `${at0(i)} (${d.type})`; if (!Object.hasOwn(G, d.type)) { this.errors.push(`${at}: unknown type. Use ${Object.keys(G).join(', ')}`); return null; }
      const rep = this.repeat(d.repeat, at), it = { d, rep, F: {}, S: {}, type: d.type };
      for (const v of ['x', 'y', 's', 'u', 'v']) it.S[v] = this.tmp();
      for (const [k, def, vs] of G[d.type]) {
        const src = d[k] ?? def; if (src === null) { it.F[k] = null; continue; }
        const sc = { ...rep.scope }; for (const v of vs || []) sc[v] = it.S[v];
        it.F[k] = this.c(src, `${at}.${k}`, sc);
      }
      if (d.type === 'poly') it.pts = (Array.isArray(d.points) ? d.points : []).map((p, j) => [0, 1, 2].map(a => this.c(p[a] ?? 0, `${at}.points[${j}]`, rep.scope)));
      if (d.type === 'surface') it.dom = ['u', 'v'].map(k => (d[k] || [-2, 2]).map((e, j) => this.c(e, `${at}.${k}[${j}]`)));
      const lsc = { ...rep.scope }; if (d.type === 'intersect') { lsc.x = it.S.x; lsc.y = it.S.y; }
      it.label = this.tpl(d.type === 'text' ? d.text : d.label, at + '.label', lsc);
      it.show = d.show == null ? null : this.c(d.show, at + '.show', rep.scope);
      it.op = d.opacity == null ? null : this.c(d.opacity, at + '.opacity', rep.scope);
      if (d.drag) it.drag = [0, 1].map(j => { const p = this.params.find(p => p.name === d.drag[j]); if (!p) this.errors.push(`${at}.drag: "${d.drag[j]}" is not in params`); return p; });
      it.still = !Object.values(it.F).some(f => f && f.d);
      return it;
    }).filter(Boolean);
    const V = spec.view || {}; this.dims = +V.dims === 3 ? 3 : 2;
    this.fV = {}; for (const k of ['x', 'y', 'z']) if (Array.isArray(V[k])) this.fV[k] = V[k].map((e, j) => this.c(e, `view.${k}[${j}]`));
    this.charts = (Array.isArray(spec.charts) ? spec.charts : []).slice(0, 3).map((c, i) => ({ c, x: this.c(c.x ?? 't', `charts[${i}].x`), s: (c.series || []).slice(0, 5).map((s, j) => ({ ...s, f: this.c(s.y, `charts[${i}].series[${j}].y`) })) }));
    this.outs = (Array.isArray(spec.readouts) ? spec.readouts : []).slice(0, 8).map((r, i) => ({ ...r, f: this.c(r.expr, `readouts[${i}].expr`) }));
    // Equations are shown as text; "value" is optional maths that puts a live number beside one.
    this.eqs = (Array.isArray(spec.equations) ? spec.equations : []).filter(e => e && e.eq).slice(0, 10).map(e => { let f = null; if (e.value != null && e.value !== '') try { f = this.parse(e.value, {}); } catch { } return { ...e, f }; });
    this.moves = this.sN > 0 || this.uses_t();
  }
  uses_t() { const s = JSON.stringify([this.spec.draw, this.spec.defs, this.spec.readouts]); return /(^|[^\w.])t([^\w]|$)/.test(s.replace(/"(label|text|type|name|color|unit)":"[^"{]*"/g, '')); }
  solve() {
    this.simulate(); this.cache = new Map();
    const N = this.sN ? this.frames.length : 401, step = Math.max(1, Math.floor(N / 1500));
    this.trailT = []; for (let i = 0; i < N; i += step) this.trailT.push(this.sN ? this.times[i] : this.D * i / (N - 1));
    if (this.trailT.at(-1) < this.D) this.trailT.push(this.D);
    this.box = [Infinity, -Infinity, Infinity, -Infinity]; const B = this.box, add = (x, y) => { if (isFinite(x + y)) { B[0] = Math.min(B[0], x); B[1] = Math.max(B[1], x); B[2] = Math.min(B[2], y); B[3] = Math.max(B[3], y); } };
    for (const it of this.items) it.paths = [];
    for (const c of this.charts) { c.X = []; for (const s of c.s) s.Y = []; }
    for (const t of this.moves ? this.trailT : [0]) {
      this.seek(t);
      for (const it of this.items) {
        const F = it.F; let k = 0;
        it.rep.each(() => {
          if (it.type === 'point') { const p = [F.x(), F.y(), F.z()]; add(p[0], p[1]); if (it.d.trail) (it.paths[k++] ||= []).push(p); }
          else if (it.type === 'line' || it.type === 'spring') { if (Math.abs(F.x1()) < 1e3) add(F.x1(), F.y1()); if (Math.abs(F.x2()) < 1e3) add(F.x2(), F.y2()); }
          else if (it.type === 'circle') { const r = F.r(); add(F.x() - r, F.y() - r); add(F.x() + r, F.y() + r); }
          else if (it.type === 'rect') { const w = F.w() / 2, h = F.h() / 2; add(F.x() - w, F.y() - h); add(F.x() + w, F.y() + h); }
          else if (it.type === 'poly') it.pts.forEach(p => add(p[0](), p[1]()));
          else if (it.type === 'text') add(F.x(), F.y());
          else if (it.type === 'ground') { if (B[0] < B[1]) add(B[0], F.y()); }
          else if (it.type === 'param' && t === 0) for (let i = 0; i <= 60; i++) { this.E[it.S.s] = F.from() + (F.to() - F.from()) * i / 60; add(F.x(), F.y()); }
        });
      }
      for (const c of this.charts) { c.X.push(c.x()); for (const s of c.s) s.Y.push(s.f()); }
    }
    this.seek(0);
    const r = k => { const v = this.fV[k]?.map(f => f()); return v && v[1] > v[0] && isFinite(v[1] - v[0]) ? v : null; };
    let X = r('x'), Y = r('y'); if (!(B[1] >= B[0])) B.splice(0, 4, -8, 8, -5, 5);
    const pad = (a, b, p) => { const w = b - a || Math.max(1, Math.abs(a)); return [a - w * p, b + w * p]; };
    X ||= pad(B[0], B[1], .07); Y ||= pad(B[2], B[3], .16);
    this.range = { x: X, y: Y, z: r('z') || [Math.min(X[0], Y[0]), Math.max(X[1], Y[1])] };
    const e = this.spec.view?.equal; this.equal = e != null ? !!e : null;
  }
}

const NAMES = ['ink', 'blue', 'red', 'green', 'orange', 'purple', 'teal', 'yellow', 'grey'];
class View {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.yaw = -.7; this.pitch = .5; this.zoom = 1; this.pan = [0, 0]; this.trueScale = false; this.theme(); }
  theme() {
    const st = document.createElement('i'); this.cv.parentNode.append(st); this.col = {};
    for (const n of [...NAMES, 'paper', 'fine', 'mid', 'axis']) { st.style.color = `var(--c-${n})`; this.col[n] = getComputedStyle(st).color; }
    st.remove(); this.pal = null;
  }
  color(c) { if (this.ghosting) return this.col.grey; return this.col[c === 'gray' ? 'grey' : c === 'black' || c === 'white' ? 'ink' : c] || (/^#[0-9a-f]{6}$/i.test(c || '') ? c : this.col.ink); }
  size() {
    const r = this.cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), W = Math.max(50, r.width), H = Math.max(50, r.height);
    if (this.W !== W || this.H !== H || this.q !== q) { this.W = W; this.H = H; this.q = q; this.cv.width = W * q; this.cv.height = H * q; }
  }
  reset() { this.zoom = 1; this.pan = [0, 0]; this.yaw = -.7; this.pitch = .5; }
  fit(s) {
    const { W, H } = this, m = this.mini ? [8, 8, 8, 8] : [46, 26, 30, 34]; let { x: X, y: Y } = s.range; // margins: left right top bottom
    const o = this.ghost?.range; if (o) { X = [Math.min(X[0], o.x[0]), Math.max(X[1], o.x[1])]; Y = [Math.min(Y[0], o.y[0]), Math.max(Y[1], o.y[1])]; }
    let kx = (W - m[0] - m[1]) / (X[1] - X[0]), ky = (H - m[2] - m[3]) / (Y[1] - Y[0]);
    this.canStretch = s.dims === 2 && s.equal !== true && Math.abs(Math.log(ky / kx)) > .2;
    // Similar scales are made equal so angles look right; a very long, flat path may be stretched, and the page says so.
    const eq = s.equal === true || this.trueScale || (s.equal === null && Math.max(kx / ky, ky / kx) < 2.2);
    if (eq) { this.canStretch = this.canStretch && this.trueScale; kx = ky = Math.min(kx, ky); }
    this.stretch = ky / kx; kx *= this.zoom; ky *= this.zoom;
    this.kx = kx; this.ky = ky;
    this.ox = (m[0] + W - m[1]) / 2 - kx * (X[0] + X[1]) / 2 + this.pan[0]; this.oy = (m[2] + H - m[3]) / 2 + ky * (Y[0] + Y[1]) / 2 + this.pan[1];
    this.x0 = -this.ox / kx; this.x1 = (W - this.ox) / kx; this.y1 = this.oy / ky; this.y0 = (this.oy - H) / ky;
  }
  P(x, y) { return [this.ox + this.kx * x, this.oy - this.ky * y]; }
  inv(px, py) { return [(px - this.ox) / this.kx, (this.oy - py) / this.ky]; }

  label(s, x, y, color, big) {
    if (!s || this.ghosting || this.mini) return; const g = this.g, fs = big || 14; g.font = `600 ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`;
    const w = g.measureText(s).width, h = fs + 2, tries = [[12, -10 - h], [12, 8], [-12 - w, -10 - h], [-12 - w, 8], [-w / 2, -16 - h], [-w / 2, 14], [18, -h / 2]];
    let b = null;
    for (const [dx, dy] of tries) { const r = [x + dx, y + dy, w, h]; if (r[0] < 4 || r[0] + w > this.W - 4 || r[1] < 4 || r[1] + h > this.H - 4) continue; if (this.used.some(u => r[0] < u[0] + u[2] + 3 && r[0] + w + 3 > u[0] && r[1] < u[1] + u[3] && r[1] + h > u[1])) continue; b = r; break; }
    if (!b) return; this.used.push(b); this.late.push(() => this.type(s, b[0], b[1] + fs, color, fs));
  }
  type(s, x, y, color, fs) { const g = this.g; g.font = `600 ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = this.col.paper; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); }
  arrow(a, b, c, w = 3) {
    const g = this.g, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!(L > 3)) return; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], h = Math.min(12, L * .5);
    g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(...a); g.lineTo(b[0] - u[0] * h * .8, b[1] - u[1] * h * .8); g.stroke();
    g.beginPath(); g.moveTo(...b); g.lineTo(b[0] - u[0] * h - u[1] * h * .5, b[1] - u[1] * h + u[0] * h * .5); g.lineTo(b[0] - u[0] * h + u[1] * h * .5, b[1] - u[1] * h - u[0] * h * .5); g.fill();
  }
  grid(s) {
    const { g, W, H } = this, nice = k => { const r = (this.mini ? 60 : 84) / k, p = 10 ** Math.floor(Math.log10(r)); return p * ([1, 2, 5, 10].find(m => m * p >= r) || 10); };
    const sx = nice(this.kx), sy = nice(this.ky); g.lineWidth = 1;
    if (s.spec.view?.axes === false) return;
    for (const [d, c] of [[5, 'fine'], [1, 'mid']]) {
      g.strokeStyle = this.col[c]; g.beginPath();
      for (let i = Math.ceil(this.x0 / sx * d); i <= this.x1 / sx * d; i++) { const x = Math.round(this.ox + this.kx * i * sx / d) + .5; g.moveTo(x, 0); g.lineTo(x, H); }
      for (let i = Math.ceil(this.y0 / sy * d); i <= this.y1 / sy * d; i++) { const y = Math.round(this.oy - this.ky * i * sy / d) + .5; g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();
    }
    g.strokeStyle = this.col.axis; g.lineWidth = 1.5; g.beginPath(); g.moveTo(this.ox, 0); g.lineTo(this.ox, H); g.moveTo(0, this.oy); g.lineTo(W, this.oy); g.stroke();
    this.late.push(() => {
      const ax = Math.max(6, Math.min(W - 40, this.ox + 6)), ay = Math.max(16, Math.min(H - 8, this.oy + 17));
      for (let i = Math.ceil(this.x0 / sx); i <= this.x1 / sx; i++) { const x = this.ox + this.kx * i * sx; if (x > 14 && x < W - 26 && i) this.type(fmt(+(i * sx).toPrecision(8)), x - 6, ay, this.col.grey, 13); }
      for (let i = Math.ceil(this.y0 / sy); i <= this.y1 / sy; i++) { const y = this.oy - this.ky * i * sy; if (y > 18 && y < H - 14 && i) this.type(fmt(+(i * sy).toPrecision(8)), ax, y + 4, this.col.grey, 13); }
      const v = s.spec.view || {}; g.font = '600 13px "Atkinson Hyperlegible", system-ui, sans-serif';
      if (v.xlabel) this.type(String(v.xlabel), W - g.measureText(v.xlabel).width - 10, Math.max(30, Math.min(H - 26, this.oy - 8)), this.col.ink, 13);
      if (v.ylabel) this.type(String(v.ylabel), ax, 16, this.col.ink, 13);
    });
  }
  draw(s, t) {
    const { g } = this; this.size(); g.setTransform(this.q, 0, 0, this.q, 0, 0); g.globalAlpha = 1; g.setLineDash([]); g.fillStyle = this.col.paper; g.fillRect(0, 0, this.W, this.H);
    this.late = []; this.used = [[this.W - 272, 0, 272, 56], [0, this.H - 48, this.canStretch ? 260 : 0, 48]]; // keep labels clear of the buttons
    s.seek(t); g.lineCap = 'round'; g.lineJoin = 'round';
    if (s.dims === 3) this.draw3(s, t); else this.draw2(s, t);
    g.globalAlpha = 1; g.setLineDash([]); if (!this.mini) this.late.forEach(f => f());
    if (this.ruler && s.dims === 2) this.measure();
  }
  measure() { const { g } = this, [a, b] = this.ruler, p = this.P(...a), q = this.P(...b), dx = b[0] - a[0], dy = b[1] - a[1], c = this.col.purple; g.strokeStyle = g.fillStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); g.setLineDash([4, 5]); g.lineWidth = 1.3; g.beginPath(); g.moveTo(...p); g.lineTo(q[0], p[1]); g.lineTo(...q); g.stroke(); g.setLineDash([]); for (const z of [p, q]) { g.beginPath(); g.arc(z[0], z[1], 5, 0, 7); g.fill(); }
    const s = `${fmt(Math.hypot(dx, dy))} long   across ${fmt(dx)}   up ${fmt(dy)}   ${fmt(Math.atan2(dy, dx) * 180 / Math.PI, 1)}°`; g.font = '600 15px "Atkinson Hyperlegible", system-ui, sans-serif'; const w = g.measureText(s).width; this.type(s, Math.max(8, Math.min(this.W - w - 8, (p[0] + q[0]) / 2 - w / 2)), Math.max(74, Math.min(p[1], q[1]) - 14), c, 15); }
  draw2(s, t) {
    this.fit(s); const { g } = this, back = s.items.filter(i => i.type === 'heatmap' || i.type === 'region');
    back.forEach(it => { if (!it.show || it.show()) this.raster(s, it); });
    this.grid(s);
    if (this.ghost) { const o = this.ghost; this.ghosting = true; o.seek(Math.min(t, o.D)); for (const it of o.items) { if (it.type === 'ground' || it.type === 'heatmap' || it.type === 'region') continue; if (it.d.trail) it.paths.forEach(p => this.trail(o, it, p, Math.min(t, o.D))); it.rep.each(() => { if (!it.show || it.show()) this.item(o, it, t); }); } this.ghosting = false; this.used.length = 2; }
    if (this.strobe) for (const it of s.items) if (it.d.trail) { const n = 24, T = s.trailT, c = this.color(it.d.color); for (const p of it.paths) for (let i = 0, j = 0; i <= n; i++) { const w = s.D * i / n; if (w > t) break; while (j < p.length - 1 && T[j] < w) j++; const [x, y] = this.P(p[j][0], p[j][1]); g.globalAlpha = .3; g.fillStyle = c; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } g.globalAlpha = 1; }
    for (const it of s.items) if (it.d.trail) it.paths.forEach(p => this.trail(s, it, p, t));
    for (const m of s.marks) { const [x, y] = this.P(m.x, m.y); g.strokeStyle = this.col.ink; g.lineWidth = 1.5; if (m.t <= t) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = this.col.paper; g.fill(); g.stroke(); } }
    for (const it of s.items) { if (back.includes(it)) continue; it.rep.each(() => { if (it.show && !it.show()) return; this.item(s, it, t); }); }
    for (const m of s.marks) if (m.t <= t) { const [x, y] = this.P(m.x, m.y); this.label(m.label, x, y, this.col.ink, 13); }
  }
  trail(s, it, p, t) {
    const { g } = this, T = s.trailT, c = this.color(it.d.color); g.strokeStyle = c;
    g.lineWidth = 1.5; g.globalAlpha = .28; g.setLineDash([2, 6]);
    if (it.d.trail === true && s.dims === 2) { g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...this.P(q[0], q[1]))); g.stroke(); }
    g.setLineDash([]); g.globalAlpha = 1; g.lineWidth = it.d.width || 2.5; const from = it.d.trail === true ? -1 : t - it.d.trail; g.beginPath(); let on = 0, last;
    for (let i = 0; i < p.length && T[i] <= t; i++) if (T[i] >= from) { last = s.dims === 3 ? this.Q(p[i]) : this.P(p[i][0], p[i][1]); g[on++ ? 'lineTo' : 'moveTo'](last[0], last[1]); }
    if (on) { const now = it.paths.length === 1 ? [it.F.x(), it.F.y(), it.F.z()] : null; if (now) { const q = s.dims === 3 ? this.Q(now) : this.P(now[0], now[1]); g.lineTo(q[0], q[1]); } }
    g.stroke();
  }
  item(s, it, t) {
    const { g } = this, { d, F } = it, c = this.color(d.color), v = k => F[k](), P = (x, y) => this.P(x, y), E = s.E;
    g.globalAlpha = it.op ? Math.max(0, Math.min(1, it.op())) : 1; g.strokeStyle = g.fillStyle = c; g.lineWidth = +d.width || 2.5; g.setLineDash(d.dash ? [7, 6] : []);
    const fill = () => { if (d.fill) { const a = g.globalAlpha; g.globalAlpha = a * (d.fill === 'light' ? .18 : 1); g.fill(); g.globalAlpha = a; } if (d.fill !== true) g.stroke(); };
    const say = (x, y) => it.label && this.label(it.label(), x, y, c);
    const line = pts => { g.beginPath(); let on = false; for (const p of pts) { if (!p) { on = false; continue; } g[on ? 'lineTo' : 'moveTo'](p[0], p[1]); on = true; } g.stroke(); };
    switch (it.type) {
      case 'point': { const [x, y] = P(v('x'), v('y')), r = v('r') * (this.mini ? .6 : 1); if (!isFinite(x + y)) break; g.setLineDash([]); g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fill(); if (it.drag) { g.globalAlpha = .35; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r + 6, 0, 7); g.stroke(); g.globalAlpha = 1; } this.used.push([x - r, y - r, 2 * r, 2 * r]); say(x, y); break; }
      case 'line': { const a = P(v('x1'), v('y1')), b = P(v('x2'), v('y2')); line([a, b]); say((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); break; }
      case 'vector': { const x = v('x'), y = v('y'), b = P(x + v('dx'), y + v('dy')); this.arrow(P(x, y), b, c, +d.width || 3); say(...b); break; }
      case 'circle': { const [x, y] = P(v('x'), v('y')), r = Math.max(0, v('r')); g.beginPath(); g.ellipse(x, y, r * this.kx, r * this.ky, 0, 0, 7); fill(); say(x + r * this.kx * .7, y - r * this.ky * .7); break; }
      case 'rect': { const x = v('x'), y = v('y'), w = v('w') / 2, h = v('h') / 2, a = v('angle') * Math.PI / 180; g.beginPath(); [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(([p, q], i) => g[i ? 'lineTo' : 'moveTo'](...P(x + p * Math.cos(a) - q * Math.sin(a), y + p * Math.sin(a) + q * Math.cos(a)))); g.closePath(); fill(); say(...P(x, y + h)); break; }
      case 'poly': { if (!it.pts.length) break; const q = it.pts.map(p => P(p[0](), p[1]())); g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); if (d.closed || d.fill) g.closePath(); fill(); say(...q[0]); break; }
      case 'text': { const [x, y] = P(v('x'), v('y')), fs = Math.max(13, Math.min(40, +d.size || 15)), str = it.label?.() || ''; g.font = `600 ${fs}px "Atkinson Hyperlegible", system-ui, sans-serif`; const w = g.measureText(str).width; this.used.push([x - w / 2, y - fs / 2, w, fs]); this.late.push(() => this.type(str, x - w / 2, y + fs * .35, c, fs)); break; }
      case 'ground': { const y = P(0, v('y'))[1]; g.strokeStyle = this.col.ink; g.lineWidth = 2.5; line([[0, y], [this.W, y]]); g.lineWidth = 1.2; g.globalAlpha = .45; g.beginPath(); for (let x = (this.ox % 14) - 14; x < this.W + 14; x += 14) { g.moveTo(x, y + 1); g.lineTo(x - 8, y + 9); } g.stroke(); break; }
      case 'spring': { const a = P(v('x1'), v('y1')), b = P(v('x2'), v('y2')), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * 9, (b[0] - a[0]) / L * 9], q = [a]; for (let i = 0; i <= 20; i++) { const u = .1 + .8 * i / 20, k = i === 0 || i === 20 ? 0 : i % 2 ? 1 : -1; q.push([a[0] + (b[0] - a[0]) * u + n[0] * k, a[1] + (b[1] - a[1]) * u + n[1] * k]); } q.push(b); line(q); break; }
      case 'angle': { const x = v('x'), y = v('y'), a = v('from') * Math.PI / 180, b = v('to') * Math.PI / 180, r = v('r'), q = []; for (let i = 0; i <= 40; i++) { const u = a + (b - a) * i / 40; q.push(P(x + r * Math.cos(u), y + r * Math.sin(u))); } line(q); say(...q[20]); break; }
      case 'func': {
        const lo = Math.max(this.x0, F.from ? v('from') : -Infinity), hi = Math.min(this.x1, F.to ? v('to') : Infinity), n = Math.max(2, Math.min(1400, Math.ceil((hi - lo) * this.kx))), q = []; let py = null;
        if (!(hi > lo)) break;
        for (let i = 0; i <= n; i++) { E[it.S.x] = lo + (hi - lo) * i / n; const y = F.y(); if (!isFinite(y)) { q.push(null); py = null; continue; } if (py != null && Math.abs(y - py) * this.ky > this.H * 1.5) q.push(null); py = y; const p = P(E[it.S.x], y); p[1] = Math.max(-1e4, Math.min(1e4, p[1])); q.push(p); }
        line(q); const m = q.filter(p => p && p[1] > 20 && p[1] < this.H - 20); if (m.length) say(...m[Math.floor(m.length * .78)]); break;
      }
      case 'param': { const a = v('from'), b = v('to'), q = []; for (let i = 0; i <= 500; i++) { E[it.S.s] = a + (b - a) * i / 500; const x = v('x'), y = v('y'); q.push(isFinite(x + y) ? P(x, y) : null); } line(q); const m = q.filter(Boolean); if (m.length) say(...m[Math.floor(m.length * .6)]); break; }
      case 'implicit': { const S = this.contour(s, it); g.beginPath(); for (const [a, b, c2, d2] of S) { g.moveTo(...P(a, b)); g.lineTo(...P(c2, d2)); } g.stroke(); if (it.label && S.length) { const ok = S.map(q => P(q[0], q[1])).filter(p => p[0] > 30 && p[0] < this.W - 130 && p[1] > 40 && p[1] < this.H - 40); if (ok.length) say(...ok.reduce((a, b) => b[1] - .3 * b[0] < a[1] - .3 * a[0] ? b : a)); } break; }
      case 'intersect': {
        const r = v('r') * (this.mini ? .7 : 1); for (const [x, y] of this.cross(s, it)) {
          E[it.S.x] = x; E[it.S.y] = y; const [X, Y] = P(x, y);
          if (F.circle) { const R = Math.abs(v('circle')); g.save(); g.setLineDash([5, 5]); g.lineWidth = 2; g.globalAlpha = .8; g.beginPath(); g.ellipse(X, Y, R * this.kx, R * this.ky, 0, 0, 7); g.stroke(); g.restore(); }
          g.setLineDash([]); g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); g.strokeStyle = this.col.paper; g.lineWidth = 2; g.stroke(); g.strokeStyle = c; this.used.push([X - r, Y - r, 2 * r, 2 * r]); say(X, Y);
        } break;
      }
      case 'field': { const n = 46, sx = n / this.kx, sy = n / this.ky, L = []; let M = 0; for (let x = Math.ceil(this.x0 / sx) * sx; x < this.x1; x += sx) for (let y = Math.ceil(this.y0 / sy) * sy; y < this.y1; y += sy) { E[it.S.x] = x; E[it.S.y] = y; const a = v('dx') * this.kx, b = -v('dy') * this.ky, m = Math.hypot(a, b); if (isFinite(m) && m > 0) { M = Math.max(M, m); L.push([P(x, y), a / m, b / m, m]); } } const srt = L.map(q => q[3]).sort((a, b) => a - b), top = srt[Math.floor(srt.length * .85)] || M; for (const [p, a, b, m] of L) { const k = n * .85 * Math.max(.25, Math.min(1, m / top)); g.globalAlpha = Math.max(.3, Math.min(1, m / top)); this.arrow([p[0] - a * k / 2, p[1] - b * k / 2], [p[0] + a * k / 2, p[1] + b * k / 2], c, 2); } break; }
    }
    g.globalAlpha = 1; g.setLineDash([]);
  }
  key(it) { return [this.x0, this.x1, this.y0, this.y1, this.W, ...it.rep.slots.map(s => this.E0?.[s] ?? 0)].join(); }
  memo(s, it, tag, fn) { // still curves are only worked out once per view
    this.E0 = s.E; if (!it.still) return fn(); const k = tag + s.items.indexOf(it) + '|' + this.key(it); if (!s.cache.has(k)) { if (s.cache.size > 60) s.cache.clear(); s.cache.set(k, fn()); } return s.cache.get(k);
  }
  // Marching squares: check the sign of f on a grid, then join the places where it changes.
  contour(s, it) {
    return this.memo(s, it, 'c', () => {
      const E = s.E, f = (x, y) => { E[it.S.x] = x; E[it.S.y] = y; return it.F.f(); }, px = it.still ? 5 : 9, n = Math.ceil(this.W / px), m = Math.ceil(this.H / px), dx = (this.x1 - this.x0) / n, dy = (this.y1 - this.y0) / m, out = [];
      let row = []; for (let i = 0; i <= n; i++) row.push(f(this.x0 + i * dx, this.y0));
      for (let j = 1; j <= m; j++) {
        const y1 = this.y0 + j * dy, y0 = y1 - dy, nx = []; for (let i = 0; i <= n; i++) nx.push(f(this.x0 + i * dx, y1));
        for (let i = 0; i < n; i++) {
          const x0 = this.x0 + i * dx, x1 = x0 + dx, C = [[x0, y0, row[i]], [x1, y0, row[i + 1]], [x1, y1, nx[i + 1]], [x0, y1, nx[i]]]; if (!isFinite(C[0][2] + C[1][2] + C[2][2] + C[3][2])) continue;
          const h = []; for (let k = 0; k < 4; k++) { const a = C[k], b = C[(k + 1) % 4]; if ((a[2] > 0) === (b[2] > 0)) continue; const u = a[2] / (a[2] - b[2]), X = a[0] + (b[0] - a[0]) * u, Y = a[1] + (b[1] - a[1]) * u; if (Math.abs(f(X, Y)) > Math.max(Math.abs(a[2]), Math.abs(b[2])) * 1.01) continue; h.push([X, Y]); }
          for (let k = 0; k + 1 < h.length; k += 2) out.push([...h[k], ...h[k + 1]]);
        }
        row = nx;
      }
      return out;
    });
  }
  // Points where f = 0 and g = 0 together: find likely cells, then finish with Newton's method.
  cross(s, it) {
    return this.memo(s, it, 'x', () => {
      const E = s.E, at = (h, x, y) => { E[it.S.x] = x; E[it.S.y] = y; return h(); }, { f, g } = it.F, n = 90, m = 64, dx = (this.x1 - this.x0) / n, dy = (this.y1 - this.y0) / m, out = [], A = [];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) A.push([at(f, this.x0 + i * dx, this.y0 + j * dy), at(g, this.x0 + i * dx, this.y0 + j * dy)]);
      const flip = (q, k) => { const v = q.map(a => a[k]); return Math.min(...v) <= 0 && Math.max(...v) >= 0; };
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const k = j * (n + 1) + i, q = [A[k], A[k + 1], A[k + n + 1], A[k + n + 2]]; if (!flip(q, 0) || !flip(q, 1)) continue;
        let x = this.x0 + (i + .5) * dx, y = this.y0 + (j + .5) * dy; const X = x, Y = y, h = Math.min(dx, dy) * 1e-3; let ok = false;
        for (let z = 0; z < 25; z++) {
          const a = at(f, x, y), b = at(g, x, y), fx = (at(f, x + h, y) - a) / h, fy = (at(f, x, y + h) - a) / h, gx = (at(g, x + h, y) - b) / h, gy = (at(g, x, y + h) - b) / h, D = fx * gy - fy * gx; if (!(Math.abs(D) > 1e-14)) break;
          const ux = (a * gy - b * fy) / D, uy = (b * fx - a * gx) / D; x -= ux; y -= uy; if (Math.abs(ux) < dx * 1e-6 && Math.abs(uy) < dy * 1e-6) { ok = true; break; }
        }
        if (ok && Math.abs(x - X) < 2.5 * dx && Math.abs(y - Y) < 2.5 * dy && !out.some(p => Math.abs(p[0] - x) < dx * .3 && Math.abs(p[1] - y) < dy * .3)) out.push([x, y]);
      }
      return out.slice(0, 40);
    });
  }
  ramp() { // blue below zero, paper at zero, red above
    if (this.pal) return this.pal; const rgb = c => { const k = document.createElement('canvas').getContext('2d'); k.fillStyle = c; k.fillRect(0, 0, 1, 1); return [...k.getImageData(0, 0, 1, 1).data]; }, a = rgb(this.col.blue), b = rgb(this.col.paper), c = rgb(this.col.red);
    this.pal = Array.from({ length: 256 }, (_, i) => { const u = i / 127.5 - 1, w = Math.abs(u) ** .8, q = u < 0 ? a : c; return [0, 1, 2].map(k => b[k] + (q[k] - b[k]) * w * .9); }); return this.pal;
  }
  raster(s, it) {
    const make = () => {
      const px = it.still ? 3 : 5, n = Math.ceil(this.W / px), m = Math.ceil(this.H / px), o = document.createElement('canvas'); o.width = n; o.height = m; const c = o.getContext('2d'), im = c.createImageData(n, m), D = im.data, R = this.ramp(), E = s.E, heat = it.type === 'heatmap', lo = heat ? it.F.lo() : 0, hi = heat ? it.F.hi() : 1;
      const k = document.createElement('canvas').getContext('2d'); k.fillStyle = this.color(it.d.color || 'green'); k.fillRect(0, 0, 1, 1); const q = k.getImageData(0, 0, 1, 1).data;
      for (let j = 0, z = 0; j < m; j++) { const y = this.y1 - (j + .5) / m * (this.y1 - this.y0); for (let i = 0; i < n; i++, z += 4) { E[it.S.x] = this.x0 + (i + .5) / n * (this.x1 - this.x0); E[it.S.y] = y; const v = it.F.f(); if (heat) { if (!isFinite(v)) continue; const p = R[Math.max(0, Math.min(255, Math.round((v - lo) / (hi - lo) * 255)))]; D[z] = p[0]; D[z + 1] = p[1]; D[z + 2] = p[2]; D[z + 3] = 255; } else if (v) { D[z] = q[0]; D[z + 1] = q[1]; D[z + 2] = q[2]; D[z + 3] = 56; } } }
      c.putImageData(im, 0, 0); return o;
    };
    const o = this.memo(s, it, 'r' + this.col.paper, make); this.g.imageSmoothingEnabled = true; this.g.drawImage(o, 0, 0, this.W, this.H);
  }

  // ---- 3D: turn, tilt, then sort back to front
  Q([x, y, z]) { const { c3: C, k3: k } = this, a = x - C[0], b = y - C[1], c = (z - C[2]), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), u = a * cy - b * sy, w = a * sy + b * cy; return [this.W / 2 + this.pan[0] + k * u, this.H / 2 + this.pan[1] - k * (c * cp + w * sp), w * cp - c * sp]; }
  draw3(s, t) {
    const { g } = this, R = s.range, L = []; this.c3 = ['x', 'y', 'z'].map(k => (R[k][0] + R[k][1]) / 2); const e = ['x', 'y', 'z'].map(k => R[k][1] - R[k][0]);
    this.k3 = Math.min(this.W, this.H * 1.25) / Math.hypot(...e) * .92 * this.zoom; this.canStretch = false; this.stretch = 1;
    const Q = p => this.Q(p), seg = (a, b, c, w, dash, al = 1) => { const p = Q(a), q = Q(b); if (isFinite(p[0] + q[0] + p[1] + q[1])) L.push([(p[2] + q[2]) / 2 - .001, () => { g.globalAlpha = al; g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash ? [7, 6] : []); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }]); };
    const [x0, x1] = R.x, [y0, y1] = R.y, [z0, z1] = R.z;
    for (let i = 0; i <= 8; i++) { const u = i / 8; seg([x0 + u * e[0], y0, z0], [x0 + u * e[0], y1, z0], this.col.mid, 1); seg([x0, y0 + u * e[1], z0], [x1, y0 + u * e[1], z0], this.col.mid, 1); }
    for (const [n, a, b] of [['x', [x0, y0, z0], [x1, y0, z0]], ['y', [x0, y0, z0], [x0, y1, z0]], ['z', [x0, y0, z0], [x0, y0, z1]]]) { seg(a, b, this.col.axis, 2); const q = Q(b); this.label(`${n} = ${fmt(b['xyz'.indexOf(n)])}`, q[0], q[1], this.col.grey); }
    const rgb = this.ramp(), E = s.E;
    for (const it of s.items) it.rep.each(() => {
      if (it.show && !it.show()) return; const { F, d } = it, c = this.color(d.color), v = k => F[k](), w = +d.width || 2.5, say = p => { if (it.label) { const q = Q(p); this.label(it.label(), q[0], q[1], c); } };
      if (it.type === 'point') { const p = [v('x'), v('y'), v('z')], q = Q(p), r = Math.max(0, v('r')) * (this.mini ? .6 : 1); L.push([q[2] - .05, () => { g.globalAlpha = 1; g.fillStyle = c; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); }]); say(p); }
      else if (it.type === 'line') { const a = [v('x1'), v('y1'), v('z1')], b = [v('x2'), v('y2'), v('z2')]; for (let i = 0; i < 12; i++) seg(a.map((p, k) => p + (b[k] - p) * i / 12), a.map((p, k) => p + (b[k] - p) * (i + 1) / 12), c, w, false); say(b); }
      else if (it.type === 'vector') { const a = [v('x'), v('y'), v('z')], b = [a[0] + v('dx'), a[1] + v('dy'), a[2] + v('dz')], p = Q(a), q = Q(b); L.push([(p[2] + q[2]) / 2 - .06, () => { g.globalAlpha = 1; g.setLineDash([]); this.arrow(p, q, c, 3); }]); say(b); }
      else if (it.type === 'text') { const q = Q([v('x'), v('y'), v('z')]); this.label(it.label?.(), q[0], q[1], c); }
      else if (it.type === 'param') { const a = v('from'), b = v('to'); let p = null; for (let i = 0; i <= 240; i++) { E[it.S.s] = a + (b - a) * i / 240; const q = [v('x'), v('y'), v('z')]; if (p) seg(p, q, c, w); p = q; } say(p); }
      else if (it.type === 'poly') { const q = it.pts.map(p => Q(p.map(f => f()))); if (q.length) L.push([q.reduce((a, p) => a + p[2], 0) / q.length, () => { g.beginPath(); q.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (d.closed || d.fill) g.closePath(); g.fillStyle = g.strokeStyle = c; g.lineWidth = w; if (d.fill) { g.globalAlpha = .45; g.fill(); } g.globalAlpha = 1; g.stroke(); }]); }
      else if (it.type === 'surface') {
        const [U, V] = it.dom.map(a => a.map(f => f())), n = 34, M = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { E[it.S.u] = U[0] + (U[1] - U[0]) * i / n; E[it.S.v] = V[0] + (V[1] - V[0]) * j / n; M.push([v('x'), v('y'), v('z')]); }
        const zs = M.map(p => p[2]).filter(isFinite), lo = Math.min(...zs), hi = Math.max(...zs), S = M.map(Q);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * (n + 1) + i, q = [k, k + 1, k + n + 2, k + n + 1], p = q.map(a => S[a]); if (!isFinite(p.reduce((a, b) => a + b[0] + b[1], 0))) continue; const z = q.reduce((a, b) => a + M[b][2], 0) / 4, h = rgb[Math.round(Math.max(0, Math.min(1, hi > lo ? (z - lo) / (hi - lo) : .5)) * 255)]; L.push([p.reduce((a, b) => a + b[2], 0) / 4 + .02, () => { g.setLineDash([]); g.globalAlpha = .88; g.fillStyle = `rgb(${h})`; g.strokeStyle = this.col.axis; g.lineWidth = .5; g.beginPath(); p.forEach((a, i) => g[i ? 'lineTo' : 'moveTo'](a[0], a[1])); g.closePath(); g.fill(); g.globalAlpha = .35; g.stroke(); }]); }
      }
    });
    L.sort((a, b) => b[0] - a[0]).forEach(l => l[1]()); g.globalAlpha = 1; g.setLineDash([]);
    for (const it of s.items) if (it.d.trail) it.paths.forEach(p => this.trail(s, it, p, t));
  }

  // Energy, speed... against time, with a line at "now"
  static chart(cv, c, t, V, s, old) {
    const g = cv.getContext('2d'), r = cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), W = Math.max(60, r.width), H = Math.max(60, r.height); cv.width = W * q; cv.height = H * q; g.scale(q, q);
    const ok = a => a.filter(isFinite), mm = a => a.reduce((m, v) => [Math.min(m[0], v), Math.max(m[1], v)], [Infinity, -Infinity]), X = mm(ok([...c.X, ...(old?.X || [])])); let Y = mm(ok([...c.s, ...(old?.s || [])].flatMap(z => z.Y))); if (!(Y[1] >= Y[0])) return; if (Y[0] > 0 && Y[0] < Y[1] * .5) Y[0] = 0; const p = (Y[1] - Y[0]) * .06 || Math.abs(Y[1]) * .2 || 1; Y = [Y[0] === 0 ? 0 : Y[0] - p, Y[1] + p];
    const step = (a, n) => { const z = a / n, k = 10 ** Math.floor(Math.log10(z)); return k * [1, 2, 5, 10].find(m => m * k >= z * .999); }, sy = step(Y[1] - Y[0], 4), sx = step(X[1] - X[0] || 1, Math.max(3, W / 110)); g.font = '13px "Atkinson Hyperlegible", system-ui, sans-serif';
    const ty = []; for (let i = Math.ceil(Y[0] / sy); i * sy <= Y[1]; i++) ty.push(+(i * sy).toPrecision(8)); const l = Math.max(...ty.map(v => g.measureText(fmt(v)).width)) + 12, B = H - 24, px = v => l + (v - X[0]) / (X[1] - X[0] || 1) * (W - l - 12), py = v => B - (v - Y[0]) / (Y[1] - Y[0]) * (B - 8);
    g.strokeStyle = V.col.mid; g.fillStyle = V.col.grey; g.lineWidth = 1; for (const v of ty) { g.beginPath(); g.moveTo(l, py(v)); g.lineTo(W - 12, py(v)); g.stroke(); g.textAlign = 'right'; g.fillText(fmt(v), l - 6, py(v) + 4); }
    g.textAlign = 'center'; for (let i = Math.ceil(X[0] / sx); i * sx <= X[1]; i++) g.fillText(fmt(+(i * sx).toPrecision(8)), px(i * sx), H - 6);
    if (old) old.s.forEach(z => { g.strokeStyle = V.col.grey; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); let on = 0; old.X.forEach((x, i) => { if (!isFinite(z.Y[i])) { on = 0; return; } g[on++ ? 'lineTo' : 'moveTo'](px(x), py(z.Y[i])); }); g.stroke(); g.setLineDash([]); });
    const now = c.x(); c.s.forEach(z => { g.strokeStyle = V.color(z.color); for (const live of [0, 1]) { g.globalAlpha = live ? 1 : .25; g.lineWidth = 2; g.beginPath(); let on = 0; for (let i = 0; i < c.X.length && (!live || s.trailT[i] <= t); i++) { if (!isFinite(z.Y[i])) { on = 0; continue; } g[on++ ? 'lineTo' : 'moveTo'](px(c.X[i]), py(z.Y[i])); } g.stroke(); } const v = z.f(); if (isFinite(v)) { g.fillStyle = V.color(z.color); g.beginPath(); g.arc(px(now), py(v), 4.5, 0, 7); g.fill(); } });
  }
}
Object.assign(Newt, { Scene, View });
}
