// בדיקות QA בלתי תלויות: סימולציות נוספות, כיסוי סוגי משימות, ומניעת חזרה של באגי תוכן שנמצאו ב-QA.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MODE, CONTEXT_MODES, availableModes, buildRound, Round, seededRng, isMastered } from '../../js/srs.js';
import * as S from '../../js/state.js';

const words = JSON.parse(fs.readFileSync(new URL('../../data/words.json', import.meta.url), 'utf8'));
const grammar = JSON.parse(fs.readFileSync(new URL('../../data/grammar.json', import.meta.url), 'utf8'));
const byId = Object.fromEntries(words.map(w => [w.id, w]));
const gById = Object.fromEntries(grammar.items.map(i => [i.id, i]));

/** סימולציה כמו בממשק: בכל סבב בוחרים פעולה (קומה / בוס / מחוז). מתעדת מופעים של כל מילה וכל סוג משימה. */
function simulate(answerFn, { maxRounds = 4000, seed = 11 } = {}) {
  const rng = seededRng(seed);
  const s = S.newState();
  const seenModes = {};
  const appearances = {};
  let rounds = 0, now = 1, steps = 0;
  while (!S.isGameComplete(s, words) && rounds < maxRounds) {
    rounds++;
    const floor = [1, 2, 3, 4, 5].find(f => S.isFloorOpen(s, f) && !S.isFloorDone(s, f));
    if (floor && rounds % 2 === 0) {
      s.floors[floor].lesson = true;
      const round = new Round(S.buildGrammarRound(grammar, s, floor, { rng }));
      while (!round.finished) { const it = round.next(); const ok = answerFn(); S.recordGrammarAnswer(s, gById[it.id], ok, now++); round.answer(ok); assert.ok(++steps < 2e6); }
      continue;
    }
    const boss = S.DISTRICTS.find(d => S.bossAvailable(s, words, d.id));
    if (boss) {
      const res = S.buildBoss(words, grammar, s, boss.id, { rng }).map(it => {
        const ok = answerFn();
        if (it.wordId) { S.recordWordAnswer(s, it.wordId, it.mode, ok, now++); (seenModes[it.wordId] ||= new Set()).add(it.mode); }
        else S.recordGrammarAnswer(s, gById[it.id], ok, now++);
        return { ...it, correct: ok };
      });
      S.finishBoss(s, boss.id, res);
      continue;
    }
    const d = S.DISTRICTS.find(x => S.isDistrictUnlocked(s, words, x.id) && S.districtStats(s, words, x.id).mastered < S.districtStats(s, words, x.id).total) || S.DISTRICTS[0];
    const round = new Round(buildRound(S.districtWords(words, d.id), s.words, { rng }));
    let guard = 0;
    while (!round.finished) {
      const it = round.next();
      if (it.card) { S.markLearned(s, it.wordId, now++); round.answer(); continue; }
      const ok = answerFn();
      (seenModes[it.wordId] ||= new Set()).add(it.mode);
      appearances[it.wordId] = (appearances[it.wordId] || 0) + 1;
      S.recordWordAnswer(s, it.wordId, it.mode, ok, now++, { maxBox: round.maxBoxFor(it.wordId) });
      round.answer(ok);
      assert.ok(++guard < 50, 'round did not end');
    }
  }
  return { rounds, state: s, seenModes, appearances };
}

test('QA: perfect student finishes – 96 mastered, all 5 floors done and open', () => {
  const { state, seenModes } = simulate(() => true);
  assert.ok(S.isGameComplete(state, words));
  assert.equal(S.masteredCount(state, words), 96);
  assert.equal(S.floorsOpen(state), 5);
  for (let f = 1; f <= 5; f++) assert.ok(S.isFloorDone(state, f), `floor ${f}`);
  for (const w of words) {
    const m = new Set([...seenModes[w.id]].filter(x => x !== MODE.LEARN));
    assert.ok(m.size >= 3, `${w.id} appeared in only ${m.size} task types`);
    assert.ok([...m].some(x => CONTEXT_MODES.includes(x)), `${w.id} never in context`);
  }
});

test('QA: 50% student finishes without a loop or crash', () => {
  const rng = seededRng(5);
  const { rounds, state } = simulate(() => rng() < 0.5, { maxRounds: 20000 });
  assert.ok(S.isGameComplete(state, words), `not complete after ${rounds} rounds (mastered ${S.masteredCount(state, words)})`);
});

