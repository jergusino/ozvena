// Ozvena — API worker. Static files in /public are served by Workers Static Assets.
import { ensureDay } from './content.js';
import { judgeAnswer, moderateNick, aiUsedToday, appealPanel } from './ai.js';
import {
  MODES,
  shares,
  topShare,
  herdScore,
  caveScore,
  vlakScore,
  herdTier,
  caveTier,
  vlakTier,
  matchAnswer,
  CAVE_METERS_PER_POINT,
} from './scoring.js';
import { ASSET_FILES } from './assets.gen.js';
import { normalize, gameDay, addDays, weekStart, sha256, randomId, cleanText, clamp, rng } from './util.js';

const GRACE_MS = 4000;
/** Wrong answers you may correct before the question closes. */
const MAX_TRIES = 3;
/** Time the client spends showing "not in the category" before you can type again. */
const RETRY_SHOW_MS = 1200;
/** The clock can be stopped for at most this long per question, so it always ends. */
const MAX_PAUSE_MS = 15000;
/** Once the clock is up, an unchecked answer gets one long, final check instead of a 0. */
const FINAL_JUDGE_MS = 9000;

/** The question's deadline: the clock stops while the AI is checking your answer. */
const deadlineOf = (pl, mode) => pl.started_at + MODES[mode].seconds * 1000 + (pl.paused_ms || 0);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });

async function body(request) {
  try {
    const text = await request.text();
    if (text.length > 4000) throw new HttpError(413, 'Príliš veľa dát.');
    return text ? JSON.parse(text) : {};
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Zlý formát.');
  }
}

// ---------- players ----------

async function currentPlayer(env, request, required = true) {
  const auth = request.headers.get('authorization') || '';
  const secret = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (secret.length >= 20 && secret.length <= 64) {
    const p = await env.DB.prepare('SELECT * FROM players WHERE secret_hash = ?').bind(await sha256(secret)).first();
    if (p) return p;
  }
  if (required) throw new HttpError(401, 'Najprv si vyber prezývku.');
  return null;
}

/** Counter keyed by a salted hash that changes daily. Nothing readable is stored. */
async function hit(env, scope, id, max) {
  const day = gameDay();
  const key = await sha256(`${scope}|${id}|${day}|${env.LIMIT_SALT || 'ozvena'}`);
  const row = await env.DB.prepare(
    'INSERT INTO limits (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key) DO UPDATE SET n = n + 1 RETURNING n',
  )
    .bind(key, day)
    .first();
  if (row.n > max) throw new HttpError(429, 'Pomaly. Skús to neskôr.');
}

const NICK_PARTS = [
  'Tichý bača', 'Zvedavá ovečka', 'Múdra sova', 'Odvážny kamzík', 'Lenivý svišť', 'Bystrý orol',
  'Veselá koza', 'Hladný medveď', 'Tajomný netopier', 'Rýchly rušeň', 'Ospalý jazvec', 'Smelá líška',
];
const BLOCK = ['kokot', 'pica', 'pice', 'picu', 'kurv', 'jeb', 'debil', 'chuj', 'hovad', 'zmrd', 'buzer', 'cigan', 'fuck', 'shit', 'nigg', 'hitler', 'nazi', 'porn', 'cunt', 'whore', 'sex', 'penis', 'vagin', 'kund', 'prdel', 'riti', 'admin', 'ozvena'];

function randomNick() {
  const r = rng(randomId(8));
  return `${NICK_PARTS[Math.floor(r() * NICK_PARTS.length)]} ${Math.floor(r() * 90) + 10}`;
}

async function checkNick(env, raw) {
  const nick = cleanText(raw, 20);
  if (nick.length < 3) throw new HttpError(400, 'Prezývka musí mať aspoň 3 znaky.');
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(nick)) throw new HttpError(400, 'Iba písmená, čísla, medzera, bodka, pomlčka.');
  const n = normalize(nick).replace(/ /g, '');
  if (BLOCK.some((b) => n.includes(b))) throw new HttpError(400, 'Túto prezývku nepovolíme.');
  if (/\d{6,}/.test(n) || /@/.test(nick)) throw new HttpError(400, 'Žiadne kontakty v prezývke.');
  const ok = await moderateNick(env, nick);
  if (ok === false) throw new HttpError(400, 'Túto prezývku nepovolíme.');
  return nick;
}

