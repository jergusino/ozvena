// Ozvena front end. Plain ES modules, no build step.
import { stadoScene, jaskynaScene, vlakScene, homeScene, cardArt, tileArt, icon } from './scenes.js';
import { installPatterns } from './motifs.js';
import { shareImage } from './share-card.js';

installPatterns();

const MODES = {
  stado: {
    name: 'Šarkan',
    emoji: '🪁',
    short: 'Napíš to, čo napíšu všetci.',
    rule: 'Napíš odpoveď, ktorú napíše čo najviac ľudí. Čím viac ľudí napíše to isté, tým viac vetra a tým vyššie vyletí tvoj šarkan.',
  },
  jaskyna: {
    name: 'Jaskyňa',
    emoji: '🦇',
    short: 'Napíš to, na čo nikto nepríde.',
    rule: 'Napíš správnu odpoveď, na ktorú príde málokto. Čím vzácnejšia, tým hlbšie zídeš. Na dne čaká poklad.',
  },
  vlak: {
    name: 'Vlak',
    emoji: '🚂',
    short: 'Trafíš sa presne do roku?',
    rule: 'Napíš vec, ktorej rok vzniku je čo najbližšie k cieľovému roku. Každý rok vedľa = meškanie.',
  },
};
const ORDER = ['stado', 'jaskyna', 'vlak'];
const REASONS = {
  late: 'Čas vypršal.',
  empty: 'Bez odpovede.',
  invalid: 'Toto do kategórie nepatrí.',
  cached: 'Toto do kategórie nepatrí.',
  ai_unavailable: 'Odpoveď sa teraz nedala overiť. Prepáč, počíta sa za 0.',
};

// ---------------------------------------------------------------- helpers
const app = document.getElementById('app');

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

let toastTimer;
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

const store = {
  get secret() {
    try {
      return localStorage.getItem('ozvena.secret');
    } catch {
      return null;
    }
  },
  set secret(v) {
    try {
      if (v) localStorage.setItem('ozvena.secret', v);
      else localStorage.removeItem('ozvena.secret');
    } catch {
      /* private mode */
    }
  },
  flag(k, v) {
    try {
      if (v === undefined) return localStorage.getItem('ozvena.' + k) === '1';
      localStorage.setItem('ozvena.' + k, v ? '1' : '0');
    } catch {
      return false;
    }
  },
};

// On GitHub Pages the page and the API live on different hosts.
const API_BASE = location.hostname === 'ozvena.jergusino.com' || location.hostname.endsWith('.github.io') ? 'https://ozvena-api.jergusino.com' : '';

async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (store.secret) headers.authorization = 'Bearer ' + store.secret;
  if (body) headers['content-type'] = 'application/json';
  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error('Si offline? Skús znova.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Niečo sa pokazilo.');
    err.status = res.status;
    throw err;
  }
  return data;
}

const fmtNum = (n) => new Intl.NumberFormat('sk-SK').format(n || 0);
const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
const years = (n) => `${n} ${plural(n, 'rok', 'roky', 'rokov')}`;

function logo() {
  return h('a', { href: '#/', class: 'logo', 'aria-label': 'Ozvena, domov' }, icon('echo'), h('span', { class: 'logo-word' }, 'ozvena', h('i', {}, 'vena'), h('i', {}, 'na')));
}

const closeBtn = () => h('button', { class: 'close', 'aria-label': 'Zavrieť', onclick: () => go('#/') }, icon('close'));
function pipEmpty() {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 22 22');
  el.innerHTML = '<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2 3"/>';
  return el;
}

// ---------------------------------------------------------------- shell
// Every screen except play: masthead (with the nav on wide screens), content, dock (nav on phones).
const NAV = [
  ['home', '#/', 'echo', 'Dnes'],
  ['board', '#/rebricek', 'podium', 'Rebríček'],
  ['leagues', '#/partie', 'group', 'Partie'],
  ['profile', '#/profil', 'person', 'Profil'],
];
const navLink = (active) => ([key, href, ic, label]) => h('a', { href, class: active === key ? 'on' : '', 'aria-current': active === key ? 'page' : null }, icon(ic), label);

function shell(active, ...content) {
  // a full-bleed piece (the home valley) goes edge to edge above the page column
  const bleed = content[0]?.classList?.contains('bleed') ? content.shift() : null;
  return h(
    'div',
    { class: 'shell' },
    h(
      'header',
      { class: 'masthead' },
      h(
        'div',
        { class: 'wrap bar' },
        logo(),
        h('nav', { class: 'topnav', 'aria-label': 'Hlavná navigácia' }, NAV.map(navLink(active))),
        h('div', { class: 'chips' }, me?.streak ? h('span', { class: 'chip', title: 'Dni v rade' }, icon('flame'), String(me.streak)) : null),
      ),
    ),
    bleed,
    h('main', { class: `wrap page${bleed ? ' after-bleed' : ''}` }, ...content),
    h('nav', { class: 'dock', 'aria-label': 'Navigácia' }, h('div', { class: 'in' }, NAV.map(navLink(active)))),
  );
}

const initial = (nick) => ([...(nick || '?').trim()][0] || '?').toUpperCase();
function modal(content, { onClose, closable = true } = {}) {
  const wrap = h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'modal on-paper' }, content));
  const onKey = (e) => e.key === 'Escape' && close();
  const close = () => {
    wrap.remove();
    document.removeEventListener('keydown', onKey);
    onClose?.();
  };
  if (closable) {
    wrap.addEventListener('click', (e) => e.target === wrap && close());
    document.addEventListener('keydown', onKey);
  }
  document.body.appendChild(wrap);
  wrap.querySelector('input,button')?.focus();
  return close;
}

// ---------------------------------------------------------------- state
let me = null;
let todayCache = null;

async function loadMe() {
  if (!store.secret) return (me = null);
  try {
    me = await api('/api/me');
  } catch (e) {
    if (e.status === 401) store.secret = null;
    me = null;
  }
  return me;
}

async function loadToday() {
  todayCache = await api('/api/today');
  return todayCache;
}

