// Scenes, printed in modrotlač. Each one shows what your score means:
//   Stádo   – your sheep runs to the flock; closer = more common answer.
//   Jaskyňa – your lantern sinks into the dye vat of the cave; deeper and darker = rarer answer.
//   Vlak    – your train stops on the timeline; distance to the station = years of delay.
import { INK, svgEl as svg, stamp, inkFilter, flower, rosette, sun, sparkle, tulip, sprig, echo, sheep, wolf, loco, wagon, house, mountains, teeth, scallops, circ, rect } from './motifs.js';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));

/**
 * Scenes fill the whole screen at any size, like a bolt of cloth: the picture is
 * 800 units tall and as wide as the screen needs (never under 400). The story
 * (flock, cave shaft, station) stays in a 400-wide band in the middle; the print
 * around it (sky, Tatras, meadow, rails) simply repeats further out.
 */
const BAR = 0;
export function sceneSize() {
  const vw = window.innerWidth || 400;
  const vh = Math.max(320, (window.innerHeight || 800) - BAR);
  const W = Math.max(400, Math.ceil((800 * vw) / vh));
  return { W, ox: Math.round((W - 400) / 2) };
}
function root(cloth = INK.indigo, W = 400) {
  const s = svg('svg', { viewBox: `0 0 ${W} 800`, preserveAspectRatio: 'xMidYMin slice', 'aria-hidden': 'true' });
  s.appendChild(svg('defs', {}, [inkFilter('ink', 2), inkFilter('ink2', 9)]));
  s.appendChild(svg('rect', { width: W, height: 800, fill: cloth }));
  return s;
}
/** The same mountain range, repeated every 400 units across the full width. */
function peaksAcross(base, W, ox) {
  const out = [];
  for (let k = Math.floor(-ox / 400) - 1; k * 400 + ox < W + 400; k++) for (const [x, y] of base) {
    const px = x + ox + k * 400;
    if (px > -60 && px < W + 60) out.push([px, y]);
  }
  return out;
}

