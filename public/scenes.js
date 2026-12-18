// Scenes, printed in modrotlač. Each one shows what your score means:
//   Stádo   – your sheep runs to the flock; closer = more common answer.
//   Jaskyňa – your lantern sinks into the dye vat of the cave; deeper and darker = rarer answer.
//   Vlak    – your train stops on the timeline; distance to the station = years of delay.
import { INK, svgEl as svg, stamp, inkFilter, flower, sun, echo, sheep, wolf, loco, wagon, house, teeth, ridge, scallops, circ, rect } from './motifs.js';

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));

/** Wide screens show the scene as a framed panel (400×470), phones as a full-height backdrop. */
export const STAGE_H = 470;
const wide = () => window.matchMedia('(min-width: 900px)').matches;
function root(cloth = INK.indigo) {
  const s = svg('svg', { viewBox: wide() ? `0 0 400 ${STAGE_H}` : '0 0 400 800', preserveAspectRatio: 'xMidYMin slice', 'aria-hidden': 'true' });
  s.appendChild(svg('defs', {}, [inkFilter('ink', 2), inkFilter('ink2', 9)]));
  s.appendChild(svg('rect', { width: 400, height: 800, fill: cloth }));
  return s;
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

// ---------------------------------------------------------------- STÁDO
const SHEEP_Y = 282;
export function stadoScene() {
  const s = root(INK.indigo);
  const print = svg('g', { filter: 'url(#ink)' });
  s.appendChild(print);
  // sky: scattered dots and a sun stamp
  const r = seeded(7);
  for (let i = 0; i < 22; i++) print.appendChild(svg('path', { d: circ(r() * 400, 66 + r() * 100, 1.6 + r() * 1.6), fill: INK.resist, opacity: 0.55 }));
  print.appendChild(stamp(sun(32), { x: 326, y: 102, cloth: INK.indigo }));
  // Tatras, then the meadow
  print.appendChild(svg('path', { d: ridge(400, 212, [[40, 170], [78, 192], [128, 136], [170, 186], [214, 150], [262, 194], [318, 160], [366, 188]], 240), fill: INK.wash }));
  print.appendChild(svg('path', { d: scallops(400, 230, 18), fill: INK.deep }));
  print.appendChild(svg('rect', { x: 0, y: 230, width: 400, height: 600, fill: INK.deep }));
  // printed meadow: little flowers on a grid, broken where the flock stands
  for (let y = 266; y < 800; y += 60) {
    for (let x = (y / 60) % 2 ? 30 : 60; x < 400; x += 60) {
      if (y < 340 && x > 140) continue;
      print.appendChild(stamp(flower(8), { x, y, cloth: INK.deep, ink: INK.resist }));
    }
  }
  // salaš
  print.appendChild(stamp(house(), { x: 54, y: 200, s: 0.8, cloth: INK.deep }));

  // flock
  const center = { x: 286, y: SHEEP_Y - 6 };
  const flock = svg('g');
  const pos = [];
  for (let i = 0; i < 15; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    pos.push({ x: center.x + Math.cos(a) * 70 * d, y: center.y + Math.sin(a) * 30 * d, k: 0.62 + r() * 0.18 });
  }
  pos.sort((a, b) => a.y - b.y);
  for (const p of pos) flock.appendChild(stamp(sheep(), { x: p.x, y: p.y, s: p.k, cloth: INK.deep, edge: 5 }));
  const rings = svg('g', { transform: `translate(${center.x} ${center.y})`, opacity: 0 });
  for (let i = 0; i < 2; i++) rings.appendChild(svg('circle', { r: 50, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '2 7', class: 'ring-out', style: `animation-delay:${i * 0.8}s` }));
  s.appendChild(rings);
  const flockPrint = svg('g', { filter: 'url(#ink2)' }, [flock]);
  s.appendChild(flockPrint);

  // you: a bigger sheep with a flower printed into the wool
  const you = svg('g', { transform: `translate(-70 ${SHEEP_Y})` });
  const youInner = svg('g');
  youInner.appendChild(stamp(sheep(), { s: 1.05, cloth: INK.deep, edge: 5 }));
  youInner.appendChild(stamp({ fill: flower(10).fill, holes: '' }, { x: -4, y: -1, ink: INK.indigo }));
  youInner.appendChild(text({ x: 2, y: -34, 'text-anchor': 'middle', 'font-size': 17 }, 'ty'));
  you.appendChild(youInner);
  s.appendChild(you);
  const label = text({ x: center.x, y: center.y - 60, 'text-anchor': 'middle', 'font-size': 26, opacity: 0 }, '');
  s.appendChild(label);

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        // the wolf cuts you off from the flock
        await tween(-70, 74, 900, (x) => you.setAttribute('transform', `translate(${x} ${SHEEP_Y})`));
        const wolfPos = svg('g', { transform: `translate(178 ${SHEEP_Y - 4})` });
        const w = svg('g', { class: 'wolf-in' }, [stamp(wolf(), { s: 1.15, cloth: INK.deep })]);
        wolfPos.appendChild(w);
        s.appendChild(svg('g', { filter: 'url(#ink)' }, [wolfPos]));
        return wait(700);
      }
      const dist = ((100 - res.score) / 100) * 196;
      const target = center.x - 52 - dist;
      youInner.classList.add('sheep-bob');
      await tween(-70, target, 1600, (x) => you.setAttribute('transform', `translate(${x} ${SHEEP_Y})`));
      youInner.classList.remove('sheep-bob');
      label.textContent = `${String(res.pct).replace('.', ',')} % stáda`;
      label.setAttribute('opacity', 1);
      if (res.score >= 90) rings.setAttribute('opacity', 1);
    },
  };
}

