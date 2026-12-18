// Scenes, printed in modrotlač. Each one shows what your score means:
//   Šarkan  – your kite climbs over the village; higher = more common answer.
//   Jaskyňa – your lantern sinks into the dye vat of the cave; deeper and darker = rarer answer.
//   Vlak    – your train stops on the timeline; distance to the station = years of delay.
import { INK, svgEl as svg, stamp, inkFilter, flower, rosette, sun, sparkle, tulip, sprig, echo, kite, bow, tower, loco, wagon, house, mountains, teeth, scallops, circ, rect } from './motifs.js';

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
  const exact = (800 * vw) / vh;
  const W = Math.max(400, Math.ceil(exact));
  // narrow phones crop the 400-wide band a little; vl/vr are the edges you can actually see
  const vr = Math.min(W, (W + exact) / 2);
  return { W, ox: Math.round((W - 400) / 2), vl: W - vr, vr };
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
function meadow(g, W, ox, y0, y1, cloth, { avoid = () => false, band = 120, dim: quiet = true } = {}) {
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
      const dim = quiet && Math.abs(x - (ox + 200)) > 240;
      if (dim) st.setAttribute('opacity', 0.45);
      g.appendChild(st);
      g.appendChild(svg('path', { d: circ(x + step / 2, row - 6 * k, 1.8 * k), fill: INK.resist, opacity: dim ? 0.3 : 0.6 }));
    }
  }
}

// ---------------------------------------------------------------- the camera and its instruments
// Every game scene is a tall (or, for Vlak, long) world seen through a camera,
// like Krillion's ocean: the stages are far apart and the camera travels with
// you. The bits that tell you where you are stay small and quiet: a thin ruler
// on the right edge with a "TY" marker, dashed hairlines with small caps
// between the zones, and a few notes along the way.
/** Screen height (in scene units) where the camera parks your kite, lantern or train. */
const FOCUS = 250;
const small = (attrs, content) => {
  const t = svg('text', { 'font-family': 'Atkinson, sans-serif', 'font-size': 12, 'font-weight': 700, fill: INK.mist, ...attrs });
  t.textContent = content;
  return t;
};
/** A zone border: dashed hairline right across, the zone's name in small caps in the middle. */
function zoneLine(g, x0, x1, ox, y, label) {
  g.appendChild(svg('path', { d: `M${x0} ${y}H${x1}`, stroke: INK.resist, 'stroke-width': 1.5, 'stroke-dasharray': '4 7', opacity: 0.3 }));
  g.appendChild(small({ x: ox + 18, y: y - 9, 'font-size': 11, 'letter-spacing': '0.14em', opacity: 0.85 }, label.toUpperCase()));
}
/** A note along the way, Krillion style: "── text" on the left or "text ──" on the right. */
function wayNote(g, ox, y, str, side) {
  const left = side === 'l';
  return g.appendChild(small({ x: left ? ox + 18 : ox + 382, y, 'text-anchor': left ? 'start' : 'end', 'font-weight': 400, 'font-size': 12.5, opacity: 0.7 }, left ? `── ${str}` : `${str} ──`));
}
/** A thin ruler on the right edge: a tick every 20 m, a label every 100 m. dir -1 counts up, +1 down. */
function ruler(g, x, y0, perM, max, dir) {
  let d = `M${x} ${y0}V${y0 + dir * max * perM}`;
  for (let m = 0; m <= max; m += 20) d += `M${x - (m % 100 ? 5 : 11)} ${y0 + dir * m * perM}H${x}`;
  g.appendChild(svg('path', { d, stroke: INK.mist, 'stroke-width': 1.5, fill: 'none', opacity: 0.55 }));
  for (let m = 100; m <= max; m += 100) g.appendChild(small({ x: x - 4, y: y0 + dir * m * perM - 9, 'text-anchor': 'end', 'font-size': 11, opacity: 0.6 }, `${m} m`));
}
/** The "TY" marker that rides the ruler. */
function youMark(x) {
  const g = svg('g', { transform: `translate(${x} 0)` });
  g.appendChild(svg('path', { d: 'M-30 0H-9M-9 -5L0 0L-9 5Z', stroke: INK.saffron, 'stroke-width': 2, fill: INK.saffron }));
  g.appendChild(small({ x: -34, y: 4, 'text-anchor': 'end', fill: INK.saffron, 'letter-spacing': '0.12em' }, 'TY'));
  return g;
}
const lerp = (a, b, t) => a + (b - a) * t;
/** Notes right where you stopped step aside, so nothing prints over you. */
const clearNotes = (notes, y) => notes.forEach(([ny, el]) => Math.abs(ny - y) < 70 && el.setAttribute('opacity', 0));