async function createPlayer(env, request) {
  const data = await body(request);
  await hit(env, 'newplayer', request.headers.get('cf-connecting-ip') || 'local', Number(env.NEWPLAYER_LIMIT || 5));
  const nick = data.nick ? await checkNick(env, data.nick) : randomNick();
  const id = randomId(12);
  const secret = randomId(32, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789');
  await env.DB.prepare('INSERT INTO players (id, secret_hash, nick, created_at) VALUES (?,?,?,?)')
    .bind(id, await sha256(secret), nick, Date.now())
    .run();
  return json({ id, secret, nick });
}

async function me(env, request) {
  const p = await currentPlayer(env, request);
  const today = gameDay();
  const streak = p.last_day === today || p.last_day === addDays(today, -1) ? p.streak : 0;
  const { results: leagues } = await env.DB.prepare(
    `SELECT l.id, l.name, l.owner = ? AS owner, (SELECT COUNT(*) FROM league_members m2 WHERE m2.league_id = l.id) AS members
     FROM league_members m JOIN leagues l ON l.id = m.league_id WHERE m.player_id = ? ORDER BY m.joined_at`,
  )
    .bind(p.id, p.id)
    .all();
  return json({ id: p.id, nick: p.nick, streak, bestStreak: p.best_streak, leagues });
}

async function updateMe(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  await hit(env, 'nick', p.id, 5);
  const nick = await checkNick(env, data.nick);
  await env.DB.prepare('UPDATE players SET nick = ? WHERE id = ?').bind(nick, p.id).run();
  return json({ nick });
}

async function deleteMe(env, request) {
  const p = await currentPlayer(env, request);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM plays WHERE player_id = ?').bind(p.id),
    env.DB.prepare('DELETE FROM reports WHERE player_id = ?').bind(p.id),
    env.DB.prepare('DELETE FROM league_members WHERE player_id = ?').bind(p.id),
    env.DB.prepare('DELETE FROM league_members WHERE league_id IN (SELECT id FROM leagues WHERE owner = ?)').bind(p.id),
    env.DB.prepare('DELETE FROM leagues WHERE owner = ?').bind(p.id),
    env.DB.prepare('DELETE FROM players WHERE id = ?').bind(p.id),
  ]);
  return json({ deleted: true });
}

// ---------- the day ----------

async function loadDay(env, day) {
  let d = await env.DB.prepare('SELECT * FROM days WHERE day = ?').bind(day).first();
  if (!d) {
    // Cron should have made it. If not, never block players: use the backup bank now.
    await ensureDay(env, day, { useAi: false });
    d = await env.DB.prepare('SELECT * FROM days WHERE day = ?').bind(day).first();
  }
  return d;
}

async function today(env, request) {
  const p = await currentPlayer(env, request, false);
  const day = gameDay();
  const d = await loadDay(env, day);
  const { results: qs } = await env.DB.prepare('SELECT id, mode, idx FROM questions WHERE day = ? ORDER BY mode, idx')
    .bind(day)
    .all();
  const plays = new Map();
  if (p) {
    const { results } = await env.DB.prepare(
      'SELECT qid, started_at, answered_at, score, result FROM plays WHERE player_id = ? AND day = ?',
    )
      .bind(p.id, day)
      .all();
    for (const r of results) plays.set(r.qid, r);
  }
  const modes = {};
  let total = 0;
  for (const m of Object.keys(MODES)) modes[m] = { seconds: MODES[m].seconds, questions: [] };
  for (const q of qs) {
    const pl = plays.get(q.id);
    let state = 'new';
    let result = null;
    if (pl?.answered_at) {
      state = 'done';
      result = JSON.parse(pl.result || 'null');
      total += pl.score || 0;
    } else if (pl) {
      state = Date.now() > deadlineOf(pl, q.mode) + GRACE_MS ? 'expired' : 'started';
    }
    modes[q.mode]?.questions.push({ id: q.id, idx: q.idx, state, result });
  }
  const now = new Date();
  const next = new Date(now.getTime());
  // ms until midnight in Bratislava (good enough: computed from the formatted date change)
  let msLeft = 0;
  for (let h = 1; h <= 26; h++) {
    next.setTime(now.getTime() + h * 3600000);
    if (gameDay(next) !== day) {
      msLeft = h * 3600000;
      break;
    }
  }
  return json({ day, num: d.num, modes, total, msLeftApprox: msLeft });
}

