// Ozvena front end. Plain ES modules, no build step.
import { stadoScene, jaskynaScene, vlakScene, cardArt, icon } from './scenes.js';
import { installPatterns } from './motifs.js';
import { shareImage } from './share-card.js';

installPatterns();

const MODES = {
  stado: {
    name: 'Stádo',
    emoji: '🐑',
    short: 'Napíš to, čo napíšu všetci.',
    rule: 'Napíš odpoveď, ktorú napíše čo najviac ľudí. Čím bližšie k stádu, tým viac bodov.',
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
  invalid: 'Ani jeden pokus nesedel.',
  cached: 'Ani jeden pokus nesedel.',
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
function toast(msg, ms = 2200) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => !t.classList.contains('show') && (t.textContent = ''), 300);
  }, ms);
}

/** Short message for screen readers only (results, rejections). */
function announce(msg) {
  const el = document.getElementById('live');
  if (!el) return;
  el.textContent = '';
  setTimeout(() => (el.textContent = msg), 60);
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

async function api(path, { method = 'GET', body, timeout = 15000 } = {}) {
  const headers = {};
  if (store.secret) headers.authorization = 'Bearer ' + store.secret;
  if (body) headers['content-type'] = 'application/json';
  let res;
  // never spin forever: give up after `timeout` and let the caller retry
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    res = await fetch(API_BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal });
  } catch {
    const err = new Error(ctl.signal.aborted ? 'Server neodpovedal včas. Skús znova.' : 'Si offline? Skús znova.');
    err.status = 0;
    throw err;
  } finally {
    clearTimeout(timer);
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
/** Lowercase without diacritics, to compare what you typed with the official name. */
const normFold = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const plural = (n, one, few, many) => (n === 1 ? one : n >= 2 && n <= 4 ? few : many);
const years = (n) => `${n} ${plural(n, 'rok', 'roky', 'rokov')}`;

function logo() {
  return h('a', { href: '#/', class: 'logo', 'aria-label': 'Ozvena, domov' }, icon('echo'), h('span', { class: 'logo-word' }, 'ozvena', h('i', {}, 'vena'), h('i', {}, 'na')));
}

const back = () => h('a', { class: 'chip', href: '#/' }, 'Domov');
const closeBtn = () => h('button', { class: 'close', 'aria-label': 'Zavrieť', onclick: () => go('#/') }, icon('close'));
function pipEmpty() {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 22 22');
  el.innerHTML = '<circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="2 3"/>';
  return el;
}

function modal(content, { onClose, closable = true, keep = false, label } = {}) {
  const wrap = h('div', { class: keep ? 'modal-back keep' : 'modal-back', role: 'dialog', 'aria-modal': 'true', 'aria-label': label }, h('div', { class: 'modal on-paper' }, content));
  const opener = document.activeElement;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    wrap.remove();
    document.removeEventListener('keydown', onKey, true);
    if (opener && document.contains(opener)) opener.focus();
    onClose?.();
  };
  const focusables = () => [...wrap.querySelectorAll('a[href],button:not([disabled]),input')].filter((el) => el.offsetParent !== null);
  const onKey = (e) => {
    if (!document.contains(wrap)) return document.removeEventListener('keydown', onKey, true);
    if (e.key === 'Escape' && closable) {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      // keep focus inside the dialog
      const f = focusables();
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        f.at(-1).focus();
      } else if (!e.shiftKey && i === f.length - 1) {
        e.preventDefault();
        f[0].focus();
      } else if (i === -1) {
        e.preventDefault();
        f[0].focus();
      }
    }
  };
  document.addEventListener('keydown', onKey, true);
  if (closable) wrap.addEventListener('click', (e) => e.target === wrap && close());
  document.body.appendChild(wrap);
  // focus the first control; dialogs that fill in later focus themselves
  (wrap.querySelector('input,button') || wrap.querySelector('.modal')).focus?.();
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
let pendingPlayer = null;
function ensurePlayer() {
  if (me) return Promise.resolve(me);
  if (pendingPlayer) return pendingPlayer;
  pendingPlayer = new Promise((resolve, reject) => {
    const input = h('input', { class: 'input', maxlength: 20, placeholder: 'napr. Bystrá ovečka', autocomplete: 'off', 'aria-label': 'Prezývka' });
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
      h('p', { class: 'muted' }, 'Tri hry denne, pre všetkých rovnaké otázky. Píšeš po česky? Platí to tiež. Vyber si prezývku pre rebríček, alebo nechaj prázdne a dáme ti náhodnú.'),
      h('div', { class: 'field' }, h('label', {}, 'Prezývka'), input, err),
      go,
      h('p', { class: 'small muted', style: 'margin:16px 0 0' }, 'Žiadny e-mail, žiadna registrácia. Tvoj účet je len náhodný kód v tomto prehliadači. ', h('a', { href: '#/sukromie' }, 'Súkromie')),
    );
    const close = modal(form, {
      keep: true,
      label: 'Vitaj v Ozvene',
      onClose: () => {
        if (!done) reject(new Error('cancel'));
      },
    });
  }).finally(() => (pendingPlayer = null));
  return pendingPlayer;
}