/** Make sure we have a player. Shows the welcome dialog if needed. */
function ensurePlayer() {
  if (me) return Promise.resolve(me);
  return new Promise((resolve, reject) => {
    const input = h('input', { class: 'input', maxlength: 20, placeholder: 'napr. Bystrý orol', autocomplete: 'off', 'aria-label': 'Prezývka' });
    const err = h('p', { class: 'small err', role: 'alert' });
    const go = h('button', { class: 'btn ink block', type: 'submit' }, 'Hrať');
    let done = false;
    const form = h(
      'form',
      {
        onsubmit: async (e) => {
          e.preventDefault();
          go.disabled = true;
          err.textContent = '';
          try {
            const nick = input.value.trim();
            const p = await api('/api/player', { method: 'POST', body: nick ? { nick } : {} });
            store.secret = p.secret;
            await loadMe();
            done = true;
            close();
            toast(`Vitaj, ${p.nick}!`);
            resolve(me);
          } catch (ex) {
            err.textContent = ex.message;
            go.disabled = false;
          }
        },
      },
      h('h2', {}, 'Vitaj v Ozvene'),
      h('p', { class: 'muted' }, 'Tri hry denne. Každý deň nové otázky pre všetkých rovnaké. Vyber si prezývku pre rebríček, alebo nechaj prázdne a dáme ti náhodnú.'),
      h('div', { class: 'field' }, h('label', {}, 'Prezývka'), input, err),
      go,
      h('p', { class: 'small muted', style: 'margin:16px 0 0' }, 'Žiadny e-mail, žiadna registrácia. Tvoj účet je len náhodný kód v tomto prehliadači. ', h('a', { href: '#/sukromie' }, 'Súkromie')),
    );
    const close = modal(form, {
      onClose: () => {
        if (!done) reject(new Error('cancel'));
      },
    });
  });
}

// ---------------------------------------------------------------- share
function shareText(t) {
  const lines = [`Ozvena č. ${t.num}`];
  for (const m of ORDER) {
    const qs = t.modes[m].questions;
    const done = qs.filter((q) => q.state === 'done');
    if (!done.length) continue;
    const sum = done.reduce((s, q) => s + (q.result?.score || 0), 0);
    let marks = '';
    if (m === 'stado') marks = qs.map((q) => (q.state !== 'done' ? '▫️' : q.result.score >= 80 ? '🟩' : q.result.score >= 40 ? '🟨' : q.result.score > 0 ? '🟧' : '💨')).join('');
    if (m === 'jaskyna') {
      const deepest = Math.max(...done.map((q) => q.result.meters || 0));
      marks = `${done.some((q) => q.result.foundTreasure) ? '💎 ' : ''}${deepest} m`;
    }
    if (m === 'vlak') marks = qs.map((q) => (q.state !== 'done' ? '–' : q.result.valid ? (q.result.delay === 0 ? '⏱️' : `+${q.result.delay}`) : '❌')).join(' · ');
    lines.push(`${MODES[m].emoji} ${MODES[m].name} ${marks} → ${sum}`);
  }
  lines.push(`Spolu ${fmtNum(t.total)} b${me?.streak > 1 ? ` · 🔥${me.streak}` : ''}`);
  lines.push(location.origin);
  return lines.join('\n');
}

async function shareTextOnly(t) {
  const text = shareText(t);
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ text });
      return;
    }
    await navigator.clipboard.writeText(text);
    toast('Skopírované. Pošli to partii!');
  } catch (e) {
    if (e?.name !== 'AbortError') toast('Nepodarilo sa zdieľať.');
  }
}

/** Share sheet: the printed swatch of today's game (for stories) plus the text version (for chats). */
async function share(t) {
  const img = h('img', { class: 'share-preview', alt: 'Tvoj dnešný vzor' });
  const acts = h('div', { style: 'display:grid;gap:8px' }, h('p', { class: 'muted' }, 'Tlačím tvoj vzor…'));
  const close = modal(h('div', {}, h('span', { class: 'kicker' }, `Hra č. ${t.num}`), h('h2', {}, 'Tvoj dnešný vzor'), img, acts));
  let blob;
  try {
    blob = await shareImage(t, { nick: me?.nick, streak: me?.streak, host: location.host });
  } catch {
    acts.replaceChildren(h('button', { class: 'btn ink block', onclick: () => shareTextOnly(t) }, 'Zdieľať ako text'));
    return;
  }
  const url = URL.createObjectURL(blob);
  img.src = url;
  const file = new File([blob], `ozvena-${t.day}.png`, { type: 'image/png' });
  const canFiles = navigator.canShare?.({ files: [file] });
  acts.replaceChildren(
    canFiles
      ? h(
          'button',
          {
            class: 'btn ink block',
            onclick: async () => {
              try {
                await navigator.share({ files: [file], text: shareText(t) });
              } catch (e) {
                if (e?.name !== 'AbortError') toast('Nepodarilo sa zdieľať.');
              }
            },
          },
          'Zdieľať obrázok',
        )
      : h('a', { class: 'btn ink block', href: url, download: `ozvena-${t.day}.png` }, 'Stiahnuť obrázok'),
    h('button', { class: 'btn ghost block', onclick: () => shareTextOnly(t) }, 'Kopírovať ako text'),
    h('button', { class: 'linkbtn', onclick: () => close() }, 'Zavrieť'),
  );
}

// ---------------------------------------------------------------- home
function countdown(ms) {
  const hrs = Math.floor(ms / 3600000);
  return hrs >= 1 ? `o ${hrs} h` : 'o chvíľu';
}

