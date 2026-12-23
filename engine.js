/* Project Newt: engine
   Turns a "scene" (plain data: parameters, equations, events, things to draw)
   into numbers. Nothing in here is specific to one question.
   1. Parser   : reads maths such as "-g*(1-c)" and turns it into a function
   2. Model    : links parameters, helper values and moving quantities
   3. simulate : solves the motion with 4th-order Runge-Kutta, finding the
                 exact instant of each event (a bounce, a collision) by bisection */
{
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };
const FN = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp,
  ln: Math.log, log: Math.log10, log10: Math.log10, log2: Math.log2, floor: Math.floor, ceil: Math.ceil, round: Math.round,
  sign: Math.sign, min: Math.min, max: Math.max, hypot: Math.hypot, pow: Math.pow,
  mod: (a, b) => a - b * Math.floor(a / b), clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
  rad: d => d * Math.PI / 180, deg: r => r * 180 / Math.PI, rand: hash, step: x => x >= 0 ? 1 : 0,
  fact: n => { let r = 1; for (let k = 2; k <= Math.min(n, 170); k++) r *= k; return r; }
};
const CONST = { pi: Math.PI, 'π': Math.PI, tau: 2 * Math.PI, e: Math.E };
const FORMS = new Set(['sum', 'integral', 'root', 'diff']);
const TOK = /\s*(?:(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?)|([A-Za-z_\u0370-\u03ff][\w\u0370-\u03ff]*)|(<=|>=|==|!=|&&|\|\||\*\*|[-+*\/^%()<>!?:,\[\]]))/y;

function tokens(src) {
  src = String(src).replace(/[−–]/g, '-').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt').trimEnd();
  const out = []; TOK.lastIndex = 0;
  while (TOK.lastIndex < src.length) {
    const at = TOK.lastIndex, m = TOK.exec(src);
    if (!m) throw Error(`can't read "${src.slice(at, at + 12)}"`);
    out.push(m[1] ? { n: +m[1] } : m[2] ? { id: m[2] } : { op: m[3] === '**' ? '^' : m[3] });
  }
  return out;
}