// QA-01: בלי הגבלת החזרה על מילים בשליטה, תלמיד של 60% לא סיים גם אחרי 60,000 תשובות.
test('QA regression: a 60% student finishes in a realistic number of rounds', () => {
  const rng = seededRng(9);
  const { rounds, state } = simulate(() => rng() < 0.6, { maxRounds: 1500 });
  assert.ok(S.isGameComplete(state, words), `60% student not done after ${rounds} rounds (mastered ${S.masteredCount(state, words)})`);
});

test('QA regression: a district round does not top up with box-5 words while weak words remain', () => {
  const s = S.newState();
  const dw = S.districtWords(words, 'money');
  dw.forEach((w, i) => { s.words[w.id] = { box: i < 16 ? 5 : 2, modes: [3, 4, 6], seen: true, lastSeen: i, wrong: 0, resets: 0 }; });
  const r = buildRound(dw, s.words, { rng: seededRng(1) });
  assert.ok(r.every(it => s.words[it.wordId].box < 5), 'box-5 word pulled into a practice round');
  // כשהכול בשליטה – סבב סיכום
  dw.forEach(w => { s.words[w.id].box = 5; });
  assert.ok(buildRound(dw, s.words, { rng: seededRng(1) }).length > 0);
});

test('QA: always-wrong student – no loop, failed words keep coming back', () => {
  const { rounds, appearances } = simulate(() => false, { maxRounds: 300 });
  assert.equal(rounds, 300);
  const seen = Object.keys(appearances);
  assert.ok(seen.length > 0);
  // מילים שנכשלו חוזרות שוב ושוב
  assert.ok(seen.every(id => appearances[id] >= 3), 'some failed words did not return');
});

test('QA: every word can be practised in ≥3 task types, at least one in context', () => {
  for (const w of words) {
    const m = availableModes(w, { audio: false });
    assert.ok(m.length >= 3 && m.some(x => CONTEXT_MODES.includes(x)), w.id);
  }
});

test('QA: mastery needs box ≥4 AND 3 types with one in context (learn card does not count)', () => {
  const ws = { box: 5, modes: [MODE.LEARN, MODE.EN_HE, MODE.CLOZE], seen: true };
  assert.equal(isMastered(ws), false);
  ws.modes.push(MODE.PAIRS);
  assert.equal(isMastered(ws), true);
  ws.box = 3;
  assert.equal(isMastered(ws), false);
});

// ---------- רגרסיה לממצאי תוכן ----------
// זוגות (מילה ← מסיח) שבהם המסיח משתלב במשפט הדוגמה באותה מידה, ולכן אסור שיחזרו כמסיחים.
const AMBIGUOUS = {
  income: ['budget'], savings: ['income', 'budget'], payment: ['receipt'], receipt: ['wallet', 'tip'],
  wallet: ['receipt', 'property'], economy: ['income', 'budget'], 'be-short-of': ['convert'],
  'driver-s-license': ['vehicle', 'file'], file: ['link', 'package'], change: ['postpone'],
  commitment: ['kindness', 'contribution', 'service'], contribution: ['commitment', 'service'],
  kindness: ['commitment', 'service'], treat: ['wrap'], service: ['program'], program: ['service', 'construction'],
  commit: ['contribute'], estimate: ['convert'], postpone: ['change'], budget: ['payment'],
  figure: ['cartoon'], comedy: ['cartoon'], cartoon: ['comedy'], 'would-rather': ['could'], exchange: ['convert'], convert: ['exchange'],
};
test('QA regression: cloze distractors that also fit the sentence are gone', () => {
  for (const [id, bad] of Object.entries(AMBIGUOUS)) {
    for (const b of bad) assert.ok(!byId[id].distractors.includes(b), `${id} still has ambiguous distractor ${b}`);
  }
});

test('QA regression: grammar items with two defensible answers were fixed', () => {
  assert.ok(!gById['g4-072'].options.includes('already'), 'Have you converted your money already? is also correct');
  assert.ok(/still/.test(gById['g5-089'].prompt), 'g5-089 needs a "still true today" cue');
  assert.ok(!/I can't find it/.test(gById['g5-087'].prompt), 'I lost my wallet. I can\'t find it! is also correct');
  assert.ok(!gById['g5-099'].options.includes('Did you ever lose your wallet?'), '"Did you ever lose…?" is correct English');
});

test('QA regression: journal predicates do not clash with the subject (no "We have done my best")', () => {
  for (const s of grammar.journal.sentences) for (const p of s.predicates) {
    assert.ok(!/\bmy\b/.test(p[1]) || p[1].includes('{poss}'), `"${p[1]}" hard-codes "my"`);
  }
  for (const subj of grammar.journal.subjects) assert.ok(grammar.journal.possessive?.[subj], `no possessive for ${subj}`);
});
