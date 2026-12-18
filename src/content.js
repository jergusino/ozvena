// Daily set: AI writes the questions, code checks them, backup bank fills any gap.
import { runModel, MODEL_SMART } from './ai.js';
import { FALLBACK } from './fallback.js';
import { extractJson, normalize, rng, clamp, cleanText, dayDiff, addDays } from './util.js';
import { vlakTarget, normAlts } from './scoring.js';

export const PER_MODE = 3;
const SAFE = 'Všetko musí byť rodinne vhodné: žiadna politika, náboženstvo, tragédie, alkohol ani drogy.';

const SYSTEM = `Si hlavný redaktor slovenskej dennej hry Ozvena. Píšeš bezchybnou spisovnou slovenčinou (nie češtinou).
Uvádzaš IBA skutočné, overiteľné veci, ktoré naozaj existujú. Nevymýšľaš. ${SAFE}
Odpovedaj IBA platným JSON bez komentárov.`;

function listPrompt(mode, avoid) {
  const goal =
    mode === 'stado'
      ? `Režim STÁDO: hráč sa snaží napísať odpoveď, ktorú napíše čo NAJVIAC ľudí. Kategória musí mať jasných favoritov (napr. „Vymenuj ovocie", „Vymenuj niečo, čo nájdeš v chladničke", „Vymenuj zviera s dlhým krkom").`
      : `Režim JASKYŇA: hráč hľadá čo NAJVZÁCNEJŠIU, ale správnu odpoveď. Kategória musí mať aspoň 80 rôznych platných odpovedí, ktoré pozná bežný človek (napr. „Vymenuj zviera", „Vymenuj európske mesto", „Vymenuj niečo okrúhle").`;
  return `${goal}
Vytvor ${PER_MODE} otázky, každú z inej oblasti. Vyberaj z týchto oblastí: ${mode === 'stado' ? 'domácnosť, jedlo a pitie, škola, oblečenie, sviatky a zvyky, ľudské telo, doprava, voľný čas, obchod' : 'príroda a zvieratá, rastliny, geografia sveta, šport, hudba, veda a vesmír, povolania, rozprávky a príbehy, materiály'}. Kategórie nech sú široko známe a rovnako dobre hrateľné pre Slovákov aj Čechov.
Nepoužívaj tieto nedávne kategórie: ${avoid.join(', ') || 'žiadne'}.
Ku každej otázke daj 25 skutočných odpovedí od najčastejších po vzácne. "pop" = odhad, koľko % hráčov napíše práve túto odpoveď (súčet približne 100). "alt" = bežné varianty, skratky, české tvary.
${mode === 'jaskyna' ? '"treasure" = jedna zaujímavá, reálna a veľmi vzácna odpoveď, ktorú pozná málokto, ale každý ju po prezradení uzná.' : ''}
"prompt" je v jednotnom čísle, napr. „Vymenuj strom", nie „Vymenuj stromy".
JSON: {"questions":[{"category":"krátky názov","prompt":"Vymenuj ...","answers":[{"a":"tvar v 1. páde","alt":["..."],"pop":12}]${mode === 'jaskyna' ? ',"treasure":"..."' : ''}}]}`;
}

function vlakPrompt(avoid) {
  return `Režim VLAK: hráč napíše jednu vec z kategórie a vyhráva, ak je jej rok (vzniku, vydania, premiéry, založenia) čo najbližšie k cieľovému roku, ktorý doplníme my.
Vytvor ${PER_MODE} otázky z rôznych oblastí. Kategória musí byť široko známa a každá vec v nej musí mať jasný, overiteľný rok (napr. piesne, videohry, filmy, vynálezy, značky, stavby, hračky, appky, športové udalosti).
Nepoužívaj tieto nedávne kategórie: ${avoid.join(', ') || 'žiadne'}.
Ku každej daj 25 známych vecí s PRESNÝM rokom, rozložených cez celé obdobie. "prompt" je bez roku, napr. „Vymenuj videohru".
JSON: {"questions":[{"category":"krátky názov","prompt":"Vymenuj ...","unit":"vydanie|vznik|premiéra|založenie","answers":[{"a":"názov","alt":["..."],"year":1999}]}]}`;
}

