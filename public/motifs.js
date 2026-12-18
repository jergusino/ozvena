// Modrotlač motif library. Ozvena is printed in two inks only, like Slovak indigo
// blueprint cloth: white "resist" stamps on indigo. Every shape here is a stamp:
// a fill path (resist) plus optional hole paths (show the cloth through).
// Paths are plain strings, so the same stamp draws in SVG and on a canvas (Path2D).

export const INK = {
  indigo: '#1d2b5e',
  deep: '#131c42',
  night: '#0b1130',
  abyss: '#060a1f',
  wash: '#34468a',
  resist: '#f1ecdf',
};

const f = (n) => Math.round(n * 100) / 100;
const rot = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** Ellipse as a closed path. All shapes wind the same way, so overlaps merge. */
export function ell(cx, cy, rx, ry = rx, deg = 0) {
  const a = (deg * Math.PI) / 180;
  const [x1, y1] = rot(-rx, 0, a);
  const [x2, y2] = rot(rx, 0, a);
  return `M${f(cx + x1)} ${f(cy + y1)}A${f(rx)} ${f(ry)} ${deg} 1 0 ${f(cx + x2)} ${f(cy + y2)}A${f(rx)} ${f(ry)} ${deg} 1 0 ${f(cx + x1)} ${f(cy + y1)}Z`;
}
export const circ = (cx, cy, r) => ell(cx, cy, r, r, 0);
export const rect = (x, y, w, h) => `M${f(x)} ${f(y)}H${f(x + w)}V${f(y + h)}H${f(x)}Z`;
const poly = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + 'Z';

// ---------------------------------------------------------------- stamps
/** Six-petal flower, the classic modrotlač bloom. */
export function flower(r = 20, petals = 6) {
  let fill = circ(0, 0, r * 0.22);
  let holes = circ(0, 0, r * 0.08);
  for (let i = 0; i < petals; i++) {
    const a = (i * 360) / petals - 90;
    const [x, y] = rot(r * 0.56, 0, (a * Math.PI) / 180);
    fill += ell(x, y, r * 0.42, r * 0.22, a);
    const [hx, hy] = rot(r * 0.6, 0, (a * Math.PI) / 180);
    holes += circ(hx, hy, r * 0.075);
  }
  return { fill, holes };
}

/** Sun / lantern: disc with triangular rays and a ring cut into it. */
export function sun(r = 20, rays = 12) {
  let fill = circ(0, 0, r * 0.5);
  for (let i = 0; i < rays; i++) {
    const a = (i * 2 * Math.PI) / rays;
    const p1 = rot(r * 0.6, -r * 0.1, a);
    const p2 = rot(r, 0, a);
    const p3 = rot(r * 0.6, r * 0.1, a);
    fill += poly([p1, p2, p3]);
  }
  // a hole ring drawn as many dots keeps the stamp feel
  let holes = circ(0, 0, r * 0.14);
  for (let i = 0; i < 10; i++) {
    const [x, y] = rot(r * 0.34, 0, (i * 2 * Math.PI) / 10);
    holes += circ(x, y, r * 0.045);
  }
  return { fill, holes };
}

/** Echo rings: the Ozvena mark. Dot in the middle, rings of dots around it. */
export function echo(r = 20) {
  let fill = circ(0, 0, r * 0.26);
  for (const [rr, n, d] of [[0.55, 12, 0.07], [0.85, 18, 0.06]]) {
    for (let i = 0; i < n; i++) {
      const [x, y] = rot(r * rr, 0, (i * 2 * Math.PI) / n);
      fill += circ(x, y, r * d);
    }
  }
  return { fill, holes: '' };
}

/** Folk sheep facing right, about 64 wide, feet at y=+22. */
export function sheep() {
  let fill = '';
  for (const [x, y, r] of [[-14, -4, 11], [-4, -10, 11], [8, -9, 11], [16, -2, 9], [-18, 6, 9], [-6, 6, 11], [8, 6, 10]]) fill += circ(x, y, r);
  fill += rect(-13, 12, 5, 11) + rect(7, 12, 5, 11);
  fill += ell(26, -8, 7.5, 9.5, 18);
  fill += ell(20, -16, 5, 2.6, -30);
  const holes = circ(29, -10, 1.8);
  return { fill, holes };
}