async function renderHome() {
  const [t] = await Promise.all([loadToday(), loadMe()]);
  const date = new Intl.DateTimeFormat('sk-SK', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Bratislava' }).format(new Date());
  const anyDone = ORDER.some((m) => t.modes[m].questions.some((q) => q.state === 'done'));
  const allDone = ORDER.every((m) => t.modes[m].questions.every((q) => q.state === 'done'));
  const next = ORDER.find((m) => t.modes[m].questions.some((q) => q.state !== 'done'));

  // today's cloth: one printed square per question
  const print = h(
    'div',
    { class: 'print' },
    ORDER.map((m) => {
      const qs = t.modes[m].questions;
      const done = qs.filter((q) => q.state === 'done');
      const pts = done.reduce((s, q) => s + (q.result?.score || 0), 0);
      return h(
        'a',
        { class: 'print-row', href: `#/hra/${m}`, 'aria-label': `${MODES[m].name}: ${done.length} z ${qs.length}, ${pts} bodov` },
        h('div', { class: 'print-head' }, h('span', {}, icon(m), MODES[m].name), h('span', {}, done.length ? `${pts} b` : '')),
        h('div', { class: 'print-tiles' }, qs.map((q) => tileArt(m, q.state === 'done' ? q.result : null))),
      );
    }),
  );
  const cta = allDone
    ? h('button', { class: 'btn hero-go', onclick: () => share(t) }, 'Zdieľať dnešný vzor')
    : h('a', { class: 'btn hero-go', href: `#/hra/${next}` }, icon(next), `${anyDone ? 'Pokračuj' : 'Hrať'}: ${MODES[next].name}`, icon('arrow'));
  const hero = h(
    'section',
    { class: 'hero bleed' },
    h(
      'div',
      { class: 'wrap hero-in' },
      h('span', { class: 'kicker' }, date),
      h('h1', {}, `Hra č. ${t.num}`),
      h('p', { class: 'sub' }, allDone ? `Dnes máš hotovo: ${fmtNum(t.total)} bodov. Nové otázky ${countdown(t.msLeftApprox)}.` : `Tri hry, v každej tri otázky. Nové otázky ${countdown(t.msLeftApprox)}.`),
      cta,
      h('div', { class: 'hero-links' }, h('a', { class: 'chip', href: '#/ako' }, icon('echo'), 'Ako hrať'), h('a', { class: 'chip', href: '#/rebricek' }, icon('podium'), 'Rebríček')),
    ),
    h('div', { class: 'hero-land' }, homeScene(innerWidth < 700 ? 150 : 220)),
  );
  const cloth = h(
    'section',
    { class: 'daycloth', 'aria-label': 'Dnešný vzor' },
    h('p', { class: 'kicker cloth-title' }, 'Tvoj dnešný vzor'),
    print,
    anyDone
      ? h(
          'div',
          { class: 'daytotal' },
          h('div', {}, h('span', { class: 'kicker' }, allDone ? 'Dnešný výsledok' : 'Zatiaľ dnes'), h('div', { class: 'big' }, fmtNum(t.total), h('small', {}, 'bodov'))),
          h('button', { class: 'btn small', onclick: () => share(t) }, 'Zdieľať'),
        )
      : h('p', { class: 'hint' }, 'Každá odpoveď vytlačí jeden štvorec. Na konci dňa máš vzor, ktorý môžeš poslať partii.'),
  );

  const modes = h(
    'div',
    { class: 'modes' },
    ORDER.map((m) => {
      const qs = t.modes[m].questions;
      const done = qs.filter((q) => q.state === 'done');
      const pts = done.reduce((s, q) => s + (q.result?.score || 0), 0);
      const finished = done.length === qs.length;
      const state = finished ? 'done' : m === next ? 'next' : 'later';
      const status = finished ? 'Hotovo' : done.length ? `${done.length} z ${qs.length}` : `${qs.length} otázky · ${t.modes[m].seconds} s`;
      return h(
        'button',
        { class: `mode ${m} ${state}`, onclick: () => go(`#/hra/${m}`), 'aria-label': `${MODES[m].name}: ${MODES[m].short} ${status}.` },
        h('span', { class: 'medal' }, cardArt(m)),
        h(
          'span',
          { class: 'mode-text' },
          h('span', { class: 'mode-name' }, MODES[m].name),
          h('span', { class: 'mode-rule' }, MODES[m].short),
          h('span', { class: 'mode-status' }, h('span', { class: 'pips' }, qs.map((q) => h('i', { class: q.state === 'done' ? 'on' : '' }))), status),
        ),
        h(
          'span',
          { class: 'mode-act' },
          state === 'next'
            ? h('span', { class: 'go' }, done.length ? 'Pokračuj' : 'Hrať', icon('arrow'))
            : finished
              ? h('span', { class: 'pts' }, String(pts), h('small', {}, 'b'))
              : h('span', { class: 'later' }, icon('arrow')),
        ),
      );
    }),
  );

  const yest = h('div');
  const board = h('div');
  mount(
    shell(
      'home',
      hero,
      h(
        'div',
        { class: 'home' },
        h('section', { class: 'stack' }, h('p', { class: 'kicker label' }, 'Dnešné hry'), modes),
        cloth,
        board,
        yest,
        h(
          'footer',
          { class: 'links' },
          h('a', { href: '#/ako' }, 'Ako hrať'),
          h('a', { href: '#/sukromie' }, 'Súkromie'),
          h('a', { href: 'https://github.com/jergusino/ozvena', rel: 'noopener' }, 'Zdrojový kód'),
        ),
      ),
    ),
  );
  if (!me && !store.flag('welcomed')) {
    store.flag('welcomed', true);
    ensurePlayer().then(() => renderHome()).catch(() => {});
  }
  // leaderboard preview and yesterday's echo, loaded after the page is visible
  api('/api/leaderboard?period=day')
    .then((d) => {
      if (!d.rows?.length) return;
      const top = d.rows.slice(0, 5);
      if (d.mine && !top.some((r) => r.me)) top.push(d.mine);
      board.appendChild(
        h(
          'section',
          { class: 'card on-paper' },
          h('div', { class: 'card-head' }, h('h3', {}, 'Rebríček dnes'), h('a', { href: '#/rebricek' }, 'Celý rebríček')),
          h(
            'ol',
            { class: 'mini-lb' },
            top.map((r) => h('li', { class: r.me ? 'me' : '' }, h('span', { class: 'rank' }, String(r.rank)), h('span', { class: 'nick' }, r.nick), h('span', { class: 'pts' }, fmtNum(r.total)))),
          ),
        ),
      );
    })
    .catch(() => {});
  api('/api/yesterday')
    .then((y) => {
      if (!y.questions?.length) return;
      yest.appendChild(
        h(
          'section',
          { class: 'card on-paper' },
          h('h3', {}, 'Včerajšia ozvena'),
          h(
            'div',
            { class: 'yest' },
            y.questions.map((q) =>
              h(
                'div',
                { class: 'q' },
                h('b', {}, icon(q.mode), q.prompt),
                q.mode === 'vlak'
                  ? h('span', { class: 'small muted' }, q.best.length ? 'Najbližšie: ' + q.best.map((b) => `${b.canonical} (${b.year})`).join(', ') : 'Nikto nehral.')
                  : h(
                      'span',
                      { class: 'small muted' },
                      q.top.length ? 'Najčastejšie: ' + q.top.map((a) => `${a.canonical} ${String(a.pct).replace('.', ',')} %`).join(', ') : 'Nikto nehral.',
                      q.treasure ? ` · Poklad: ${q.treasure}` : '',
                    ),
              ),
            ),
          ),
        ),
      );
    })
    .catch(() => {});
}

// ---------------------------------------------------------------- play
const SCENES = {
  stado: (target, readout) => stadoScene({ readout }),
  jaskyna: (target, readout) => jaskynaScene({ readout }),
  vlak: (target, readout) => vlakScene(target, { readout }),
};
// what the little instrument in the corner measures, the hint under each question, the verb on the button
const STAT = { stado: 'Výška', jaskyna: 'Hĺbka', vlak: 'Rok' };
const HINT = { stado: '▲ čím viac ľudí napíše to isté, tým vyššie ▲', jaskyna: '▼ čím vzácnejšia odpoveď, tým hlbšie ▼', vlak: '◂ čím bližšie k roku, tým menej meškáš ▸' };
const VERB = { stado: 'Pustiť ▲', jaskyna: 'Spustiť ▼', vlak: 'Vypraviť ▸' };

/** The play bar: close and the instrument on the left, progress in the middle, points on the right. */
function playBar(mode, caption, progress, statVal, scoreVal) {
  return h(
    'header',
    { class: 'play-bar' },
    h(
      'div',
      { class: 'hud' },
      h('div', { class: 'hud-l' }, closeBtn(), h('div', { class: 'stat' }, h('span', {}, STAT[mode]), statVal)),
      h('div', { class: 'hud-c' }, progress, h('span', { class: 'hud-cap' }, caption)),
      h('div', { class: 'hud-r' }, h('div', { class: 'stat' }, h('span', {}, 'Body'), scoreVal)),
    ),
  );
}

async function renderPlay(mode) {
  if (!MODES[mode]) return go('#/');
  try {
    await ensurePlayer();
  } catch {
    return go('#/');
  }
  const t = await loadToday();
  const qs = t.modes[mode].questions;
  const idx = qs.findIndex((q) => q.state !== 'done');
  if (idx < 0) return renderModeSummary(mode, t);
  const q = qs[idx];

  const statVal = h('b', {}, '—');
  const before = qs.reduce((s, x) => s + (x.state === 'done' ? x.result?.score || 0 : 0), 0);
  const scoreVal = h('b', {}, String(before));
  const readout = (v) => (statVal.textContent = v);
  const sceneBox = h('div', { class: 'stage' });
  let scene = SCENES[mode](undefined, readout);
  sceneBox.appendChild(scene.el);
  const progress = h(
    'div',
    { class: 'progress', 'aria-label': `Otázka ${idx + 1} z ${qs.length}` },
    qs.map((x, i) => (x.state === 'done' ? icon('flower') : i === idx ? icon('echo') : pipEmpty())),
  );
  const top = h('div');
  const mid = h('div');
  const dock = h('div');
  mount(playFrame(mode, playBar(mode, `${MODES[mode].name} · ${idx + 1} z ${qs.length}`, progress, statVal, scoreVal), sceneBox, { top, mid, dock }));

  const card = (...body) => h('div', { class: 'qcard on-paper' }, ...body);
  const showIntro = () => {
    mid.replaceChildren();
    top.replaceChildren(
      card(
        h('span', { class: 'kicker' }, `Otázka ${idx + 1} z ${qs.length} · ${t.modes[mode].seconds} sekúnd`),
        h('p', { class: 'prompt' }, idx === 0 ? MODES[mode].short : 'Pripravený na ďalšiu?'),
        h('p', { class: 'rule' }, MODES[mode].rule),
      ),
    );
    dock.replaceChildren(h('button', { class: 'btn hero-go block cta', onclick: begin }, idx === 0 ? 'Začať' : 'Ďalšia otázka'));
    dock.querySelector('button').focus();
  };

  async function begin() {
    dock.querySelector('button').disabled = true;
    let st;
    try {
      st = await api('/api/start', { method: 'POST', body: { qid: q.id } });
    } catch (e) {
      toast(e.message);
      return showIntro();
    }
    if (st.answered) return showResult(st.result);
    if (mode === 'vlak') {
      scene = SCENES.vlak(st.target, readout);
      sceneBox.replaceChildren(scene.el);
    }
    askQuestion(st);
  }

  function askQuestion(st) {
    const offset = st.serverNow - Date.now();
    const total = st.seconds * 1000;
    const input = h('input', { class: 'input', maxlength: 40, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send', placeholder: 'Tvoja odpoveď…', 'aria-label': 'Tvoja odpoveď' });
    // a ring of stamped dots, one per second
    const timerNum = h('span', {}, String(st.seconds));
    const timer = h('div', { class: 'timer', 'aria-hidden': 'true' });
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ring.setAttribute('viewBox', '0 0 58 58');
    const dots = [];
    for (let i = 0; i < st.seconds; i++) {
      const a = (i / st.seconds) * 2 * Math.PI - Math.PI / 2;
      const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      c.setAttribute('cx', (29 + Math.cos(a) * 25).toFixed(2));
      c.setAttribute('cy', (29 + Math.sin(a) * 25).toFixed(2));
      c.setAttribute('r', '2.6');
      ring.appendChild(c);
      dots.push(c);
    }
    timer.append(ring, timerNum);
    let blurred = false;
    let sent = false;
    const onVis = () => {
      if (document.hidden) blurred = true;
    };
    document.addEventListener('visibilitychange', onVis);
    const send = async () => {
      if (sent) return;
      sent = true;
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVis);
      const text = input.value.trim();
      listen(text);
      const t0 = Date.now();
      try {
        const r = await api('/api/answer', { method: 'POST', body: { qid: q.id, text, blurred } });
        await new Promise((res) => setTimeout(res, Math.max(0, 1100 - (Date.now() - t0))));
        await showResult(r.result);
      } catch (e) {
        toast(e.message);
        sent = false;
        askQuestion(st);
      }
    };
    const update = () => {
      const left = Math.max(0, st.deadline - (Date.now() + offset));
      const secs = Math.ceil(left / 1000);
      dots.forEach((d, i) => d.classList.toggle('gone', i >= Math.round((secs / (total / 1000)) * dots.length)));
      timerNum.textContent = String(secs);
      timer.classList.toggle('hurry', left < 5000);
      if (left <= 0) send();
    };
    const tick = setInterval(update, 200);
    mid.replaceChildren();
    top.replaceChildren(card(h('span', { class: 'kicker' }, `Otázka ${idx + 1} z ${qs.length}`), h('p', { class: 'prompt' }, st.prompt), h('p', { class: 'hint' }, HINT[mode])));
    dock.replaceChildren(
      h(
        'form',
        {
          class: 'answer-row',
          onsubmit: (e) => {
            e.preventDefault();
            if (input.value.trim()) send();
            else input.focus();
          },
        },
        timer,
        input,
        h('button', { class: 'btn hero-go go-btn', type: 'submit' }, VERB[mode]),
      ),
    );
    update();
    input.focus();
  }

  function listen(text) {
    top.replaceChildren();
    dock.replaceChildren();
    mid.replaceChildren(
      h(
        'div',
        { class: 'res' },
        h('div', { class: 'echo' }, [0, 1, 2, 3].map(() => h('span', { class: 'word' }, text || '…'))),
        h('p', { class: 'listen' }, mode === 'stado' ? 'Zisťujem, odkiaľ fúka vietor…' : mode === 'jaskyna' ? 'Počúvam ozvenu z hĺbky…' : 'Hľadám v cestovnom poriadku…'),
      ),
    );
  }

  async function showResult(res) {
    top.replaceChildren();
    mid.replaceChildren();
    dock.replaceChildren();
    await scene.play(res);
    const last = idx === qs.length - 1;
    const pc = (n) => `${String(n).replace('.', ',')} %`;
    const extra = [];
    if (mode === 'stado' && res.top?.length) {
      // what the others wrote, your answer marked in saffron
      const topA = res.top.slice(0, 3);
      const mine = res.valid && topA.some((a) => a.canonical === res.canonical);
      extra.push(
        h(
          'ol',
          { class: 'toplist', 'aria-label': 'Najčastejšie odpovede' },
          topA.map((a) => h('li', { class: res.valid && a.canonical === res.canonical ? 'me' : '' }, h('span', {}, a.canonical), h('i', {}), h('b', {}, pc(a.pct)))),
          res.valid && !mine ? h('li', { class: 'me' }, h('span', {}, `Ty: ${res.canonical}`), h('i', {}), h('b', {}, pc(res.pct))) : null,
        ),
      );
    }
    if (mode === 'jaskyna') {
      if (res.valid && !res.foundTreasure) extra.push(h('p', { class: 'res-extra' }, `Túto odpoveď dá asi ${pc(res.pct)} hráčov.`));
      extra.push(h('p', { class: 'res-extra' }, res.foundTreasure ? 'Trafil si dnešný poklad na dne!' : 'Poklad na dne sa odhalí zajtra vo Včerajšej ozvene.'));
    }
    if (mode === 'vlak' && res.valid) {
      extra.push(
        h(
          'div',
          { class: 'board', 'aria-label': 'Tabuľa odchodov' },
          h('div', { class: 'row2' }, h('span', { class: 'lbl' }, 'cieľ'), flap(String(res.target))),
          h('div', { class: 'row2' }, h('span', { class: 'lbl' }, 'tvoj vlak'), flap(String(res.year))),
        ),
      );
    }
    const dist = !res.valid ? '' : mode === 'stado' ? `${res.score * 5} m` : mode === 'jaskyna' ? `${res.meters} m` : res.delay === 0 ? 'načas' : years(res.delay);
    const reportBtn = h(
      'button',
      {
        class: 'linkbtn',
        onclick: async () => {
          reportBtn.disabled = true;
          reportBtn.textContent = res.valid ? 'Posielam…' : 'Porota dvoch ďalších AI rozhoduje…';
          try {
            const r = await api('/api/report', { method: 'POST', body: { qid: q.id } });
            if (r.accepted) {
              toast('Odvolanie uznané! Odpoveď platí.');
              scene = SCENES[mode](r.result.target, readout);
              sceneBox.replaceChildren(scene.el);
              return showResult(r.result);
            }
            reportBtn.textContent = r.appealed ? 'Porota trvá na svojom. Nahlásené na kontrolu.' : 'Nahlásené, pozrieme sa na to.';
          } catch (e) {
            reportBtn.textContent = e.status === 429 ? 'Dnes už nemáš odvolania (max 3).' : e.message;
          }
        },
      },
      res.valid ? 'Nesúhlasím s hodnotením' : res.appealed ? '' : 'Nesúhlasím, odpoveď je správna',
    );
    mid.replaceChildren(
      h(
        'div',
        { class: 'res', role: 'status' },
        h('p', { class: 'res-tier' }, res.tier.label),
        res.raw ? h('p', { class: 'res-ans' }, `„${res.valid ? res.canonical : res.raw}“`) : null,
        !res.valid ? h('p', { class: 'res-why' }, REASONS[res.reason] || REASONS.invalid) : null,
        h('p', { class: 'res-pts' }, h('b', {}, `+${res.score} b`), dist ? h('span', {}, ` · ${dist}`) : null),
        h('p', { class: 'res-note' }, res.tier.note),
        extra,
      ),
    );
    scoreVal.textContent = String(before + res.score);
    dock.replaceChildren(
      h('button', { class: 'btn hero-go block cta', onclick: () => (last ? renderModeSummary(mode) : renderPlay(mode)) }, last ? 'Výsledky' : 'Ďalšia otázka'),
      res.raw && !res.appealed && res.reason !== 'late' ? h('div', { class: 'center dock-link' }, reportBtn) : null,
    );
    dock.querySelector('.cta').focus();
  }

  if (q.state === 'started' || q.state === 'expired') begin();
  else showIntro();
}

/** Split-flap style text that settles letter by letter. */
function flap(text) {
  const el = h('span', { class: 'flaps', 'aria-label': text });
  const chars = 'ABCDEFGHIJKLMNOPRSTUVZ0123456789';
  [...text].forEach((ch, i) => {
    const c = h('span', { class: ch === ' ' ? 'flap sp' : 'flap', 'aria-hidden': 'true' }, ch === ' ' ? ' ' : chars[i % chars.length]);
    el.appendChild(c);
    if (ch === ' ') return;
    let n = 0;
    const steps = 6 + i * 2;
    const timer = setInterval(() => {
      n++;
      c.textContent = n >= steps ? ch : chars[Math.floor(Math.random() * chars.length)];
      if (n >= steps) clearInterval(timer);
    }, 45);
  });
  return el;
}

async function renderModeSummary(mode, t) {
  t = t || (await loadToday());
  const qs = t.modes[mode].questions;
  const sum = qs.reduce((s, q) => s + (q.result?.score || 0), 0);
  const next = ORDER.find((m) => t.modes[m].questions.some((q) => q.state !== 'done'));
  const statVal = h('b', {}, '—');
  const scene = SCENES[mode](qs[0]?.result?.target, (v) => (statVal.textContent = v));
  const best = qs.filter((q) => q.result).sort((a, b) => b.result.score - a.result.score)[0];
  mount(
    playFrame(
      mode,
      playBar(mode, `${MODES[mode].name} · hotovo`, h('span', { class: 'progress', 'aria-hidden': 'true' }, qs.map(() => icon('flower'))), statVal, h('b', {}, String(sum))),
      h('div', { class: 'stage' }, scene.el),
      {
        top: null,
        mid: h(
          'div',
          { class: 'res sum' },
          h('span', { class: 'res-kick' }, `${MODES[mode].name} · hotovo`),
          h('p', { class: 'res-tier' }, `${sum} ${plural(sum, 'bod', 'body', 'bodov')}`),
          h('div', { class: 'sum-tiles' }, qs.map((q) => tileArt(mode, q.result))),
          h(
            'ol',
            { class: 'toplist' },
            qs.map((q) => h('li', {}, h('span', {}, q.result?.valid ? q.result.canonical : q.result?.raw || '—'), h('i', {}), h('b', {}, `${q.result?.score ?? 0} b`))),
          ),
        ),
        dock: [
          next ? h('button', { class: 'btn hero-go block cta', onclick: () => go(`#/hra/${next}`) }, `Ďalej: ${MODES[next].name}`) : h('button', { class: 'btn hero-go block cta', onclick: () => share(t) }, 'Zdieľať dnešný vzor'),
          h('div', { class: 'center dock-link' }, h('a', { class: 'linkbtn', href: '#/' }, 'Domov'), h('a', { class: 'linkbtn', href: '#/rebricek' }, 'Rebríček')),
        ],
      },
    ),
  );
  if (best?.result) scene.play(best.result);
}

/**
 * Play layout, Krillion style: the scene fills the screen and is the main thing.
 * A slim bar on top, the question card under it, the answer field docked at
 * the bottom, and the result (and the summary) printed straight onto the scene.
 */
function playFrame(mode, bar, stage, { top, mid, dock }) {
  const slot = (c) => h('div', { class: 'slot' }, c);
  return h('div', { class: `play ${mode}` }, stage, bar, h('div', { class: 'play-top' }, slot(top)), h('div', { class: 'play-mid' }, slot(mid)), h('div', { class: 'play-dock' }, slot(dock)));
}

// ---------------------------------------------------------------- leaderboard
const EYE_NOTE = 'Oko = počas otázky odišiel z hry (iná karta alebo appka). Dá sa to mať aj nevinne, ale partia to vidí.';
async function renderBoard(params) {
  await loadMe();
  const period = params.get('obdobie') === 'tyzden' ? 'week' : 'day';
  const league = params.get('partia') || '';
  const href = (p, l) => `#/rebricek?obdobie=${p === 'week' ? 'tyzden' : 'dnes'}${l ? '&partia=' + l : ''}`;
  const tab = (label, p) => h('a', { class: `tab ${period === p ? 'on' : ''}`, href: href(p, league), 'aria-current': period === p ? 'true' : null }, label);
  const pick = (label, l, ic) => h('a', { class: league === l ? 'on' : '', href: href(period, l), 'aria-current': league === l ? 'true' : null }, ic ? icon(ic) : null, label);
  const leagues = me?.leagues || [];
  const current = leagues.find((l) => l.id === league);
  const list = h('div', { class: 'card on-paper' }, h('p', { class: 'muted' }, 'Načítavam…'));
  mount(
    shell(
      'board',
      h(
        'div',
        { class: 'split' },
        h(
          'aside',
          { class: 'stack sticky' },
          h('h1', { class: 'section-title' }, 'Rebríček'),
          h('div', { class: 'tabs', role: 'tablist' }, tab('Dnes', 'day'), tab('Tento týždeň', 'week')),
          h('p', { class: 'kicker label desk-only' }, 'Kto'),
          h('div', { class: 'picker' }, pick('Všetci hráči', '', 'echo'), leagues.map((l) => pick(l.name, l.id, 'group')), h('a', { href: '#/partie' }, '+ Partia')),
          h('p', { class: 'side-note desk-only' }, icon('eye'), EYE_NOTE),
        ),
        h(
          'section',
          { class: 'stack' },
          h('p', { class: 'kicker label' }, `${current ? current.name : 'Všetci hráči'} · ${period === 'week' ? 'tento týždeň' : 'dnes'}`),
          list,
          h('p', { class: 'side-note mob-only' }, icon('eye'), EYE_NOTE),
        ),
      ),
    ),
  );
  try {
    const qs = new URLSearchParams({ period });
    if (league) qs.set('league', league);
    const data = await api('/api/leaderboard?' + qs);
    if (!data.rows.length) {
      list.replaceChildren(h('div', { class: 'empty' }, icon('podium'), period === 'day' ? 'Dnes ešte nikto nehral. Buď prvý!' : 'Tento týždeň zatiaľ prázdno.'));
      return;
    }
    const row = (r) =>
      h(
        'li',
        { class: r.me ? 'me' : '' },
        h('span', { class: 'rank' }, r.rank === 1 ? icon('flower', { label: '1.', cloth: r.me ? 'var(--indigo)' : 'var(--resist)' }) : String(r.rank)),
        h('span', { class: 'nick' }, r.nick, r.blurred ? icon('eye', { label: 'odišiel z hry', cloth: r.me ? 'var(--indigo)' : 'var(--resist)' }) : '', period === 'week' ? h('span', { class: 'small muted', style: 'font-weight:400' }, ` · ${r.days} ${plural(r.days, 'deň', 'dni', 'dní')}`) : ''),
        h('span', { class: 'pts' }, fmtNum(r.total)),
      );
    list.replaceChildren(
      h('div', { class: 'lb-head kicker' }, h('span', { class: 'center' }, '#'), h('span', {}, 'Hráč'), h('span', {}, 'Body')),
      h('ol', { class: 'lb' }, data.rows.map(row)),
      ...(data.mine && data.mine.rank > 50 ? [h('ol', { class: 'lb', style: 'margin-top:10px' }, row(data.mine))] : []),
    );
  } catch (e) {
    list.replaceChildren(h('div', { class: 'empty' }, e.message));
  }
}

// ---------------------------------------------------------------- leagues
function inviteLink(id) {
  return `${location.origin}/#/partia/${id}`;
}

async function copy(text, msg = 'Skopírované.') {
  try {
    await navigator.clipboard.writeText(text);
    toast(msg);
  } catch {
    prompt('Skopíruj si:', text);
  }
}

async function renderLeagues() {
  try {
    await ensurePlayer();
  } catch {
    return go('#/');
  }
  await loadMe();
  const nameIn = h('input', { class: 'input', maxlength: 30, placeholder: 'napr. Spolubývajúci', 'aria-label': 'Názov partie' });
  const codeIn = h('input', { class: 'input', maxlength: 6, placeholder: 'KÓD', 'aria-label': 'Kód partie', style: 'text-transform:uppercase' });
  mount(
    shell(
      'leagues',
      h(
        'div',
        { class: 'split wide-side' },
        h(
          'section',
          { class: 'stack' },
          h('div', {}, h('h1', { class: 'section-title' }, 'Partie'), h('p', { class: 'lead' }, 'Súkromný rebríček s kamošmi. Pošli im odkaz, pridajú sa jedným ťuknutím.')),
          h('p', { class: 'kicker label' }, me.leagues.length ? `Tvoje partie · ${me.leagues.length}` : 'Tvoje partie'),
          me.leagues.length
            ? me.leagues.map((l) =>
                h(
                  'section',
                  { class: 'card on-paper stitched' },
                  h('h3', {}, l.name),
                  h('p', { class: 'small muted', style: 'margin:0 0 14px' }, `${l.members} ${plural(l.members, 'hráč', 'hráči', 'hráčov')} · kód `, h('span', { class: 'code' }, l.id)),
                  h(
                    'div',
                    { class: 'row' },
                    h('button', { class: 'btn small ink', onclick: () => shareInvite(l) }, 'Pozvať'),
                    h('a', { class: 'btn small ghost', href: `#/rebricek?partia=${l.id}` }, 'Rebríček'),
                    h(
                      'button',
                      {
                        class: 'linkbtn',
                        onclick: async () => {
                          if (!confirm(`Odísť z partie ${l.name}?`)) return;
                          await api('/api/leagues/leave', { method: 'POST', body: { code: l.id } });
                          renderLeagues();
                        },
                      },
                      'Odísť',
                    ),
                  ),
                ),
              )
            : h('div', { class: 'empty' }, icon('group'), 'Zatiaľ nie si v žiadnej partii.', h('span', { class: 'small' }, 'Založ si ju alebo sa pridaj kódom.')),
        ),
        h(
          'aside',
          { class: 'stack sticky' },
          h(
            'section',
            { class: 'card on-paper' },
            h('h3', {}, 'Nová partia'),
            h('p', { class: 'small muted' }, 'Vymysli názov, potom pošli odkaz.'),
            h(
              'form',
              {
                class: 'row',
                onsubmit: async (e) => {
                  e.preventDefault();
                  try {
                    const l = await api('/api/leagues', { method: 'POST', body: { name: nameIn.value } });
                    await loadMe();
                    toast(`Partia ${l.name} je hotová.`);
                    renderLeagues();
                  } catch (ex) {
                    toast(ex.message);
                  }
                },
              },
              h('div', { class: 'grow' }, nameIn),
              h('button', { class: 'btn ink', type: 'submit' }, 'Založiť'),
            ),
          ),
          h(
            'section',
            { class: 'card on-paper' },
            h('h3', {}, 'Mám kód'),
            h('p', { class: 'small muted' }, 'Šesť znakov od kamoša.'),
            h(
              'form',
              {
                class: 'row',
                onsubmit: (e) => {
                  e.preventDefault();
                  if (codeIn.value.trim().length === 6) go(`#/partia/${codeIn.value.trim().toUpperCase()}`);
                },
              },
              h('div', { class: 'grow' }, codeIn),
              h('button', { class: 'btn ghost', type: 'submit' }, 'Pridať sa'),
            ),
          ),
        ),
      ),
    ),
  );
}

async function shareInvite(l) {
  const text = `Poď hrať Ozvenu s partiou „${l.name}". Každý deň 3 hry, súkromný rebríček.`;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ text, url: inviteLink(l.id) });
  } catch {
    return;
  }
  copy(`${text}\n${inviteLink(l.id)}`, 'Odkaz skopírovaný.');
}

