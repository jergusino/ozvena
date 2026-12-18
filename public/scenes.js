// Animated SVG scenes. Each scene shows what the score means:
//   Stádo   – your sheep runs toward the flock; closer = more common answer.
//   Jaskyňa – your lantern goes down the cave; deeper = rarer answer.
//   Vlak    – your train stops on the timeline; distance to the station = delay in years.
const NS = 'http://www.w3.org/2000/svg';
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function svg(tag, attrs = {}, children = []) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  for (const c of children) el.appendChild(c);
  return el;
}

function root() {
  return svg('svg', { viewBox: '0 0 400 800', preserveAspectRatio: 'xMidYMin slice', 'aria-hidden': 'true' });
}

const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? 0 : ms));

/** Tween a value with an ease-out curve. */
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

// ---------------------------------------------------------------- STÁDO
function sheep(wool = '#fbf7ee', face = '#2b2522', scale = 1) {
  const g = svg('g');
  const body = svg('g', { transform: `scale(${scale})` });
  for (const [x, y] of [[0, 0], [-10, -6], [10, -6], [-14, 4], [14, 4], [0, -10], [-4, 6], [6, 6]]) {
    body.appendChild(svg('circle', { cx: x, cy: y, r: 10, fill: wool }));
  }
  body.appendChild(svg('line', { x1: -8, y1: 10, x2: -8, y2: 22, stroke: face, 'stroke-width': 3, 'stroke-linecap': 'round' }));
  body.appendChild(svg('line', { x1: 8, y1: 10, x2: 8, y2: 22, stroke: face, 'stroke-width': 3, 'stroke-linecap': 'round' }));
  body.appendChild(svg('ellipse', { cx: 21, cy: -4, rx: 8, ry: 10, fill: face }));
  body.appendChild(svg('ellipse', { cx: 17, cy: -12, rx: 4, ry: 2.5, fill: face, transform: 'rotate(-30 17 -12)' }));
  body.appendChild(svg('circle', { cx: 24, cy: -6, r: 1.6, fill: '#fff' }));
  g.appendChild(body);
  return g;
}