async function getQuestion(env, qid, { anyDay = false } = {}) {
  const q = await env.DB.prepare('SELECT * FROM questions WHERE id = ?').bind(String(qid || '')).first();
  if (!q || (!anyDay && q.day !== gameDay())) throw new HttpError(404, 'Táto otázka už nie je v hre.');
  return q;
}

function promptText(q) {
  return q.mode === 'vlak' ? `${q.prompt} — čo najbližšie k roku ${q.target}` : q.prompt;
}

async function start(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  const q = await getQuestion(env, data.qid);
  const now = Date.now();
  await env.DB.prepare(
    'INSERT OR IGNORE INTO plays (player_id, qid, day, mode, started_at) VALUES (?,?,?,?,?)',
  )
    .bind(p.id, q.id, q.day, q.mode, now)
    .run();
  const pl = await env.DB.prepare('SELECT * FROM plays WHERE player_id = ? AND qid = ?').bind(p.id, q.id).first();
  const seconds = MODES[q.mode].seconds;
  return json({
    qid: q.id,
    mode: q.mode,
    prompt: promptText(q),
    target: q.target,
    seconds,
    serverNow: now,
    deadline: deadlineOf(pl, q.mode),
    triesLeft: MAX_TRIES - (pl.tries || 0),
    answered: !!pl.answered_at,
    result: pl.answered_at ? JSON.parse(pl.result || 'null') : null,
  });
}

function parseAnswers(rows) {
  return rows.map((r) => ({ ...r, altNorms: JSON.parse(r.alts || '[]') }));
}

/** Answers safe to show to everyone: from the seed list, or typed by 2+ players. */
const showable = (a) => a.source === 'seed' || a.count >= 2;

async function judge(env, q, raw, { budgetMs } = {}) {
  const norm = normalize(raw);
  if (!norm) return { answer: null, reason: 'empty' };
  const { results } = await env.DB.prepare('SELECT * FROM answers WHERE qid = ?').bind(q.id).all();
  const answers = parseAnswers(results);
  let answer = matchAnswer(norm, answers);
  if (answer) return { answer, answers };

  const cached = await env.DB.prepare('SELECT answer_id FROM verdicts WHERE qid = ? AND norm = ?').bind(q.id, norm).first();
  if (cached) {
    return { answer: cached.answer_id ? answers.find((a) => a.id === cached.answer_id) || null : null, answers, reason: 'cached' };
  }

  const refs = answers
    .filter((a) => a.source === 'seed')
    .slice(0, 12)
    .map((a) => (q.mode === 'vlak' ? `${a.canonical} (${a.year})` : `${a.canonical} ${a.pop}`))
    .join(', ');
  const verdict = await judgeAnswer(env, q, cleanText(raw, 40), refs, { budgetMs });
  if (!verdict) return { answer: null, answers, reason: 'ai_unavailable' };

  let valid = verdict.valid && verdict.canonical;
  if (q.mode === 'vlak' && (!verdict.year || verdict.year > new Date().getUTCFullYear() || verdict.year < 1)) valid = false;
  if (!valid) {
    await env.DB.prepare('INSERT OR IGNORE INTO verdicts (qid, norm, answer_id) VALUES (?,?,NULL)').bind(q.id, norm).run();
    return { answer: null, answers, reason: 'invalid' };
  }
  const cnorm = normalize(verdict.canonical);
  answer = answers.find((a) => a.norm === cnorm) || matchAnswer(cnorm, answers);
  if (!answer) {
    const pop = clamp(verdict.pop, 0.3, 40);
    const ins = await env.DB.prepare(
      `INSERT INTO answers (qid, canonical, norm, alts, pop, year, tricky, count, source) VALUES (?,?,?,?,?,?,?,0,'ai')
       ON CONFLICT(qid, norm) DO UPDATE SET source = source RETURNING *`,
    )
      .bind(q.id, verdict.canonical, cnorm, '[]', pop, verdict.year, verdict.tricky ? 1 : 0)
      .first();
    answer = { ...ins, altNorms: [] };
    answers.push(answer);
  }
  await env.DB.prepare('INSERT OR IGNORE INTO verdicts (qid, norm, answer_id) VALUES (?,?,?)').bind(q.id, norm, answer.id).run();
  return { answer, answers };
}