const thisYear = () => new Date().getUTCFullYear();

/** Keep only well-formed questions with enough real-looking answers. */
export function validateQuestions(mode, raw) {
  const out = [];
  for (const q of raw?.questions || []) {
    const prompt = cleanText(q.prompt, 110).replace(/\s*\(.*?rok.*?\)\s*/gi, ' ').trim();
    const category = cleanText(q.category || prompt, 40).toLowerCase();
    if (!prompt || prompt.length < 8) continue;
    const seen = new Set();
    const answers = [];
    for (const it of q.answers || []) {
      const name = cleanText(it.a, 60);
      const norm = normalize(name);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      const alt = (Array.isArray(it.alt) ? it.alt : []).map((x) => cleanText(x, 60)).filter(Boolean).slice(0, 6);
      if (mode === 'vlak') {
        const year = Number.parseInt(it.year, 10);
        if (!Number.isFinite(year) || year < 1000 || year > thisYear()) continue;
        answers.push({ a: name, alt, year, pop: 3 });
      } else {
        answers.push({ a: name, alt, pop: clamp(Number(it.pop) || 1, 0.2, 60) });
      }
    }
    const min = mode === 'vlak' ? 12 : 10;
    if (answers.length < min) continue;
    let treasure = null;
    if (mode === 'jaskyna') {
      treasure = cleanText(q.treasure, 60) || null;
      if (treasure && !answers.some((x) => normalize(x.a) === normalize(treasure))) {
        answers.push({ a: treasure, alt: [], pop: 0.2 });
      }
    }
    out.push({ category, prompt, unit: cleanText(q.unit, 20) || null, treasure, answers, source: 'ai' });
  }
  return out;
}

const REVIEW = `Si prísny korektor slovenskej hry. Dostaneš JSON s otázkami a odpoveďami, ktoré navrhol iný model. Oprav ho:
- Vyhoď každú odpoveď, ktorá neexistuje, je vymyslená, nepatrí do kategórie alebo je duplicitná.
- Každý názov "a" prepíš do spisovnej slovenčiny v 1. páde (české tvary daj do "alt"). Vlastné mená diel a značiek nechaj v ich bežnom tvare.
- Skontroluj "pop" (koľko % Slovákov by to napísalo): bežné veci vysoko, zriedkavé nízko. Pri rokoch skontroluj, že "year" je správny; ak si nie si istý, odpoveď vyhoď.
- "prompt" nech je krátka otázka „Vymenuj …" v jednotnom čísle (napr. „Vymenuj strom").
- Poklad ("treasure", ak je) musí byť skutočná, platná a vzácna odpoveď.
Zachovaj presne rovnakú JSON štruktúru. Odpovedaj IBA JSON.`;

async function aiQuestions(env, mode, avoid) {
  const user = mode === 'vlak' ? vlakPrompt(avoid) : listPrompt(mode, avoid);
  const { text } = await runModel(env, MODEL_SMART, SYSTEM, user, { effort: 'medium', maxTokens: 9000, timeoutMs: 300000 });
  const draft = validateQuestions(mode, extractJson(text));
  if (!draft.length) throw new Error(`draft unusable (${text.length} chars): ${text.slice(0, 120)}`);
  // Second pass: the model reviews its own list (hallucinations, Czech forms, popularity).
  try {
    const compact = { questions: draft.map(({ category, prompt, unit, treasure, answers }) => ({ category, prompt, unit, treasure, answers })) };
    const { text: fixed } = await runModel(env, MODEL_SMART, REVIEW, JSON.stringify(compact), { effort: 'medium', maxTokens: 9000, timeoutMs: 300000 });
    const reviewed = validateQuestions(mode, extractJson(fixed));
    if (reviewed.length >= draft.length) return reviewed;
  } catch (e) {
    console.log('review failed', mode, e.message);
  }
  return draft;
}

function fallbackQuestions(mode, day, avoid) {
  const r = rng(day + mode);
  const pool = [...FALLBACK[mode]].sort(() => r() - 0.5);
  const fresh = pool.filter((q) => !avoid.includes(q.category));
  return [...fresh, ...pool].slice(0, PER_MODE).map((q) => ({ ...q, source: 'fallback' }));
}

