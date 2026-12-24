/* Project Newt: ready-made scenes, plus a small built-in reader for questions
   that can be understood without the AI (throws, y = f(x), equidistant points). */
{
const rock = (o = {}) => {
  const g = 9.81, m = o.m ?? 1, E0 = o.E ?? (o.v != null ? .5 * m * o.v ** 2 : 200), a = o.angle ?? 15, h = o.h ?? 0;
  return {
    title: o.v === 0 && h ? "A dropped rock, bouncing until it stops" : "A thrown rock, bouncing until its energy is gone",
    answer: 'Each landing takes some energy away, so every hop is lower and shorter than the last. When the hops die out, the rock slides until friction uses up what is left.',
    params: [
      { name: 'E0', label: 'Launch energy', unit: 'J', min: 0, max: Math.max(1000, E0 * 2), step: 1, value: +E0.toFixed(1) },
      { name: 'm', label: 'Mass', unit: 'kg', min: .1, max: Math.max(10, m * 2), step: .1, value: m },
      { name: 'ang', label: 'Launch angle', unit: '°', min: 0, max: 90, step: 1, value: a },
      { name: 'h0', label: 'Start height', unit: 'm', min: 0, max: Math.max(50, h * 2), step: .5, value: h },
      { name: 'e', label: 'Bounciness', unit: '', min: 0, max: .95, step: .01, value: o.e ?? .7 },
      { name: 'mu', label: 'Ground friction', unit: '', min: .05, max: 1, step: .01, value: o.mu ?? .4 },
      { name: 'g', label: 'Gravity', unit: 'm/s²', min: 1, max: 25, step: .01, value: g }],
    defs: [
      { name: 'v0', expr: 'sqrt(2*E0/m)' }, { name: 'KE', expr: 'm*(vx^2+vy^2)/2' }, { name: 'PE', expr: 'm*g*y' }, { name: 'E', expr: 'KE+PE' }, { name: 'Etot', expr: 'E0+m*g*h0' }],
    state: [
      { name: 'x', init: 0, rate: 'vx' }, { name: 'y', init: 'h0', rate: 'vy*(1-c)' },
      { name: 'vx', init: 'v0*cos(rad(ang))', rate: '-c*mu*g' }, { name: 'vy', init: 'v0*sin(rad(ang))', rate: '-g*(1-c)' },
      { name: 'c', init: 0 }, { name: 'n', init: 0 }],
    events: [
      { when: 'y', if: 'c==0', set: { y: 0, vx: 'sign(vx)*max(0,abs(vx)-mu*(1+e)*abs(vy))', vy: 'e*abs(vy)<0.12?0:e*abs(vy)', c: 'e*abs(vy)<0.12?1:0', n: 'n+1' }, stop: 'c==1&&abs(vx)<0.001', mark: { x: 'x', y: 0, label: '{E/Etot*100|0}%' } },
      { when: 'vx-0.001', if: 'c==1', set: { vx: 0 }, stop: true, mark: { x: 'x', y: 0, label: 'At rest' } }],
    duration: '2*(v0+sqrt(2*g*h0))/g/(1-e)+v0/(mu*g)+2',
    draw: [
      { type: 'ground', y: 0 },
      { type: 'vector', x: 'x', y: 'y', dx: 'vx*0.18', dy: 'vy*0.18', color: 'blue', label: 'velocity', show: 'hypot(vx,vy)>1' },
      { type: 'point', x: 'x', y: 'y', r: 9, color: 'red', trail: true }],
    charts: [{ title: 'Energy (J)', xlabel: 'time (s)', series: [{ label: 'Total', y: 'E', color: 'red' }, { label: 'Kinetic', y: 'KE', color: 'blue' }, { label: 'Potential', y: 'PE', color: 'green' }] }],
    readouts: [{ label: 'Bounces', expr: 'n', digits: 0 }, { label: 'Distance', expr: 'x', unit: 'm' }, { label: 'Height', expr: 'y', unit: 'm' }, { label: 'Speed', expr: 'hypot(vx,vy)', unit: 'm/s' }, { label: 'Energy left', expr: 'E/Etot*100', unit: '%', digits: 0 }],
    steps: ['The launch energy sets the speed: ½mv² = E, so v = √(2E/m).', 'In the air only gravity acts, so each hop is a parabola and total energy stays flat.', 'At a landing, the upward speed becomes e × the downward speed, and friction trims the forward speed. That is each step down in the energy graph.', 'Once a hop would be tiny, the rock stays on the ground and friction μmg slows it to a stop.'],
    assumptions: ['No air resistance', 'The rock is a point that does not spin', 'The percentages at each landing are the energy left just after it']
  };
};

// Points equidistant from any mix of lines and points
const locus = (L, P) => {
  const lines = [[-1.5, -1.5, 0], [-1.5, 0, 90], [0, 4, 150]].slice(0, L), pts = [[2.5, 3], [3, -.5], [-1, 2.5]].slice(0, P), O = [], params = [], draw = [], defs = [], cols = ['blue', 'red', 'purple', 'green', 'orange'];
  lines.forEach(([x, y, a], i) => {
    const k = i + 1; params.push({ name: 'qx' + k, label: `Line ${k} handle x`, min: -8, max: 8, step: .1, value: x, hidden: true }, { name: 'qy' + k, label: `Line ${k} handle y`, min: -8, max: 8, step: .1, value: y, hidden: true }, { name: 'a' + k, label: `Line ${k} tilt`, unit: '°', min: 0, max: 180, step: 1, value: a });
    defs.push({ name: 'dL' + k, args: ['x', 'y'], expr: `abs((x-qx${k})*sin(rad(a${k}))-(y-qy${k})*cos(rad(a${k})))` });
    O.push({ d: `dL${k}(x,y)`, n: `line ${k}` });
    draw.push({ type: 'line', x1: `qx${k}-99*cos(rad(a${k}))`, y1: `qy${k}-99*sin(rad(a${k}))`, x2: `qx${k}+99*cos(rad(a${k}))`, y2: `qy${k}+99*sin(rad(a${k}))`, width: 3, color: 'ink' });
    draw.push({ type: 'point', x: 'qx' + k, y: 'qy' + k, r: 6, color: 'ink', label: `line ${k}`, drag: ['qx' + k, 'qy' + k] });
  });
  pts.forEach(([x, y], i) => {
    const N = 'ABC'[i], l = N.toLowerCase(); params.push({ name: l + 'x', label: N + ' x', min: -8, max: 8, step: .1, value: x, hidden: true }, { name: l + 'y', label: N + ' y', min: -8, max: 8, step: .1, value: y, hidden: true });
    defs.push({ name: 'd' + N, args: ['x', 'y'], expr: `hypot(x-${l}x,y-${l}y)` }); O.push({ d: `d${N}(x,y)`, n: N });
  });
  // Pair like with like first: line with line, point with point, then link the two groups.
  const pair = []; for (let i = 1; i < L; i++) pair.push([0, i]); for (let i = 1; i < P; i++) pair.push([L, L + i]); if (L && P) pair.push([0, L]);
  if (pair.length === 2 && L === 1) { pair[0] = [0, 1]; pair[1] = [0, 2]; }
  const f = pair.map(([i, j]) => `${O[i].d}-${O[j].d}`);
  f.forEach((s, i) => draw.unshift({ type: 'implicit', f: s, color: cols[i], width: 2.5, label: `${O[pair[i][0]].n} = ${O[pair[i][1]].n}` }));
  if (f.length > 1) draw.push({ type: 'intersect', f: f[0], g: f[1], color: 'orange', r: 7, circle: O[0].d, label: '({x|2}, {y|2})' });
  pts.forEach((_, i) => { const N = 'ABC'[i], l = N.toLowerCase(); draw.push({ type: 'point', x: l + 'x', y: l + 'y', r: 8, color: 'red', label: N, drag: [l + 'x', l + 'y'] }); });
  const what = [L ? `${L} line${L > 1 ? 's' : ''}` : '', P ? `${P} point${P > 1 ? 's' : ''}` : ''].filter(Boolean).join(' and '), many = f.length > 2;
  return {
    title: `Points equidistant from ${what}`,
    answer: many ? 'Each curve is one "same distance" rule. A point that satisfies all of them only exists where every curve meets. In the starting arrangement that is (1, 1): its circle touches both lines and passes through A and B. Drag A and watch it stop working.'
      : f.length === 2 ? 'Each curve is one "same distance" rule. The points you want are where the curves cross. The circle around each one touches everything, which proves the distances match.'
        : 'Every point on the curve is the same distance from both.',
    params, defs, draw, view: { x: [-6, 8], y: [-4.5, 6], equal: true },
    steps: ['Same distance from two points: the perpendicular bisector of the segment between them.', 'Same distance from a point and a line: a parabola with that point as its focus.', 'Same distance from two lines: the lines that cut the angles between them in half.', many ? 'Two unknowns (x and y) can satisfy two rules. A third rule is usually one too many, so a common point needs a lucky arrangement.' : 'Two rules and two unknowns (x and y) give a few separate points.'].slice(0, 4)
  };
};

const plot = src => {
  let s = src.trim(), draw; const m = /^(?:y|f\s*\(\s*x\s*\))\s*=\s*(.+)$/i.exec(s);
  if (m && !/\by\b/.test(m[1])) draw = { type: 'func', y: m[1], color: 'red', width: 3, label: 'y = ' + m[1] };
  else if (/=/.test(s)) { const [a, b] = s.split('='); draw = { type: 'implicit', f: `(${a})-(${b})`, color: 'red', width: 3, label: s }; }
  else draw = { type: 'func', y: s, color: 'red', width: 3, label: 'y = ' + s };
  return { title: `Graph of ${s}`, answer: 'Zoom with the buttons and drag the paper to move around.', draw: [draw], view: { x: [-8, 8], y: [-6, 6], equal: true } };
};

const carts = {
  title: 'Two carts collide', answer: 'Momentum is the same before and after, whatever the bounciness. Kinetic energy is only kept when the bounciness is 1.',
  params: [{ name: 'm1', label: 'Red mass', unit: 'kg', min: .5, max: 10, step: .1, value: 4 }, { name: 'm2', label: 'Blue mass', unit: 'kg', min: .5, max: 10, step: .1, value: 2 }, { name: 'u1', label: 'Red speed', unit: 'm/s', min: 0, max: 8, step: .1, value: 4 }, { name: 'u2', label: 'Blue speed', unit: 'm/s', min: -8, max: 0, step: .1, value: -2 }, { name: 'e', label: 'Bounciness', min: 0, max: 1, step: .01, value: .6 }],
  defs: [{ name: 'w1', expr: '0.9+0.12*m1' }, { name: 'w2', expr: '0.9+0.12*m2' }, { name: 'KE', expr: 'm1*v1^2/2+m2*v2^2/2' }, { name: 'p', expr: 'm1*v1+m2*v2' }],
  state: [{ name: 'x1', init: -6, rate: 'v1' }, { name: 'x2', init: 5, rate: 'v2' }, { name: 'v1', init: 'u1' }, { name: 'v2', init: 'u2' }],
  events: [{ when: 'x2-x1-(w1+w2)/2', if: 'v1>v2', mark: { x: '(x1+x2)/2', y: .75, label: '' }, set: { v1: '(m1*v1+m2*v2-m2*e*(v1-v2))/(m1+m2)', v2: '(m1*v1+m2*v2+m1*e*(v1-v2))/(m1+m2)' } }],
  duration: 5, view: { x: [-9, 11], y: [-2, 5], equal: true },
  draw: [{ type: 'ground', y: 0 },
  { type: 'rect', x: 'x1', y: .75, w: 'w1', h: .9, color: 'red', fill: true }, { type: 'rect', x: 'x2', y: .75, w: 'w2', h: .9, color: 'blue', fill: true },
  { type: 'circle', x: 'x1-w1*0.28', y: .17, r: .17, color: 'ink', fill: true }, { type: 'circle', x: 'x1+w1*0.28', y: .17, r: .17, color: 'ink', fill: true }, { type: 'circle', x: 'x2-w2*0.28', y: .17, r: .17, color: 'ink', fill: true }, { type: 'circle', x: 'x2+w2*0.28', y: .17, r: .17, color: 'ink', fill: true },
  { type: 'vector', x: 'x1', y: 1.7, dx: 'v1*0.5', dy: 0, color: 'red', label: '{v1|1} m/s' }, { type: 'vector', x: 'x2', y: 2.3, dx: 'v2*0.5', dy: 0, color: 'blue', label: '{v2|1} m/s' }],
  charts: [{ title: 'Momentum (kg·m/s) and kinetic energy (J)', xlabel: 'time (s)', series: [{ label: 'Momentum', y: 'p', color: 'green' }, { label: 'Kinetic energy', y: 'KE', color: 'red' }] }],
  readouts: [{ label: 'Red speed', expr: 'v1', unit: 'm/s' }, { label: 'Blue speed', expr: 'v2', unit: 'm/s' }, { label: 'Momentum', expr: 'p', unit: 'kg·m/s' }, { label: 'Kinetic energy', expr: 'KE', unit: 'J' }],
  steps: ['Momentum is conserved: m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂.', 'Bounciness fixes how fast they separate: v₂ − v₁ = e(u₁ − u₂).', 'Solving those two equations gives both speeds after the hit.'], assumptions: ['No friction on the track', 'The collision is instant and head-on']
};
const orbit = {
  title: 'A planet around the Sun', answer: 'The planet falls towards the Sun and keeps missing it. At 1.00 × circular speed the orbit is a circle; slower or faster stretches it into an ellipse, and at about 1.41 × it escapes.',
  params: [{ name: 'k', label: 'Start speed', unit: '× circular', min: .5, max: 1.5, step: .01, value: .8 }, { name: 'M', label: 'Sun mass', unit: '× Sun', min: .3, max: 3, step: .1, value: 1 }],
  defs: [{ name: 'G', expr: '4*pi^2*M' }, { name: 'r', expr: 'hypot(x,y)' }, { name: 'v', expr: 'hypot(vx,vy)' }],
  state: [{ name: 'x', init: 1, rate: 'vx' }, { name: 'y', init: 0, rate: 'vy' }, { name: 'vx', init: 0, rate: '-G*x/r^3' }, { name: 'vy', init: 'k*sqrt(G)', rate: '-G*y/r^3' }],
  duration: 3, play: 14, view: { x: [-2.2, 2.2], y: [-1.4, 1.4], equal: true },
  draw: [{ type: 'line', x1: 0, y1: 0, x2: 'x', y2: 'y', color: 'grey', dash: true }, { type: 'vector', x: 'x', y: 'y', dx: '-x/r^3*0.25', dy: '-y/r^3*0.25', color: 'green', label: 'gravity' }, { type: 'vector', x: 'x', y: 'y', dx: 'vx*0.07', dy: 'vy*0.07', color: 'blue', label: 'velocity' }, { type: 'point', x: 0, y: 0, r: 18, color: 'orange', label: 'Sun' }, { type: 'point', x: 'x', y: 'y', r: 8, color: 'red', trail: true }],
  charts: [{ title: 'Speed (km/s) over time', xlabel: 'time (years)', series: [{ label: 'Speed', y: 'v*4.7405', color: 'blue' }] }],
  readouts: [{ label: 'Distance', expr: 'r', unit: 'AU' }, { label: 'Speed', expr: 'v*4.7405', unit: 'km/s' }, { label: 'Time', expr: 't', unit: 'years' }],
  steps: ['Gravity pulls with acceleration GM/r², always towards the Sun.', 'Close to the Sun the planet moves fastest, far away slowest. That is Kepler\'s second law.', 'Escape needs √2 ≈ 1.41 times the circular speed.'], assumptions: ['The Sun stays still', 'Distances in AU, time in years; the Sun and planet are drawn much larger than scale']
};
const pend = {
  title: 'Double pendulum', answer: 'Two rods, one hanging off the other. The blue one starts just 0.1° away from the red one. They move together at first, then end up doing completely different things. That is chaos.',
  params: [{ name: 'A1', label: 'Upper start angle', unit: '°', min: 0, max: 180, step: 1, value: 120 }, { name: 'A2', label: 'Lower start angle', unit: '°', min: 0, max: 180, step: 1, value: 100 }, { name: 'q', label: 'Head start difference', unit: '°', min: 0, max: 5, step: .1, value: .1 }, { name: 'g', label: 'Gravity', unit: 'm/s²', min: 1, max: 25, step: .01, value: 9.81 }],
  defs: [{ name: 'f1', args: ['a', 'b', 'w', 'u'], expr: '(-3*g*sin(a)-g*sin(a-2*b)-2*sin(a-b)*(u^2+w^2*cos(a-b)))/(3-cos(2*a-2*b))' }, { name: 'f2', args: ['a', 'b', 'w', 'u'], expr: '2*sin(a-b)*(2*w^2+2*g*cos(a)+u^2*cos(a-b))/(3-cos(2*a-2*b))' },
  { name: 'X1', expr: 'sin(a)' }, { name: 'Y1', expr: '-cos(a)' }, { name: 'X2', expr: 'X1+sin(b)' }, { name: 'Y2', expr: 'Y1-cos(b)' }, { name: 'P1', expr: 'sin(c)' }, { name: 'Q1', expr: '-cos(c)' }, { name: 'P2', expr: 'P1+sin(d)' }, { name: 'Q2', expr: 'Q1-cos(d)' }],
  state: [{ name: 'a', init: 'rad(A1)', rate: 'w' }, { name: 'b', init: 'rad(A2)', rate: 'u' }, { name: 'w', rate: 'f1(a,b,w,u)' }, { name: 'u', rate: 'f2(a,b,w,u)' }, { name: 'c', init: 'rad(A1+q)', rate: 'w3' }, { name: 'd', init: 'rad(A2)', rate: 'u3' }, { name: 'w3', rate: 'f1(c,d,w3,u3)' }, { name: 'u3', rate: 'f2(c,d,w3,u3)' }],
  duration: 20, view: { x: [-3.4, 3.4], y: [-2.3, 2.1], equal: true },
  draw: [{ type: 'line', x1: 0, y1: 0, x2: 'P1', y2: 'Q1', color: 'blue', width: 3 }, { type: 'line', x1: 'P1', y1: 'Q1', x2: 'P2', y2: 'Q2', color: 'blue', width: 3 }, { type: 'point', x: 'P2', y: 'Q2', r: 9, color: 'blue', trail: 2.5 }, { type: 'line', x1: 0, y1: 0, x2: 'X1', y2: 'Y1', width: 3 }, { type: 'line', x1: 'X1', y1: 'Y1', x2: 'X2', y2: 'Y2', width: 3 }, { type: 'point', x: 'X1', y: 'Y1', r: 7, color: 'ink' }, { type: 'point', x: 'X2', y: 'Y2', r: 10, color: 'red', trail: 2.5 }, { type: 'point', x: 0, y: 0, r: 5, color: 'ink' }],
  charts: [{ title: 'Distance between the two tips (m)', xlabel: 'time (s)', series: [{ label: 'Gap', y: 'hypot(X2-P2,Y2-Q2)', color: 'purple' }] }],
  steps: ['The equations of motion come from the energy of both bobs (Lagrangian mechanics).', 'There is no formula for the path, so it is solved in thousands of tiny time steps.', 'A tiny change at the start grows until the two paths have nothing in common.'], assumptions: ['Equal 1 kg bobs on weightless 1 m rods', 'No friction or air resistance']
};
const waves = {
  title: 'Ripples from two sources', answer: 'Where crests meet crests the water jumps; where a crest meets a trough it stays calm. The calm lines are where the two distances differ by half a wavelength.',
  params: [{ name: 'L', label: 'Wavelength', unit: 'm', min: .5, max: 4, step: .1, value: 1.4 }, { name: 'd', label: 'Gap between sources', unit: 'm', min: 0, max: 8, step: .1, value: 4 }, { name: 'f', label: 'Frequency', unit: 'Hz', min: .1, max: 2, step: .1, value: .6 }],
  defs: [{ name: 'w', args: ['r'], expr: 'cos(2*pi*(r/L-f*t))/sqrt(1+r)' }], duration: 10,
  view: { x: [-9, 9], y: [-5.5, 5.5], equal: true },
  draw: [{ type: 'heatmap', f: 'w(hypot(x-d/2,y))+w(hypot(x+d/2,y))', lo: -1.2, hi: 1.2 }, { type: 'implicit', f: 'cos(pi*(hypot(x-d/2,y)-hypot(x+d/2,y))/L)', color: 'ink', width: 1.5, dash: true, label: 'calm lines' }, { type: 'point', x: '-d/2', y: 0, r: 7, color: 'ink' }, { type: 'point', x: 'd/2', y: 0, r: 7, color: 'ink' }],
  steps: ['Each source sends out a wave: cos(2π(r/λ − ft)), fading with distance.', 'The height of the water is just the two waves added together.', 'Path difference of a whole wavelength: big waves. Half a wavelength: they cancel.'], assumptions: ['Both sources start together with equal strength']
};
const saddle = {
  title: 'The surface z = x² − y²', answer: 'Drag to turn it. Walk along x and the middle is the lowest point; walk along y and it is the highest. It is flat there, but it is neither a peak nor a valley.',
  params: [{ name: 'a', label: 'Curve along x', min: -1, max: 1, step: .05, value: .5 }, { name: 'b', label: 'Curve along y', min: -1, max: 1, step: .05, value: -.5 }], duration: 8,
  view: { dims: 3, x: [-2, 2], y: [-2, 2], z: [-2, 2] },
  draw: [{ type: 'surface', x: 'u', y: 'v', z: 'a*u^2+b*v^2', u: [-2, 2], v: [-2, 2] }, { type: 'param', x: 's', y: 0, z: 'a*s^2', from: -2, to: 2, color: 'red', width: 3 }, { type: 'param', x: 0, y: 's', z: 'b*s^2', from: -2, to: 2, color: 'blue', width: 3 }, { type: 'point', x: '2*sin(pi*t/4)', y: 0, z: 'a*(2*sin(pi*t/4))^2', r: 8, color: 'red' }, { type: 'point', x: 0, y: '2*sin(pi*t/4)', z: 'b*(2*sin(pi*t/4))^2', r: 8, color: 'blue' }],
  steps: ['Both slopes, ∂z/∂x = 2ax and ∂z/∂y = 2by, are zero at the centre.', 'If a and b have opposite signs you get a saddle. With the same sign you get a bowl or a dome.']
};

const presets = [
  { q: 'I throw a rock at an angle of 15 degrees. Show every bounce until all its energy is gone.', s: rock() },
  { q: 'Draw the points equidistant from one line and 2 points', s: locus(1, 2) },
  { q: 'Draw a point equidistant from 2 lines and 2 points', s: locus(2, 2) },
  { q: 'Two carts crash into each other. What happens?', s: carts },
  { q: 'Why does a planet go around the Sun?', s: orbit },
  { q: 'Show me chaos with a double pendulum', s: pend },
  { q: 'What happens when ripples from two stones meet?', s: waves },
  { q: 'What does z = x² − y² look like?', s: saddle }];

const first = [...presets];
// Without the AI: understand a few kinds of question by looking for numbers and units.
function read(q) {
  const s = q.toLowerCase().replace(/²/g, '^2').replace(/³/g, '^3').replace(/−/g, '-'), W = { a: 1, an: 1, one: 1, two: 2, three: 3 };
  const num = re => { const m = re.exec(s); return m ? parseFloat(m[1]) : undefined; };
  const same = presets.find(p => p.q.toLowerCase() === q.trim().toLowerCase()); if (same) return same.s;
  if (/equi-?\s?distan|same distance/.test(s)) {
    const c = w => { const m = new RegExp(`(\\d|\\ban?|one|two|three)\\s+(?:given |fixed |straight )?${w}s?\\b`, 'g'), all = [...s.matchAll(m)].filter(x => !/^\s+(?:that|which|equi)/.test(s.slice(x.index + x[0].length))); return all.length ? Math.min(3, W[all.at(-1)[1]] ?? +all.at(-1)[1]) : 0; };
    const l = c('line'), p = c('point'); if (l + p > 1) return locus(l, p);
  }
  if (/throw|launch|projectile|thrown|kick|drop|bounc|toss|fired/.test(s) && !/drag|air resist|wind|spin/.test(s)) {
    const v = num(/(-?[\d.]+)\s*(?:m\/s|mps|meters? per sec|metres? per sec)/), k = num(/([\d.]+)\s*(?:km\/h|kmph|kph)/);
    return rock({ angle: Math.min(90, num(/([\d.]+)\s*(?:°|deg)/) ?? (/drop/.test(s) ? 0 : 45)), v: v ?? (k != null ? +(k / 3.6).toFixed(2) : /drop/.test(s) ? 0 : undefined), E: num(/([\d.]+)\s*(?:j\b|joule)/), m: num(/([\d.]+)\s*kg/), h: num(/([\d.]+)\s*(?:m|meters?|metres?)\b(?!\/)/) ?? (/drop/.test(s) ? 10 : 0) });
  }
  const eq = /([xy]\s*=\s*[^,;?]+|[^,;?=a-z]*[xy][^,;?=]*=\s*[^,;?]+)/.exec(s.replace(/^.*?\b(?:graph|plot|draw|sketch|curve|show)\b(?:\s+(?:me|the|of|graph|curve|a))*\s*/, ''));
  if (eq) { const sc = plot(eq[1].trim()); if (!check(sc).length) return sc; }
  for (const [re, i] of [[/double pendulum|chaos/, 5], [/interferen|ripple/, 6], [/\bcarts?\b|momentum/, 3], [/orbit|planet/, 4], [/saddle/, 7]]) if (re.test(s)) return first[i].s;
  return null;
}
const check = s => { const sc = new Newt.Scene(s); return sc.errors; };
Object.assign(Newt, { presets, read, rock, locus, plot });
}