// ---------------------------------------------------------------- JASKYŇA
// The cave is a dye vat: every chamber is one more dip, one shade darker.
const CAVE_TOP = 120;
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
  const s = root(INK.abyss);
  const defs = s.querySelector('defs');
  const mask = svg('mask', { id: 'light' });
  mask.appendChild(svg('rect', { width: 400, height: 800, fill: '#fff' }));
  const glow = svg('circle', { cx: 200, cy: CAVE_TOP, r: 110, fill: '#000' });
  mask.appendChild(glow);
  defs.appendChild(mask);

  const print = svg('g', { filter: 'url(#ink)' });
  s.appendChild(print);
  // surface: a strip of meadow print above the entrance
  print.appendChild(svg('rect', { width: 400, height: CAVE_TOP, fill: INK.indigo }));
  for (let x = 14; x < 400; x += 34) print.appendChild(stamp(flower(7), { x, y: 74 + ((x / 34) % 2) * 18, cloth: INK.indigo }));
  // chambers, each edged with a row of stalactites in the colour above it
  const r = seeded(3);
  CAVE_LAYERS.forEach(([from, color], i) => {
    const y0 = caveY(from);
    const y1 = i + 1 < CAVE_LAYERS.length ? caveY(CAVE_LAYERS[i + 1][0]) : 800;
    print.appendChild(svg('rect', { x: 0, y: y0, width: 400, height: y1 - y0, fill: color }));
    const above = i === 0 ? INK.indigo : CAVE_LAYERS[i - 1][1];
    print.appendChild(svg('path', { d: teeth(400, 20 - i * 2, y0 - 1), fill: above }));
    for (let k = 0; k < 7; k++) print.appendChild(svg('path', { d: circ(30 + r() * 340, y0 + 26 + r() * Math.max(10, y1 - y0 - 40), 1.4 + r() * 1.4), fill: INK.resist, opacity: 0.5 }));
  });
  // underground river: printed wave line
  const ry = caveY(55);
  let wave = `M0 ${ry}`;
  for (let x = 0; x <= 400; x += 20) wave += ` Q${x + 10} ${ry + (x % 40 ? 6 : -6)} ${x + 20} ${ry}`;
  print.appendChild(svg('path', { d: wave, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '10 6', opacity: 0.6 }));
  // drips
  for (let i = 0; i < 5; i++) print.appendChild(svg('path', { d: circ(70 + i * 64, caveY(28 + i * 12) + 18, 2.4), fill: INK.resist, class: 'drip', style: `animation-delay:${i * 0.6}s` }));

  // the treasure: a rare bloom at the very bottom
  const treasure = stamp(flower(26), { x: 200, y: caveY(100) + 30, cloth: INK.abyss });
  const bloom = svg('g', { opacity: 0.18 }, [treasure]);
  s.appendChild(bloom);

  // darkness with a hole of light around the lantern; a dotted ring marks the edge of the light
  s.appendChild(svg('rect', { width: 400, height: 800, fill: '#030616', opacity: 0.62, mask: 'url(#light)' }));
  const halo = svg('circle', { cx: 200, cy: CAVE_TOP, r: 110, fill: 'none', stroke: INK.resist, 'stroke-width': 2.5, 'stroke-dasharray': '1 9', 'stroke-linecap': 'round', opacity: 0.7 });
  s.appendChild(halo);

  // depth gauge
  const gauge = svg('g', { 'font-family': 'Atkinson, sans-serif', 'font-size': 11, 'font-weight': 700, fill: INK.resist });
  CAVE_LAYERS.forEach(([from, , name]) => {
    const y = caveY(from);
    gauge.appendChild(svg('path', { d: rect(24, y + 13, 10, 2.5), fill: INK.resist, opacity: 0.7 }));
    const t = svg('text', { x: 38, y: y + 18, opacity: 0.85 });
    t.textContent = `${from * 5} m · ${name}`;
    gauge.appendChild(t);
  });
  s.appendChild(gauge);

  // rope + lantern
  const rope = svg('line', { x1: 200, y1: 0, x2: 200, y2: CAVE_TOP, stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '3 5' });
  const lantern = svg('g', { transform: `translate(200 ${CAVE_TOP})` });
  lantern.appendChild(svg('g', { filter: 'url(#ink2)' }, [stamp(sun(19), { cloth: INK.indigo })]));
  const meters = text({ x: 28, y: 8, 'font-size': 26 }, '0 m');
  lantern.appendChild(meters);
  s.appendChild(rope);
  s.appendChild(lantern);

  const place = (y) => {
    lantern.setAttribute('transform', `translate(200 ${y})`);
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
        const rocks = [0, 1, 2, 3, 4, 5].map((i) => svg('path', { d: `M${170 + i * 12} 0 l8 14 l-16 0z`, fill: INK.resist }));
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
        await tween(110, 260, 600, (rr) => {
          glow.setAttribute('r', rr);
          halo.setAttribute('r', rr);
        });
      }
    },
  };
}