/** Tween with a slightly stepped ease, so motion feels like a hand-cranked print run. */
function tween(from, to, ms, onStep) {
  return new Promise((resolve) => {
    if (reduced() || ms <= 0) {
      onStep(to, 1);
      return resolve();
    }
    const t0 = performance.now();
    const frame = (now) => {
      const p = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      onStep(from + (to - from) * e, p);
      if (p < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

function seeded(n) {
  let s = n;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const text = (attrs, content) => {
  const t = svg('text', { 'font-family': 'Young Serif, Georgia, serif', fill: INK.resist, ...attrs });
  t.textContent = content;
  return t;
};

// ---------------------------------------------------------------- shared print pieces
/** A mountain range with dotted contour shading and snow caps. */
function range(g, W, ox, base, y0, bottom, fill, shade = true) {
  const m = mountains(W, y0, peaksAcross(base, W, ox), bottom);
  g.appendChild(svg('path', { d: m.range, fill }));
  if (shade) g.appendChild(svg('path', { d: m.contours, fill: 'none', stroke: INK.resist, 'stroke-width': 2.4, 'stroke-dasharray': '0.1 7', 'stroke-linecap': 'round', opacity: 0.45 }));
  g.appendChild(svg('path', { d: m.snow, fill: INK.resist }));
}
/** A hill edge: scallops, a bead under each one and a dotted seam below — a printed border. */
function hillEdge(g, W, y, r, fill, seam = true) {
  g.appendChild(svg('path', { d: scallops(W, y, r), fill }));
  let beads = '';
  for (let x = -r; x < W + r; x += r * 1.6) beads += circ(x, y - r * 0.35, r * 0.13);
  g.appendChild(svg('path', { d: beads, fill: INK.resist, opacity: 0.8 }));
  if (seam) g.appendChild(svg('path', { d: `M0 ${y + r * 0.9}H${W}`, stroke: INK.resist, 'stroke-width': 2.4, 'stroke-dasharray': '0.1 8', 'stroke-linecap': 'round', opacity: 0.55 }));
}
/** A night or day sky: a few sparkles and a dusting of dots. */
function skyPrint(g, W, y0, y1, seed, { sparkles = 5, dots = 12 } = {}) {
  const r = seeded(seed);
  const k = W / 400;
  let d = '';
  for (let i = 0; i < Math.round(dots * k); i++) d += circ(r() * W, y0 + r() * (y1 - y0), 1.2 + r() * 1.2);
  g.appendChild(svg('path', { d, fill: INK.resist, opacity: 0.6 }));
  for (let i = 0; i < Math.round(sparkles * k); i++) {
    const st = stamp(sparkle(3 + r() * 4), { x: r() * W, y: y0 + r() * (y1 - y0) });
    st.setAttribute('class', 'twinkle');
    st.setAttribute('style', `animation-delay:${(r() * 2).toFixed(2)}s`);
    g.appendChild(st);
  }
}
/**
 * The meadow printed like the border rows of a cloth: bands separated by beaded
 * seams, one motif per band, growing larger toward the front. Quieter outside the
 * story band, so wide screens get more cloth, not more noise.
 */
function meadow(g, W, ox, y0, y1, cloth, { avoid = () => false, band = 120 } = {}) {
  const kinds = [(k) => sprig(7 * k), (k) => tulip(7.5 * k), (k) => flower(8 * k)];
  for (let b = 0, y = y0; y < y1; b++, y += band * (1 + b * 0.12)) {
    const h = band * (1 + b * 0.12);
    const k = 0.9 + b * 0.22;
    let seam = '';
    for (let x = ((ox % 24) + 24) % 24; x < W; x += 24) seam += circ(x, y, 1.6);
    g.appendChild(svg('path', { d: seam, fill: INK.resist, opacity: 0.5 }));
    const step = 58 * k;
    const row = y + h * 0.62;
    for (let x = ((ox % step) + step) % step + (b % 2) * step * 0.5; x < W + step; x += step) {
      if (avoid(x, row)) continue;
      const st = stamp(kinds[b % 3](k), { x, y: row + (b % 3 === 2 ? -6 * k : 0), cloth });
      const dim = Math.abs(x - (ox + 200)) > 240;
      if (dim) st.setAttribute('opacity', 0.45);
      g.appendChild(st);
      g.appendChild(svg('path', { d: circ(x + step / 2, row - 6 * k, 1.8 * k), fill: INK.resist, opacity: dim ? 0.3 : 0.6 }));
    }
  }
}

// ---------------------------------------------------------------- STÁDO
// A pen of a hundred sheep. Each stands for one in a hundred players; the ones
// who said what you said light up. One idea, nothing running around.
const PEN = { x: 40, y: 122, w: 320, h: 190, cols: 10, rows: 10 };
export function stadoScene() {
  const { W, ox } = sceneSize();
  const s = root(INK.indigo, W);
  const cw = PEN.w / PEN.cols;
  const ch = PEN.h / PEN.rows;
  const x0 = ox + PEN.x;
  // the pen: a stitched fence with posts at the corners
  const fence = svg('g', { filter: 'url(#ink)' });
  fence.appendChild(svg('rect', { x: x0 - 12, y: PEN.y - 12, width: PEN.w + 24, height: PEN.h + 20, fill: INK.deep }));
  fence.appendChild(svg('rect', { x: x0 - 6, y: PEN.y - 6, width: PEN.w + 12, height: PEN.h + 8, fill: 'none', stroke: INK.resist, 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: 0.55 }));
  for (const [px, py] of [[x0 - 12, PEN.y - 12], [x0 + PEN.w + 6, PEN.y - 12], [x0 - 12, PEN.y + PEN.h + 2], [x0 + PEN.w + 6, PEN.y + PEN.h + 2]]) fence.appendChild(svg('path', { d: rect(px, py, 6, 6), fill: INK.resist }));
  s.appendChild(fence);
  // the flock, faint until it answers
  const flock = [];
  const g = svg('g');
  for (let i = 0; i < PEN.cols * PEN.rows; i++) {
    const c = i % PEN.cols;
    const r = Math.floor(i / PEN.cols);
    const st = stamp(sheep(), { x: x0 + c * cw + cw / 2, y: PEN.y + r * ch + ch / 2 - 2, s: 0.31, cloth: INK.deep });
    st.setAttribute('opacity', 0.2);
    g.appendChild(st);
    flock.push(st);
  }
  s.appendChild(g);
  // a sewn-on tag with the share, shown once it is known
  const tag = svg('g', { opacity: 0 });
  const tagBg = svg('path', { fill: INK.resist });
  const tagText = text({ x: ox + 200, y: PEN.y - 26, 'text-anchor': 'middle', 'font-size': 22, fill: INK.indigo }, '');
  tag.appendChild(tagBg);
  tag.appendChild(tagText);
  s.appendChild(tag);
  const showTag = (label) => {
    tagText.textContent = label;
    const w = Math.max(120, label.length * 11.5 + 28);
    tagBg.setAttribute('d', rect(ox + 200 - w / 2, PEN.y - 50, w, 32));
    tag.setAttribute('opacity', 1);
  };

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        // the wolf stands in the empty pen
        const wolfAt = svg('g', { transform: `translate(${ox + 200} ${PEN.y + PEN.h / 2})` });
        wolfAt.appendChild(svg('g', { class: 'wolf-in' }, [stamp(wolf(), { s: 1.3, cloth: INK.deep, edge: 10 })]));
        s.appendChild(svg('g', { filter: 'url(#ink)' }, [wolfAt]));
        showTag('Vlk, nie ovca');
        return wait(700);
      }
      const n = Math.max(1, Math.min(100, Math.round(res.pct)));
      const ms = Math.min(1600, 300 + n * 24);
      await tween(0, n, ms, (v) => {
        for (let i = 0; i < Math.round(v); i++) flock[i].setAttribute('opacity', 1);
      });
      flock.slice(0, n).forEach((f) => f.setAttribute('opacity', 1));
      showTag(`${String(res.pct).replace('.', ',')} % stáda`);
    },
  };
}

// ---------------------------------------------------------------- JASKYŇA
// The cave is a dye vat: every chamber is one more dip, one shade darker.
const CAVE_TOP = 150;
const CAVE_DEPTH = 252;
const caveY = (score) => CAVE_TOP + (Math.max(0, Math.min(100, score)) / 100) * CAVE_DEPTH;
const CAVE_LAYERS = [
  [0, INK.wash, 'Pri vchode'],
  [25, INK.indigo, 'Kvapľová sieň'],
  [45, INK.deep, 'Podzemná rieka'],
  [65, INK.night, 'Ľadový dóm'],
  [85, INK.abyss, 'Dračia sieň'],
];

export function jaskynaScene() {
  const { W, ox } = sceneSize();
  const cx = ox + 200;
  const s = root(INK.abyss, W);
  const defs = s.querySelector('defs');
  const mask = svg('mask', { id: 'light' });
  mask.appendChild(svg('rect', { width: W, height: 800, fill: '#fff' }));
  const glow = svg('circle', { cx, cy: CAVE_TOP, r: 88, fill: '#000' });
  mask.appendChild(glow);
  defs.appendChild(mask);

  const print = svg('g', { filter: 'url(#ink)' });
  s.appendChild(print);
  // surface: a strip of meadow above the entrance
  print.appendChild(svg('rect', { width: W, height: CAVE_TOP + 4, fill: INK.indigo }));
  skyPrint(print, W, 70, 110, 5, { sparkles: 2, dots: 6 });
  for (let x = ((ox % 30) + 30) % 30; x < W; x += 30) {
    if (Math.abs(x - cx) < 26) continue;
    const k = Math.round((x - ox) / 30);
    print.appendChild(stamp(k % 3 ? sprig(7) : tulip(8), { x, y: CAVE_TOP - 4, cloth: INK.indigo }));
  }
  // chambers: each one a dip darker
  CAVE_LAYERS.forEach(([from, color], i) => {
    const y0 = caveY(from);
    const y1 = i + 1 < CAVE_LAYERS.length ? caveY(CAVE_LAYERS[i + 1][0]) : 800;
    print.appendChild(svg('rect', { x: 0, y: y0, width: W, height: y1 - y0, fill: color }));
    const above = i === 0 ? INK.indigo : CAVE_LAYERS[i - 1][1];
    // a regular border of stalactites, a drop of resist under each tip
    const size = 26 - i * 2;
    let drops = '';
    for (let x = size / 2; x < W; x += size) drops += circ(x, y0 + size * 0.9 + 6, 1.8);
    print.appendChild(svg('path', { d: teeth(W, size, y0 - 1), fill: above }));
    print.appendChild(svg('path', { d: drops, fill: INK.resist, opacity: 0.55 }));
  });
  // underground river: a printed wave line
  for (const [dy, op] of [[0, 0.6]]) {
    const ry = caveY(55) + dy;
    let wave = `M0 ${ry}`;
    for (let x = 0; x <= W; x += 20) wave += ` Q${x + 10} ${ry + (x % 40 ? 6 : -6)} ${x + 20} ${ry}`;
    print.appendChild(svg('path', { d: wave, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '10 6', opacity: op }));
  }
  // drips
  for (let i = 0; i < 5; i++) print.appendChild(svg('path', { d: circ(ox + 70 + i * 64, caveY(28 + i * 12) + 18, 2.4), fill: INK.resist, class: 'drip', style: `animation-delay:${i * 0.6}s` }));

  // the treasure: a rare bloom at the very bottom
  const treasure = stamp(rosette(28), { x: cx, y: caveY(100) + 34, cloth: INK.abyss });
  const bloom = svg('g', { opacity: 0.18 }, [treasure]);
  s.appendChild(bloom);

  // darkness with a hole of light around the lantern; a dotted ring marks the edge of the light
  s.appendChild(svg('rect', { width: W, height: 800, fill: '#030616', opacity: 0.62, mask: 'url(#light)' }));
  const halo = svg('circle', { cx, cy: CAVE_TOP, r: 88, fill: 'none', stroke: INK.resist, 'stroke-width': 2.5, 'stroke-dasharray': '1 9', 'stroke-linecap': 'round', opacity: 0.7 });
  s.appendChild(halo);

  // depth gauge
  const gx = ox + 38;
  const gauge = svg('g', { 'font-family': 'Atkinson, sans-serif', 'font-size': 11, 'font-weight': 700, fill: INK.resist });
  CAVE_LAYERS.forEach(([from, , name]) => {
    const y = caveY(from);
    gauge.appendChild(svg('path', { d: rect(gx - 14, y + 13, 10, 2.5), fill: INK.resist, opacity: 0.7 }));
    const t = svg('text', { x: gx, y: y + 18, opacity: 0.85 });
    t.textContent = `${from * 5} m · ${name}`;
    gauge.appendChild(t);
  });
  s.appendChild(gauge);

  // rope + lantern
  const rope = svg('line', { x1: cx, y1: 72, x2: cx, y2: CAVE_TOP, stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '3 5' });
  const lantern = svg('g', { transform: `translate(${cx} ${CAVE_TOP})` });
  lantern.appendChild(svg('g', { filter: 'url(#ink2)' }, [stamp(sun(19), { cloth: INK.indigo })]));
  const meters = text({ x: 28, y: 8, 'font-size': 26 }, '0 m');
  lantern.appendChild(meters);
  s.appendChild(rope);
  s.appendChild(lantern);

  const place = (y) => {
    lantern.setAttribute('transform', `translate(${cx} ${y})`);
    rope.setAttribute('y2', y - 18);
    glow.setAttribute('cy', y);
    halo.setAttribute('cy', y);
  };

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        // cave-in: stones fall and the lantern goes out
        const stones = svg('g', { filter: 'url(#ink)' });
        s.appendChild(stones);
        const rocks = [0, 1, 2, 3, 4, 5].map((i) => svg('path', { d: `M${cx - 30 + i * 12} 0 l8 14 l-16 0z`, fill: INK.resist }));
        rocks.forEach((k) => stones.appendChild(k));
        await tween(0, CAVE_TOP + 6, 600, (y, p) => {
          rocks.forEach((k, i) => k.setAttribute('transform', `translate(0 ${y - (i % 3) * 14})`));
          place(CAVE_TOP + Math.sin(p * 30) * 3);
        });
        glow.setAttribute('r', 30);
        halo.setAttribute('r', 30);
        meters.textContent = 'závál';
        return wait(400);
      }
      const y = caveY(res.score);
      await tween(CAVE_TOP, y, 1800 + res.score * 12, (v) => {
        place(v);
        meters.textContent = `${Math.round(((v - CAVE_TOP) / CAVE_DEPTH) * 500)} m`;
      });
      meters.textContent = `${res.meters} m`;
      if (res.foundTreasure) {
        bloom.setAttribute('opacity', 1);
        treasure.firstChild.setAttribute('class', 'bloom');
        await tween(88, 260, 600, (rr) => {
          glow.setAttribute('r', rr);
          halo.setAttribute('r', rr);
        });
      }
    },
  };
}