/** Wolf, facing left (it comes from the right). */
export function wolf() {
  const fill = poly([
    [-48, -6], [-38, -14], [-35, -30], [-28, -17], [-23, -30], [-19, -14], [0, -12], [26, -11], [34, -6], [46, 12], [39, 13], [31, 3],
    [29, 12], [27, 26], [21, 26], [19, 12], [-12, 12], [-14, 26], [-20, 26], [-22, 10], [-30, 2], [-41, 1], [-47, -2],
  ]);
  const holes = poly([[-37, -11], [-31, -12], [-33, -8]]);
  return { fill, holes };
}

/** Locomotive, front at x=0, wheels at y≈36. */
export function loco() {
  const fill =
    'M-64 0H-16Q0 0 0 16V32H-64Z' +
    rect(-56, -12, 10, 13) +
    rect(-58, -15, 14, 4) +
    circ(-50, 36, 6.5) +
    circ(-16, 36, 6.5) +
    circ(-33, 37, 4) +
    rect(-66, 30, 68, 3);
  const holes = rect(-24, 5, 16, 11) + circ(-50, 36, 2) + circ(-16, 36, 2) + rect(-60, 20, 56, 2.5) + circ(-2, 25, 2.2);
  return { fill, holes };
}

export function wagon(x = 0) {
  let fill = rect(x, 0, 58, 32) + circ(x + 13, 36, 6) + circ(x + 45, 36, 6) + rect(x + 58, 18, 6, 4);
  let holes = rect(x, 20, 58, 2.5) + circ(x + 13, 36, 2) + circ(x + 45, 36, 2);
  for (let i = 0; i < 3; i++) holes += rect(x + 6 + i * 17, 6, 12, 9);
  return { fill, holes };
}

/** Little station house. Door centred on x=0. */
export function house() {
  const fill = poly([[-34, 0], [0, -24], [34, 0]]) + rect(-28, 0, 56, 40);
  const holes = rect(-7, 16, 14, 24) + rect(-22, 10, 10, 10) + rect(12, 10, 10, 10) + circ(0, -9, 3.4);
  return { fill, holes };
}

/** A row of teeth pointing down (stalactites / border trim). */
export function teeth(width, size = 10, y = 0) {
  let d = '';
  for (let x = 0; x < width; x += size) d += poly([[x, y], [x + size, y], [x + size / 2, y + size * 0.9]]);
  return d;
}

/** Tatra-style zigzag ridge as a band between y0 and the bottom. */
export function ridge(width, y0, peaks, bottom) {
  const pts = [[0, bottom], [0, y0]];
  peaks.forEach(([x, y]) => pts.push([x, y]));
  pts.push([width, y0], [width, bottom]);
  return poly(pts);
}

/** Scalloped hill edge. */
export function scallops(width, y, r = 14) {
  let d = '';
  for (let x = -r; x < width + r; x += r * 1.6) d += circ(x, y, r);
  return d;
}

// ---------------------------------------------------------------- SVG helpers
const NS = 'http://www.w3.org/2000/svg';
export function svgEl(tag, attrs = {}, children = []) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) el.appendChild(c);
  return el;
}

/** A stamp as an SVG group: resist fill + holes in the cloth colour underneath. */
export function stamp({ fill, holes }, { ink = INK.resist, cloth = INK.indigo, x = 0, y = 0, s = 1, rotate = 0, cls, edge = 0 } = {}) {
  const g = svgEl('g', { transform: `translate(${f(x)} ${f(y)}) rotate(${rotate}) scale(${s})` });
  if (cls) g.setAttribute('class', cls);
  // a cut line in the cloth colour keeps overlapping stamps apart
  if (edge) g.appendChild(svgEl('path', { d: fill, fill: cloth, stroke: cloth, 'stroke-width': edge, 'stroke-linejoin': 'round' }));
  g.appendChild(svgEl('path', { d: fill, fill: ink }));
  if (holes) g.appendChild(svgEl('path', { d: holes, fill: cloth }));
  return g;
}