async function renderJoin(code) {
  let info;
  try {
    info = await api(`/api/leagues/${encodeURIComponent(code)}`);
  } catch (e) {
    toast(e.message);
    return go('#/partie');
  }
  mount(
    shell(
      null,
      h(
        'div',
        { class: 'narrow', style: 'margin:0 auto;max-width:520px' },
        h(
          'section',
          { class: 'card on-paper stitched center', style: 'padding:36px 26px 30px' },
          h('p', { class: 'kicker' }, 'Pozvánka do partie'),
          h('h1', { class: 'section-title' }, info.name),
          h('p', { class: 'muted' }, `${info.members} ${plural(info.members, 'hráč', 'hráči', 'hráčov')} už hrá. Spolu budete mať vlastný rebríček.`),
          h(
            'button',
            {
              class: 'btn ink block',
              onclick: async () => {
                try {
                  await ensurePlayer();
                  await api('/api/leagues/join', { method: 'POST', body: { code: info.id } });
                  await loadMe();
                  toast(`Si v partii ${info.name}!`);
                  go('#/');
                } catch (e) {
                  if (e.message !== 'cancel') toast(e.message);
                }
              },
            },
            'Pridať sa',
          ),
        ),
      ),
    ),
  );
}

// ---------------------------------------------------------------- profile
async function renderProfile() {
  await loadMe();
  if (!me) {
    return mount(
      shell(
        'profile',
        h(
          'div',
          { class: 'split' },
          h('section', { class: 'card on-paper idcard' }, h('div', { class: 'stampmark' }, '?'), h('h2', {}, 'Ešte nemáš profil'), h('button', { class: 'btn ink block', onclick: () => ensurePlayer().then(renderProfile).catch(() => {}) }, 'Vytvoriť profil')),
          h('div', { class: 'stack' }, transferIn()),
        ),
      ),
    );
  }
  const nickIn = h('input', { class: 'input', maxlength: 20, value: me.nick, 'aria-label': 'Prezývka' });
  const secretBox = h('div', { class: 'secret' }, '••••••••••••••••');
  mount(
    shell(
      'profile',
      h(
        'div',
        { class: 'split' },
        h(
          'aside',
          { class: 'stack sticky' },
          h(
            'section',
            { class: 'card on-paper stitched idcard' },
            h('div', { class: 'stampmark', 'aria-hidden': 'true' }, initial(me.nick)),
            h('h2', {}, me.nick),
            h(
              'div',
              { class: 'stats' },
              h('div', {}, h('b', {}, String(me.streak)), h('span', {}, `${plural(me.streak, 'deň', 'dni', 'dní')} v rade`)),
              h('div', {}, h('b', {}, String(me.bestStreak)), h('span', {}, 'najdlhšia séria')),
            ),
          ),
          h('a', { class: 'btn ghost block', href: '#/partie' }, icon('group'), me.leagues?.length ? `Partie (${me.leagues.length})` : 'Partie'),
        ),
        h(
          'div',
          { class: 'stack' },
          h('p', { class: 'kicker label' }, 'Nastavenia'),
          h(
            'section',
            { class: 'card on-paper' },
            h('h3', {}, 'Prezývka'),
            h('p', { class: 'small muted' }, 'Tak ťa uvidia ostatní v rebríčku. Nepíš skutočné meno.'),
            h(
              'form',
              {
                class: 'row',
                onsubmit: async (e) => {
                  e.preventDefault();
                  try {
                    await api('/api/me', { method: 'PATCH', body: { nick: nickIn.value } });
                    toast('Uložené.');
                    renderProfile();
                  } catch (ex) {
                    toast(ex.message);
                  }
                },
              },
              h('div', { class: 'grow' }, nickIn),
              h('button', { class: 'btn ink', type: 'submit' }, 'Uložiť'),
            ),
          ),
          h(
            'section',
            { class: 'card on-paper' },
            h('h3', {}, 'Kód na prenos'),
            h('p', { class: 'small muted' }, 'Tento kód je tvoj účet. S ním si otvoríš svoje skóre na inom zariadení. Nikomu ho neposielaj.'),
            secretBox,
            h(
              'div',
              { class: 'row', style: 'margin-top:10px' },
              h('button', { class: 'btn small ghost', onclick: () => (secretBox.textContent = store.secret) }, 'Ukázať'),
              h('button', { class: 'btn small ghost', onclick: () => copy(store.secret, 'Kód skopírovaný. Ulož si ho bezpečne.') }, 'Kopírovať'),
            ),
          ),
          transferIn(),
          h(
            'section',
            { class: 'card alert' },
            h('h3', {}, 'Vymazať moje dáta'),
            h('p', { class: 'small muted' }, 'Zmaže prezývku, všetky tvoje odpovede, skóre a partie, ktoré si založil. Nedá sa vrátiť.'),
            h(
              'button',
              {
                class: 'btn small ghost',
                onclick: async () => {
                  if (!confirm('Naozaj zmazať všetko?')) return;
                  try {
                    await api('/api/me', { method: 'DELETE' });
                    store.secret = null;
                    me = null;
                    toast('Zmazané.');
                    go('#/');
                  } catch (e) {
                    toast(e.message);
                  }
                },
              },
              'Vymazať všetko',
            ),
          ),
        ),
      ),
    ),
  );
}