// ---------------------------------------------------------------- VLAK
const TRACK_Y = 252;
const VLAK_PEAKS = [[46, 172], [86, 196], [146, 134], [196, 186], [240, 152], [290, 196], [340, 160], [380, 190]];

export function vlakScene(target) {
  const { W, ox } = sceneSize();
  const s = root(INK.deep, W);
  const print = svg('g', { filter: 'url(#ink)' });
  s.appendChild(print);
  const r = seeded(11);
  // night sky and a printed moon with a beaded halo
  skyPrint(print, W, 60, 150, 11, { sparkles: 7, dots: 16 });
  print.appendChild(svg('circle', { cx: ox + 66, cy: 96, r: 36, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '0.1 9', 'stroke-linecap': 'round', opacity: 0.6 }));
  print.appendChild(svg('path', { d: circ(ox + 64, 96, 22), fill: INK.resist }));
  print.appendChild(svg('path', { d: circ(ox + 76, 89, 19), fill: INK.deep }));
  // Tatras
  range(print, W, ox + 200, VLAK_PEAKS.map(([x, y]) => [x, y - 40]), 206, 290, INK.wash, false);
  range(print, W, ox, VLAK_PEAKS, 216, 290, INK.dusk);
  // telegraph line along the track
  const poles = [];
  for (let x = ((ox % 120) + 120) % 120 + 20; x < W; x += 120) if (Math.abs(x - (ox + 262)) > 56) poles.push(x);
  let wires = '';
  poles.forEach((x, i) => {
    print.appendChild(svg('path', { d: rect(x - 1.6, TRACK_Y - 60, 3.2, 62) + rect(x - 10, TRACK_Y - 58, 20, 3), fill: INK.resist }));
    if (i + 1 < poles.length && poles[i + 1] - x < 200) wires += `M${x - 8} ${TRACK_Y - 56}Q${(x + poles[i + 1]) / 2} ${TRACK_Y - 44} ${poles[i + 1] - 8} ${TRACK_Y - 56}M${x + 8} ${TRACK_Y - 56}Q${(x + poles[i + 1]) / 2} ${TRACK_Y - 44} ${poles[i + 1] + 8} ${TRACK_Y - 56}`;
  });
  print.appendChild(svg('path', { d: wires, fill: 'none', stroke: INK.resist, 'stroke-width': 1.6, 'stroke-dasharray': '0.1 5', 'stroke-linecap': 'round', opacity: 0.8 }));
  // the embankment, with a printed border and a loose meadow below
  print.appendChild(svg('rect', { x: 0, y: TRACK_Y + 16, width: W, height: 520, fill: INK.indigo }));
  hillEdge(print, W, TRACK_Y + 18, 10, INK.indigo, false);
  meadow(print, W, ox, TRACK_Y + 104, 800, INK.indigo);
  // track
  for (let x = -10; x < W + 10; x += 18) print.appendChild(svg('path', { d: rect(x, TRACK_Y + 4, 7, 14), fill: INK.resist, opacity: 0.85 }));
  print.appendChild(svg('path', { d: rect(0, TRACK_Y + 6, W, 3) + rect(0, TRACK_Y + 13, W, 3), fill: INK.resist }));

  // station with the target year
  const stationFront = ox + 262;
  const st = svg('g', { transform: `translate(${stationFront} ${TRACK_Y - 40})` });
  st.appendChild(stamp(house(), { cloth: INK.deep }));
  st.appendChild(svg('path', { d: rect(-1.5, -64, 3, 40), fill: INK.resist }));
  st.appendChild(svg('path', { d: rect(-40, -96, 80, 34), fill: INK.resist }));
  st.appendChild(svg('path', { d: rect(-35, -91, 70, 24), fill: 'none', stroke: INK.deep, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
  st.appendChild(text({ x: 0, y: -71, 'text-anchor': 'middle', 'font-size': 21, fill: INK.deep }, target ?? '????'));
  s.appendChild(svg('g', { filter: 'url(#ink2)' }, [st]));

  const ticks = svg('g', { 'font-family': 'Atkinson, sans-serif', 'font-size': 12, 'font-weight': 700, fill: INK.resist });
  s.appendChild(ticks);

  // train (front of the locomotive is at x=0)
  const start = -240;
  const train = svg('g', { transform: `translate(${start} ${TRACK_Y - 34})` });
  train.appendChild(stamp(wagon(-226), { cloth: INK.deep }));
  train.appendChild(stamp(wagon(-158), { cloth: INK.deep }));
  train.appendChild(stamp(loco(), { cloth: INK.deep }));
  s.appendChild(svg('g', { filter: 'url(#ink2)' }, [train]));
  const drive = (to, ms) => tween(start, to, ms + Math.min(1400, (ox / 400) * 500), (x) => train.setAttribute('transform', `translate(${x} ${TRACK_Y - 34})`));

  const gap = svg('g', { opacity: 0 });
  const gapLine = svg('line', { y1: TRACK_Y + 58, y2: TRACK_Y + 58, stroke: INK.resist, 'stroke-width': 4, 'stroke-dasharray': '2 6', 'stroke-linecap': 'round' });
  const gapText = text({ y: TRACK_Y + 82, 'text-anchor': 'middle', 'font-size': 21 }, '');
  gap.appendChild(gapLine);
  gap.appendChild(gapText);
  s.appendChild(gap);

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        await drive(ox - 30, 900);
        gapText.textContent = 'Spoj zrušený';
        gapText.setAttribute('x', ox + 200);
        gap.setAttribute('opacity', 1);
        return wait(300);
      }
      const span = Math.max(8, Math.abs(res.year - res.target) * 1.25, 12);
      const pxPerYear = 200 / span;
      const xOf = (year) => Math.max(ox + 14, Math.min(ox + 390, stationFront + (year - res.target) * pxPerYear));
      const step = span > 120 ? 50 : span > 50 ? 20 : span > 20 ? 10 : 5;
      for (let y = Math.ceil((res.target - span * 1.4) / step) * step; y <= res.target + span * 0.6; y += step) {
        const x = xOf(y);
        if (x <= ox + 14 || x >= ox + 390) continue;
        ticks.appendChild(svg('path', { d: rect(x - 1, TRACK_Y + 24, 2, 8), fill: INK.resist, opacity: 0.7 }));
        const t = svg('text', { x, y: TRACK_Y + 46, 'text-anchor': 'middle', opacity: 0.75 });
        t.textContent = y;
        ticks.appendChild(t);
      }
      const stop = xOf(res.year);
      await drive(stop, 2000);
      const a = Math.min(stop, stationFront);
      const b = Math.max(stop, stationFront);
      gapLine.setAttribute('x1', a);
      gapLine.setAttribute('x2', b);
      gapText.setAttribute('x', Math.max(ox + 70, Math.min(ox + 330, (a + b) / 2)));
      gapText.textContent = res.delay === 0 ? 'Načas!' : `${res.year}`;
      gap.setAttribute('opacity', 1);
    },
  };
}