const SHEEP_Y = 300;
export function stadoScene() {
  const s = root();
  const land = svg('g', { transform: 'translate(0 -120)' });
  const defs = svg('defs');
  const sky = svg('linearGradient', { id: 'sky', x1: 0, y1: 0, x2: 0, y2: 1 }, [
    svg('stop', { offset: '0', 'stop-color': '#7cc4ec' }),
    svg('stop', { offset: '1', 'stop-color': '#d9f0f7' }),
  ]);
  defs.appendChild(sky);
  s.appendChild(defs);
  s.appendChild(svg('rect', { width: 400, height: 800, fill: 'url(#sky)' }));
  s.appendChild(svg('circle', { cx: 320, cy: 110, r: 34, fill: '#ffe08a' }));
  // clouds
  for (const [x, y, k] of [[70, 120, 1], [250, 70, 0.7], [340, 190, 0.8]]) {
    const c = svg('g', { transform: `translate(${x} ${y}) scale(${k})`, opacity: 0.9 });
    for (const [cx, cy, r] of [[0, 0, 18], [20, -8, 22], [42, 0, 17]]) c.appendChild(svg('circle', { cx, cy, r, fill: '#fff' }));
    s.appendChild(c);
  }
  s.appendChild(land);
  // Tatras far away
  land.appendChild(svg('path', { d: 'M0 300 L60 230 L95 262 L150 190 L205 255 L245 215 L300 270 L350 225 L400 265 V400 H0Z', fill: '#8fb7c9' }));
  land.appendChild(svg('path', { d: 'M150 190 L166 210 L150 206 L136 214Z M245 215 L258 231 L244 228 L233 235Z', fill: '#fff' }));
  // hills
  land.appendChild(svg('path', { d: 'M0 330 Q120 270 230 320 T400 300 V900 H0Z', fill: '#5fb36b' }));
  land.appendChild(svg('path', { d: 'M0 380 Q160 330 400 370 V900 H0Z', fill: '#3f9b4e' }));
  // salaš (shepherd hut)
  const hut = svg('g', { transform: 'translate(40 318)' });
  hut.appendChild(svg('rect', { x: 0, y: 14, width: 46, height: 30, fill: '#8a5a2b' }));
  hut.appendChild(svg('path', { d: 'M-6 16 L23 -6 L52 16Z', fill: '#5a3a1c' }));
  hut.appendChild(svg('rect', { x: 18, y: 26, width: 10, height: 18, fill: '#3b2412' }));
  land.appendChild(hut);
  // flowers
  const r = seeded(7);
  for (let i = 0; i < 40; i++) {
    land.appendChild(svg('circle', { cx: r() * 400, cy: 400 + r() * 420, r: 2 + r() * 2, fill: ['#fff', '#ffd23f', '#e0372f'][i % 3], opacity: 0.85 }));
  }
  // flock
  const center = { x: 270, y: SHEEP_Y - 25 };
  const flock = svg('g');
  const pos = [];
  for (let i = 0; i < 19; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r());
    pos.push({ x: center.x + Math.cos(a) * 72 * d, y: center.y + Math.sin(a) * 26 * d, k: 0.62 + r() * 0.2 });
  }
  pos.sort((a, b) => a.y - b.y);
  for (const p of pos) {
    const sh = sheep('#fbf7ee', '#2b2522', p.k);
    sh.setAttribute('transform', `translate(${p.x} ${p.y})`);
    flock.appendChild(sh);
  }
  s.appendChild(flock);
  // you
  const you = svg('g', { transform: `translate(-60 ${SHEEP_Y})` });
  const youInner = sheep('#f4b62a', '#2b2522', 0.95);
  youInner.appendChild(svg('path', { d: 'M15 4 L28 4 L26 10 L17 10Z', fill: '#e0372f' }));
  you.appendChild(youInner);
  s.appendChild(you);
  const label = svg('text', { x: center.x, y: center.y - 52, 'text-anchor': 'middle', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-weight': 800, 'font-size': 22, fill: '#12151f', opacity: 0 });
  s.appendChild(label);

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        // the wolf shows up, your sheep stops far away and trembles
        await tween(-60, 70, 900, (x) => you.setAttribute('transform', `translate(${x} ${SHEEP_Y})`));
        const wolfPos = svg('g', { transform: `translate(150 ${SHEEP_Y - 10})` });
        const wolf = svg('g', { class: 'wolf-in' });
        wolfPos.appendChild(wolf);
        wolf.appendChild(svg('path', { d: 'M0 20 Q10 -6 40 0 L52 -16 L56 -2 L66 -6 L60 10 Q64 26 50 30 L46 44 L40 44 L40 32 L18 32 L16 44 L10 44 L10 30 Q-6 30 0 20Z', fill: '#3a3f4d' }));
        wolf.appendChild(svg('circle', { cx: 56, cy: 2, r: 2, fill: '#ffd23f' }));
        s.appendChild(wolfPos);
        return wait(700);
      }
      const dist = ((100 - res.score) / 100) * 230;
      const target = center.x - 30 - dist;
      youInner.classList.add('sheep-bob');
      await tween(-60, target, 1600, (x) => you.setAttribute('transform', `translate(${x} ${SHEEP_Y})`));
      youInner.classList.remove('sheep-bob');
      label.textContent = `${String(res.pct).replace('.', ',')} % stáda`;
      await tween(0, 1, 300, (o) => label.setAttribute('opacity', o));
      if (res.score >= 90) {
        await tween(0, 1, 500, (v, p) => flock.setAttribute('transform', `translate(0 ${-Math.sin(p * Math.PI) * 10})`));
      }
    },
  };
}

// ---------------------------------------------------------------- JASKYŇA
const CAVE_TOP = 70;
const CAVE_DEPTH = 330;
const caveY = (score) => CAVE_TOP + (Math.max(0, Math.min(100, score)) / 100) * CAVE_DEPTH;
const CAVE_LAYERS = [
  [0, '#4a3b2a', 'Pri vchode'],
  [25, '#3a2f4f', 'Kvapľová sieň'],
  [45, '#2a2652', 'Podzemná rieka'],
  [65, '#1d2f5c', 'Ľadový dóm'],
  [85, '#2a1030', 'Dračia sieň'],
];