// ---------------------------------------------------------------- share
function shareText(t) {
  const lines = [`Ozvena č. ${t.num} · ${fmtNum(t.total)}/${DAY_MAX}${me?.streak > 1 ? ` · 🔥${me.streak}` : ''}`];
  const mark = (q, fn) => (q.state !== 'done' ? '▫️' : fn(q.result));
  for (const m of ORDER) {
    const qs = t.modes[m].questions;
    const done = qs.filter((q) => q.state === 'done');
    if (!done.length) continue;
    const sum = done.reduce((s, q) => s + (q.result?.score || 0), 0);
    let marks = '';
    // stádo: how close to the herd; jaskyňa: how deep; vlak: years early (-) or late (+)
    if (m === 'stado') marks = qs.map((q) => mark(q, (r) => (!r.valid ? '🐺' : r.score >= 80 ? '🐑' : r.score >= 40 ? '🟨' : '🟧'))).join('');
    if (m === 'jaskyna') marks = qs.map((q) => mark(q, (r) => (r.foundTreasure ? '💎' : !r.valid ? '🪨' : r.score >= 70 ? '⬛' : r.score >= 40 ? '🟦' : '⬜'))).join('');
    if (m === 'vlak') marks = qs.map((q) => mark(q, (r) => (!r.valid ? '❌' : r.delay === 0 ? '⏱️' : `${r.year < r.target ? '−' : '+'}${r.delay}`))).join(' ');
    lines.push(`${MODES[m].emoji} ${marks} ${sum}`);
  }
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
  return hrs >= 1 ? `za ${hrs} h` : 'o chvíľu';
}
/** Maximum points in a day: 3 games x 3 questions x 100. */
const DAY_MAX = 900;