// ---------------------------------------------------------------- ŠARKAN
// The cave turned upside down: a kite over the village. The more players wrote
// what you wrote, the more wind and the higher it climbs, up to 500 m. Every
// band of sky is one dip lighter, edged with a row of printed clouds.
const SK_GROUND = 640;
const SK_PER_M = 3;
const kiteY = (m) => SK_GROUND - 56 - m * SK_PER_M;
const SKY_LAYERS = [
  [0, INK.indigo, 'Nad strechami'],
  [100, INK.dusk, 'Nad zvonicou'],
  [200, INK.wash, 'Nad lesom'],
  [300, '#3e5196', 'Nad hrebeňom'],
  [400, '#4a5da2', 'V oblakoch'],
];
const SKY_NOTES = [
  [24, 'tu sa šarkan zachytí o komín', 'l'],
  [70, 'nižšie lietajú len lastovičky', 'r'],
  [196, 'sem siaha vysielač na Kamzíku', 'l'],
  [340, 'tu krúžia bociany', 'r'],
  [470, 'vyššie už len oblaky', 'l'],
];

export function stadoScene({ readout = () => {} } = {}) {
  const { W, ox, vr } = sceneSize();
  const cx = ox + 200;
  const s = root(INK.indigo, W);
  const world = svg('g');
  s.appendChild(world);
  const cam = (ty) => world.setAttribute('transform', `translate(0 ${ty})`);

  // sky: flat bands, so the grain doesn't fizz on the lighter dips
  const skyTop = kiteY(500) - 600;
  SKY_LAYERS.forEach(([from, color], i) => {
    const y0 = i + 1 < SKY_LAYERS.length ? kiteY(SKY_LAYERS[i + 1][0]) : skyTop;
    world.appendChild(svg('rect', { x: 0, y: y0, width: W, height: (i === 0 ? SK_GROUND + 10 : kiteY(from)) - y0, fill: color }));
  });
  // a row of cloud scallops hangs from each lighter band, a bead of resist under each
  SKY_LAYERS.forEach(([from, color], i) => {
    if (i === 0) return;
    const y = kiteY(from);
    const r = 10 + i * 1.5;
    world.appendChild(svg('path', { d: scallops(W, y, r), fill: color }));
    let beads = '';
    for (let x = -r; x < W + r; x += r * 1.6) beads += circ(x, y + r + 7, 1.7);
    world.appendChild(svg('path', { d: beads, fill: INK.resist, opacity: 0.45 }));
  });
  // a little life in the air: birds low down, soft cloud puffs up high
  const rnd = seeded(37);
  const k = W / 400;
  let birds = '';
  for (let i = 0; i < Math.round(9 * k); i++) {
    const x = rnd() * W;
    const y = kiteY(20 + rnd() * 300);
    const w = 5 + rnd() * 3;
    birds += `M${x - w} ${y}Q${x - w / 2} ${y - w * 0.7} ${x} ${y}Q${x + w / 2} ${y - w * 0.7} ${x + w} ${y}`;
  }
  world.appendChild(svg('path', { d: birds, fill: 'none', stroke: INK.deep, 'stroke-width': 2, 'stroke-linecap': 'round', opacity: 0.55 }));
  let puffs = '';
  for (let i = 0; i < Math.round(7 * k); i++) {
    const x = rnd() * W;
    const y = kiteY(330 + rnd() * 260);
    const r = 9 + rnd() * 8;
    puffs += circ(x, y, r) + circ(x + r * 1.1, y + 3, r * 0.75) + circ(x - r * 1.1, y + 4, r * 0.6) + rect(x - r * 1.7, y + 3, r * 3.6, r * 0.6);
  }
  world.appendChild(svg('path', { d: puffs, fill: INK.resist, opacity: 0.12 }));

  // the village on its hill
  const print = svg('g', { filter: 'url(#ink)' });
  world.appendChild(print);
  print.appendChild(svg('rect', { x: 0, y: SK_GROUND, width: W, height: 1000, fill: INK.deep }));
  hillEdge(print, W, SK_GROUND + 2, 12, INK.deep, false);
  for (let j = Math.floor(-ox / 400) - 1; j * 400 + ox < W + 400; j++) {
    for (const [dx, m, sc] of [[30, house, 0.6], [92, house, 0.5], [172, tower, 0.7], [364, house, 0.6]]) {
      const x = ox + j * 400 + dx;
      if (x < -60 || x > W + 60) continue;
      const st = stamp(m(), { x, y: SK_GROUND - 40 * sc - 2, s: sc, cloth: INK.indigo });
      if (j !== 0) st.setAttribute('opacity', 0.5);
      print.appendChild(st);
    }
  }
  meadow(print, W, ox, SK_GROUND + 90, SK_GROUND + 1000, INK.deep, { band: 150 });

  // instruments
  const inst = svg('g');
  world.appendChild(inst);
  SKY_LAYERS.forEach(([from, , name]) => from && zoneLine(inst, 0, vr - 40, ox, kiteY(from), `${name} · ${from} m`));
  const notes = SKY_NOTES.map(([m, str, side]) => [kiteY(m), wayNote(inst, ox, kiteY(m), str, side)]);
  ruler(inst, vr - 10, kiteY(0), SK_PER_M, 500, -1);
  const you = youMark(vr - 10);
  world.appendChild(you);

  // the flyer's reel, the string and the kite
  const ax = cx - 64;
  const ay = SK_GROUND + 6;
  world.appendChild(svg('g', { filter: 'url(#ink2)' }, [stamp({ fill: circ(0, 0, 7), holes: circ(0, 0, 4), dots: circ(0, 0, 1.8) }, { x: ax, y: ay, cloth: INK.deep })]));
  const string = svg('path', { fill: 'none', stroke: INK.resist, 'stroke-width': 2, 'stroke-dasharray': '3 4', 'stroke-linecap': 'round', opacity: 0.9 });
  world.appendChild(string);
  const kiteG = svg('g');
  const tilt = svg('g');
  const body = svg('g', { class: 'flutter' });
  let tail = 'M0 30';
  for (let i = 0; i < 4; i++) tail += ` Q${i % 2 ? 9 : -9} ${38 + i * 16} 0 ${46 + i * 16}`;
  body.appendChild(svg('path', { d: tail, fill: 'none', stroke: INK.saffron, 'stroke-width': 2, 'stroke-dasharray': '0.1 5', 'stroke-linecap': 'round' }));
  for (let i = 0; i < 4; i++) body.appendChild(stamp(bow(5.5), { x: 0, y: 46 + i * 16, ink: INK.saffron }));
  body.appendChild(stamp(kite(20), { ink: INK.saffron, cloth: INK.indigo }));
  tilt.appendChild(body);
  kiteG.appendChild(tilt);
  world.appendChild(kiteG);

  const place = (x, y, rot = 0) => {
    kiteG.setAttribute('transform', `translate(${x} ${y})`);
    tilt.setAttribute('transform', `rotate(${rot})`);
    string.setAttribute('d', `M${ax} ${ay - 4}Q${ax + (x - ax) * 0.7} ${y + (ay - y) * 0.85} ${x} ${y + 4}`);
    you.setAttribute('transform', `translate(${vr - 10} ${Math.min(y, kiteY(0))})`);
  };
  // waiting: the kite lies on the hill, ready
  const rest = [cx + 20, SK_GROUND - 8];
  place(rest[0], rest[1], -70);
  cam(0);
  readout('0 m');

  return {
    el: s,
    async play(res) {
      const kx = cx + 44;
      if (!res.valid) {
        // no wind: it lifts a little and flops back onto the hill
        await tween(0, 1, 1000, (e, p) => {
          place(rest[0], rest[1] - Math.sin(p * Math.PI) * 70, -70 + Math.sin(p * Math.PI) * 60);
          cam(lerp(0, FOCUS - rest[1], e));
        });
        readout('0 m');
        return;
      }
      const m = res.score * 5;
      const to = kiteY(m);
      await tween(0, 1, 1500 + res.score * 24, (e, p) => {
        const y = lerp(rest[1], to, e);
        const sway = Math.sin(p * 14) * 5 * (1 - p);
        place(lerp(rest[0], kx, Math.min(1, e * 3)), y + sway, -70 * Math.max(0, 1 - e * 4) + Math.sin(p * 18) * 6 * (1 - p));
        cam(lerp(0, FOCUS - to, e));
        readout(`${Math.round(m * e)} m`);
      });
      place(kx, to);
      clearNotes(notes, to);
      readout(`${m} m`);
    },
  };
}