/** Ink grain filter: speckles where the dye crept into the resist, slightly chewed edges. */
export function inkFilter(id = 'ink', seed = 2) {
  return svgEl('filter', { id, x: '-5%', y: '-5%', width: '110%', height: '110%' }, [
    svgEl('feTurbulence', { type: 'fractalNoise', baseFrequency: '0.9', numOctaves: '2', seed, result: 'n' }),
    svgEl('feColorMatrix', { in: 'n', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -18 0 0 0 13.2', result: 'speck' }),
    svgEl('feComposite', { in: 'SourceGraphic', in2: 'speck', operator: 'in', result: 'inked' }),
    svgEl('feTurbulence', { type: 'turbulence', baseFrequency: '0.06', numOctaves: '2', seed: seed + 5, result: 't' }),
    svgEl('feDisplacementMap', { in: 'inked', in2: 't', scale: '2.4' }),
  ]);
}

// ---------------------------------------------------------------- CSS patterns
const enc = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const tile = (w, h, body) => `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`;
const p = (d, fill) => `<path d='${d}' fill='${fill}'/>`;
const at = (m, x, y, s, cloth, ink = INK.resist, op = 1) =>
  `<g transform='translate(${x} ${y}) scale(${s})' opacity='${op}'>${p(m.fill, ink)}${m.holes ? p(m.holes, cloth) : ''}</g>`;

/** Repeating backgrounds, generated from the same stamps and set as CSS variables. */
export function installPatterns(root = document.documentElement) {
  const fl = flower(20);
  const sh = sheep();
  const set = (k, v) => root.style.setProperty(k, v);
  // polka dots (hrášok) in two sizes, offset grid
  set('--pat-dots', enc(tile(28, 28, `<circle cx='7' cy='7' r='2.6' fill='${INK.resist}'/><circle cx='21' cy='21' r='2.6' fill='${INK.resist}'/>`)));
  set('--pat-dots-ink', enc(tile(10, 10, `<circle cx='5' cy='5' r='2.4' fill='${INK.indigo}'/>`)));
  // flowers with dots between
  set(
    '--pat-flowers',
    enc(tile(84, 84, at(fl, 21, 21, 0.75, INK.indigo) + at(fl, 63, 63, 0.75, INK.indigo) + `<circle cx='63' cy='21' r='3' fill='${INK.resist}'/><circle cx='21' cy='63' r='3' fill='${INK.resist}'/>`)),
  );
  // sheep repeat for the Stádo swatch
  set('--pat-sheep', enc(tile(96, 76, at(sh, 30, 24, 0.55, INK.indigo) + at(sh, 78, 62, 0.55, INK.indigo) + `<circle cx='78' cy='18' r='2.4' fill='${INK.resist}'/><circle cx='26' cy='60' r='2.4' fill='${INK.resist}'/>`)));
  // teeth + dots for the Jaskyňa swatch
  set('--pat-cave', enc(tile(40, 48, p(teeth(40, 20, 0), INK.resist) + `<circle cx='10' cy='32' r='2.4' fill='${INK.resist}'/><circle cx='30' cy='40' r='1.6' fill='${INK.resist}'/>`)));
  // rails and sleepers for the Vlak swatch
  set('--pat-rails', enc(tile(36, 36, p(rect(0, 12, 36, 3) + rect(0, 22, 36, 3) + rect(6, 8, 5, 21) + rect(24, 8, 5, 21), INK.resist))));
  // border strips
  set('--strip-flowers', enc(tile(48, 20, at(flower(20), 12, 10, 0.42, INK.indigo) + `<circle cx='30' cy='10' r='2.2' fill='${INK.resist}'/><circle cx='39' cy='10' r='2.2' fill='${INK.resist}'/>`)));
  set('--strip-teeth', enc(tile(16, 10, p(teeth(16, 8, 0), INK.resist))));
  set('--strip-teeth-ink', enc(tile(16, 10, p(teeth(16, 8, 0), INK.indigo))));
}