function transferIn() {
  const input = h('input', { class: 'input', placeholder: 'Vlož kód', autocomplete: 'off', 'aria-label': 'Kód na prenos' });
  return h(
    'section',
    { class: 'card on-paper' },
    h('h3', {}, 'Mám kód z iného zariadenia'),
    h('p', { class: 'small muted' }, 'Prenesie sem tvoj profil a skóre.'),
    h(
      'form',
      {
        class: 'row',
        onsubmit: async (e) => {
          e.preventDefault();
          const old = store.secret;
          store.secret = input.value.trim();
          const p = await loadMe();
          if (p) {
            toast(`Vitaj späť, ${p.nick}!`);
            go('#/');
          } else {
            store.secret = old;
            await loadMe();
            toast('Tento kód nepoznáme.');
          }
        },
      },
      h('div', { class: 'grow' }, input),
      h('button', { class: 'btn ghost', type: 'submit' }, 'Prihlásiť'),
    ),
  );
}

// ---------------------------------------------------------------- static pages
function textPage(title, blocks) {
  mount(
    shell(
      null,
      h(
        'div',
        { class: 'narrow', style: 'margin:0 auto' },
        h('h1', { class: 'section-title' }, title),
        h('div', { class: 'prose' }, blocks.map(([t, ...ps]) => h('section', { class: 'card on-paper' }, h('h3', {}, t), ps.map((p) => h('p', { class: 'muted' }, p))))),
      ),
    ),
  );
}