export function jaskynaScene() {
  const s = root();
  const defs = svg('defs');
  const mask = svg('mask', { id: 'light' });
  mask.appendChild(svg('rect', { width: 400, height: 800, fill: '#fff' }));
  const hole = svg('radialGradient', { id: 'hole' }, [
    svg('stop', { offset: '0', 'stop-color': '#000' }),
    svg('stop', { offset: '.6', 'stop-color': '#000', 'stop-opacity': '.85' }),
    svg('stop', { offset: '1', 'stop-color': '#000', 'stop-opacity': '0' }),
  ]);
  defs.appendChild(hole);
  const glow = svg('circle', { cx: 200, cy: CAVE_TOP, r: 120, fill: 'url(#hole)' });
  mask.appendChild(glow);
  defs.appendChild(mask);
  s.appendChild(defs);

  // sky and grass at the entrance
  s.appendChild(svg('rect', { width: 400, height: 800, fill: '#0b0716' }));
  s.appendChild(svg('rect', { width: 400, height: CAVE_TOP, fill: '#2d4a6b' }));
  s.appendChild(svg('path', { d: `M0 ${CAVE_TOP - 6} Q100 ${CAVE_TOP - 16} 200 ${CAVE_TOP - 6} T400 ${CAVE_TOP - 8} V${CAVE_TOP + 6} H0Z`, fill: '#3f9b4e' }));
  // rock layers
  CAVE_LAYERS.forEach(([from, color], i) => {
    const y0 = caveY(from);
    const y1 = i + 1 < CAVE_LAYERS.length ? caveY(CAVE_LAYERS[i + 1][0]) : 800;
    s.appendChild(svg('rect', { x: 0, y: y0, width: 400, height: y1 - y0, fill: color }));
  });
  // walls
  s.appendChild(svg('path', { d: 'M0 60 L70 90 L52 150 L84 210 L60 280 L92 340 L66 420 L90 520 L0 560Z', fill: '#140d22' }));
  s.appendChild(svg('path', { d: 'M400 60 L330 95 L350 160 L318 230 L344 300 L312 360 L340 430 L310 520 L400 560Z', fill: '#140d22' }));
  // stalactites and drips
  const r = seeded(3);
  for (let i = 0; i < 14; i++) {
    const x = 80 + r() * 240;
    const y = caveY(15 + r() * 80);
    const h = 10 + r() * 22;
    s.appendChild(svg('path', { d: `M${x - 6} ${y} L${x + 6} ${y} L${x} ${y + h}Z`, fill: '#b9a7d9', opacity: 0.35 }));
    if (i % 4 === 0) s.appendChild(svg('circle', { cx: x, cy: y + h + 3, r: 2, fill: '#6ee7f2', class: 'drip' }));
  }
  // underground river
  s.appendChild(svg('path', { d: `M90 ${caveY(55)} Q200 ${caveY(52)} 310 ${caveY(56)}`, stroke: '#6ee7f2', 'stroke-width': 4, fill: 'none', opacity: 0.5 }));
  // ice crystals
  for (let i = 0; i < 6; i++) {
    const x = 110 + i * 34;
    const y = caveY(72 + (i % 3) * 3);
    s.appendChild(svg('path', { d: `M${x} ${y} l6 -16 l6 16z`, fill: '#bff4fa', opacity: 0.6 }));
  }
  // treasure at the bottom
  const chest = svg('g', { transform: `translate(200 ${caveY(100) + 14})` });
  chest.appendChild(svg('rect', { x: -22, y: -14, width: 44, height: 26, rx: 4, fill: '#8a5a2b' }));
  chest.appendChild(svg('rect', { x: -22, y: -14, width: 44, height: 8, fill: '#f4b62a' }));
  chest.appendChild(svg('rect', { x: -4, y: -8, width: 8, height: 9, fill: '#f4b62a' }));
  const gem = svg('path', { d: 'M0 -38 l9 10 -9 14 -9 -14z', fill: '#6ee7f2', class: 'sparkle', opacity: 0 });
  chest.appendChild(gem);
  s.appendChild(chest);

  // darkness with a hole of light around the lantern
  s.appendChild(svg('rect', { width: 400, height: 800, fill: '#05030b', opacity: 0.88, mask: 'url(#light)' }));

  // depth gauge
  const gauge = svg('g', { 'font-family': 'Inter, sans-serif', 'font-size': 10, 'font-weight': 700 });
  CAVE_LAYERS.forEach(([from, , name]) => {
    const y = caveY(from);
    gauge.appendChild(svg('line', { x1: 8, y1: y, x2: 20, y2: y, stroke: '#f6efe1', opacity: 0.5 }));
    const t = svg('text', { x: 24, y: y + 4, fill: '#f6efe1', opacity: 0.6 });
    t.textContent = `${from * 5} m · ${name}`;
    gauge.appendChild(t);
  });
  s.appendChild(gauge);

  // rope + lantern
  const rope = svg('line', { x1: 200, y1: 0, x2: 200, y2: CAVE_TOP, stroke: '#cfc6b4', 'stroke-width': 2 });
  const lantern = svg('g', { transform: `translate(200 ${CAVE_TOP})` });
  lantern.appendChild(svg('circle', { r: 16, fill: '#f4b62a', opacity: 0.25 }));
  lantern.appendChild(svg('rect', { x: -7, y: -10, width: 14, height: 18, rx: 3, fill: '#f4b62a' }));
  lantern.appendChild(svg('rect', { x: -9, y: -13, width: 18, height: 4, rx: 2, fill: '#5a3a1c' }));
  const meters = svg('text', { x: 20, y: 5, fill: '#f6efe1', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-weight': 800, 'font-size': 22 });
  meters.textContent = '0 m';
  lantern.appendChild(meters);
  s.appendChild(rope);
  s.appendChild(lantern);

  const place = (y) => {
    lantern.setAttribute('transform', `translate(200 ${y})`);
    rope.setAttribute('y2', y - 12);
    glow.setAttribute('cy', y);
  };

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        // cave-in: the lantern shakes and goes out
        await tween(0, 1, 600, (v, p) => place(CAVE_TOP + Math.sin(p * 30) * 4));
        glow.setAttribute('r', 40);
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
        gem.setAttribute('opacity', 1);
        await tween(120, 220, 600, (rr) => glow.setAttribute('r', rr));
      }
    },
  };
}

