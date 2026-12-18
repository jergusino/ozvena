// Modrotlač motif library. Ozvena is printed in two inks only, like Slovak indigo
// blueprint cloth: white "resist" stamps on indigo. Every shape here is a stamp:
// a fill path (resist) plus optional hole paths (show the cloth through).
// Paths are plain strings, so the same stamp draws in SVG and on a canvas (Path2D).

import { PATHS } from './icon-paths.js';

export const INK = {
  indigo: '#1d2b5e',
  deep: '#131c42',
  night: '#0b1130',
  abyss: '#060a1f',
  wash: '#34468a',
  dusk: '#283a78',
  saffron: '#f2b33d',
  linen: '#ddd5c2',
  mist: '#c5cbe0',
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
// A stamp has up to three layers, printed in this order:
//   fill  – resist (white) shapes
//   holes – cut back to the cloth
//   dots  – resist again, inside the holes (ring-and-dot, spokes, curls)
const ringDots = (cx, cy, r, n, dr, a0 = 0) => {
  let d = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = rot(r, 0, a0 + (i * 2 * Math.PI) / n);
    d += circ(cx + x, cy + y, dr);
  }
  return d;
};
const along = (x1, y1, x2, y2, n, r) => {
  let d = '';
  for (let i = 0; i <= n; i++) d += circ(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, r);
  return d;
};

/** Six-petal flower, the classic modrotlač bloom. Small and quiet: use it for scatter. */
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

/** Rosette: the big showpiece bloom. Pointed petals with a ring-and-dot in each, a beaded inner ring. */
export function rosette(r = 30, petals = 8) {
  let fill = circ(0, 0, r * 0.42);
  let holes = circ(0, 0, r * 0.3);
  let dots = circ(0, 0, r * 0.13) + ringDots(0, 0, r * 0.22, 10, r * 0.035);
  for (let i = 0; i < petals; i++) {
    const a = (i * 2 * Math.PI) / petals;
    const tip = rot(r, 0, a);
    const l = rot(r * 0.45, -r * 0.2, a);
    const rr = rot(r * 0.45, r * 0.2, a);
    const c1 = rot(r * 0.78, -r * 0.24, a);
    const c2 = rot(r * 0.78, r * 0.24, a);
    fill += `M${f(l[0])} ${f(l[1])}Q${f(c1[0])} ${f(c1[1])} ${f(tip[0])} ${f(tip[1])}Q${f(c2[0])} ${f(c2[1])} ${f(rr[0])} ${f(rr[1])}Z`;
    const [hx, hy] = rot(r * 0.66, 0, a);
    holes += circ(hx, hy, r * 0.1);
    dots += circ(hx, hy, r * 0.04);
    const [bx, by] = rot(r * 0.66, 0, a + Math.PI / petals);
    fill += circ(bx, by, r * 0.06);
  }
  return { fill, holes, dots };
}

/** Sun / lantern: disc with long and short rays, a beaded ring cut into it. */
export function sun(r = 20, rays = 16) {
  let fill = circ(0, 0, r * 0.52);
  for (let i = 0; i < rays; i++) {
    const a = (i * 2 * Math.PI) / rays;
    const len = i % 2 ? 0.8 : 1;
    fill += poly([rot(r * 0.58, -r * 0.09, a), rot(r * len, 0, a), rot(r * 0.58, r * 0.09, a)]);
  }
  const holes = circ(0, 0, r * 0.4);
  const dots = circ(0, 0, r * 0.16) + ringDots(0, 0, r * 0.3, 12, r * 0.045);
  return { fill, holes, dots };
}

/** Four-point sparkle, for night skies. */
export function sparkle(r = 6) {
  const k = r * 0.22;
  return { fill: poly([[0, -r], [k, -k], [r, 0], [k, k], [0, r], [-k, k], [-r, 0], [-k, -k]]), holes: '' };
}

/** Folk tulip on a stem with two leaves; base of the stem at y=0, about 2r tall. */
export function tulip(r = 12) {
  let fill = `M${f(-r * 0.55)} ${f(-r * 1.95)}Q${f(-r * 0.6)} ${f(-r * 1.05)} 0 ${f(-r * 1.02)}Q${f(r * 0.6)} ${f(-r * 1.05)} ${f(r * 0.55)} ${f(-r * 1.95)}L${f(r * 0.25)} ${f(-r * 1.62)}L0 ${f(-r * 2.1)}L${f(-r * 0.25)} ${f(-r * 1.62)}Z`;
  fill += rect(-r * 0.05, -r * 1.1, r * 0.1, r * 1.1);
  fill += ell(-r * 0.34, -r * 0.42, r * 0.36, r * 0.12, -38) + ell(r * 0.34, -r * 0.42, r * 0.36, r * 0.12, 38);
  const holes = ell(0, -r * 1.42, r * 0.07, r * 0.22) + circ(-r * 0.27, -r * 1.36, r * 0.06) + circ(r * 0.27, -r * 1.36, r * 0.06);
  return { fill, holes };
}