function buildResult(q, answer, answers, reason) {
  const valid = !!answer;
  const res = { mode: q.mode, valid, reason: valid ? null : reason, canonical: answer?.canonical || null };
  if (q.mode === 'vlak') {
    const delay = valid ? Math.abs(answer.year - q.target) : null;
    res.score = valid ? vlakScore(answer.year, q.target) : 0;
    res.year = valid ? answer.year : null;
    res.target = q.target;
    res.delay = delay;
    res.tier = vlakTier(delay, valid);
    // Best answers are shown tomorrow in 'Včerajšia ozvena', so friends can't pass them on today.
    return res;
  }
  const sh = shares(answers);
  const top = topShare(sh);
  const list = answers
    .filter(showable)
    .map((a) => ({ canonical: a.canonical, pct: Math.round((sh.get(a.id) || 0) * 1000) / 10 }))
    .sort((a, b) => b.pct - a.pct);
  if (q.mode === 'stado') {
    const share = valid ? sh.get(answer.id) : 0;
    res.score = valid ? herdScore(share, top) : 0;
    res.pct = valid ? Math.round(share * 1000) / 10 : 0;
    res.tier = herdTier(res.score, valid);
    res.top = list.slice(0, 5);
  } else {
    const share = valid ? sh.get(answer.id) : 0;
    const treasure = valid && q.treasure && normalize(q.treasure) === answer.norm;
    const tricky = valid && !!answer.tricky;
    res.score = valid ? caveScore(share, top, { treasure, tricky }) : 0;
    res.pct = valid ? Math.round(share * 1000) / 10 : 0;
    res.meters = res.score * CAVE_METERS_PER_POINT;
    res.treasure = treasure ? q.treasure : null; // revealed to everyone tomorrow
    res.foundTreasure = !!treasure;
    res.tier = caveTier(res.score, valid, tricky);
    res.top = list.slice(0, 3);
  }
  return res;
}

async function answer(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  // Started questions stay answerable a few seconds past midnight; the timer still applies.
  const q = await getQuestion(env, data.qid, { anyDay: true });
  const pl = await env.DB.prepare('SELECT * FROM plays WHERE player_id = ? AND qid = ?').bind(p.id, q.id).first();
  if (!pl) throw new HttpError(400, 'Otázka ešte nezačala.');
  if (pl.answered_at) return json({ result: JSON.parse(pl.result || 'null'), already: true });

  const now = Date.now();
  const raw = cleanText(data.text, 40);
  const late = now > deadlineOf(pl, q.mode) + GRACE_MS;
  let result;
  let answerId = null;
  if (late || !raw) {
    const { results } = await env.DB.prepare('SELECT * FROM answers WHERE qid = ?').bind(q.id).all();
    result = buildResult(q, null, parseAnswers(results), late ? 'late' : 'empty');
  } else {
    let j = await judge(env, q, raw);
    if (!j.answer) {
      // Not accepted: the clock was stopped while the AI checked, and you may try again.
      // A wrong answer costs a try; an AI hiccup does not. Parallel requests can't skip the count:
      // the row is updated only if nobody changed it since we read it, otherwise we read again.
      const counts = j.reason !== 'ai_unavailable';
      const spent = Date.now() - now;
      let cur = pl;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (cur.answered_at) return json({ result: JSON.parse(cur.result || 'null'), already: true });
        const tries = (cur.tries || 0) + (counts ? 1 : 0);
        const paused = Math.min(MAX_PAUSE_MS, (cur.paused_ms || 0) + spent + RETRY_SHOW_MS);
        const deadline = cur.started_at + MODES[q.mode].seconds * 1000 + paused;
        if (tries >= MAX_TRIES || deadline - Date.now() <= 1500) break; // close the question below
        const upd = await env.DB.prepare(
          'UPDATE plays SET tries = ?, paused_ms = ? WHERE player_id = ? AND qid = ? AND answered_at IS NULL AND COALESCE(tries, 0) = ? AND COALESCE(paused_ms, 0) = ?',
        )
          .bind(tries, paused, p.id, q.id, cur.tries || 0, cur.paused_ms || 0)
          .run();
        if (upd.meta.changes) {
          return json({ retry: true, reason: j.reason === 'cached' ? 'invalid' : j.reason, raw, triesLeft: MAX_TRIES - tries, deadline, serverNow: Date.now() });
        }
        cur = await env.DB.prepare('SELECT * FROM plays WHERE player_id = ? AND qid = ?').bind(p.id, q.id).first();
      }
      // No time or tries left. If the AI never got to look at this answer, give it one long final check.
      if (j.reason === 'ai_unavailable') j = await judge(env, q, raw, { budgetMs: FINAL_JUDGE_MS });
    }
    result = buildResult(q, j.answer, j.answers, j.reason === 'cached' ? 'invalid' : j.reason);
    answerId = j.answer?.id ?? null;
  }
  result.raw = raw;

  const stmts = [
    env.DB.prepare(
      'UPDATE plays SET answered_at = ?, raw = ?, answer_id = ?, score = ?, result = ?, blurred = ? WHERE player_id = ? AND qid = ? AND answered_at IS NULL',
    ).bind(now, raw, answerId, result.score, JSON.stringify(result), data.blurred ? 1 : 0, p.id, q.id),
  ];
  if (answerId) {
    stmts.push(
      env.DB.prepare(
        'UPDATE answers SET count = count + 1 WHERE id = ? AND EXISTS (SELECT 1 FROM plays WHERE player_id = ? AND qid = ? AND answered_at = ? AND answer_id = ?)',
      ).bind(answerId, p.id, q.id, now, answerId),
    );
  }
  // streak: a day counts once you finish any question
  const day = q.day;
  if (p.last_day !== day) {
    const streak = p.last_day === addDays(day, -1) ? p.streak + 1 : 1;
    stmts.push(
      env.DB.prepare('UPDATE players SET last_day = ?, streak = ?, best_streak = MAX(best_streak, ?) WHERE id = ?').bind(
        day,
        streak,
        streak,
        p.id,
      ),
    );
  }
  const [upd] = await env.DB.batch(stmts);
  if (!upd.meta.changes) {
    // a parallel request answered first; return what is stored
    const again = await env.DB.prepare('SELECT result FROM plays WHERE player_id = ? AND qid = ?').bind(p.id, q.id).first();
    return json({ result: JSON.parse(again.result || 'null'), already: true });
  }
  return json({ result });
}