// ---------------------------------------------------------------- VLAK
const TRACK_Y = 262;
const STATION_X = 250;

export function vlakScene(target) {
  const s = root();
  const defs = svg('defs');
  defs.appendChild(
    svg('linearGradient', { id: 'dusk', x1: 0, y1: 0, x2: 0, y2: 1 }, [
      svg('stop', { offset: '0', 'stop-color': '#1d2b53' }),
      svg('stop', { offset: '.55', 'stop-color': '#7e2553' }),
      svg('stop', { offset: '1', 'stop-color': '#ff8a3d' }),
    ]),
  );
  s.appendChild(defs);
  s.appendChild(svg('rect', { width: 400, height: 800, fill: 'url(#dusk)' }));
  const r = seeded(11);
  for (let i = 0; i < 30; i++) s.appendChild(svg('circle', { cx: r() * 400, cy: r() * 110, r: 1 + r(), fill: '#fff', class: 'twinkle', style: `animation-delay:${(r() * 2).toFixed(2)}s` }));
  s.appendChild(svg('circle', { cx: 90, cy: 90, r: 20, fill: '#ffe7c2', opacity: 0.9 }));
  s.appendChild(svg('path', { d: 'M0 222 L50 162 L85 192 L140 112 L190 182 L230 137 L280 194 L330 147 L400 202 V400 H0Z', fill: '#2a1b3d' }));
  s.appendChild(svg('path', { d: 'M140 112 L154 130 L140 126 L127 134Z M230 137 L242 152 L229 149 L219 155Z', fill: '#f6efe1', opacity: 0.8 }));
  s.appendChild(svg('rect', { x: 0, y: TRACK_Y + 14, width: 400, height: 460, fill: '#1a1226' }));
  // track
  for (let x = -10; x < 410; x += 16) s.appendChild(svg('rect', { x, y: TRACK_Y + 8, width: 8, height: 8, fill: '#5a3a1c' }));
  s.appendChild(svg('rect', { x: 0, y: TRACK_Y + 6, width: 400, height: 3, fill: '#c9ced8' }));
  s.appendChild(svg('rect', { x: 0, y: TRACK_Y + 14, width: 400, height: 3, fill: '#c9ced8' }));
  // station with the target year
  const st = svg('g', { transform: `translate(${STATION_X} ${TRACK_Y - 64})` });
  st.appendChild(svg('rect', { x: -2, y: 18, width: 56, height: 44, fill: '#f6efe1' }));
  st.appendChild(svg('path', { d: 'M-8 20 L26 0 L60 20Z', fill: '#e0372f' }));
  st.appendChild(svg('rect', { x: 8, y: 34, width: 12, height: 28, fill: '#5a3a1c' }));
  st.appendChild(svg('rect', { x: 30, y: 32, width: 16, height: 12, fill: '#ffd23f' }));
  st.appendChild(svg('line', { x1: 26, y1: 0, x2: 26, y2: -26, stroke: '#f6efe1', 'stroke-width': 2 }));
  const sign = svg('g', { transform: 'translate(26 -40)' });
  sign.appendChild(svg('rect', { x: -32, y: -14, width: 64, height: 26, rx: 4, fill: '#0b0d12', stroke: '#ffd23f', 'stroke-width': 2 }));
  const signText = svg('text', { x: 0, y: 5, 'text-anchor': 'middle', fill: '#ffd23f', 'font-family': 'ui-monospace, Menlo, monospace', 'font-weight': 800, 'font-size': 15 });
  signText.textContent = target ?? '????';
  sign.appendChild(signText);
  st.appendChild(sign);
  s.appendChild(st);
  const stationFront = STATION_X + 26;

  // year ticks are drawn once we know the scale
  const ticks = svg('g', { 'font-family': 'Inter, sans-serif', 'font-size': 11, 'font-weight': 700, fill: '#f6efe1' });
  s.appendChild(ticks);

  // train (front of the locomotive is at x=0)
  const train = svg('g', { transform: `translate(-200 ${TRACK_Y - 30})` });
  const wagon = (x) => {
    const g = svg('g', { transform: `translate(${x} 0)` });
    g.appendChild(svg('rect', { x: 0, y: 0, width: 58, height: 32, rx: 5, fill: '#2f6fb3' }));
    g.appendChild(svg('rect', { x: 0, y: 20, width: 58, height: 4, fill: '#f6efe1' }));
    for (let i = 0; i < 3; i++) g.appendChild(svg('rect', { x: 6 + i * 17, y: 6, width: 12, height: 10, rx: 2, fill: '#ffe7c2' }));
    g.appendChild(svg('circle', { cx: 14, cy: 36, r: 6, fill: '#222' }));
    g.appendChild(svg('circle', { cx: 44, cy: 36, r: 6, fill: '#222' }));
    return g;
  };
  train.appendChild(wagon(-188));
  train.appendChild(wagon(-126));
  const loco = svg('g', { transform: 'translate(-64 0)' });
  loco.appendChild(svg('path', { d: 'M0 0 H48 Q64 0 64 16 V32 H0Z', fill: '#e0372f' }));
  loco.appendChild(svg('rect', { x: 0, y: 20, width: 64, height: 4, fill: '#f6efe1' }));
  loco.appendChild(svg('rect', { x: 40, y: 5, width: 16, height: 12, rx: 3, fill: '#bfe6ff' }));
  loco.appendChild(svg('rect', { x: 8, y: -10, width: 10, height: 12, fill: '#333' }));
  loco.appendChild(svg('circle', { cx: 14, cy: 36, r: 6, fill: '#222' }));
  loco.appendChild(svg('circle', { cx: 48, cy: 36, r: 6, fill: '#222' }));
  loco.appendChild(svg('circle', { cx: 63, cy: 26, r: 3, fill: '#ffd23f' }));
  const smoke = svg('g', { transform: 'translate(13 -14)' });
  for (let i = 0; i < 3; i++) smoke.appendChild(svg('circle', { r: 6, fill: '#ddd', class: 'smoke', style: `animation-delay:${i * 0.5}s`, opacity: 0.7 }));
  loco.appendChild(smoke);
  train.appendChild(loco);
  s.appendChild(train);

  const gap = svg('g', { opacity: 0 });
  const gapLine = svg('line', { y1: TRACK_Y + 56, y2: TRACK_Y + 56, stroke: '#ffd23f', 'stroke-width': 3, 'stroke-dasharray': '6 5' });
  const gapText = svg('text', { y: TRACK_Y + 80, 'text-anchor': 'middle', fill: '#ffd23f', 'font-family': 'Bricolage Grotesque, Inter, sans-serif', 'font-weight': 800, 'font-size': 18 });
  gap.appendChild(gapLine);
  gap.appendChild(gapText);
  s.appendChild(gap);

  return {
    el: s,
    async play(res) {
      if (!res.valid) {
        await tween(-200, -40, 900, (x) => train.setAttribute('transform', `translate(${x} ${TRACK_Y - 30})`));
        gapText.textContent = 'Spoj zrušený';
        gapText.setAttribute('x', 200);
        gap.setAttribute('opacity', 1);
        return wait(300);
      }
      const span = Math.max(8, Math.abs(res.year - res.target) * 1.25, 12);
      const pxPerYear = 200 / span;
      const xOf = (year) => Math.max(14, Math.min(390, stationFront + (year - res.target) * pxPerYear));
      // ticks
      const step = span > 120 ? 50 : span > 50 ? 20 : span > 20 ? 10 : 5;
      for (let y = Math.ceil((res.target - span * 1.4) / step) * step; y <= res.target + span * 0.6; y += step) {
        const x = xOf(y);
        if (x <= 14 || x >= 390) continue;
        ticks.appendChild(svg('line', { x1: x, x2: x, y1: TRACK_Y + 20, y2: TRACK_Y + 28, stroke: '#f6efe1', opacity: 0.6 }));
        const t = svg('text', { x, y: TRACK_Y + 42, 'text-anchor': 'middle', opacity: 0.55 });
        t.textContent = y;
        ticks.appendChild(t);
      }
      const stop = xOf(res.year);
      await tween(-200, stop, 2000, (x) => train.setAttribute('transform', `translate(${x} ${TRACK_Y - 30})`));
      const a = Math.min(stop, stationFront);
      const b = Math.max(stop, stationFront);
      gapLine.setAttribute('x1', a);
      gapLine.setAttribute('x2', b);
      gapText.setAttribute('x', Math.max(60, Math.min(340, (a + b) / 2)));
      gapText.textContent = res.delay === 0 ? 'Načas!' : `${res.year}`;
      await tween(0, 1, 300, (o) => gap.setAttribute('opacity', o));
    },
  };
}