// ---------------------------------------------------------------- VLAK
const TRACK_Y = 252;
const STATION_X = 262;

export function vlakScene(target) {
  const s = root(INK.deep);
  const print = svg('g', { filter: 'url(#ink)' });
  s.appendChild(print);
  const r = seeded(11);
  // night sky: tiny flower stars and a printed moon
  for (let i = 0; i < 22; i++) {
    const st = stamp(flower(4 + r() * 3), { x: r() * 400, y: 62 + r() * 70, cloth: INK.deep });
    st.setAttribute('class', 'twinkle');
    st.setAttribute('style', `animation-delay:${(r() * 2).toFixed(2)}s`);
    print.appendChild(st);
  }
  print.appendChild(svg('path', { d: circ(64, 96, 22), fill: INK.resist }));
  print.appendChild(svg('path', { d: circ(76, 89, 19), fill: INK.deep }));
  // Tatras
  print.appendChild(svg('path', { d: ridge(400, 216, [[46, 172], [86, 196], [146, 134], [196, 186], [240, 152], [290, 196], [340, 160], [380, 190]], 290), fill: INK.wash }));
  for (const [x, y] of [[146, 134], [240, 152], [340, 160]]) print.appendChild(svg('path', { d: `M${x} ${y} l12 16 l-6 -2 l-6 6 l-6 -6 l-6 2z`, fill: INK.resist }));
  print.appendChild(svg('rect', { x: 0, y: TRACK_Y + 16, width: 400, height: 500, fill: INK.indigo }));
  print.appendChild(svg('path', { d: scallops(400, TRACK_Y + 16, 10), fill: INK.indigo }));
  // track
  for (let x = -10; x < 410; x += 18) print.appendChild(svg('path', { d: rect(x, TRACK_Y + 4, 7, 14), fill: INK.resist, opacity: 0.85 }));
  print.appendChild(svg('path', { d: rect(0, TRACK_Y + 6, 400, 3) + rect(0, TRACK_Y + 13, 400, 3), fill: INK.resist }));

  // station with the target year
  const st = svg('g', { transform: `translate(${STATION_X} ${TRACK_Y - 40})` });
  st.appendChild(stamp(house(), { cloth: INK.deep }));
  st.appendChild(svg('path', { d: rect(-1.5, -64, 3, 40), fill: INK.resist }));
  st.appendChild(svg('path', { d: rect(-40, -96, 80, 34), fill: INK.resist }));
  st.appendChild(svg('path', { d: rect(-35, -91, 70, 24), fill: 'none', stroke: INK.deep, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
  const sign = text({ x: 0, y: -71, 'text-anchor': 'middle', 'font-size': 21, fill: INK.deep }, target ?? '????');
  st.appendChild(sign);
  s.appendChild(svg('g', { filter: 'url(#ink2)' }, [st]));
  const stationFront = STATION_X;

  const ticks = svg('g', { 'font-family': 'Atkinson, sans-serif', 'font-size': 12, 'font-weight': 700, fill: INK.resist });
  s.appendChild(ticks);

  // train (front of the locomotive is at x=0)
  const train = svg('g', { transform: `translate(-220 ${TRACK_Y - 34})` });
  const smoke = svg('g', { transform: 'translate(-51 -20)' });
  for (let i = 0; i < 3; i++) smoke.appendChild(svg('path', { d: circ(0, 0, 6), fill: INK.resist, class: 'smoke', style: `animation-delay:${i * 0.5}s` }));
  train.appendChild(smoke);
  train.appendChild(stamp(wagon(-198), { cloth: INK.deep }));
  train.appendChild(stamp(wagon(-134), { cloth: INK.deep }));
  train.appendChild(stamp(loco(), { cloth: INK.deep }));
  s.appendChild(svg('g', { filter: 'url(#ink2)' }, [train]));

  const gap = svg('g', { opacity: 0 });
  const gapLine = svg('line', { y1: TRACK_Y + 62, y2: TRACK_Y + 62, stroke: INK.resist, 'stroke-width': 4, 'stroke-dasharray': '2 6', 'stroke-linecap': 'round' });
  const gapText = text({ y: TRACK_Y + 92, 'text-anchor': 'middle', 'font-size': 22 }, '');
  gap.appendChild(gapLine);
  gap.appendChild(gapText);
  s.appendChild(gap);

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        await tween(-220, -30, 900, (x) => train.setAttribute('transform', `translate(${x} ${TRACK_Y - 34})`));
        gapText.textContent = 'Spoj zrušený';
        gapText.setAttribute('x', 200);
        gap.setAttribute('opacity', 1);
        return wait(300);
      }
      const span = Math.max(8, Math.abs(res.year - res.target) * 1.25, 12);
      const pxPerYear = 200 / span;
      const xOf = (year) => Math.max(14, Math.min(390, stationFront + (year - res.target) * pxPerYear));
      const step = span > 120 ? 50 : span > 50 ? 20 : span > 20 ? 10 : 5;
      for (let y = Math.ceil((res.target - span * 1.4) / step) * step; y <= res.target + span * 0.6; y += step) {
        const x = xOf(y);
        if (x <= 14 || x >= 390) continue;
        ticks.appendChild(svg('path', { d: rect(x - 1, TRACK_Y + 24, 2, 8), fill: INK.resist, opacity: 0.7 }));
        const t = svg('text', { x, y: TRACK_Y + 46, 'text-anchor': 'middle', opacity: 0.75 });
        t.textContent = y;
        ticks.appendChild(t);
      }
      const stop = xOf(res.year);
      await tween(-220, stop, 2000, (x) => train.setAttribute('transform', `translate(${x} ${TRACK_Y - 34})`));
      const a = Math.min(stop, stationFront);
      const b = Math.max(stop, stationFront);
      gapLine.setAttribute('x1', a);
      gapLine.setAttribute('x2', b);
      gapText.setAttribute('x', Math.max(70, Math.min(330, (a + b) / 2)));
      gapText.textContent = res.delay === 0 ? 'Načas!' : `${res.year}`;
      gap.setAttribute('opacity', 1);
    },
  };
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
    g.appendChild(stamp(sheep(), { x: 92, y: 62, s: 0.72, cloth, edge: 6 }));
    g.appendChild(stamp(sheep(), { x: 60, y: 82, s: 0.95, cloth, edge: 6 }));
    g.appendChild(stamp({ fill: flower(8).fill, holes: '' }, { x: 58, y: 81, ink: cloth }));
  } else if (mode === 'jaskyna') {
    g.appendChild(svg('line', { x1: 75, y1: 8, x2: 75, y2: 50, stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '3 5' }));
    g.appendChild(stamp(sun(22), { x: 75, y: 72, cloth }));
  } else {
    g.appendChild(stamp(loco(), { x: 110, y: 50, s: 0.95, cloth }));
    g.appendChild(svg('path', { d: rect(24, 87, 102, 3), fill: INK.resist }));
  }
  return s;
}