// ---------------------------------------------------------------- JASKYŇA
// The cave is a dye vat: every chamber is one more dip, one shade darker. The
// lantern goes down on a rope, up to 500 m, and the camera follows it.
const CV_ENTR = 400;
const CV_PER_M = 3;
const caveY = (m) => CV_ENTR + m * CV_PER_M;
const CAVE_LAYERS = [
  [0, INK.wash, 'Pri vchode'],
  [125, INK.indigo, 'Kvapľová sieň'],
  [225, INK.deep, 'Podzemná rieka'],
  [325, INK.night, 'Ľadový dóm'],
  [425, INK.abyss, 'Dračia sieň'],
];
const CAVE_NOTES = [
  [45, 'sem ešte dopadne denné svetlo', 'l'],
  [175, 'netopiere tu spia hore nohami', 'r'],
  [290, 'kvapeľ tu narastie centimeter za sto rokov', 'l'],
  [470, 'sem sa ešte nikto nepozrel', 'r'],
];

export function jaskynaScene({ readout = () => {} } = {}) {
  const { W, ox, vr } = sceneSize();
  const cx = ox + 200;
  const s = root(INK.indigo, W);
  const world = svg('g');
  s.appendChild(world);
  const cam = (ty) => world.setAttribute('transform', `translate(0 ${ty})`);
  const bottom = caveY(500) + 600;
  const defs = s.querySelector('defs');
  const mask = svg('mask', { id: 'light', maskUnits: 'userSpaceOnUse', x: 0, y: CV_ENTR, width: W, height: bottom - CV_ENTR });
  mask.appendChild(svg('rect', { x: 0, y: CV_ENTR, width: W, height: bottom - CV_ENTR, fill: '#fff' }));
  const glow = svg('circle', { cx, cy: CV_ENTR, r: 92, fill: '#000' });
  mask.appendChild(glow);
  defs.appendChild(mask);

  const print = svg('g', { filter: 'url(#ink)' });
  world.appendChild(print);
  // surface: night meadow above the entrance
  print.appendChild(svg('rect', { y: -900, width: W, height: CV_ENTR + 904, fill: INK.indigo }));
  skyPrint(print, W, 60, CV_ENTR - 90, 5, { sparkles: 4, dots: 12 });
  for (let x = ((ox % 30) + 30) % 30; x < W; x += 30) {
    if (Math.abs(x - cx) < 34) continue;
    const j = Math.round((x - ox) / 30);
    print.appendChild(stamp(j % 3 ? sprig(7) : tulip(8), { x, y: CV_ENTR - 4, cloth: INK.indigo }));
  }
  // chambers: each one a dip darker, a regular border of stalactites on top
  CAVE_LAYERS.forEach(([from, color], i) => {
    const y0 = caveY(from);
    const y1 = i + 1 < CAVE_LAYERS.length ? caveY(CAVE_LAYERS[i + 1][0]) : bottom;
    print.appendChild(svg('rect', { x: 0, y: y0, width: W, height: y1 - y0, fill: color }));
    const above = i === 0 ? INK.indigo : CAVE_LAYERS[i - 1][1];
    const size = 26 - i * 2;
    let drops = '';
    for (let x = size / 2; x < W; x += size) drops += circ(x, y0 + size * 0.9 + 6, 1.8);
    print.appendChild(svg('path', { d: teeth(W, size, y0 - 1), fill: above }));
    print.appendChild(svg('path', { d: drops, fill: INK.resist, opacity: 0.5 }));
  });
  // underground river: one printed wave line
  const ry = caveY(262);
  let wave = `M0 ${ry}`;
  for (let x = 0; x <= W; x += 20) wave += ` Q${x + 10} ${ry + (x % 40 ? 6 : -6)} ${x + 20} ${ry}`;
  print.appendChild(svg('path', { d: wave, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '10 6', opacity: 0.55 }));
  for (let i = 0; i < 5; i++) print.appendChild(svg('path', { d: circ(ox + 60 + i * 70, caveY(140 + i * 60) + 20, 2.4), fill: INK.resist, class: 'drip', style: `animation-delay:${i * 0.6}s` }));
  // the winch over the entrance
  print.appendChild(svg('path', { d: rect(cx - 30, CV_ENTR - 52, 60, 5) + rect(cx - 28, CV_ENTR - 50, 4, 48) + rect(cx + 24, CV_ENTR - 50, 4, 48) + circ(cx, CV_ENTR - 50, 6), fill: INK.resist }));

  // the treasure: a rare bloom at the very bottom
  const treasure = stamp(rosette(30), { x: cx, y: caveY(500) + 46, cloth: INK.abyss });
  const bloom = svg('g', { opacity: 0.18 }, [treasure]);
  world.appendChild(bloom);

  // darkness, with a hole of light around the lantern and a dotted ring at its edge
  world.appendChild(svg('rect', { x: 0, y: CV_ENTR, width: W, height: bottom - CV_ENTR, fill: '#030616', opacity: 0.62, mask: 'url(#light)' }));
  const halo = svg('circle', { cx, cy: CV_ENTR, r: 92, fill: 'none', stroke: INK.saffron, 'stroke-width': 2.5, 'stroke-dasharray': '1 9', 'stroke-linecap': 'round', opacity: 0.7 });
  world.appendChild(halo);

  // instruments, printed over the dark so you can still read them
  const inst = svg('g');
  world.appendChild(inst);
  CAVE_LAYERS.forEach(([from, , name]) => from && zoneLine(inst, 0, vr - 40, ox, caveY(from) + 36, `${name} · ${from} m`));
  const notes = CAVE_NOTES.map(([m, str, side]) => [caveY(m), wayNote(inst, ox, caveY(m), str, side)]);
  ruler(inst, vr - 10, caveY(0), CV_PER_M, 500, 1);
  const you = youMark(vr - 10);
  world.appendChild(you);

  // rope + lantern
  const rope = svg('line', { x1: cx, y1: CV_ENTR - 50, x2: cx, y2: CV_ENTR, stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '3 5' });
  const lantern = svg('g');
  lantern.appendChild(svg('g', { filter: 'url(#ink2)' }, [stamp(sun(19), { ink: INK.saffron, cloth: INK.indigo })]));
  world.appendChild(rope);
  world.appendChild(lantern);
  const place = (y) => {
    lantern.setAttribute('transform', `translate(${cx} ${y})`);
    rope.setAttribute('y2', y - 18);
    glow.setAttribute('cy', y);
    halo.setAttribute('cy', y);
    you.setAttribute('transform', `translate(${vr - 10} ${y})`);
  };
  place(CV_ENTR);
  cam(0);
  readout('0 m');

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        // cave-in: stones fall and the lantern goes out
        const stones = svg('g', { filter: 'url(#ink)' });
        world.appendChild(stones);
        const rocks = [0, 1, 2, 3, 4, 5].map((i) => svg('path', { d: `M${cx - 30 + i * 12} ${CV_ENTR - 120} l8 14 l-16 0z`, fill: INK.resist }));
        rocks.forEach((r) => stones.appendChild(r));
        await tween(0, 1, 800, (e, p) => {
          rocks.forEach((r, i) => r.setAttribute('transform', `translate(0 ${p * 120 - (i % 3) * 14})`));
          place(CV_ENTR + Math.sin(p * 30) * 3);
          cam(lerp(0, FOCUS - CV_ENTR, e));
        });
        glow.setAttribute('r', 30);
        halo.setAttribute('r', 30);
        return wait(300);
      }
      const m = res.meters ?? res.score * 5;
      const to = caveY(m);
      await tween(0, 1, 1700 + res.score * 22, (e) => {
        place(lerp(CV_ENTR, to, e));
        cam(lerp(0, FOCUS - to, e));
        readout(`${Math.round(m * e)} m`);
      });
      readout(`${m} m`);
      clearNotes(notes, to);
      if (res.foundTreasure) {
        bloom.setAttribute('opacity', 1);
        treasure.firstChild.setAttribute('class', 'bloom');
        await tween(92, 260, 600, (r) => {
          glow.setAttribute('r', r);
          halo.setAttribute('r', r);
        });
      }
    },
  };
}