// ---------------------------------------------------------------- HOME
const STADO_PEAKS = [[40, 170], [78, 192], [128, 136], [170, 186], [214, 150], [262, 194], [318, 160], [366, 188]];
/**
 * The valley under the home title: Tatras, the salaš with its flock and the
 * train on its rails, printed edge to edge. Only the band from y 120 to 360 is
 * shown; it gets wider (never stretched) as the screen does.
 */
export function homeScene(height = 170) {
  const vw = window.innerWidth || 400;
  const W = Math.max(400, Math.ceil((240 * vw) / height));
  const ox = Math.round((W - 400) / 2);
  const s = svg('svg', { viewBox: `0 120 ${W} 240`, preserveAspectRatio: 'xMidYMax slice', 'aria-hidden': 'true' });
  s.appendChild(svg('defs', {}, [inkFilter('inkh', 5)]));
  const print = svg('g', { filter: 'url(#inkh)' });
  s.appendChild(print);
  skyPrint(print, W, 128, 196, 21, { sparkles: 2, dots: 10 });
  const side = Math.min(ox, 420);
  const sx = W / 2 + 120 + side * 0.7;
  print.appendChild(svg('circle', { cx: sx, cy: 168, r: 30, fill: 'none', stroke: INK.resist, 'stroke-width': 2.6, 'stroke-dasharray': '0.1 8', 'stroke-linecap': 'round', opacity: 0.7 }));
  print.appendChild(stamp(sun(20), { x: sx, y: 168, cloth: INK.indigo }));
  range(print, W, ox + 200, STADO_PEAKS.map(([x, y]) => [x, y + 26]), 252, 290, INK.wash, false);
  range(print, W, ox, STADO_PEAKS.map(([x, y]) => [x, y + 64]), 262, 290, INK.dusk);
  print.appendChild(svg('rect', { x: 0, y: 284, width: W, height: 100, fill: INK.deep }));
  hillEdge(print, W, 284, 14, INK.deep, false);
  // rails along the valley and a little train
  for (let x = -10; x < W + 10; x += 16) print.appendChild(svg('path', { d: rect(x, 318, 6, 10), fill: INK.resist, opacity: 0.7 }));
  print.appendChild(svg('path', { d: rect(0, 320, W, 2.5) + rect(0, 325, W, 2.5), fill: INK.resist }));
  const tx = W / 2 - 40 - side * 0.6;
  for (const m of [loco(), wagon(-158)]) print.appendChild(stamp(m, { x: tx, y: 291, s: 0.62, cloth: INK.deep }));
  // salaš and a small flock on the hill
  const hx = W / 2 + 80 + side * 0.55;
  print.appendChild(stamp(house(), { x: hx + 74, y: 276, s: 0.5, cloth: INK.deep }));
  [[0, 0], [26, 5], [-22, 7], [6, 12]].forEach(([dx, dy], i) => print.appendChild(stamp(sheep(), { x: hx + dx, y: 288 + dy, s: 0.4 + (i % 2) * 0.05, cloth: INK.deep, edge: 3 })));
  // a row of tulips and sprigs in front
  for (let x = 14; x < W; x += 34) {
    const k = Math.round(x / 34);
    print.appendChild(stamp(k % 2 ? sprig(6) : tulip(6.5), { x, y: 358 - (k % 3) * 3, cloth: INK.deep }));
  }
  return s;
}