async function renderHome() {
  const [t] = await Promise.all([loadToday(), me ? Promise.resolve() : loadMe()]);
  const date = new Intl.DateTimeFormat('sk-SK', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Bratislava' }).format(new Date());
  const anyDone = ORDER.some((m) => t.modes[m].questions.some((q) => q.state === 'done'));
  const allDone = ORDER.every((m) => t.modes[m].questions.every((q) => q.state === 'done'));

  const cards = ORDER.map((m) => {
    const qs = t.modes[m].questions;
    const done = qs.filter((q) => q.state === 'done');
    const pts = done.reduce((s, q) => s + (q.result?.score || 0), 0);
    const status = h(
      'span',
      { class: 'status' },
      h('span', { class: 'pips', role: 'img', 'aria-label': `Hotové ${qs.filter((q) => q.state === 'done').length} z ${qs.length}` }, qs.map((q) => h('i', { class: q.state === 'done' ? 'on' : '' }))),
      done.length === qs.length ? `Hotovo · ${pts} b` : done.length ? `${pts} b` : 'Hrať',
    );
    return h(
      'button',
      { class: `swatch ${m}`, onclick: () => go(`#/hra/${m}`), 'aria-label': `${MODES[m].name}: ${MODES[m].short}` },
      h('div', { class: 'tag' }, h('h2', {}, MODES[m].name), h('p', {}, MODES[m].short), status),
      cardArt(m),
    );
  });

  const yest = h('div');
  const page = h(
    'main',
    { class: 'page' },
    h(
      'div',
      { class: 'topbar' },
      logo(),
      h(
        'div',
        { class: 'chips' },
        me?.streak ? h('span', { class: 'chip', title: 'Dni v rade' }, icon('flame'), String(me.streak)) : null,
        h('a', { class: 'chip icon', href: '#/rebricek', 'aria-label': 'Rebríček' }, icon('podium')),
        h('a', { class: 'chip icon', href: '#/profil', 'aria-label': 'Profil' }, icon('person')),
      ),
    ),
    h(
      'section',
      { class: 'hero' },
      h('span', { class: 'kicker' }, date),
      h('h1', {}, `Hra č. ${t.num}`),
      h('p', {}, `Tri hry, tri otázky v každej. Nová hra ${countdown(t.msLeftApprox)}.`),
    ),
    h('div', { class: 'modes' }, cards),
    anyDone
      ? h(
          'div',
          { class: 'total' },
          h('div', {}, h('span', { class: 'kicker' }, allDone ? 'Dnešný výsledok' : 'Zatiaľ dnes'), h('div', { class: 'big' }, fmtNum(t.total), h('small', {}, ` / ${DAY_MAX} b`))),
          h('button', { class: 'btn ink', onclick: () => share(t) }, 'Zdieľať'),
        )
      : null,
    h('div', { class: 'strip' }),
    h(
      'div',
      { class: 'row' },
      h('a', { class: 'btn ghost grow', href: '#/partie' }, 'Partie'),
      h('a', { class: 'btn ghost grow', href: '#/rebricek' }, 'Rebríček'),
    ),
    yest,
    h(
      'footer',
      { class: 'links' },
      h('a', { href: '#/ako' }, 'Ako hrať'),
      h('a', { href: '#/sukromie' }, 'Súkromie'),
      h('a', { href: 'https://github.com/jergusino/ozvena', rel: 'noopener' }, 'Zdrojový kód'),
    ),
  );
  mount(page);
  if (!me && !store.flag('welcomed')) {
    store.flag('welcomed', true);
    ensurePlayer().then(() => renderHome()).catch(() => {});
  }
  // yesterday's echo, loaded after the page is visible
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
const SCENES = { stado: () => stadoScene(), jaskyna: () => jaskynaScene(), vlak: (target) => vlakScene(target) };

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

  const sceneBox = h('div', { class: 'scene' });
  let scene = SCENES[mode]();
  sceneBox.appendChild(scene.el);
  const box = h('div', { class: 'qbox on-paper' });
  const progress = h(
    'div',
    { class: 'progress', 'aria-label': `Otázka ${idx + 1} z ${qs.length}` },
    qs.map((x, i) => (x.state === 'done' ? icon('flower') : i === idx ? icon('echo') : pipEmpty())),
  );
  const screen = h(
    'main',
    { class: `play ${mode}` },
    sceneBox,
    h(
      'div',
      { class: 'play-ui' },
      h('div', { class: 'play-top' }, closeBtn(), h('span', { class: 'title' }, icon(mode), MODES[mode].name), progress),
      box,
    ),
  );
  mount(screen);

  const showIntro = () => {
    box.replaceChildren(
      h('div', { class: 'qhead' }, h('span', { class: 'kicker' }, `Otázka ${idx + 1} z ${qs.length}`), h('span', { class: 'kicker' }, `${t.modes[mode].seconds} sekúnd`)),
      h('p', { class: 'prompt' }, idx === 0 ? MODES[mode].short : 'Ideme ďalej?'),
      h('p', { class: 'rule' }, MODES[mode].rule),
      h('button', { class: 'btn ink block', onclick: begin }, idx === 0 ? 'Začať' : 'Ďalšia otázka'),
    );
    box.querySelector('button').focus();
  };

  async function begin() {
    // after a reload mid-question we come here straight away, before any button exists
    const btn = box.querySelector('button');
    if (btn) btn.disabled = true;
    let st;
    try {
      st = await api('/api/start', { method: 'POST', body: { qid: q.id } });
    } catch (e) {
      toast(e.message);
      return showIntro();
    }
    if (st.answered) return showResult(st.result);
    if (mode === 'vlak') {
      scene = SCENES.vlak(st.target);
      sceneBox.replaceChildren(scene.el);
    }
    askQuestion(st);
  }

  function askQuestion(st, notice = null, keepText = '') {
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
      let r;
      try {
        r = await api('/api/answer', { method: 'POST', body: { qid: q.id, text, blurred } });
      } catch (e) {
        // network trouble: the server keeps the clock, so ask again with the text still typed
        sent = false;
        return askQuestion(st, { reason: 'network', message: e.message, triesLeft: st.triesLeft }, text);
      }
      if (r.already) toast('Túto otázku si už zodpovedal v inom okne.');
      if (r.retry) {
        // wrong (or unchecked) answer, but there is still time: show why, then let them try again
        await new Promise((res) => setTimeout(res, Math.max(0, 500 - (Date.now() - t0))));
        return askQuestion({ ...st, deadline: r.deadline, serverNow: r.serverNow, triesLeft: r.triesLeft }, r);
      }
      await new Promise((res) => setTimeout(res, Math.max(0, 900 - (Date.now() - t0))));
      await showResult(r.result);
    };
    let spoken = 0;
    const update = () => {
      const left = Math.max(0, st.deadline - (Date.now() + offset));
      const secs = Math.min(st.seconds, Math.ceil(left / 1000));
      dots.forEach((d, i) => d.classList.toggle('gone', i >= Math.round((secs / (total / 1000)) * dots.length)));
      timerNum.textContent = String(secs);
      timer.classList.toggle('hurry', left < 5000);
      if ((secs === 10 || secs === 5) && spoken !== secs) { spoken = secs; announce(`Zostáva ${secs} sekúnd`); }
      if (left <= 0) send();
    };
    const tick = setInterval(update, 200);
    const tries = st.triesLeft ?? 3;
    const miss = notice
      ? h(
          'p',
          { class: 'miss', role: 'status' },
          h('b', {}, notice.reason === 'network' ? 'Spojenie zlyhalo.' : notice.reason === 'ai_unavailable' ? 'Rozhodca nestihol.' : `„${notice.raw}“ sem nepatrí.`),
          ' ',
          notice.reason === 'network'
            ? 'Pošli to znova.'
            : notice.reason === 'ai_unavailable'
            ? 'Hodiny stáli. Pošli to znova alebo skús iné.'
            : `Skús iné. ${tries === 1 ? 'Posledný pokus.' : `Ešte ${tries} pokusy.`}`,
        )
      : null;
    box.replaceChildren(
      h('div', { class: 'qhead' }, h('span', { class: 'kicker' }, `${MODES[mode].name} · ${idx + 1}/${qs.length}`), timer),
      h('p', { class: 'prompt' }, st.prompt),
      ...(miss ? [miss] : []),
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
        input,
        h('button', { class: 'btn ink', type: 'submit', 'aria-label': 'Odoslať' }, icon('arrow')),
      ),
    );
    if (notice?.reason === 'ai_unavailable') input.value = notice.raw || '';
    if (keepText) input.value = keepText;
    if (notice) announce(box.querySelector('.miss')?.textContent || '');
    if (notice) box.classList.add('shake');
    setTimeout(() => box.classList.remove('shake'), 400);
    update();
    input.focus();
    // kept text is pre-selected: Enter sends it again, typing replaces it
    if (input.value) input.select();
  }

  function listen(text) {
    box.replaceChildren(
      h(
        'div',
        { class: 'echo' },
        [0, 1, 2, 3].map(() => h('span', { class: 'word' }, text || '…')),
      ),
      h('p', { class: 'center', style: 'margin:0' }, mode === 'stado' ? 'Počúvam, čo kričí stádo…' : mode === 'jaskyna' ? 'Počúvam ozvenu z hĺbky…' : 'Hľadám v cestovnom poriadku…'),
    );
  }

  async function showResult(res) {
    box.style.display = 'none';
    await scene.play(res);
    box.style.display = '';
    const last = idx === qs.length - 1;
    const extra = [];
    if (mode === 'stado' && res.top?.length) {
      const max = res.top[0].pct || 1;
      extra.push(h('p', { class: 'kicker', style: 'margin:0' }, 'Čo kričí stádo'));
      extra.push(
        h(
          'ul',
          { class: 'toplist' },
          res.top.slice(0, 3).map((a) => {
            const bar = h('i', { class: 'bar' });
            bar.style.width = `${Math.round((a.pct / max) * 100)}%`;
            return h('li', { class: a.canonical === res.canonical ? 'me' : '' }, bar, h('span', {}, a.canonical), h('span', {}, `${String(a.pct).replace('.', ',')} %`));
          }),
        ),
      );
    }
    if (mode === 'jaskyna') {
      extra.push(h('p', { class: 'small muted', style: 'margin:0 0 12px' }, res.foundTreasure ? 'Dnešný poklad na dne je tvoj!' : 'Poklad na dne sa odhalí zajtra vo Včerajšej ozvene.'));
      if (res.valid && !res.foundTreasure) extra.push(h('p', { class: 'small muted', style: 'margin:-6px 0 12px' }, `Túto odpoveď dá asi ${String(res.pct).replace('.', ',')} % hráčov.`));
    }
    if (mode === 'vlak') {
      const board = h(
        'div',
        { class: 'board', 'aria-label': 'Tabuľa odchodov' },
        h('div', { class: 'row2' }, h('span', { class: 'lbl' }, 'cieľ'), flap(String(res.target))),
        h('div', { class: 'row2' }, h('span', { class: 'lbl' }, 'tvoj vlak'), flap(res.valid ? String(res.year) : 'zrušený')),
        h('div', { class: 'row2' }, h('span', { class: 'lbl' }, res.valid && res.year < res.target ? 'príchod skôr' : 'meškanie'), flap(res.valid ? (res.delay === 0 ? 'žiadne' : years(res.delay)) : '—')),
      );
      extra.push(board);
      extra.push(h('p', { class: 'small muted', style: 'margin:8px 0 0' }, 'Každý rok vedľa (skôr aj neskôr) = −5 bodov.'));
      extra.push(h('p', { class: 'small muted', style: 'margin:10px 0 12px' }, 'Kto prišiel načas, uvidíš zajtra vo Včerajšej ozvene.'));
    }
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
              scene = SCENES[mode](r.result.target);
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
    box.replaceChildren(
      h(
        'div',
        { class: 'result' },
        h('span', { class: 'kicker' }, !res.raw ? 'Bez odpovede' : res.valid && normFold(res.raw) === normFold(res.canonical) ? 'Tvoja odpoveď' : `Tvoja odpoveď: ${res.raw}`),
        h('p', { class: 'canonical' }, res.valid ? res.canonical : REASONS[res.reason] || REASONS.invalid),
        h('div', { class: 'score-line' }, h('span', { class: 'score' }, String(res.score), h('small', {}, 'b')), h('span', { class: 'seal' }, res.tier.label)),
        h('p', { class: 'note' }, res.tier.note),
        extra,
        h('button', { class: 'btn ink block', onclick: () => (last ? renderModeSummary(mode) : renderPlay(mode)) }, last ? 'Výsledky' : 'Ďalšia otázka'),
        res.raw && !res.appealed && res.reason !== 'late' ? h('div', { class: 'center' }, reportBtn) : null,
      ),
    );
    box.querySelector('.btn').focus();
    announce(`${res.valid ? res.canonical : REASONS[res.reason] || REASONS.invalid}. ${res.score} bodov. ${res.tier.label}.`);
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
  const best = qs.filter((q) => q.result).sort((a, b) => b.result.score - a.result.score)[0];
  // the scene replays your best answer of the three, with that question's own target year
  const scene = SCENES[mode](best?.result?.target);
  const sceneBox = h('div', { class: 'scene' }, scene.el);
  mount(
    h(
      'main',
      { class: `play ${mode}` },
      sceneBox,
      h(
        'div',
        { class: 'play-ui' },
        h('div', { class: 'play-top' }, closeBtn(), h('span', { class: 'title' }, icon(mode), MODES[mode].name), h('span')),
        h(
          'div',
          { class: 'qbox on-paper' },
          h('span', { class: 'kicker' }, best?.result ? `Hotovo · scéna ukazuje tvoju najlepšiu: ${best.result.canonical || best.result.raw}` : 'Hotovo'),
          h('p', { class: 'prompt' }, String(sum), ` / 300 bodov`),
          h(
            'div',
            { class: 'sum-list' },
            qs.map((q, i) =>
              h(
                'div',
                { class: 'item' },
                h('span', {}, `${i + 1}. ${q.result?.valid ? q.result.canonical : q.result?.raw || '—'}`),
                h('span', {}, h('span', { class: 'small muted' }, (q.result?.tier?.label || '') + ' '), h('b', {}, String(q.result?.score ?? 0))),
              ),
            ),
          ),
          next ? h('button', { class: 'btn ink block', onclick: () => go(`#/hra/${next}`) }, `Ďalej: ${MODES[next].name}`) : h('button', { class: 'btn ink block', onclick: () => share(t) }, 'Zdieľať výsledok'),
          h(
            'div',
            { class: 'row', style: 'margin-top:10px' },
            h('a', { class: 'btn ghost grow', href: '#/' }, 'Domov'),
            next ? h('button', { class: 'btn ghost grow', onclick: () => share(t) }, 'Zdieľať') : null,
            h('a', { class: 'btn ghost grow', href: '#/rebricek' }, 'Rebríček'),
          ),
        ),
      ),
    ),
  );
  if (best?.result) scene.play(best.result);
  // keyboard: Enter goes on to the next mode (or shares), like everywhere else
  app.querySelector('.qbox .btn.ink')?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- leaderboard
async function renderBoard(params) {
  if (!me) await loadMe();
  const period = params.get('obdobie') === 'tyzden' ? 'week' : 'day';
  const league = params.get('partia') || '';
  const list = h('div', {}, h('p', { class: 'muted' }, 'Načítavam…'));
  const tab = (label, p, l) =>
    h('a', { class: `tab ${period === p && league === l ? 'on' : ''}`, 'aria-current': period === p && league === l ? 'page' : null, href: `#/rebricek?obdobie=${p === 'week' ? 'tyzden' : 'dnes'}${l ? '&partia=' + l : ''}` }, label);
  mount(
    h(
      'main',
      { class: 'page' },
      h('div', { class: 'topbar' }, logo(), back()),
      h('h1', { class: 'section-title' }, 'Rebríček'),
      h('div', { class: 'tabs' }, tab('Dnes', 'day', league), tab('Tento týždeň', 'week', league)),
      h('div', { class: 'tabs' }, tab('Všetci', period, ''), (me?.leagues || []).map((l) => tab(l.name, period, l.id))),
      list,
      h('p', { class: 'small muted', style: 'margin-top:16px;display:flex;gap:8px;align-items:flex-start' }, h('span', { style: 'width:22px;flex:none;margin-top:3px' }, icon('eye')), 'Oko = počas otázky odišiel z hry (iná karta alebo appka). Dá sa to mať aj nevinne, ale partia to vidí.'),
    ),
  );
  try {
    const qs = new URLSearchParams({ period });
    if (league) qs.set('league', league);
    const data = await api('/api/leaderboard?' + qs);
    if (!data.rows.length) {
      list.replaceChildren(h('div', { class: 'empty' }, period === 'day' ? 'Dnes ešte nikto nehral. Buď prvý!' : 'Tento týždeň zatiaľ prázdno.'));
      return;
    }
    const row = (r) =>
      h(
        'li',
        { class: r.me ? 'me' : '' },
        h('span', { class: 'rank' }, r.rank === 1 ? icon('flower', { label: '1.', cloth: r.me ? 'var(--resist)' : 'var(--indigo)' }) : String(r.rank)),
        h('span', { class: 'nick' }, r.nick, r.tag ? h('span', { class: 'tagno' }, ` #${r.tag}`) : '', r.blurred ? icon('eye', { label: 'odišiel z hry', cloth: r.me ? 'var(--resist)' : 'var(--indigo)' }) : '', period === 'week' ? h('span', { class: 'small muted' }, ` · ${r.days} ${plural(r.days, 'deň', 'dni', 'dní')}`) : ''),
        h('span', { class: 'pts' }, fmtNum(r.total)),
      );
    list.replaceChildren(
      ...[h('ol', { class: 'lb' }, data.rows.map(row)), data.mine && data.mine.rank > 50 ? h('ol', { class: 'lb', style: 'margin-top:10px' }, row(data.mine)) : null].filter(Boolean),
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
    h(
      'main',
      { class: 'page' },
      h('div', { class: 'topbar' }, logo(), back()),
      h('h1', { class: 'section-title' }, 'Partie'),
      h('p', { class: 'muted' }, 'Súkromný rebríček s kamošmi. Pošli im odkaz, pridajú sa jedným ťuknutím.'),
      me.leagues.length
        ? me.leagues.map((l) =>
            h(
              'section',
              { class: 'card on-paper' },
              h('h3', {}, l.name),
              h('p', { class: 'small muted', style: 'margin:0 0 12px' }, `${l.members} ${plural(l.members, 'hráč', 'hráči', 'hráčov')} · kód `, h('span', { class: 'code' }, l.id)),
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
        : h('div', { class: 'empty' }, 'Zatiaľ nie si v žiadnej partii.'),
      h(
        'section',
        { class: 'card on-paper' },
        h('h3', {}, 'Nová partia'),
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
          h('button', { class: 'btn ink', type: 'submit' }, 'Vytvoriť'),
        ),
      ),
      h(
        'section',
        { class: 'card on-paper' },
        h('h3', {}, 'Mám kód'),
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
          h('button', { class: 'btn ink', type: 'submit' }, 'Pridať sa'),
        ),
      ),
    ),
  );
}

async function shareInvite(l) {
  const text = `Poď hrať Ozvenu s partiou „${l.name}“. Každý deň 3 hry, súkromný rebríček.`;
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
    h(
      'main',
      { class: 'page' },
      h('div', { class: 'topbar' }, logo()),
      h(
        'section',
        { class: 'card center on-paper' },
        h('p', { class: 'kicker' }, 'Pozvánka'),
        h('h1', { class: 'section-title' }, info.name),
        h('p', { class: 'muted' }, `${info.members} ${plural(info.members, 'hráč', 'hráči', 'hráčov')} už hrá.`),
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
  );
}

// ---------------------------------------------------------------- profile
async function renderProfile() {
  await loadMe();
  const page = h('main', { class: 'page' }, h('div', { class: 'topbar' }, logo(), back()));
  page.appendChild(h('h1', { class: 'section-title' }, 'Profil'));
  if (!me) {
    page.appendChild(h('div', { class: 'card on-paper' }, h('p', {}, 'Ešte nemáš profil.'), h('button', { class: 'btn ink', onclick: () => ensurePlayer().then(renderProfile).catch(() => {}) }, 'Vytvoriť')));
    page.appendChild(transferIn());
    return mount(page);
  }
  const nickIn = h('input', { class: 'input', maxlength: 20, value: me.nick, 'aria-label': 'Prezývka' });
  const secretBox = h('div', { class: 'secret' }, '••••••••••••••••');
  page.append(
    h(
      'section',
      { class: 'card on-paper' },
      h('h3', {}, me.nick),
      h('p', { class: 'muted', style: 'margin:0' }, `Séria: ${me.streak} ${plural(me.streak, 'deň', 'dni', 'dní')} v rade · najviac ${me.bestStreak}`),
    ),
    h(
      'section',
      { class: 'card on-paper' },
      h('h3', {}, 'Prezývka'),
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
      { class: 'card on-paper' },
      h('h3', {}, 'Vymazať moje dáta'),
      h('p', { class: 'small muted' }, 'Zmaže prezývku, všetky tvoje odpovede, skóre a tvoje partie. Nedá sa vrátiť.'),
      h(
        'button',
        {
          class: 'btn small ink',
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
  );
  mount(page);
}

function transferIn() {
  const input = h('input', { class: 'input', placeholder: 'Vlož kód', autocomplete: 'off', 'aria-label': 'Kód na prenos' });
  return h(
    'section',
    { class: 'card on-paper' },
    h('h3', {}, 'Mám kód z iného zariadenia'),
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
      h('button', { class: 'btn ink', type: 'submit' }, 'Prihlásiť'),
    ),
  );
}

// ---------------------------------------------------------------- static pages
function textPage(title, blocks) {
  mount(
    h(
      'main',
      { class: 'page' },
      h('div', { class: 'topbar' }, logo(), back()),
      h('h1', { class: 'section-title' }, title),
      blocks.map(([t, ...ps]) => h('section', { class: 'card on-paper' }, h('h3', {}, t), ps.map((p) => h('p', { class: 'muted' }, p)))),
    ),
  );
}

function renderHow() {
  textPage('Ako hrať', [
    ['Prečo modrotlač', 'Ozvena je potlačená ako modrotlač, slovenská ľudová látka zapísaná v UNESCO. Biele vzory na indigu. Čím hlbšie ideš v Jaskyni, tým tmavšie indigo.'],
    ['Každý deň 3 hry', 'Stádo, Jaskyňa a Vlak. V každej 3 otázky. Všetci majú rovnaké otázky. O polnoci (slovenský čas) prídu nové.'],
    ['Stádo', MODES.stado.rule, 'Body = ako blízko si k najčastejšej odpovedi (0–100). Kým hrá málo ľudí, popularitu odhaduje AI, potom rozhodujú hráči.'],
    ['Jaskyňa', MODES.jaskyna.rule, 'Bežná odpoveď = 10 bodov. Čím vzácnejšia, tým viac, až po 99. Každá otázka má jeden skrytý poklad za 100. Odpovede typu „technicky áno“ (paradajka ako ovocie) dostanú len 15.'],
    ['Vlak', MODES.vlak.rule, 'Presne načas = 100 bodov. Každý rok vedľa, skôr aj neskôr, je −5 bodov. 20 a viac rokov vedľa = 0.'],
    ['Kto rozhoduje?', 'Odpovede hodnotí AI (otvorené modely). Toleruje preklepy, diakritiku, pády aj češtinu. Keď odpoveď nesedí, hneď ti to povie a máš ďalší pokus (spolu 3 na otázku). Kým AI rozmýšľa, hodiny stoja. Ak ti nakoniec odmietne skutočnú vec, ťukni na „Nesúhlasím“ a rozhodne porota dvoch ďalších AI (3 odvolania denne).'],
    ['Fair play', 'Na odpoveď máš 20–25 sekúnd, takže googliť sa veľmi nedá. Ak počas otázky odídeš z hry, v rebríčku máš oko.'],
    ['Partie a séria', 'Založ si partiu a pošli kamošom odkaz. Rebríček je denný aj týždenný. Séria (plamienok) = koľko dní v rade hráš.'],
  ]);
}

function renderPrivacy() {
  textPage('Súkromie', [
    ['Čo o tebe vieme', 'Iba prezývku, ktorú si vyberieš, tvoje odpovede a skóre. Žiadny e-mail, meno, telefón ani poloha.'],
    ['Účet bez registrácie', 'Tvoj prehliadač dostane náhodný tajný kód. U nás je uložený len jeho odtlačok (hash). Keď vymažeš dáta prehliadača, účet stratíš, preto si kód môžeš skopírovať v profile.'],
    ['Bez sledovania', 'Žiadne cookies, reklamy ani analytika. Písma aj všetko ostatné posielame z vlastného servera, nič sa nenačítava od tretích strán.'],
    ['Kde to beží', 'Stránku hry posiela GitHub Pages, hru a databázu Cloudflare. Obaja vidia tvoju IP adresu ako pri každej webstránke. My si ju neukladáme.'],
    ['AI', 'Tvoja odpoveď (len text, bez prezývky) ide na kontrolu otvorenému AI modelu na Cloudflare Workers AI. Cloudflare na nej netrénuje.'],
    ['Ako dlho', 'Presný text odpovedí mažeme po 30 dňoch. Zostanú len súhrnné počty (napr. „jablko napísalo 120 ľudí“). Ochrana proti spamu ukladá len dočasný odtlačok, ktorý sa mení každý deň a maže sa po 2 dňoch.'],
    ['Verejné', 'V rebríčku je viditeľná tvoja prezývka a body. Nepíš do prezývky skutočné meno.'],
    ['Vymazanie', 'V profile je tlačidlo „Vymazať všetko“. Zmaže tvoj profil, odpovede aj tvoje partie.'],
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
  document.querySelectorAll('.modal-back:not(.keep)').forEach((m) => m.remove());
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
    mount(h('main', { class: 'page' }, h('div', { class: 'topbar' }, logo()), h('div', { class: 'empty' }, e.message || 'Niečo sa pokazilo.', h('br'), h('a', { href: '#/' }, 'Domov'))));
  }
}

window.addEventListener('hashchange', route);
loadMe().finally(route);
