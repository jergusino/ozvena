// Scoring for the three modes. Pure functions, unit-tested in test/scoring.test.js.
import { clamp, normalize, levenshtein, typoBudget } from './util.js';

/** Pseudo-players: how much the AI popularity guess counts before real players exist. */
export const PRIOR_WEIGHT = 25;

export const MODES = {
  stado: { name: 'Šarkan', seconds: 20 },
  jaskyna: { name: 'Jaskyňa', seconds: 25 },
  vlak: { name: 'Vlak', seconds: 25 },
};

/**
 * Estimated share of players for every answer of a question.
 * prior = AI popularity normalized to sum 1; real counts blended in.
 */
export function shares(answers) {
  const popSum = answers.reduce((s, a) => s + Math.max(0.3, a.pop || 0), 0) || 1;
  const total = answers.reduce((s, a) => s + (a.count || 0), 0);
  const out = new Map();
  for (const a of answers) {
    const prior = Math.max(0.3, a.pop || 0) / popSum;
    out.set(a.id, ((a.count || 0) + PRIOR_WEIGHT * prior) / (total + PRIOR_WEIGHT));
  }
  return out;
}

export function topShare(shareMap) {
  let top = 0;
  for (const v of shareMap.values()) if (v > top) top = v;
  return top || 1;
}

/** Šarkan (mode key stado): the closer to the most common answer, the higher the kite. */
export function herdScore(share, top) {
  return clamp(Math.round((100 * share) / top), 1, 100);
}

/** Jaskyňa: rarity on a log scale. 100x rarer than the top answer = 100 points. */
export function caveScore(share, top, { treasure = false, tricky = false } = {}) {
  if (treasure) return 100;
  const ratio = top / Math.max(share, 1e-6);
  let score = 10 + Math.round(90 * clamp(Math.log10(ratio) / 2, 0, 1));
  if (score >= 100) score = 99; // 100 is kept for the treasure
  if (tricky) score = Math.min(score, 15);
  return score;
}

/** Vlak: exponential decay by years of delay. */
export function vlakScore(year, target, tau) {
  const d = Math.abs(year - target);
  return clamp(Math.round(100 * Math.exp(-d / Math.max(0.5, tau))), 0, 100);
}

/** Šarkan tiers are the bands of sky in the scene, 100 m each. */
export function herdTier(score, valid = true) {
  if (!valid) return { key: 'bezvetrie', label: 'Bezvetrie', note: 'Šarkan sa ani nepohol.' };
  if (score >= 80) return { key: 'oblaky', label: 'V oblakoch', note: 'Myslíš ako celé Slovensko.' };
  if (score >= 60) return { key: 'hreben', label: 'Nad hrebeňom', note: 'Fúka ti dobrý vietor.' };
  if (score >= 40) return { key: 'les', label: 'Nad lesom', note: 'Pekne sa drží.' };
  if (score >= 20) return { key: 'zvonica', label: 'Nad zvonicou', note: 'Chytil sa, ale len tak-tak.' };
  return { key: 'strechy', label: 'Nad strechami', note: 'Takto napísal málokto.' };
}

export function caveTier(score, valid = true, tricky = false) {
  if (!valid) return { key: 'zaval', label: 'Závál', note: 'Táto chodba nikam nevedie.' };
  if (tricky) return { key: 'chytrak', label: 'Chytrák', note: 'Technicky áno. Jaskyňa sa nesmeje.' };
  if (score >= 100) return { key: 'poklad', label: 'Poklad', note: 'Našiel si skrytý poklad!' };
  if (score >= 85) return { key: 'dracia', label: 'Dračia sieň', note: 'Sem sa dostane málokto.' };
  if (score >= 65) return { key: 'ladovy', label: 'Ľadový dóm', note: 'Riadna hĺbka.' };
  if (score >= 45) return { key: 'rieka', label: 'Podzemná rieka', note: 'Už je tu tma.' };
  if (score >= 25) return { key: 'kvaple', label: 'Kvapľová sieň', note: 'Turisti sem ešte chodia.' };
  return { key: 'vchod', label: 'Pri vchode', note: 'Tu stojí každý.' };
}

export function vlakTier(delay, valid = true) {
  if (!valid) return { key: 'zruseny', label: 'Spoj zrušený', note: 'Tento vlak nepozná cestovný poriadok.' };
  if (delay === 0) return { key: 'nacas', label: 'Načas!', note: 'Zázrak na slovenských koľajach.' };
  if (delay <= 2) return { key: 'male', label: 'Malé meškanie', note: 'Skoro načas.' };
  if (delay <= 10) return { key: 'meskanie', label: 'Meškanie', note: 'Bežný deň na trati.' };
  return { key: 'vyluka', label: 'Výluka', note: 'Náhradná autobusová doprava.' };
}

export const CAVE_METERS_PER_POINT = 5;

/**
 * Match a normalized guess to a known answer: exact, then alt, then typo distance.
 * Returns the answer or null.
 */
export function matchAnswer(norm, answers) {
  if (!norm) return null;
  for (const a of answers) {
    if (a.norm === norm) return a;
  }
  for (const a of answers) {
    if ((a.altNorms || []).includes(norm)) return a;
  }
  // One stray letter typed after a known word ("smrekk", "jablkoo") is a typo, not a new answer.
  if (norm.length >= 6) {
    const stem = norm.slice(0, -1);
    const hits = answers.filter((a) => a.norm === stem || (a.altNorms || []).includes(stem));
    if (hits.length === 1) return hits[0];
  }
  const budget = typoBudget(norm.length);
  if (budget === 0) return null;
  let best = null;
  let bestD = budget + 1;
  let tie = false;
  for (const a of answers) {
    for (const cand of [a.norm, ...(a.altNorms || [])]) {
      if (!cand || Math.abs(cand.length - norm.length) > budget) continue;
      if (typoBudget(cand.length) === 0) continue;
      const d = levenshtein(norm, cand, budget);
      if (d < bestD) {
        bestD = d;
        best = a;
        tie = false;
      } else if (d === bestD && best && best.id !== a.id) {
        tie = true;
      }
    }
  }
  return best && !tie && bestD <= budget ? best : null;
}

/** Pick the target year and tolerance for a Vlak question from its answer years. */
export function vlakTarget(years, rand) {
  const ys = years.filter((y) => Number.isFinite(y)).sort((a, b) => a - b);
  if (ys.length < 3) throw new Error('not enough years');
  const q = (p) => ys[Math.min(ys.length - 1, Math.floor(p * (ys.length - 1)))];
  const lo = q(0.2);
  const hi = q(0.8);
  const base = lo + Math.round(rand() * (hi - lo));
  const spread = Math.max(1, q(0.9) - q(0.1));
  const tau = clamp(spread / 6, 3, 25);
  // Small jitter so the target is not always an exact year from the seed list.
  const jitter = Math.round((rand() - 0.5) * Math.min(4, tau));
  return { target: base + jitter, tau: Math.round(tau * 10) / 10 };
}

export function normAlts(alts) {
  return [...new Set((alts || []).map(normalize).filter(Boolean))];
}