// ---------------------------------------------------------------- swatch medallions
export function cardArt(mode) {
  const cloth = mode === 'jaskyna' ? INK.night : INK.deep;
  const s = svg('svg', { viewBox: '0 0 150 130', class: 'art', 'aria-hidden': 'true' });
  s.appendChild(svg('defs', {}, [inkFilter(`ink-${mode}`, 4)]));
  const g = svg('g', { filter: `url(#ink-${mode})` });
  s.appendChild(g);
  g.appendChild(svg('path', { d: circ(75, 65, 58), fill: cloth }));
  g.appendChild(svg('circle', { cx: 75, cy: 65, r: 52, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '1 7', 'stroke-linecap': 'round' }));
  if (mode === 'stado') {
    g.appendChild(stamp(sheep(), { x: 76, y: 60, s: 1.15, cloth }));
  } else if (mode === 'jaskyna') {
    g.appendChild(svg('line', { x1: 75, y1: 8, x2: 75, y2: 50, stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '3 5' }));
    g.appendChild(stamp(sun(24), { x: 75, y: 74, cloth }));
  } else {
    g.appendChild(stamp(loco(), { x: 118, y: 44, s: 0.98, cloth }));
    g.appendChild(svg('path', { d: rect(22, 89, 106, 3), fill: INK.resist }));
  }
  return s;
}