/** Sprig of leaves; base at y=0, about 2r tall. */
export function sprig(r = 10) {
  let fill = rect(-r * 0.05, -r * 1.9, r * 0.1, r * 1.9) + circ(0, -r * 2, r * 0.14);
  for (let i = 0; i < 3; i++) {
    const y = -r * (0.5 + i * 0.5);
    const k = 1 - i * 0.22;
    fill += ell(-r * 0.32 * k, y, r * 0.34 * k, r * 0.11 * k, -32) + ell(r * 0.32 * k, y - r * 0.14, r * 0.34 * k, r * 0.11 * k, 32);
  }
  return { fill, holes: '' };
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

// ---------------------------------------------------------------- kite
/**
 * Folk kite (šarkan): a diamond with its spars cut into the cloth, a ring and
 * dot where they cross and a ring-and-dot in each quarter. The spars cross at
 * 0,0; the nose is r above, the tail end 1.5 r below.
 */
export function kite(r = 20) {
  const fill = poly([[0, -r], [r * 0.82, 0], [0, r * 1.5], [-r * 0.82, 0]]);
  let holes = rect(-r * 0.05, -r * 0.84, r * 0.1, r * 2.18) + rect(-r * 0.68, -r * 0.05, r * 1.36, r * 0.1) + circ(0, 0, r * 0.26);
  let dots = circ(0, 0, r * 0.12);
  for (const [x, y] of [[-0.3, -0.32], [0.3, -0.32], [-0.26, 0.5], [0.26, 0.5]]) {
    holes += circ(x * r, y * r, r * 0.1);
    dots += circ(x * r, y * r, r * 0.04);
  }
  return { fill, holes, dots };
}
/** A bow tied on the kite's tail, centred on 0,0. */
export function bow(k = 5) {
  return { fill: poly([[-k, -k * 0.65], [0, 0], [-k, k * 0.65]]) + poly([[k, -k * 0.65], [0, 0], [k, k * 0.65]]) + circ(0, 0, k * 0.22), holes: '' };
}

// ---------------------------------------------------------------- the train
// Silhouettes from game-icons.net (see icon-paths.js), placed in the local
// coordinates the scenes use. t = translate + scale applied to the source box.
const icon = (d, s, x, y) => ({ fill: d, holes: '', t: { s, x, y } });
/** Steam locomotive facing right: front at x=0, rails at y=45. */
export const loco = () => icon(PATHS.loco, 0.1754, -86.8, -42);
/** Wagon from x to x+62, rails at y=45. */
export const wagon = (x = 0) => icon(PATHS.wagon, 0.134, x - 3.35, -20.3);

/** Village bell tower (zvonica): ground at y=40 like the cottage, about 130 tall. */
export function tower() {
  const fill = rect(-13, -40, 26, 80) + poly([[-18, -38], [0, -82], [18, -38]]) + rect(-1.4, -98, 2.8, 18) + rect(-6, -92, 12, 2.8) + rect(-17, 37, 34, 4);
  let holes = rect(-6.5, -28, 13, 12) + circ(0, -28, 6.5) + rect(-5, 24, 10, 16);
  for (const y of [-2, 4, 10]) holes += rect(-13, y, 26, 1.4);
  holes += along(-15, -40, 0, -76, 5, 1.1) + along(0, -76, 15, -40, 5, 1.1);
  const dots = circ(0, -23, 3.4) + rect(-0.8, -30, 1.6, 6);
  return { fill, holes, dots };
}

/** Folk log cottage (salaš / station). Door centred on x=0, ground at y=40. */
export function house() {
  const fill = poly([[-40, 3], [0, -30], [40, 3]]) + rect(-31, 2, 62, 38) + rect(-34, 37, 68, 4);
  let holes = rect(-6, 18, 12, 22) + rect(-24, 11, 11, 11) + rect(13, 11, 11, 11);
  for (const y of [8, 26, 32]) holes += rect(-31, y, 62, 1.5);
  holes += along(-32, -1, -4, -24, 6, 1.2) + along(4, -24, 32, -1, 6, 1.2);
  holes += circ(0, -11, 5);
  const dots = circ(0, -11, 2) + rect(-19, 11, 1.4, 11) + rect(-24, 15.8, 11, 1.4) + rect(17.8, 11, 1.4, 11) + rect(13, 15.8, 11, 1.4);
  return { fill, holes, dots };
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

/**
 * Mountains printed the modrotlač way: a lighter dip for the range, dotted
 * contour lines for shading and snow caps on the high peaks. peaks alternate
 * top, valley, top… Returns three paths: range, contours (stroke), snow.
 */
export function mountains(width, y0, peaks, bottom) {
  const range = ridge(width, y0, peaks, bottom);
  const pts = [[0, y0], ...peaks, [width, y0]];
  const line = (dy) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(Math.min(bottom - 4, y + dy))}`).join('L');
  const contours = line(14) + line(28);
  let snow = '';
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [lx, ly] = pts[i - 1];
    const [rx, ry] = pts[i + 1];
    if (!(ly > y && ry > y) || Math.min(ly, ry) - y < 30) continue;
    const t = (dy, [nx, ny]) => [x + ((nx - x) * dy) / (ny - y), y + dy];
    snow += poly([[x, y], t(13, [rx, ry]), [x + (t(13, [rx, ry])[0] - x) * 0.4, y + 9], [x, y + 15], [x - (x - t(13, [lx, ly])[0]) * 0.4, y + 9], t(13, [lx, ly])]);
  }
  return { range, contours, snow };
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
export function stamp({ fill, holes, dots, t }, { ink = INK.resist, cloth = INK.indigo, x = 0, y = 0, s = 1, rotate = 0, cls, edge = 0 } = {}) {
  const outer = svgEl('g', { transform: `translate(${f(x)} ${f(y)}) rotate(${rotate}) scale(${s})` });
  const g = t ? svgEl('g', { transform: `translate(${t.x} ${t.y}) scale(${t.s})` }) : outer;
  if (t) {
    outer.appendChild(g);
    edge /= t.s;
  }
  if (cls) outer.setAttribute('class', cls);
  // a cut line in the cloth colour keeps overlapping stamps apart
  if (edge) g.appendChild(svgEl('path', { d: fill, fill: cloth, stroke: cloth, 'stroke-width': edge, 'stroke-linejoin': 'round' }));
  g.appendChild(svgEl('path', { d: fill, fill: ink }));
  if (holes) g.appendChild(svgEl('path', { d: holes, fill: cloth }));
  if (dots) g.appendChild(svgEl('path', { d: dots, fill: ink }));
  return outer;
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
  `<g transform='translate(${x} ${y}) scale(${s})${m.t ? ` translate(${m.t.x} ${m.t.y}) scale(${m.t.s})` : ''}' opacity='${op}'>${p(m.fill, ink)}${m.holes ? p(m.holes, cloth) : ''}${m.dots ? p(m.dots, ink) : ''}</g>`;

/** Repeating backgrounds, generated from the same stamps and set as CSS variables. */
export function installPatterns(root = document.documentElement) {
  const fl = flower(20);
  const set = (k, v) => root.style.setProperty(k, v);
  // polka dots (hrášok) in two sizes, offset grid
  set('--pat-dots', enc(tile(28, 28, `<circle cx='7' cy='7' r='2.6' fill='${INK.resist}'/><circle cx='21' cy='21' r='2.6' fill='${INK.resist}'/>`)));
  set('--pat-dots-ink', enc(tile(10, 10, `<circle cx='5' cy='5' r='2.4' fill='${INK.indigo}'/>`)));
  // flowers with dots between
  set(
    '--pat-flowers',
    enc(tile(84, 84, at(fl, 21, 21, 0.75, INK.indigo) + at(fl, 63, 63, 0.75, INK.indigo) + `<circle cx='63' cy='21' r='3' fill='${INK.resist}'/><circle cx='21' cy='63' r='3' fill='${INK.resist}'/>`)),
  );
  // little kites with dots for the Šarkan swatch
  const kt = kite(10);
  set('--pat-kite', enc(tile(72, 72, at(kt, 18, 20, 1, INK.indigo) + at(kt, 54, 56, 1, INK.indigo) + `<circle cx='54' cy='16' r='2.4' fill='${INK.resist}'/><circle cx='18' cy='52' r='2.4' fill='${INK.resist}'/>`)));
  // teeth + dots for the Jaskyňa swatch
  set('--pat-cave', enc(tile(40, 48, p(teeth(40, 20, 0), INK.resist) + `<circle cx='10' cy='32' r='2.4' fill='${INK.resist}'/><circle cx='30' cy='40' r='1.6' fill='${INK.resist}'/>`)));
  // rails and sleepers for the Vlak swatch
  set('--pat-rails', enc(tile(36, 36, p(rect(0, 12, 36, 3) + rect(0, 22, 36, 3) + rect(6, 8, 5, 21) + rect(24, 8, 5, 21), INK.resist))));
  // border strips
  set('--strip-flowers', enc(tile(48, 20, at(flower(20), 12, 10, 0.42, INK.indigo) + `<circle cx='30' cy='10' r='2.2' fill='${INK.resist}'/><circle cx='39' cy='10' r='2.2' fill='${INK.resist}'/>`)));
  set('--strip-teeth', enc(tile(16, 10, p(teeth(16, 8, 0), INK.resist))));
  set('--strip-teeth-ink', enc(tile(16, 10, p(teeth(16, 8, 0), INK.indigo))));
}