/**
 * "Nesúhlasím": a rejected answer goes to an appeal panel of two other models.
 * If both accept it, the answer is re-scored and the verdict is cached for everyone.
 */
async function report(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  const qid = String(data.qid || '');
  const pl = await env.DB.prepare('SELECT * FROM plays WHERE player_id = ? AND qid = ?').bind(p.id, qid).first();
  if (!pl || !pl.answered_at) throw new HttpError(404, 'Nič na nahlásenie.');
  const ins = await env.DB.prepare('INSERT OR IGNORE INTO reports (qid, player_id, raw, created_at) VALUES (?,?,?,?)')
    .bind(qid, p.id, pl.raw, Date.now())
    .run();
  const prev = JSON.parse(pl.result || 'null');
  // one appeal per question; only rejected answers go to the panel
  const appealable =
    ins.meta.changes && prev && !prev.valid && ['invalid', 'cached', 'ai_unavailable'].includes(prev.reason) && pl.raw;
  if (!appealable) return json({ ok: true, appealed: false });
  const q = await getQuestion(env, qid);
  await hit(env, 'appeal', p.id, 3);
  const verdict = await appealPanel(env, q, pl.raw);
  if (!verdict?.valid) return json({ ok: true, appealed: true, accepted: false });

  const cnorm = normalize(verdict.canonical);
  const { results } = await env.DB.prepare('SELECT * FROM answers WHERE qid = ?').bind(q.id).all();
  const answers = parseAnswers(results);
  let ans = answers.find((a) => a.norm === cnorm) || matchAnswer(cnorm, answers);
  if (q.mode === 'vlak' && !ans && !verdict.year) return json({ ok: true, appealed: true, accepted: false });
  if (!ans) {
    const ins = await env.DB.prepare(
      `INSERT INTO answers (qid, canonical, norm, alts, pop, year, tricky, count, source) VALUES (?,?,?,?,?,?,0,0,'appeal')
       ON CONFLICT(qid, norm) DO UPDATE SET source = source RETURNING *`,
    )
      .bind(q.id, verdict.canonical, cnorm, '[]', 0.5, verdict.year ?? null)
      .first();
    ans = { ...ins, altNorms: [] };
    answers.push(ans);
  }
  const result = buildResult(q, ans, answers, null);
  result.raw = pl.raw;
  result.appealed = true;
  const [upd] = await env.DB.batch([
    env.DB.prepare('UPDATE plays SET answer_id = ?, score = ?, result = ? WHERE player_id = ? AND qid = ? AND answer_id IS NULL').bind(
      ans.id,
      result.score,
      JSON.stringify(result),
      p.id,
      q.id,
    ),
    env.DB.prepare('INSERT OR REPLACE INTO verdicts (qid, norm, answer_id) VALUES (?,?,?)').bind(q.id, normalize(pl.raw), ans.id),
  ]);
  if (upd.meta.changes) await env.DB.prepare('UPDATE answers SET count = count + 1 WHERE id = ?').bind(ans.id).run();
  return json({ ok: true, appealed: true, accepted: true, result });
}