// ---------------------------------------------------------------- UI icons
const ICONS = {
  stado: () => ({ m: sheep(), vb: '-39 -30 74 58' }),
  jaskyna: () => ({ m: sun(20), vb: '-21 -21 42 42' }),
  vlak: () => ({ m: loco(), vb: '-89 -44 92 92' }),
  echo: () => ({ m: echo(20), vb: '-20 -20 40 40' }),
  flower: () => ({ m: flower(20), vb: '-21 -21 42 42' }),
  podium: () => ({ m: { fill: rect(-18, -4, 12, 18) + rect(-6, -14, 12, 28) + rect(6, 2, 12, 12), holes: '' }, vb: '-20 -18 40 36' }),
  person: () => ({ m: { fill: circ(0, -7, 7) + 'M-13 16Q-13 2 0 2Q13 2 13 16Z', holes: '' }, vb: '-16 -17 32 34' }),
  flame: () => ({ m: { fill: 'M0 -16C6 -8 12 -2 12 6A12 12 0 0 1 -12 6C-12 -2 -6 0 -4 -8C-2 -4 0 -2 0 -16Z', holes: circ(0, 8, 4) }, vb: '-14 -17 28 36' }),
  eye: () => ({ m: { fill: 'M-14 0Q0 -14 14 0Q0 14 -14 0Z', holes: circ(0, 0, 4.5) }, vb: '-15 -10 30 20' }),
  close: () => ({ m: { fill: 'M-10 -7L-7 -10L0 -3L7 -10L10 -7L3 0L10 7L7 10L0 3L-7 10L-10 7L-3 0Z', holes: '' }, vb: '-11 -11 22 22' }),
  arrow: () => ({ m: { fill: 'M-12 -3H4V-10L14 0L4 10V3H-12Z', holes: '' }, vb: '-14 -12 30 24' }),
  back: () => ({ m: { fill: 'M12 -3H-4V-10L-14 0L-4 10V3H12Z', holes: '' }, vb: '-16 -12 30 24' }),
  group: () => ({ m: { fill: circ(-7, -7, 6) + 'M-18 14Q-18 1 -7 1Q4 1 4 14Z' + circ(9, -5, 5) + 'M6 14Q6 4 9 3Q19 3 19 14Z', holes: '' }, vb: '-20 -15 40 30' }),
};