// ---------------------------------------------------------------- UI icons
const ICONS = {
  stado: () => ({ m: sheep(), vb: '-34 -30 68 56' }),
  jaskyna: () => ({ m: sun(20), vb: '-21 -21 42 42' }),
  vlak: () => ({ m: loco(), vb: '-70 -18 76 62' }),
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
  el.appendChild(svg('path', { d: m.fill, fill: ink }));
  if (m.holes) el.appendChild(svg('path', { d: m.holes, fill: cloth }));
  return el;
}

// ---------------------------------------------------------------- day print tiles
// One printed square per answered question, the same language as the share picture.
const caveShade = (score) => (score >= 85 ? INK.abyss : score >= 65 ? INK.night : score >= 45 ? INK.deep : score >= 25 ? INK.indigo : INK.wash);
const FLOCK = [[30, 34], [70, 34], [50, 54], [28, 72], [72, 72]];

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
    if (!res.valid) g.appendChild(stamp(wolf(), { x: 50, y: 52, s: 0.78, cloth: bg }));
    else {
      const n = Math.max(1, Math.round((res.score / 100) * FLOCK.length));
      FLOCK.forEach(([x, y], i) =>
        g.appendChild(i < n ? stamp(sheep(), { x, y, s: 0.42, cloth: bg, edge: 4 }) : svg('path', { d: circ(x, y + 4, 2.4), fill: INK.resist, opacity: 0.6 })),
      );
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
      g.appendChild(stamp(loco(), { x: 78 - off, y: 63, s: 0.42, cloth: bg }));
    } else g.appendChild(svg('path', { d: 'M-10 -7L-7 -10L0 -3L7 -10L10 -7L3 0L10 7L7 10L0 3L-7 10L-10 7L-3 0Z', fill: INK.resist, transform: 'translate(38 58) scale(1.3)' }));
  }
  // score stamped in the corner
  s.appendChild(svg('rect', { x: 0, y: 0, width: 38, height: 24, fill: INK.resist }));
  s.appendChild(text({ x: 19, y: 18, 'text-anchor': 'middle', 'font-size': 16, fill: INK.indigo }, String(res.score)));
  return s;
}
