// The shareable picture: today's game printed as a modrotlač swatch, 1080×1350 (Instagram 4:5).
// Three rows (Šarkan, Jaskyňa, Vlak), three tiles each. Every tile is drawn from what you scored:
//   Šarkan  – how high the kite flies; the more players said the same, the higher
//   Jaskyňa – how dark the dip and how deep the lantern hangs; a bloom if you found the treasure
//   Vlak    – how far from the station your locomotive stopped
import { INK, flower, rosette, sun, kite, loco, echo, teeth, rect } from './motifs.js';

const W = 1080;
const H = 1350;
const MODES = [
  ['stado', 'Šarkan'],
  ['jaskyna', 'Jaskyňa'],
  ['vlak', 'Vlak'],
];

function seeded(n) {
  let s = n % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function stampAt(ctx, m, x, y, s = 1, ink = INK.resist, cloth = INK.indigo) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (m.t) {
    ctx.translate(m.t.x, m.t.y);
    ctx.scale(m.t.s, m.t.s);
  }
  ctx.fillStyle = ink;
  ctx.fill(new Path2D(m.fill));
  if (m.holes) {
    ctx.fillStyle = cloth;
    ctx.fill(new Path2D(m.holes));
  }
  if (m.dots) {
    ctx.fillStyle = ink;
    ctx.fill(new Path2D(m.dots));
  }
  ctx.restore();
}

/** Speckle a region so flat colour looks pressed by hand. */
function grain(ctx, x, y, w, h, color, n, rand) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) ctx.fillRect(x + rand() * w, y + rand() * h, 1 + rand() * 2.2, 1 + rand() * 2.2);
}

const caveShade = (score) => (score >= 85 ? INK.abyss : score >= 65 ? INK.night : score >= 45 ? INK.deep : score >= 25 ? INK.indigo : INK.wash);

function tile(ctx, mode, q, x, y, w, h, rand) {
  const res = q?.state === 'done' ? q.result : null;
  const bg = mode === 'jaskyna' ? (res?.valid ? caveShade(res.score) : INK.deep) : INK.deep;
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  if (!res) {
    // not played: an empty dotted frame
    ctx.strokeStyle = INK.resist;
    ctx.setLineDash([3, 9]);
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 14, y + 14, w - 28, h - 28);
    ctx.setLineDash([]);
  } else if (mode === 'stado') {
    // the kite at its height over a strip of roofs, as in the app's day tiles
    const k = Math.min(w, h) / 100;
    ctx.fillStyle = INK.indigo;
    ctx.fillRect(x, y + h - 8 * k, w, 8 * k);
    for (const rx of [0.08, 0.7]) ctx.fill(new Path2D(`M${x + rx * w} ${y + h - 8 * k}l${8 * k} ${-7 * k}l${8 * k} ${7 * k}z`));
    const ky = y + (res.valid ? h - 24 * k - (res.score / 100) * (h - 52 * k) : h - 16 * k);
    const kx = x + w * (res.valid ? 0.55 : 0.5);
    ctx.strokeStyle = INK.resist;
    ctx.lineWidth = 1.8 * k;
    ctx.setLineDash([2.5 * k, 3 * k]);
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, y + h - 4 * k);
    ctx.quadraticCurveTo(kx - 10 * k, ky + 34 * k, kx, ky + 6 * k);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(kx, ky);
    if (!res.valid) ctx.rotate((-70 * Math.PI) / 180);
    stampAt(ctx, kite(12), 0, 0, k, INK.saffron, bg);
    ctx.restore();
  } else if (mode === 'jaskyna') {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = bg === INK.wash ? INK.indigo : INK.wash;
    ctx.fill(new Path2D(teeth(w, 22, 0)));
    ctx.restore();
    const depth = res.valid ? res.score / 100 : 0.05;
    const ly = y + 48 + depth * (h - 86);
    ctx.strokeStyle = INK.resist;
    ctx.lineWidth = 4;
    ctx.setLineDash([4, 7]);
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + 24);
    ctx.lineTo(x + w / 2, ly - 22);
    ctx.stroke();
    ctx.setLineDash([]);
    if (res.foundTreasure) stampAt(ctx, rosette(34), x + w / 2, ly, 1, INK.resist, bg);
    else if (res.valid) stampAt(ctx, sun(26), x + w / 2, ly, 1, INK.resist, bg);
    else {
      ctx.fillStyle = INK.resist;
      for (let i = 0; i < 5; i++) ctx.fill(new Path2D(`M${x + w / 2 - 50 + i * 22} ${y + 70 + (i % 2) * 18} l10 16 l-20 0z`));
    }
    ctx.fillStyle = INK.resist;
    ctx.font = '30px "Young Serif"';
    ctx.textAlign = 'left';
    if (res.valid) ctx.fillText(`${res.meters} m`, x + 16, y + 62);
  } else {
    // vlak: track, station post, locomotive stopped by the delay
    const ty = y + h - 66;
    ctx.fillStyle = INK.resist;
    ctx.fill(new Path2D(rect(x, ty + 40, w, 4)));
    for (let k = x - 6; k < x + w; k += 22) ctx.fill(new Path2D(rect(k, ty + 36, 8, 12)));
    const sx = x + w - 104;
    ctx.fill(new Path2D(rect(sx - 2, ty - 50, 4, 90)));
    ctx.fill(new Path2D(rect(sx - 26, ty - 70, 52, 26)));
    if (res.valid) {
      const off = Math.min(w - 180, Math.sqrt(res.delay || 0) * 26);
      stampAt(ctx, loco(), sx - off - 4, ty - 8, 1.1, INK.resist, bg);
      ctx.font = '30px "Young Serif"';
      ctx.textAlign = 'left';
      ctx.fillText(res.delay === 0 ? 'načas' : `+${res.delay}`, x + 16, y + 40);
    } else {
      ctx.font = '34px "Young Serif"';
      ctx.textAlign = 'left';
      ctx.fillText('zrušený', x + 16, y + 44);
    }
  }
  grain(ctx, x, y, w, h, 'rgba(241,236,223,.10)', 160, rand);
  ctx.restore();
  // score stamped in the corner
  if (res) {
    ctx.fillStyle = INK.saffron;
    ctx.fillRect(x + w - 74, y + h - 52, 74, 52);
    ctx.fillStyle = INK.indigo;
    ctx.font = '34px "Young Serif"';
    ctx.textAlign = 'center';
    ctx.fillText(String(res.score), x + w - 37, y + h - 14);
  }
}