class Model {
  constructor(spec) {
    this.spec = spec; this.E = []; this.vars = new Map(); this.funcs = new Map(); this.errors = []; this.depth = 0;
    const E = this.E, arr = v => Array.isArray(v) ? v : [];
    this.t = this.alloc('t', 1, true);
    this.params = arr(spec.params).map((p, i) => {
      const value = +p.value || 0;
      const q = { ...p, value, slot: this.alloc(p.name, 1, false, `params[${i}]`) };
      E[q.slot] = value; return q;
    });
    for (const d of arr(spec.defs)) if (Array.isArray(d.args)) this.funcs.set(d.name, d);
    // Moving quantities sit next to each other in memory so the solver can treat them as one vector.
    this.s0 = E.length;
    this.state = arr(spec.state).map((s, i) => {
      const n = Math.max(1, Math.min(400, Math.round(+this.num(s.n ?? 1, `state[${i}].n`)) || 1));
      return { ...s, n, slot: this.alloc(s.name, n, true, `state[${i}]`) };
    });
    this.sN = E.length - this.s0;
    this.defs = [];
    arr(spec.defs).forEach((d, i) => {
      if (Array.isArray(d.args)) return;
      const n = d.n ? Math.max(1, Math.min(400, Math.round(this.num(d.n, `defs[${i}].n`)))) : 1;
      const I = this.tmp(), f = this.c(d.expr, `defs[${i}] ${d.name}`, d.n ? { i: I } : {});
      this.defs.push({ f, n, I, slot: this.alloc(d.name, n, f.d, `defs[${i}]`) });
    });
    for (const [i, s] of this.state.entries()) {
      s.I = this.tmp(); const sc = s.n > 1 ? { i: s.I } : {};
      s.fInit = this.c(s.init ?? 0, `state[${i}] ${s.name}.init`, sc);
      s.fRate = s.rate == null || s.rate === '' ? null : this.c(s.rate, `state[${i}] ${s.name}.rate`, sc);
    }
    this.events = arr(spec.events).map((ev, i) => {
      const at = `events[${i}]`, rep = this.repeat(ev.repeat, at), sc = rep.scope;
      const sets = Object.entries(ev.set || {}).map(([k, v]) => {
        const m = /^\s*([\w\u0370-\u03ff]+)\s*(?:\[(.+)\])?\s*$/.exec(k), s = m && this.state.find(s => s.name === m[1]);
        if (!s) { this.errors.push(`${at}.set: "${k}" is not in state`); return null; }
        return { s, idx: m[2] ? this.c(m[2], `${at}.set ${k}`, sc) : null, f: this.c(v, `${at}.set ${k}`, sc) };
      }).filter(Boolean);
      const mk = ev.mark;
      return {
        dir: ev.dir ?? -1, rep, sets, when: this.c(ev.when, `${at}.when`, sc),
        cond: ev.if == null ? null : this.c(ev.if, `${at}.if`, sc),
        stop: ev.stop == null || ev.stop === false ? null : ev.stop === true ? () => 1 : this.c(ev.stop, `${at}.stop`, sc),
        mark: mk ? { x: this.c(mk.x, at + '.mark.x', sc), y: this.c(mk.y, at + '.mark.y', sc), z: this.c(mk.z ?? 0, at + '.mark.z', sc), label: this.tpl(mk.label, at + '.mark.label', sc) } : null
      };
    });
    this.fDur = this.c(spec.duration ?? 10, 'duration');
  }
  alloc(name, n, dyn, at) {
    const slot = this.E.length; for (let i = 0; i < n; i++) this.E.push(0);
    if (name != null) {
      if (!/^[A-Za-z_\u0370-\u03ff][\w\u0370-\u03ff]*$/.test(name)) this.errors.push(`${at}: bad name "${name}"`);
      if (this.vars.has(name)) this.errors.push(`${at}: the name "${name}" is used twice`);
      this.vars.set(name, { slot, n, dyn });
    }
    return slot;
  }
  tmp() { return this.alloc(null, 1); }
  num(src, at) { try { const f = this.parse(src, {}); return f(); } catch (e) { this.errors.push(`${at}: ${e.message}`); return 1; } }
  c(src, at, scope = {}) {
    try { return this.parse(src, scope); }
    catch (e) { this.errors.push(`${at}: ${e.message}`); const f = () => 0; f.d = false; return f; }
  }
  // "Speed {hypot(vx,vy)|1} m/s" -> text with live numbers
  tpl(src, at, scope = {}) {
    if (src == null || src === '') return null;
    const parts = String(src).split(/\{([^{}]+)\}/).map((p, i) => {
      if (!(i % 2)) return p;
      const m = /^(.*)\|\s*(\d)\s*$/.exec(p);
      return { f: this.c(m ? m[1] : p, at, scope), k: m ? +m[2] : null };
    });
    return () => parts.map(p => typeof p === 'string' ? p : fmt(p.f(), p.k)).join('');
  }
  repeat(rep, at) {
    const scope = {}, loops = [];
    for (const [k, v] of Object.entries(rep || {})) {
      const r = Array.isArray(v) ? v : [0, `(${v})-1`];
      const a = this.c(r[0], at + '.repeat', { ...scope }), b = this.c(r[1], at + '.repeat', { ...scope });
      const slot = this.tmp(); scope[k] = slot; loops.push({ a, b, slot });
    }
    const E = this.E, go = (d, fn) => {
      if (d === loops.length) return fn();
      const L = loops[d], b = Math.min(L.b(), L.a() + 2000);
      for (let i = L.a(); i <= b + 1e-9; i++) { E[L.slot] = i; go(d + 1, fn); }
    };
    return { scope, each: fn => go(0, fn), slots: loops.map(l => l.slot) };
  }
  parse(src, scope) {
    if (typeof src === 'number') { const f = () => src; f.d = false; return f; }
    if (typeof src === 'boolean') { const f = () => +src; f.d = false; return f; }
    if (src == null || String(src).trim() === '') throw Error('missing expression');
    const T = tokens(src), E = this.E, self = this; let p = 0, sc = scope;
    const is = op => T[p] && T[p].op === op, eat = op => is(op) && ++p, need = op => { if (!eat(op)) throw Error(`expected "${op}" in "${src}"`); };
    const mk = (f, ...k) => { f.d = k.some(x => x.d); return f; };
    const tern = () => { const a = or(); if (!eat('?')) return a; const b = tern(); need(':'); const c = tern(); return mk(() => a() ? b() : c(), a, b, c); };
    const or = () => { let a = and(); while (eat('||')) { const l = a, r = and(); a = mk(() => l() || r() ? 1 : 0, l, r); } return a; };
    const and = () => { let a = cmp(); while (eat('&&')) { const l = a, r = cmp(); a = mk(() => l() && r() ? 1 : 0, l, r); } return a; };
    const C = { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': (a, b) => Math.abs(a - b) < 1e-9, '!=': (a, b) => Math.abs(a - b) >= 1e-9 };
    const cmp = () => { const a = add(); const o = T[p] && C[T[p].op]; if (!o) return a; p++; const b = add(); return mk(() => +o(a(), b()), a, b); };
    const add = () => { let a = mul(); for (;;) { const l = a; if (eat('+')) { const r = mul(); a = mk(() => l() + r(), l, r); } else if (eat('-')) { const r = mul(); a = mk(() => l() - r(), l, r); } else return a; } };
    const mul = () => {
      let a = un(); for (;;) {
        const l = a; let r;
        if (eat('*')) { r = un(); a = mk(() => l() * r(), l, r); }
        else if (eat('/')) { r = un(); a = mk(() => l() / r(), l, r); }
        else if (eat('%')) { r = un(); a = mk(() => l() % r(), l, r); }
        else if (T[p] && (T[p].id || is('(') || T[p].n != null)) { r = pw(); a = mk(() => l() * r(), l, r); }
        else return a;
      }
    };
    const un = () => { if (eat('-')) { const a = un(); return mk(() => -a(), a); } if (eat('+')) return un(); if (eat('!')) { const a = un(); return mk(() => a() ? 0 : 1, a); } return pw(); };
    const pw = () => { const a = prim(); if (!eat('^')) return a; const b = un(); return mk(() => Math.pow(a(), b()), a, b); };
    const args = () => { const o = []; need('('); if (!is(')')) do o.push(tern()); while (eat(',')); need(')'); return o; };
    const prim = () => {
      const k = T[p++]; if (!k) throw Error(`"${src}" ends too early`);
      if (k.n != null) return mk(() => k.n);
      if (k.op === '(') { const a = tern(); need(')'); return a; }
      if (!k.id) throw Error(`unexpected "${k.op}" in "${src}"`);
      const id = k.id;
      if (id === 'if' && is('(')) { const [a, b, c] = args(); if (!c) throw Error('if needs 3 parts'); return mk(() => a() ? b() : c(), a, b, c); }
      if (FORMS.has(id) && is('(') && !self.funcs.has(id)) return form(id);
      if (self.funcs.has(id) && is('(')) {
        const d = self.funcs.get(id), a = args(); if (a.length !== d.args.length) throw Error(`${id} needs ${d.args.length} values`);
        if (++self.depth > 12) { self.depth = 0; throw Error(`${id} calls itself`); }
        const inner = {}, sl = d.args.map(n => inner[n] = self.tmp()), body = self.parse(d.expr, inner); self.depth--;
        return mk(() => { const v = a.map(f => f()); for (let i = 0; i < v.length; i++) E[sl[i]] = v[i]; return body(); }, body, ...a);
      }
      const known = Object.hasOwn(sc, id) || self.vars.has(id);
      if (!known && Object.hasOwn(FN, id) && is('(')) {
        const f = FN[id], a = args(), [x, y] = a;
        return a.length === 1 ? mk(() => f(x()), x) : a.length === 2 ? mk(() => f(x(), y()), x, y) : mk(() => f(...a.map(g => g())), ...a);
      }
      if (Object.hasOwn(sc, id)) { const s = sc[id]; return mk(() => E[s]); }
      if (self.vars.has(id)) {
        const v = self.vars.get(id), s = v.slot, top = v.n - 1; let f;
        if (eat('[')) { const ix = tern(); need(']'); f = () => E[s + Math.max(0, Math.min(top, Math.round(ix()) || 0))]; } else f = () => E[s];
        f.d = v.dyn; return f;
      }
      if (Object.hasOwn(CONST, id)) { const v = CONST[id]; return mk(() => v); }
      throw Error(`unknown name "${id}" in "${src}"`);
    };
    const form = id => {
      need('('); const v = T[p++]; if (!v || !v.id) throw Error(`${id} needs a variable name first`); need(',');
      const a = tern(); need(','); const b = id === 'diff' ? null : tern(); if (b) need(',');
      const slot = self.tmp(), old = sc; sc = { ...sc, [v.id]: slot }; const f = tern(); sc = old; need(')');
      const at = x => { E[slot] = x; return f(); }, kids = b ? [a, b, f] : [a, f];
      if (id === 'sum') return mk(() => { let s = 0; const hi = Math.min(b(), a() + 5000); for (let i = a(); i <= hi + 1e-9; i++) s += at(i); return s; }, ...kids);
      if (id === 'diff') return mk(() => { const x = a(), h = 1e-5 * Math.max(1, Math.abs(x)); return (at(x + h) - at(x - h)) / (2 * h); }, ...kids);
      if (id === 'integral') return mk(() => { const x = a(), w = b() - x, n = 100, h = w / n; let s = at(x) + at(x + w); for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * at(x + i * h); return s * h / 3; }, ...kids);
      return mk(() => { // root: first sign change, then bisection
        const lo = a(), hi = b(), n = 60; let x0 = lo, f0 = at(lo);
        for (let i = 1; i <= n; i++) {
          let x1 = lo + (hi - lo) * i / n; const f1 = at(x1);
          if (f0 === 0) return x0;
          if (f0 * f1 <= 0) { for (let k = 0; k < 50; k++) { const m = (x0 + x1) / 2, fm = at(m); if (f0 * fm <= 0) x1 = m; else { x0 = m; f0 = fm; } } return (x0 + x1) / 2; }
          x0 = x1; f0 = f1;
        }
        return NaN;
      }, ...kids);
    };
    const f = tern(); if (p < T.length) throw Error(`can't read the end of "${src}"`);
    return f;
  }

  evalDefs() { const E = this.E; for (const d of this.defs) { if (d.n === 1) E[d.slot] = d.f(); else for (let i = 0; i < d.n; i++) { E[d.I] = i; E[d.slot + i] = d.f(); } } }

  simulate(budget = 2500) {
    const { E, s0, sN, t: T } = this, began = Date.now();
    for (const p of this.params) E[p.slot] = p.value;
    E[T] = 0; for (let i = 0; i < sN; i++) E[s0 + i] = 0;
    this.evalDefs();
    for (const s of this.state) for (let i = 0; i < s.n; i++) { E[s.I] = i; E[s.slot + i] = s.fInit(); this.evalDefs(); }
    let D = this.fDur(); if (!(D > 0) || !isFinite(D)) D = 10;
    this.marks = []; this.note = '';
    const snap = () => { const a = new Float64Array(sN); for (let i = 0; i < sN; i++) a[i] = E[s0 + i]; return a; };
    this.frames = [snap()]; this.times = [0]; this.D = D;
    if (!sN) { this.D = D; return; }
    const F = 1500, h = D / F, sub = Math.max(4, Math.min(200, Math.ceil(h / (+this.spec.dt || h)))), dt = h / sub;
    const k = [0, 1, 2, 3].map(() => new Float64Array(sN)), y0 = new Float64Array(sN);
    const rate = o => { this.evalDefs(); for (const s of this.state) for (let i = 0; i < s.n; i++) { E[s.I] = i; o[s.slot - s0 + i] = s.fRate ? s.fRate() : 0; } };
    const rk = (y, t0, w) => {
      const put = (kk, c) => { for (let i = 0; i < sN; i++) E[s0 + i] = y[i] + (kk ? c * kk[i] : 0); };
      E[T] = t0; put(); rate(k[0]);
      E[T] = t0 + w / 2; put(k[0], w / 2); rate(k[1]); put(k[1], w / 2); rate(k[2]);
      E[T] = t0 + w; put(k[2], w); rate(k[3]);
      for (let i = 0; i < sN; i++) E[s0 + i] = y[i] + w / 6 * (k[0][i] + 2 * k[1][i] + 2 * k[2][i] + k[3][i]);
      this.evalDefs();
    };
    const list = []; // one entry per event, per repeat
    for (const ev of this.events) ev.rep.each(() => list.push({ ev, at: ev.rep.slots.map(s => E[s]), fired: false, hits: 0 }));
    const G = q => { q.ev.rep.slots.forEach((s, i) => E[s] = q.at[i]); return q.ev.when(); };
    const hit = (q, a, b) => q.ev.dir < 0 ? a >= -1e-12 && b < 0 : q.ev.dir > 0 ? a <= 1e-12 && b > 0 : a * b < 0;
    const g0 = new Float64Array(list.length); let t = 0, count = 0, done = false;
    for (let f = 1; f <= F && !done; f++) {
      list.forEach(q => q.hits = 0);
      for (let s = 0; s < sub && !done; s++) {
        let left = dt, guard = 0;
        while (left > dt * 1e-9 && !done) {
          for (let i = 0; i < sN; i++) y0[i] = E[s0 + i];
          E[T] = t; this.evalDefs(); list.forEach((q, i) => { g0[i] = G(q); if (q.fired) { if (Math.abs(g0[i]) < 1e-6) g0[i] = 0; else q.fired = false; } });
          rk(y0, t, left);
          let best = null;
          if (guard++ < 40) for (let i = 0; i < list.length; i++) {
            const q = list[i]; if (!hit(q, g0[i], G(q))) continue;
            if (q.ev.cond && !q.ev.cond()) continue;
            let lo = 0, hi = best ? best.w : left;
            if (best) { rk(y0, t, hi); if (!hit(q, g0[i], G(q))) { rk(y0, t, left); continue; } }
            for (let n = 0; n < 34; n++) { const m = (lo + hi) / 2; rk(y0, t, m); if (hit(q, g0[i], G(q))) hi = m; else lo = m; }
            best = { q, w: hi }; rk(y0, t, left);
          }
          if (!best) { t += left; break; }
          rk(y0, t, best.w); t += best.w; left -= best.w; E[T] = t;
          const { ev } = best.q; G(best.q); best.q.fired = true;
          // Bounces getting endlessly smaller would never finish, so call that "at rest".
          if (++best.q.hits > 25) { done = true; this.note = 'The motion has died out.'; }
          const v = ev.sets.map(z => [z.s.slot + (z.idx ? Math.max(0, Math.min(z.s.n - 1, Math.round(z.idx()))) : 0), z.f()]);
          for (const [slot, x] of v) E[slot] = x;
          this.evalDefs();
          if (ev.mark && this.marks.length < 300) this.marks.push({ t, x: ev.mark.x(), y: ev.mark.y(), z: ev.mark.z(), label: ev.mark.label ? ev.mark.label() : '' });
          if (ev.stop && ev.stop()) done = true;
          if (++count > 4000) { done = true; this.note = 'Stopped after 4000 events.'; }
        }
      }
      const a = snap();
      if (a.some(x => !isFinite(x))) { this.note = `The numbers ran off to infinity at t = ${fmt(t)}.`; break; }
      this.frames.push(a); this.times.push(t);
      if (Date.now() - began > budget) { this.note = `This one is heavy, so it was solved up to t = ${fmt(t)}.`; break; }
    }
    this.D = this.times[this.times.length - 1] || D;
  }
  // Put the whole model at time t (between two solved frames, moving values are blended).
  seek(t) {
    const { E, s0, times: Q, frames } = this; E[this.t] = t;
    if (this.sN) {
      let a = 0, b = Q.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (Q[m] <= t) a = m; else b = m; }
      const u = Q[b] > Q[a] ? Math.max(0, Math.min(1, (t - Q[a]) / (Q[b] - Q[a]))) : 1;
      for (const s of this.state) for (let i = 0; i < s.n; i++) {
        const j = s.slot - s0 + i; E[s0 + j] = s.fRate ? frames[a][j] + (frames[b][j] - frames[a][j]) * u : u >= 1 ? frames[b][j] : frames[a][j];
      }
    }
    this.evalDefs();
  }
}

function fmt(v, k = null) {
  if (typeof v !== 'number') return String(v);
  if (!isFinite(v)) return isNaN(v) ? 'none' : v > 0 ? '∞' : '−∞';
  const a = Math.abs(v); let s;
  if (a >= 1e6 || (a > 0 && a < 1e-3 && k == null)) { const [m, x] = v.toExponential(2).split('e'); s = `${+m}×10${[...String(+x)].map(c => c === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')}`; }
  else s = k != null ? v.toFixed(k) : String(+v.toFixed(a >= 100 ? 1 : a >= 1 ? 2 : 3));
  if (/^-0(\.0*)?$/.test(s)) s = s.slice(1);
  return s.replace(/^-/, '−');
}
globalThis.Newt = { Model, fmt };
}