function renderHow() {
  textPage('Ako hrať', [
    ['Prečo modrotlač', 'Ozvena je potlačená ako modrotlač, slovenská ľudová látka zapísaná v UNESCO. Biele vzory na indigu. Čím hlbšie ideš v Jaskyni, tým tmavšie indigo. Čím vyššie letí šarkan, tým svetlejšie nebo.'],
    ['Každý deň 3 hry', 'Šarkan, Jaskyňa a Vlak. V každej 3 otázky. Všetci majú rovnaké otázky. O polnoci (slovenský čas) prídu nové.'],
    ['Šarkan', MODES.stado.rule, 'Po odpovedi uvidíš, ako vysoko vyletel tvoj šarkan, a tri najčastejšie odpovede. Body = ako blízko si k najčastejšej odpovedi (0–100), 100 bodov = 500 m, až v oblakoch. Kým hrá málo ľudí, popularitu odhaduje AI, potom rozhodujú hráči.'],
    ['Jaskyňa', MODES.jaskyna.rule, 'Bežná odpoveď = 10 bodov. Čím vzácnejšia, tým viac, až po 99. Každá otázka má jeden skrytý poklad za 100. Odpovede typu „technicky áno" (paradajka ako ovocie) dostanú len 15.'],
    ['Vlak', MODES.vlak.rule, 'Presne načas = 100 bodov. Každý rok meškania body ubúdajú.'],
    ['Kto rozhoduje?', 'Odpovede hodnotí AI (otvorené modely). Toleruje preklepy, diakritiku, pády aj češtinu. Ak ti odmietne skutočnú vec, ťukni na „Nesúhlasím" a rozhodne porota dvoch ďalších AI (3 odvolania denne).'],
    ['Fair play', 'Na odpoveď máš 20–25 sekúnd, takže googliť sa veľmi nedá. Ak počas otázky odídeš z hry, v rebríčku máš oko.'],
    ['Partie a séria', 'Založ si partiu a pošli kamošom odkaz. Rebríček je denný aj týždenný. Séria (plamienok) = koľko dní v rade hráš.'],
    ['Ikony', 'Lokomotíva a vagón: game-icons.net (autori Lorc, Delapouite a ďalší), licencia CC BY 3.0.'],
  ]);
}