// ---------- leaderboards & leagues ----------

async function leaderboard(env, request, url) {
  const p = await currentPlayer(env, request, false);
  const period = url.searchParams.get('period') === 'week' ? 'week' : 'day';
  const code = (url.searchParams.get('league') || '').toUpperCase();
  const day = gameDay();
  const from = period === 'week' ? weekStart(day) : day;
  let league = null;
  if (code) {
    league = await env.DB.prepare('SELECT id, name FROM leagues WHERE id = ?').bind(code).first();
    if (!league) throw new HttpError(404, 'Partia neexistuje.');
  }
  const join = league ? 'JOIN league_members m ON m.player_id = pl.player_id AND m.league_id = ?' : '';
  const sql = `SELECT pl.player_id AS pid, p.nick, SUM(pl.score) AS total, COUNT(DISTINCT pl.day) AS days, MAX(pl.blurred) AS blurred
     FROM plays pl JOIN players p ON p.id = pl.player_id ${join}
     WHERE pl.day >= ? AND pl.day <= ? AND pl.answered_at IS NOT NULL
     GROUP BY pl.player_id ORDER BY total DESC, MIN(pl.answered_at) ASC LIMIT 100`;
  const stmt = league ? env.DB.prepare(sql).bind(league.id, from, day) : env.DB.prepare(sql).bind(from, day);
  const { results } = await stmt.all();
  const rows = results.map((r, i) => ({
    rank: i + 1,
    nick: r.nick,
    total: r.total,
    days: r.days,
    blurred: !!r.blurred,
    me: p ? r.pid === p.id : false,
  }));
  // same nick twice: add a short stable tag (from a hash, never the id itself) so players can tell them apart
  const seen = {};
  for (const r of results) seen[r.nick] = (seen[r.nick] || 0) + 1;
  await Promise.all(
    rows.map(async (row, i) => {
      if (seen[row.nick] < 2) return;
      const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tag:${results[i].pid}`)));
      row.tag = ((d[0] << 8) | d[1]).toString(36).toUpperCase().padStart(3, '0').slice(-3);
    }),
  );
  return json({ period, from, to: day, league, rows: rows.slice(0, 50), mine: rows.find((r) => r.me) || null });
}

async function createLeague(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  await hit(env, 'league', p.id, 5);
  const name = cleanText(data.name, 30);
  if (name.length < 2) throw new HttpError(400, 'Názov partie je prikrátky.');
  const n = normalize(name).replace(/ /g, '');
  if (BLOCK.filter((b) => b !== 'ozvena').some((b) => n.includes(b))) throw new HttpError(400, 'Tento názov nepovolíme.');
  const ok = await moderateNick(env, name);
  if (ok === false) throw new HttpError(400, 'Tento názov nepovolíme.');
  const id = randomId(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO leagues (id, name, owner, created_at) VALUES (?,?,?,?)').bind(id, name, p.id, Date.now()),
    env.DB.prepare('INSERT INTO league_members (league_id, player_id, joined_at) VALUES (?,?,?)').bind(id, p.id, Date.now()),
  ]);
  return json({ id, name });
}

async function leagueInfo(env, code) {
  const l = await env.DB.prepare(
    'SELECT id, name, (SELECT COUNT(*) FROM league_members WHERE league_id = leagues.id) AS members FROM leagues WHERE id = ?',
  )
    .bind(String(code || '').toUpperCase())
    .first();
  if (!l) throw new HttpError(404, 'Partia neexistuje.');
  return json(l);
}

async function joinLeague(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  await hit(env, 'join', p.id, 20);
  const code = String(data.code || '').toUpperCase();
  const l = await env.DB.prepare('SELECT id, name FROM leagues WHERE id = ?').bind(code).first();
  if (!l) throw new HttpError(404, 'Partia neexistuje.');
  const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM league_members WHERE player_id = ?').bind(p.id).first();
  if (count.n >= 10) throw new HttpError(400, 'Môžeš byť najviac v 10 partiách.');
  await env.DB.prepare('INSERT OR IGNORE INTO league_members (league_id, player_id, joined_at) VALUES (?,?,?)')
    .bind(l.id, p.id, Date.now())
    .run();
  return json(l);
}

async function leaveLeague(env, request) {
  const p = await currentPlayer(env, request);
  const data = await body(request);
  const code = String(data.code || '').toUpperCase();
  await env.DB.prepare('DELETE FROM league_members WHERE league_id = ? AND player_id = ?').bind(code, p.id).run();
  // an empty league is removed
  await env.DB.prepare('DELETE FROM leagues WHERE id = ? AND NOT EXISTS (SELECT 1 FROM league_members WHERE league_id = ?)')
    .bind(code, code)
    .run();
  return json({ ok: true });
}

async function yesterday(env) {
  const day = addDays(gameDay(), -1);
  const { results: qs } = await env.DB.prepare('SELECT * FROM questions WHERE day = ? ORDER BY mode, idx').bind(day).all();
  if (!qs.length) return json({ day, questions: [] });
  const { results } = await env.DB.prepare(
    'SELECT * FROM answers WHERE qid IN (SELECT id FROM questions WHERE day = ?)',
  )
    .bind(day)
    .all();
  const byQ = new Map();
  for (const a of results) {
    if (!byQ.has(a.qid)) byQ.set(a.qid, []);
    byQ.get(a.qid).push(a);
  }
  const out = qs.map((q) => {
    const answers = byQ.get(q.id) || [];
    const players = answers.reduce((s, a) => s + a.count, 0);
    if (q.mode === 'vlak') {
      const best = answers
        .filter((a) => showable(a) && a.count > 0)
        .sort((a, b) => Math.abs(a.year - q.target) - Math.abs(b.year - q.target))
        .slice(0, 3)
        .map((a) => ({ canonical: a.canonical, year: a.year }));
      return { mode: q.mode, prompt: promptText(q), players, best };
    }
    const top = answers
      .filter((a) => showable(a) && a.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 3)
      .map((a) => ({ canonical: a.canonical, pct: players ? Math.round((1000 * a.count) / players) / 10 : 0 }));
    return { mode: q.mode, prompt: q.prompt, players, top, treasure: q.mode === 'jaskyna' ? q.treasure : undefined };
  });
  return json({ day, questions: out });
}

// ---------- admin & cron ----------

async function admin(env, request, url) {
  const token = request.headers.get('x-admin-token') || '';
  if (!env.ADMIN_TOKEN || token.length < 20 || token !== env.ADMIN_TOKEN) throw new HttpError(404, 'Nenájdené.');
  if (url.pathname === '/api/admin/generate' && request.method === 'POST') {
    const day = url.searchParams.get('day') || addDays(gameDay(), 1);
    if (url.searchParams.get('replace') === '1') {
      const played = await env.DB.prepare('SELECT COUNT(*) AS n FROM plays WHERE day = ?').bind(day).first();
      if (played.n > 0) throw new HttpError(409, 'Na tento deň už niekto hral.');
      await env.DB.batch([
        env.DB.prepare('DELETE FROM verdicts WHERE qid IN (SELECT id FROM questions WHERE day = ?)').bind(day),
        env.DB.prepare('DELETE FROM answers WHERE qid IN (SELECT id FROM questions WHERE day = ?)').bind(day),
        env.DB.prepare('DELETE FROM questions WHERE day = ?').bind(day),
        env.DB.prepare('DELETE FROM days WHERE day = ?').bind(day),
      ]);
    }
    const r = await ensureDay(env, day);
    const d = await env.DB.prepare('SELECT * FROM days WHERE day = ?').bind(day).first();
    const { results } = await env.DB.prepare('SELECT id, prompt, target, treasure, source FROM questions WHERE day = ?').bind(day).all();
    return json({ ...r, day: d, questions: results });
  }
  if (url.pathname === '/api/admin/stats') {
    const day = gameDay();
    const s = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM players) AS players,
              (SELECT COUNT(DISTINCT player_id) FROM plays WHERE day = ?) AS playersToday,
              (SELECT COUNT(*) FROM reports) AS reports`,
    )
      .bind(day)
      .first();
    return json({ ...s, aiNeuronsToday: await aiUsedToday(env) });
  }
  throw new HttpError(404, 'Nenájdené.');
}

async function cron(env) {
  const day = gameDay();
  await ensureDay(env, addDays(day, 1));
  await ensureDay(env, day, { useAi: false });
  const old = addDays(day, -30);
  await env.DB.batch([
    env.DB.prepare('UPDATE plays SET raw = NULL WHERE day < ? AND raw IS NOT NULL').bind(old),
    env.DB.prepare('UPDATE reports SET raw = NULL WHERE created_at < ?').bind(Date.now() - 30 * 86400000),
    env.DB.prepare('DELETE FROM limits WHERE day < ?').bind(addDays(day, -2)),
    env.DB.prepare('DELETE FROM verdicts WHERE qid IN (SELECT id FROM questions WHERE day < ?)').bind(addDays(day, -7)),
  ]);
}

// ---------- static files ----------

const SECURITY_HEADERS = {
  'content-security-policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

const decoded = new Map();
function assetBody(path, file) {
  if (!file.base64) return file.body;
  if (!decoded.has(path)) decoded.set(path, Uint8Array.from(atob(file.body), (c) => c.charCodeAt(0)));
  return decoded.get(path);
}

function serveAsset(request, url) {
  // Unknown paths fall back to the app shell (hash routing does the rest).
  const path = ASSET_FILES[url.pathname] ? url.pathname : '/index.html';
  const file = ASSET_FILES[path];
  const headers = {
    ...SECURITY_HEADERS,
    'content-type': file.type,
    etag: file.etag,
    'cache-control': file.type.startsWith('text/html') ? 'no-cache' : file.type === 'font/woff2' ? 'public, max-age=31536000, immutable' : 'public, max-age=300',
  };
  if (request.headers.get('if-none-match') === file.etag) return new Response(null, { status: 304, headers });
  return new Response(request.method === 'HEAD' ? null : assetBody(path, file), { headers });
}

// ---------- router ----------

const routes = [
  ['POST', '/api/player', createPlayer],
  ['GET', '/api/me', me],
  ['PATCH', '/api/me', updateMe],
  ['DELETE', '/api/me', deleteMe],
  ['GET', '/api/today', today],
  ['POST', '/api/start', start],
  ['POST', '/api/answer', answer],
  ['POST', '/api/report', report],
  ['GET', '/api/leaderboard', leaderboard],
  ['GET', '/api/yesterday', yesterday],
  ['POST', '/api/leagues', createLeague],
  ['POST', '/api/leagues/join', joinLeague],
  ['POST', '/api/leagues/leave', leaveLeague],
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return serveAsset(request, url);
    // The game page lives on GitHub Pages (another origin); only that page and this one may call the API.
    const origin = request.headers.get('origin');
    const allowed = !origin || origin === url.origin || allowedOrigins(env).has(origin);
    const cors = origin && allowed && origin !== url.origin;
    if (request.method === 'OPTIONS') {
      if (!cors) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin, true) });
    }
    const res = await handleApi(request, env, url, allowed);
    if (cors) for (const [k, v] of Object.entries(corsHeaders(origin))) res.headers.set(k, v);
    return res;
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(cron(env));
  },
};

function allowedOrigins(env) {
  return new Set(
    String(env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
  );
}

function corsHeaders(origin, preflight = false) {
  const h = { 'access-control-allow-origin': origin, vary: 'Origin' };
  if (preflight) {
    h['access-control-allow-methods'] = 'GET, POST, PATCH, DELETE';
    h['access-control-allow-headers'] = 'authorization, content-type';
    h['access-control-max-age'] = '86400';
  }
  return h;
}

async function handleApi(request, env, url, allowed) {
  try {
    // Other sites may not post on a player's behalf.
    if (request.method !== 'GET' && request.method !== 'HEAD' && !allowed) throw new HttpError(403, 'Zakázané.');
    if (url.pathname.startsWith('/api/admin/')) return await admin(env, request, url);
    const m = url.pathname.match(/^\/api\/leagues\/([A-Za-z0-9]{6})$/);
    if (m && request.method === 'GET') return await leagueInfo(env, m[1]);
    const route = routes.find(([method, path]) => method === request.method && path === url.pathname);
    if (!route) throw new HttpError(404, 'Nenájdené.');
    return await route[2](env, request, url);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.log('error', e.stack || e.message);
    return json({ error: 'Niečo sa pokazilo. Skús znova.' }, 500);
  }
}