export async function shareImage(t, { nick, streak, host } = {}) {
  await Promise.all([document.fonts.load('40px "Young Serif"'), document.fonts.load('700 20px Atkinson')]);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const rand = seeded(t.num * 7919 + 17);

  // cloth
  ctx.fillStyle = INK.indigo;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(0,0,0,.07)';
  for (let x = 0; x < W; x += 4) ctx.fillRect(x, 0, 1, H);
  ctx.fillStyle = 'rgba(255,255,255,.022)';
  for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);

  // header: the word stamped three times with less ink
  ctx.fillStyle = INK.resist;
  stampAt(ctx, echo(40), 98, 112, 1);
  ctx.textAlign = 'left';
  ctx.font = '108px "Young Serif"';
  ctx.fillText('ozvena', 152, 146);
  const w1 = ctx.measureText('ozvena').width;
  ctx.globalAlpha = 0.5;
  ctx.font = '74px "Young Serif"';
  ctx.fillText('vena', 152 + w1 + 14, 146);
  const w2 = ctx.measureText('vena').width;
  ctx.globalAlpha = 0.22;
  ctx.font = '52px "Young Serif"';
  ctx.fillText('na', 152 + w1 + w2 + 26, 146);
  ctx.globalAlpha = 1;
  ctx.font = '700 26px Atkinson';
  ctx.fillText(`HRA Č. ${t.num}  ·  ${t.day.split('-').reverse().join('. ')}`.toUpperCase(), 64, 206);

  // three rows of tiles
  const gx = 64;
  const tw = (W - gx * 2 - 2 * 20) / 3;
  const th = 200;
  let y = 246;
  for (const [m, name] of MODES) {
    const qs = t.modes[m].questions;
    const sum = qs.reduce((s, q) => s + (q.result?.score || 0), 0);
    ctx.fillStyle = INK.resist;
    ctx.textAlign = 'left';
    ctx.font = '44px "Young Serif"';
    ctx.fillText(name, gx, y + 40);
    ctx.textAlign = 'right';
    ctx.font = '700 26px Atkinson';
    ctx.fillText(`${sum} b`, W - gx, y + 38);
    y += 58;
    qs.forEach((q, i) => tile(ctx, m, q, gx + i * (tw + 20), y, tw, th, rand));
    y += th + 24;
  }

  // flower border and total
  for (let x = 40; x < W; x += 52) stampAt(ctx, flower(20), x, y + 6, 0.5);
  const total = new Intl.NumberFormat('sk-SK').format(t.total || 0);
  ctx.fillStyle = INK.resist;
  ctx.textAlign = 'left';
  ctx.font = '120px "Young Serif"';
  ctx.fillText(total, gx, y + 140);
  const tw2 = ctx.measureText(total).width;
  ctx.font = '48px "Young Serif"';
  ctx.fillText('bodov', gx + tw2 + 16, y + 140);
  ctx.textAlign = 'right';
  ctx.font = '700 28px Atkinson';
  if (nick) ctx.fillText(nick, W - gx, y + 84);
  if (streak > 1) ctx.fillText(`séria ${streak} dní`, W - gx, y + 122);
  ctx.globalAlpha = 0.75;
  ctx.font = '700 26px Atkinson';
  ctx.fillText(host || 'ozvena', W - gx, H - 40);
  ctx.globalAlpha = 1;
  grain(ctx, 0, 0, W, H, 'rgba(241,236,223,.06)', 2600, rand);

  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}