/** Small stamped icon. ink/cloth default to currentColor and the indigo cloth. */
export function icon(name, { ink = 'currentColor', cloth = INK.indigo, label } = {}) {
  const { m, vb } = ICONS[name]();
  const el = svg('svg', { viewBox: vb, 'aria-hidden': label ? 'false' : 'true' });
  if (label) {
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
  }
  const g = m.t ? svg('g', { transform: `translate(${m.t.x} ${m.t.y}) scale(${m.t.s})` }) : el;
  if (m.t) el.appendChild(g);
  g.appendChild(svg('path', { d: m.fill, fill: ink }));
  if (m.holes) g.appendChild(svg('path', { d: m.holes, fill: cloth }));
  if (m.dots) g.appendChild(svg('path', { d: m.dots, fill: ink }));
  return el;
}

// ---------------------------------------------------------------- day print tiles
// One printed square per answered question, the same language as the share picture.
const caveShade = (score) => (score >= 85 ? INK.abyss : score >= 65 ? INK.night : score >= 45 ? INK.deep : score >= 25 ? INK.indigo : INK.wash);

export function tileArt(mode, res) {
  const bg = mode === 'jaskyna' && res?.valid ? caveShade(res.score) : INK.deep;
  const s = svg('svg', { viewBox: '0 0 100 100', class: 'tile-art', 'aria-hidden': 'true' });
  s.appendChild(svg('rect', { width: 100, height: 100, fill: bg }));
  if (!res) {
    s.appendChild(svg('rect', { x: 9, y: 9, width: 82, height: 82, fill: 'none', stroke: INK.resist, 'stroke-width': 2, 'stroke-dasharray': '2 6', opacity: 0.45 }));
    return s;
  }
  const g = svg('g');
  s.appendChild(g);
  if (mode === 'stado') {
    if (!res.valid) g.appendChild(stamp(wolf(), { x: 50, y: 56, s: 0.6, cloth: bg }));
    else {
      // the pen in miniature: a hundred dots, the ones who agreed with you filled
      const n = Math.max(1, Math.round(res.pct ?? res.score));
      let on = '';
      let off = '';
      for (let i = 0; i < 100; i++) {
        const d = circ(14 + (i % 10) * 8, 30 + Math.floor(i / 10) * 6.6, 2.4);
        if (i < n) on += d;
        else off += d;
      }
      g.appendChild(svg('path', { d: off, fill: INK.resist, opacity: 0.22 }));
      g.appendChild(svg('path', { d: on, fill: INK.resist }));
    }
  } else if (mode === 'jaskyna') {
    g.appendChild(svg('path', { d: teeth(100, 12, 0), fill: bg === INK.wash ? INK.indigo : INK.wash }));
    if (!res.valid) {
      for (let i = 0; i < 4; i++) g.appendChild(svg('path', { d: `M${22 + i * 18} ${44 + (i % 2) * 12} l8 13 l-16 0z`, fill: INK.resist }));
    } else {
      const ly = 34 + (res.score / 100) * 34;
      g.appendChild(svg('line', { x1: 50, y1: 10, x2: 50, y2: ly - 13, stroke: INK.resist, 'stroke-width': 2.4, 'stroke-dasharray': '3 4' }));
      g.appendChild(res.foundTreasure ? stamp(flower(20), { x: 50, y: ly, cloth: bg }) : stamp(sun(13), { x: 50, y: ly, cloth: bg }));
    }
  } else {
    g.appendChild(svg('path', { d: rect(0, 84, 100, 3), fill: INK.resist }));
    for (let x = -2; x < 100; x += 12) g.appendChild(svg('path', { d: rect(x, 81, 5, 9), fill: INK.resist, opacity: 0.8 }));
    g.appendChild(svg('path', { d: rect(83, 44, 2.5, 40) + rect(72, 36, 24, 12), fill: INK.resist }));
    if (res.valid) {
      const off = Math.min(52, Math.sqrt(res.delay || 0) * 8);
      g.appendChild(stamp(loco(), { x: 80 - off, y: 64, s: 0.4, cloth: bg }));
    } else g.appendChild(svg('path', { d: 'M-10 -7L-7 -10L0 -3L7 -10L10 -7L3 0L10 7L7 10L0 3L-7 10L-10 7L-3 0Z', fill: INK.resist, transform: 'translate(38 58) scale(1.3)' }));
  }
  // score stamped in the corner
  s.appendChild(svg('rect', { x: 0, y: 0, width: 38, height: 24, fill: INK.resist }));
  s.appendChild(text({ x: 19, y: 18, 'text-anchor': 'middle', 'font-size': 16, fill: INK.indigo }, String(res.score)));
  return s;
}
