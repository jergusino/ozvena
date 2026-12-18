import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, levenshtein, rng, gameDay, weekStart, extractJson, cleanText } from '../src/util.js';
import {
  shares,
  topShare,
  herdScore,
  caveScore,
  vlakScore,
  matchAnswer,
  vlakTarget,
  herdTier,
  caveTier,
  vlakTier,
} from '../src/scoring.js';
import { FALLBACK } from '../src/fallback.js';
import { validateQuestions } from '../src/content.js';

const mk = (list) =>
  list.map(([canonical, pop, count = 0, alts = []], i) => ({
    id: i + 1,
    canonical,
    norm: normalize(canonical),
    altNorms: alts.map(normalize),
    pop,
    count,
  }));

test('normalize strips Slovak diacritics, case and punctuation', () => {
  assert.equal(normalize('  Ľadový   DÓM! '), 'ladovy dom');
  assert.equal(normalize('Čučoriedka'), 'cucoriedka');
  assert.equal(normalize('...Baby One More Time'), 'baby one more time');
});

test('levenshtein', () => {
  assert.equal(levenshtein('jablko', 'jabko'), 1);
  assert.equal(levenshtein('banan', 'banan'), 0);
  assert.ok(levenshtein('hruska', 'jahoda', 2) > 2);
});

test('matchAnswer: exact, alt, typo, no false match on short words', () => {
  const answers = mk([
    ['jablko', 35, 0, ['jabko']],
    ['banán', 18],
    ['kiwi', 2],
    ['kaki', 1],
  ]);
  assert.equal(matchAnswer('jablko', answers).canonical, 'jablko');
  assert.equal(matchAnswer('jabko', answers).canonical, 'jablko');
  assert.equal(matchAnswer('jabllko', answers).canonical, 'jablko');
  // short words are never typo-matched (left to the AI)
  assert.equal(matchAnswer('kivi', answers), null);
  assert.equal(matchAnswer('xyz', answers), null);
  assert.equal(matchAnswer('', answers), null);
});

test('matchAnswer refuses ambiguous typos', () => {
  const answers = mk([['slivka', 5], ['sliepka', 5]]);
  assert.equal(matchAnswer('slivka', answers).canonical, 'slivka');
  // "slipka" is 1 edit from both -> ambiguous -> null
  assert.equal(matchAnswer('slipka', answers), null);
});

test('herd: most common answer scores 100, rare scores low', () => {
  const answers = mk([['jablko', 35], ['banán', 18], ['liči', 0.5]]);
  const sh = shares(answers);
  const top = topShare(sh);
  assert.equal(herdScore(sh.get(1), top), 100);
  assert.ok(herdScore(sh.get(2), top) < 70);
  assert.ok(herdScore(sh.get(3), top) <= 5);
});

test('herd: real players override the AI guess', () => {
  const answers = mk([['jablko', 35, 2], ['banán', 18, 200]]);
  const sh = shares(answers);
  assert.ok(sh.get(2) > sh.get(1));
});

test('cave: common answer about 10, rare high, treasure 100, tricky capped', () => {
  const answers = mk([['jablko', 35], ['banán', 18], ['liči', 0.3]]);
  const sh = shares(answers);
  const top = topShare(sh);
  assert.equal(caveScore(sh.get(1), top), 10);
  const rare = caveScore(sh.get(3), top);
  assert.ok(rare > 80 && rare < 100, `rare=${rare}`);
  assert.equal(caveScore(sh.get(3), top, { treasure: true }), 100);
  assert.equal(caveScore(sh.get(3), top, { tricky: true }), 15);
});

test('vlak: on time 100, decays with delay', () => {
  assert.equal(vlakScore(1990, 1990), 100);
  // same rule for every question: -5 per year, early or late
  assert.equal(vlakScore(1993, 1990), 85);
  assert.equal(vlakScore(1987, 1990), 85);
  assert.equal(vlakScore(2005, 2000), 75);
  assert.ok(vlakScore(2007, 2000) < vlakScore(2005, 2000));
  assert.equal(vlakScore(2050, 1990), 0);
});

test('vlakTarget is deterministic per seed and inside the answer range', () => {
  const years = [1950, 1960, 1970, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2020];
  const a = vlakTarget(years, rng('2026-12-18'));
  const b = vlakTarget(years, rng('2026-12-18'));
  assert.deepEqual(a, b);
  assert.ok(a.target >= 1950 && a.target <= 2020);
  assert.ok(a.tau >= 3 && a.tau <= 25);
});

test('tiers', () => {
  assert.equal(herdTier(0, false).key, 'vlk');
  assert.equal(herdTier(95).key, 'srdce');
  assert.equal(caveTier(100).key, 'poklad');
  assert.equal(caveTier(15, true, true).key, 'chytrak');
  assert.equal(vlakTier(0).key, 'nacas');
  assert.equal(vlakTier(30).key, 'vyluka');
});

test('game day is in Slovak time', () => {
  // 23:30 UTC on 17 Dec = 00:30 on 18 Dec in Bratislava (CET)
  assert.equal(gameDay(new Date('2026-12-17T23:30:00Z')), '2026-12-18');
  // summer: 22:30 UTC = 00:30 CEST next day
  assert.equal(gameDay(new Date('2026-07-01T22:30:00Z')), '2026-07-02');
  assert.equal(weekStart('2026-12-18'), '2026-12-14');
});

test('extractJson and cleanText survive model noise and injection', () => {
  assert.deepEqual(extractJson('```json\n{"valid":true}\n```'), { valid: true });
  assert.equal(extractJson('no json'), null);
  assert.equal(cleanText('<script>x</script>\n\n hi', 40), 'script x /script hi');
});

test('backup bank is well-formed', () => {
  for (const mode of ['stado', 'jaskyna', 'vlak']) {
    const qs = validateQuestions(mode, { questions: FALLBACK[mode] });
    assert.equal(qs.length, FALLBACK[mode].length, `${mode}: some backup questions fail validation`);
    for (const q of qs) {
      if (mode === 'jaskyna') assert.ok(q.treasure, `${q.prompt} has no treasure`);
      if (mode === 'vlak') vlakTarget(q.answers.map((a) => a.year), rng('x'));
    }
  }
});

test('validateQuestions drops junk', () => {
  const qs = validateQuestions('vlak', {
    questions: [
      { prompt: 'Vymenuj vec (bez roku, rok doplníme)', answers: [{ a: 'x', year: 3000 }] },
      { prompt: 'Vymenuj hru', answers: Array.from({ length: 13 }, (_, i) => ({ a: 'hra ' + i, year: 1990 + i })) },
    ],
  });
  assert.equal(qs.length, 1);
  assert.equal(qs[0].prompt, 'Vymenuj hru');
});

test('one extra trailing letter matches a known 5+ letter answer', () => {
  const ans = [{ id: 1, norm: 'smrek', altNorms: [] }, { id: 2, norm: 'lipa', altNorms: [] }];
  assert.equal(matchAnswer('smrekk', ans)?.id, 1);
  assert.equal(matchAnswer('smreky', ans)?.id, 1);
  assert.equal(matchAnswer('lipan', ans), null); // short words stay strict
});