function renderPrivacy() {
  textPage('Súkromie', [
    ['Čo o tebe vieme', 'Iba prezývku, ktorú si vyberieš, tvoje odpovede a skóre. Žiadny e-mail, meno, telefón ani poloha.'],
    ['Účet bez registrácie', 'Tvoj prehliadač dostane náhodný tajný kód. U nás je uložený len jeho odtlačok (hash). Keď vymažeš dáta prehliadača, účet stratíš, preto si kód môžeš skopírovať v profile.'],
    ['Bez sledovania', 'Žiadne cookies, reklamy ani analytika. Písma aj všetko ostatné posielame z vlastného servera, nič sa nenačítava od tretích strán.'],
    ['Kde to beží', 'Stránku hry posiela GitHub Pages, hru a databázu Cloudflare. Obaja vidia tvoju IP adresu ako pri každej webstránke. My si ju neukladáme.'],
    ['AI', 'Tvoja odpoveď (len text, bez prezývky) ide na kontrolu otvorenému AI modelu na Cloudflare Workers AI. Cloudflare na nej netrénuje.'],
    ['Ako dlho', 'Presný text odpovedí mažeme po 30 dňoch. Zostanú len súhrnné počty (napr. „jablko napísalo 120 ľudí"). Ochrana proti spamu ukladá len dočasný odtlačok, ktorý sa mení každý deň a maže sa po 2 dňoch.'],
    ['Verejné', 'V rebríčku je viditeľná tvoja prezývka a body. Nepíš do prezývky skutočné meno.'],
    ['Vymazanie', 'V profile je tlačidlo „Vymazať všetko". Zmaže tvoj profil, odpovede aj partie, ktoré si založil.'],
  ]);
}

// ---------------------------------------------------------------- router
function mount(node) {
  app.replaceChildren(node);
  window.scrollTo(0, 0);
}

function go(hash) {
  if (location.hash === hash) route();
  else location.hash = hash;
}

async function route() {
  document.querySelectorAll('.modal-back').forEach((m) => m.remove());
  const [path, query] = (location.hash.slice(1) || '/').split('?');
  const params = new URLSearchParams(query || '');
  const parts = path.split('/').filter(Boolean);
  try {
    if (parts[0] === 'hra') return await renderPlay(parts[1]);
    if (parts[0] === 'rebricek') return await renderBoard(params);
    if (parts[0] === 'partie') return await renderLeagues();
    if (parts[0] === 'partia' && parts[1]) return await renderJoin(parts[1]);
    if (parts[0] === 'profil') return await renderProfile();
    if (parts[0] === 'ako') return renderHow();
    if (parts[0] === 'sukromie') return renderPrivacy();
    return await renderHome();
  } catch (e) {
    mount(shell(null, h('div', { class: 'empty' }, e.message || 'Niečo sa pokazilo.', h('a', { class: 'btn ghost small', href: '#/' }, 'Domov'))));
  }
}

window.addEventListener('hashchange', route);
loadMe().finally(route);