async function recentCategories(env, day, mode) {
  const { results } = await env.DB.prepare(
    'SELECT DISTINCT category FROM questions WHERE mode = ? AND day >= ? AND day < ?',
  )
    .bind(mode, addDays(day, -60), day)
    .all();
  return results.map((r) => r.category);
}

/** Make and store the set for `day`. Safe to call twice: it does nothing if the day exists. */
export async function ensureDay(env, day, { useAi = true } = {}) {
  const exists = await env.DB.prepare('SELECT day FROM days WHERE day = ?').bind(day).first();
  if (exists) return { created: false };
  const sets = {};
  const sources = [];
  const errors = [];
  // The three modes are generated in parallel (each call takes ~30-60 s).
  await Promise.all(
    ['stado', 'jaskyna', 'vlak'].map(async (mode) => {
      const avoid = await recentCategories(env, day, mode);
      let qs = [];
      if (useAi && env.MOCK_AI !== '1') {
        try {
          qs = (await aiQuestions(env, mode, avoid)).filter((q) => !avoid.includes(q.category));
        } catch (e) {
          console.log('ai generation failed', mode, e.message);
          errors.push(`${mode}: ${e.message}`);
        }
        if (qs.length < PER_MODE) errors.push(`${mode}: only ${qs.length} usable AI questions`);
      }
      if (qs.length < PER_MODE) {
        const used = new Set(qs.map((q) => q.category));
        qs = [...qs, ...fallbackQuestions(mode, day, [...avoid, ...used])].slice(0, PER_MODE);
      }
      sets[mode] = qs.slice(0, PER_MODE);
    }),
  );
  for (const mode of ['stado', 'jaskyna', 'vlak']) sources.push(...sets[mode].map((q) => q.source));
  // another run may have finished first
  if (await env.DB.prepare('SELECT day FROM days WHERE day = ?').bind(day).first()) return { created: false, errors };
  await storeDay(env, day, sets, sources.every((s) => s === 'ai') ? 'ai' : sources.some((s) => s === 'ai') ? 'mixed' : 'fallback');
  return { created: true, errors };
}

async function storeDay(env, day, sets, source) {
  const launch = env.LAUNCH_DAY || '2026-12-18';
  const stmts = [];
  const r = rng('target' + day);
  for (const [mode, qs] of Object.entries(sets)) {
    qs.forEach((q, idx) => {
      const id = `${day}-${mode}-${idx}`;
      let target = null;
      let tau = null;
      if (mode === 'vlak') ({ target, tau } = vlakTarget(q.answers.map((x) => x.year), r));
      stmts.push(
        env.DB.prepare(
          'INSERT OR IGNORE INTO questions (id, day, mode, idx, prompt, category, unit, target, tau, treasure, source) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        ).bind(id, day, mode, idx, q.prompt, q.category, q.unit || null, target, tau, q.treasure || null, q.source),
      );
      // One statement per question (D1 free plan caps queries per invocation).
      const rows = q.answers.map((ans) => ({
        c: ans.a,
        n: normalize(ans.a),
        al: JSON.stringify(normAlts(ans.alt)),
        p: ans.pop ?? 1,
        y: ans.year ?? null,
      }));
      stmts.push(
        env.DB.prepare(
          `INSERT OR IGNORE INTO answers (qid, canonical, norm, alts, pop, year, tricky, count, source)
           SELECT ?, json_extract(value,'$.c'), json_extract(value,'$.n'), json_extract(value,'$.al'),
                  json_extract(value,'$.p'), json_extract(value,'$.y'), 0, 0, 'seed'
           FROM json_each(?)`,
        ).bind(id, JSON.stringify(rows)),
      );
    });
  }
  stmts.push(
    env.DB.prepare('INSERT OR IGNORE INTO days (day, num, source, created_at) VALUES (?,?,?,?)').bind(
      day,
      dayDiff(launch, day) + 1,
      source,
      Date.now(),
    ),
  );
  await env.DB.batch(stmts);
}