// small static art for the home cards
export function cardArt(mode) {
  const s = svg('svg', { viewBox: '0 0 150 130', class: 'art', 'aria-hidden': 'true' });
  if (mode === 'stado') {
    s.appendChild(svg('path', { d: 'M0 110 Q60 80 150 100 V130 H0Z', fill: 'rgba(0,0,0,.15)' }));
    [[70, 90, 0.8], [100, 96, 0.9], [120, 84, 0.7]].forEach(([x, y, k]) => {
      const sh = sheep('#fbf7ee', '#2b2522', k);
      sh.setAttribute('transform', `translate(${x} ${y})`);
      s.appendChild(sh);
    });
    const me = sheep('#f4b62a', '#2b2522', 0.8);
    me.setAttribute('transform', 'translate(36 100)');
    s.appendChild(me);
  } else if (mode === 'jaskyna') {
    s.appendChild(svg('path', { d: 'M20 0 L40 30 L30 60 L50 100 L40 130 H150 V0Z', fill: 'rgba(0,0,0,.3)' }));
    s.appendChild(svg('line', { x1: 95, y1: 0, x2: 95, y2: 80, stroke: '#cfc6b4', 'stroke-width': 2 }));
    s.appendChild(svg('circle', { cx: 95, cy: 90, r: 22, fill: '#f4b62a', opacity: 0.25 }));
    s.appendChild(svg('rect', { x: 88, y: 80, width: 14, height: 18, rx: 3, fill: '#f4b62a' }));
    s.appendChild(svg('path', { d: 'M120 116 l7 -18 l7 18z M60 120 l5 -12 l5 12z', fill: '#6ee7f2', opacity: 0.8 }));
  } else {
    s.appendChild(svg('rect', { x: 0, y: 112, width: 150, height: 3, fill: 'rgba(255,255,255,.6)' }));
    const g = svg('g', { transform: 'translate(30 78)' });
    g.appendChild(svg('path', { d: 'M0 0 H48 Q64 0 64 16 V32 H0Z', fill: '#f6efe1' }));
    g.appendChild(svg('rect', { x: 40, y: 5, width: 16, height: 12, rx: 3, fill: '#bfe6ff' }));
    g.appendChild(svg('rect', { x: 0, y: 20, width: 64, height: 4, fill: '#e0372f' }));
    g.appendChild(svg('circle', { cx: 14, cy: 34, r: 6, fill: '#222' }));
    g.appendChild(svg('circle', { cx: 48, cy: 34, r: 6, fill: '#222' }));
    s.appendChild(g);
    s.appendChild(svg('circle', { cx: 120, cy: 40, r: 18, fill: 'none', stroke: '#ffd23f', 'stroke-width': 4 }));
    s.appendChild(svg('path', { d: 'M120 40 V28 M120 40 L129 45', stroke: '#ffd23f', 'stroke-width': 4, 'stroke-linecap': 'round' }));
  }
  return s;
}