// ---------------------------------------------------------------- VLAK
// A long line through the Tatras with one milepost per year. The train comes in
// from the left and the camera rides with it; where it stops, the gap to the
// station is your delay.
const TRACK_Y = 330;
const VL_PER_YEAR = 16;
const VL_SPAN = 70; // years either side of the target that the line is built for
const VLAK_PEAKS = [[46, 172], [86, 196], [146, 134], [196, 186], [240, 152], [290, 196], [340, 160], [380, 190]];

export function vlakScene(target, { readout = () => {} } = {}) {
  const { W, ox, vr, vl } = sceneSize();
  const s = root(INK.deep, W);
  const world = svg('g');
  s.appendChild(world);
  const cam = (tx, ty) => world.setAttribute('transform', `translate(${tx} ${ty})`);
  const S = ox + 262; // the station, in world units
  const reach = VL_SPAN * VL_PER_YEAR + W;
  const XL = -reach;
  const LW = W + reach * 2;
  const lox = ox + reach; // the story band, in the land's own coordinates
  const land = svg('g', { transform: `translate(${XL} 0)` });
  world.appendChild(land);
  const print = svg('g', { filter: 'url(#ink)' });
  land.appendChild(print);
  print.appendChild(svg('rect', { y: -260, width: LW, height: 300 + TRACK_Y, fill: INK.deep }));
  // night sky and a printed moon with a beaded halo over the station
  skyPrint(print, LW, -160, TRACK_Y - 180, 11, { sparkles: 6, dots: 14 });
  print.appendChild(svg('circle', { cx: lox + 66, cy: TRACK_Y - 190, r: 36, fill: 'none', stroke: INK.resist, 'stroke-width': 3, 'stroke-dasharray': '0.1 9', 'stroke-linecap': 'round', opacity: 0.6 }));
  print.appendChild(svg('path', { d: circ(lox + 64, TRACK_Y - 190, 22), fill: INK.resist }));
  print.appendChild(svg('path', { d: circ(lox + 76, TRACK_Y - 197, 19), fill: INK.deep }));
  // Tatras
  const dy = TRACK_Y - 252;
  range(print, LW, lox + 200, VLAK_PEAKS.map(([x, y]) => [x, y - 40 + dy]), 206 + dy, 290 + dy, INK.wash, false);
  range(print, LW, lox, VLAK_PEAKS.map(([x, y]) => [x, y + dy]), 216 + dy, 290 + dy, INK.dusk);
  // telegraph line along the track
  const poles = [];
  for (let x = 20; x < LW; x += 120) if (Math.abs(x - (lox + 262)) > 56) poles.push(x);
  let wires = '';
  let posts = '';
  poles.forEach((x, i) => {
    posts += rect(x - 1.6, TRACK_Y - 60, 3.2, 62) + rect(x - 10, TRACK_Y - 58, 20, 3);
    if (i + 1 < poles.length && poles[i + 1] - x < 200) wires += `M${x - 8} ${TRACK_Y - 56}Q${(x + poles[i + 1]) / 2} ${TRACK_Y - 44} ${poles[i + 1] - 8} ${TRACK_Y - 56}M${x + 8} ${TRACK_Y - 56}Q${(x + poles[i + 1]) / 2} ${TRACK_Y - 44} ${poles[i + 1] + 8} ${TRACK_Y - 56}`;
  });
  print.appendChild(svg('path', { d: posts, fill: INK.resist }));
  print.appendChild(svg('path', { d: wires, fill: 'none', stroke: INK.resist, 'stroke-width': 1.6, 'stroke-dasharray': '0.1 5', 'stroke-linecap': 'round', opacity: 0.8 }));
  // the embankment, with a printed border and a loose meadow below
  print.appendChild(svg('rect', { x: 0, y: TRACK_Y + 16, width: LW, height: 560, fill: INK.indigo }));
  hillEdge(print, LW, TRACK_Y + 18, 10, INK.indigo, false);
  meadow(print, LW, lox, TRACK_Y + 130, TRACK_Y + 560, INK.indigo, { dim: false, band: 150 });
  // track
  let sleepers = '';
  for (let x = -10; x < LW + 10; x += 18) sleepers += rect(x, TRACK_Y + 4, 7, 14);
  print.appendChild(svg('path', { d: sleepers, fill: INK.resist, opacity: 0.85 }));
  print.appendChild(svg('path', { d: rect(0, TRACK_Y + 6, LW, 3) + rect(0, TRACK_Y + 13, LW, 3), fill: INK.resist }));

  // a milepost every year, a year number every five
  const xOf = (year) => S + (year - (target ?? 2000)) * VL_PER_YEAR;
  const ticks = svg('g');
  world.appendChild(ticks);
  if (target != null) {
    let d = '';
    for (let y = target - VL_SPAN; y <= target + VL_SPAN; y++) {
      const x = xOf(y);
      d += rect(x - 1, TRACK_Y + 24, 2, y % 5 ? 5 : 10);
      if (y % 5 === 0 && y !== target) ticks.appendChild(small({ x, y: TRACK_Y + 50, 'text-anchor': 'middle', 'font-size': 12, opacity: 0.7 }, String(y)));
    }
    ticks.appendChild(svg('path', { d, fill: INK.mist, opacity: 0.6 }));
  }

  // station with the target year
  const st = svg('g', { transform: `translate(${S} ${TRACK_Y - 40})` });
  st.appendChild(stamp(house(), { cloth: INK.deep }));
  st.appendChild(svg('path', { d: rect(-1.5, -64, 3, 40), fill: INK.resist }));
  st.appendChild(svg('path', { d: rect(-40, -96, 80, 34), fill: INK.resist }));
  st.appendChild(svg('path', { d: rect(-35, -91, 70, 24), fill: 'none', stroke: INK.deep, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }));
  st.appendChild(text({ x: 0, y: -71, 'text-anchor': 'middle', 'font-size': 21, fill: INK.deep }, target ?? '????'));
  world.appendChild(svg('g', { filter: 'url(#ink2)' }, [st]));

  // train (front of the locomotive is at x)
  const train = svg('g');
  for (const m of [wagon(-226), wagon(-158), loco()]) train.appendChild(stamp(m, { ink: INK.saffron, cloth: INK.deep }));
  world.appendChild(svg('g', { filter: 'url(#ink2)' }, [train]));
  const put = (x) => train.setAttribute('transform', `translate(${x} ${TRACK_Y - 34})`);
  put(-600);

  // the gap, drawn once the train stands still, and an arrow to the station if it's off screen
  const gap = svg('g', { opacity: 0 });
  world.appendChild(gap);
  const edge = svg('g', { opacity: 0 });
  s.appendChild(edge);

  // waiting: the station sits below the question
  const QY = 210;
  cam(0, QY);
  readout('—');

  return {
    el: s,
    async play(res) {
      const ty1 = FOCUS + 40 - TRACK_Y;
      if (!res.valid) {
        await tween(0, 1, 1100, (e) => {
          put(lerp(ox - 400, ox + 60, e));
          cam(0, lerp(QY, ty1, e));
        });
        readout('zrušený');
        return wait(200);
      }
      const x1 = xOf(Math.max(target - VL_SPAN, Math.min(target + VL_SPAN, res.year)));
      // frame the train and the station together when they fit, else ride with the train
      const left = Math.min(x1 - 236, S - 44);
      const right = Math.max(x1 + 8, S + 44);
      const fits = right - left <= vr - vl - 24;
      const tx1 = fits ? (vl + vr) / 2 - (left + right) / 2 : x1 < S ? vl + (vr - vl) * 0.72 - x1 : vl + (vr - vl) * 0.9 - x1;
      const seen = S + tx1 > vl + 30 && S + tx1 < vr - 30;
      const x0 = Math.min(x1, S) - 700;
      await tween(0, 1, 2000 + Math.min(1600, Math.abs(x1 - x0) * 0.8), (e) => {
        const x = lerp(x0, x1, e);
        put(x);
        cam(lerp(0, tx1, e), lerp(QY, ty1, e));
        readout(String(Math.round(target + (x - S) / VL_PER_YEAR)));
      });
      readout(String(res.year));
      if (res.delay) {
        const a = Math.min(x1, S);
        const b = Math.max(x1, S);
        const gy = TRACK_Y - 156;
        gap.appendChild(svg('path', { d: `M${a} ${gy}H${b}`, stroke: INK.saffron, 'stroke-width': 3, 'stroke-dasharray': '2 6', 'stroke-linecap': 'round' }));
        gap.appendChild(svg('path', { d: rect(a - 1.5, gy - 8, 3, 16) + rect(b - 1.5, gy - 8, 3, 16), fill: INK.saffron }));
        const lx = Math.max(vl + 50, Math.min(vr - 50, (a + b) / 2 + tx1)) - tx1;
        gap.appendChild(small({ x: lx, y: gy - 12, 'text-anchor': 'middle', fill: INK.saffron, 'font-size': 14 }, `${res.delay} ${res.delay === 1 ? 'rok' : res.delay < 5 ? 'roky' : 'rokov'}`));
        gap.setAttribute('opacity', 1);
      }
      if (!seen) {
        const right = x1 < S;
        edge.appendChild(small({ x: right ? vr - 14 : vl + 14, y: TRACK_Y + ty1 - 136, 'text-anchor': right ? 'end' : 'start', fill: INK.saffron, 'font-size': 14 }, right ? `stanica ${target} ▸` : `◂ stanica ${target}`));
        edge.setAttribute('opacity', 1);
      }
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
  // the salaš on the hill
  const hx = W / 2 + 80 + side * 0.55;
  print.appendChild(stamp(house(), { x: hx + 74, y: 276, s: 0.5, cloth: INK.deep }));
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
    g.appendChild(svg('path', { d: 'M30 112Q64 104 78 70', fill: 'none', stroke: INK.resist, 'stroke-width': 2.4, 'stroke-dasharray': '3 4', 'stroke-linecap': 'round' }));
    g.appendChild(svg('path', { d: 'M86 72Q95 80 86 88Q77 96 86 104', fill: 'none', stroke: INK.resist, 'stroke-width': 2.4, 'stroke-dasharray': '0.1 6', 'stroke-linecap': 'round' }));
    for (const [x, y] of [[90, 80], [82, 96]]) g.appendChild(stamp(bow(6), { x, y, cloth }));
    g.appendChild(stamp(kite(26), { x: 84, y: 40, rotate: 14, cloth }));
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
  stado: () => ({ m: kite(11), vb: '-12 -12 24 30' }),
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
    // the kite at its height over a strip of roofs
    g.appendChild(svg('path', { d: rect(0, 92, 100, 8) + 'M8 92L16 85L24 92ZM70 92L78 84L86 92Z', fill: INK.indigo }));
    const ky = res.valid ? 76 - (res.score / 100) * 44 : 84;
    const kx = res.valid ? 62 : 56;
    g.appendChild(svg('path', { d: `M20 96Q${kx - 10} ${ky + 34} ${kx} ${ky + 6}`, fill: 'none', stroke: INK.resist, 'stroke-width': 1.8, 'stroke-dasharray': '2.5 3', opacity: 0.85 }));
    g.appendChild(stamp(kite(12), { x: kx, y: ky, rotate: res.valid ? 0 : -70, ink: INK.saffron, cloth: bg }));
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
  s.appendChild(svg('rect', { x: 0, y: 0, width: 38, height: 24, fill: INK.saffron }));
  s.appendChild(text({ x: 19, y: 18, 'text-anchor': 'middle', 'font-size': 16, fill: INK.indigo }, String(res.score)));
  return s;
}
