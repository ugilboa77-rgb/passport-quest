import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MODE, newWordState, isMastered, applyAnswer, chooseMode, buildRound, Round, seededRng, MAX_REQUEUE } from '../../js/srs.js';
import * as S from '../../js/state.js';

const words = JSON.parse(fs.readFileSync(new URL('../../data/words.json', import.meta.url), 'utf8'));
const grammar = JSON.parse(fs.readFileSync(new URL('../../data/grammar.json', import.meta.url), 'utf8'));
const byId = Object.fromEntries(words.map(w => [w.id, w]));
const gById = Object.fromEntries(grammar.items.map(i => [i.id, i]));

test('mastery requires box>=4, 3 modes, one in context', () => {
  const ws = newWordState();
  applyAnswer(ws, MODE.EN_HE, true); applyAnswer(ws, MODE.HE_EN, true); applyAnswer(ws, MODE.PAIRS, true);
  assert.equal(ws.box, 4);
  assert.equal(isMastered(ws), false, 'no context mode yet');
  applyAnswer(ws, MODE.CLOZE, true);
  assert.equal(isMastered(ws), true);
  applyAnswer(ws, MODE.EN_HE, false);
  assert.equal(ws.box, 1);
  assert.equal(ws.resets, 1);
  assert.equal(isMastered(ws), false);
});

test('chooseMode: new word gets recognition, advanced word gets context', () => {
  const w = byId['contribute'];
  const ws = newWordState();
  assert.ok([MODE.EN_HE, MODE.PAIRS].includes(chooseMode(w, ws)));
  ws.box = 3; ws.modes = [MODE.EN_HE, MODE.HE_EN];
  assert.ok([MODE.CLOZE, MODE.SENTENCE, MODE.FAMILY].includes(chooseMode(w, ws)));
  ws.box = 4; ws.modes = [MODE.EN_HE, MODE.HE_EN, MODE.PAIRS];
  assert.ok([MODE.CLOZE, MODE.SENTENCE, MODE.FAMILY].includes(chooseMode(w, ws)));
});

test('family mode only for words with familyQuiz; listen only with audio', () => {
  const rng = seededRng(3);
  for (const w of words) {
    for (let i = 0; i < 20; i++) {
      const ws = { ...newWordState(), box: 1 + (i % 5), modes: [], seen: true };
      const m = chooseMode(w, ws, { audio: false, rng });
      assert.notEqual(m, MODE.LISTEN);
      if (!w.familyQuiz) assert.notEqual(m, MODE.FAMILY);
    }
  }
});

test('buildRound: a batch of new-word cards first, then one question per word', () => {
  const state = S.newState();
  const dw = S.districtWords(words, 'money');
  const r = buildRound(dw, state.words, { size: 8, rng: seededRng(1) });
  const cards = r.filter(i => i.card), qs = r.filter(i => !i.card);
  assert.equal(cards.length, 5);
  assert.ok(r.slice(0, 5).every(i => i.card), 'cards come first');
  assert.equal(new Set(qs.map(i => i.wordId)).size, qs.length);
  assert.deepEqual(new Set(qs.filter(i => i.isNew).map(i => i.wordId)), new Set(cards.map(i => i.wordId)));
});

test('Round: wrong answers requeue a similar item but the round always ends', () => {
  const items = Array.from({ length: 8 }, (_, i) => ({ wordId: 'w' + i, mode: MODE.EN_HE }));
  const r = new Round(items);
  let steps = 0;
  while (!r.finished) { r.answer(false); steps++; assert.ok(steps < 100); }
  assert.equal(steps, 8 + MAX_REQUEUE);
});

test('backup code round-trips progress', () => {
  const s = S.newState();
  s.name = 'נועה'; s.avatar = '🦊';
  S.recordWordAnswer(s, 'budget', MODE.EN_HE, true);
  S.recordWordAnswer(s, 'budget', MODE.CLOZE, true);
  S.recordWordAnswer(s, 'tax', MODE.EN_HE, false);
  s.stamps.money = true;
  s.floors[1].correct = ['g1-001', 'g1-002']; s.floors[1].lesson = true;
  s.journal = ['I have visited the sights.'];
  const code = S.exportCode(s, words);
  assert.ok(code.length < 1200, `code length ${code.length}`);
  const t = S.importCode(code, words);
  assert.equal(t.name, 'נועה');
  assert.equal(t.words.budget.box, 3);
  assert.deepEqual(t.words.budget.modes.sort(), [MODE.EN_HE, MODE.CLOZE].sort());
  assert.equal(t.words.tax.box, 1);
  assert.equal(t.stamps.money, true);
  assert.deepEqual(t.floors[1].correct, ['g1-001', 'g1-002']);
  assert.deepEqual(t.journal, s.journal);
  assert.throws(() => S.importCode('not-a-code', words));
});

test('load/save survive a broken storage', () => {
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.equal(S.load(broken), null);
  assert.equal(S.save(S.newState(), broken), false);
  const mem = new Map();
  const ok = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  const s = S.newState(); s.name = 'דן';
  assert.ok(S.save(s, ok));
  assert.equal(S.load(ok).name, 'דן');
});

// ---------- סימולציה ----------
/** משחק סימולציה. answerFn(kind) → האם התשובה נכונה. מחזיר את מספר הסבבים. */
function simulate(answerFn, { maxRounds = 3000, seed = 7 } = {}) {
  const rng = seededRng(seed);
  const s = S.newState();
  let rounds = 0, now = 1;
  while (!S.isGameComplete(s, words) && rounds < maxRounds) {
    rounds++;
    // 1) קומה פתוחה שלא הושלמה
    const floor = [1, 2, 3, 4, 5].find(f => S.isFloorOpen(s, f) && !S.isFloorDone(s, f));
    if (floor && rounds % 2 === 0) {
      s.floors[floor].lesson = true;
      const round = new Round(S.buildGrammarRound(grammar, s, floor, { rng }));
      let guard = 0;
      while (!round.finished) { const it = round.next(); const ok = answerFn('g'); S.recordGrammarAnswer(s, gById[it.id], ok, now++); round.answer(ok); assert.ok(++guard < 50); }
      continue;
    }
    // 2) בוס זמין
    const boss = S.DISTRICTS.find(d => S.bossAvailable(s, words, d.id));
    if (boss) {
      const items = S.buildBoss(words, grammar, s, boss.id, { rng });
      const res = items.map(it => {
        const ok = answerFn('b');
        if (it.wordId) S.recordWordAnswer(s, it.wordId, it.mode, ok, now++);
        else S.recordGrammarAnswer(s, gById[it.id], ok, now++);
        return { ...it, correct: ok };
      });
      S.finishBoss(s, boss.id, res);
      continue;
    }
    // 3) סבב מילים במחוז הפתוח הראשון שעוד לא בשליטה מלאה
    const d = S.DISTRICTS.find(x => S.isDistrictUnlocked(s, words, x.id) && S.districtStats(s, words, x.id).mastered < S.districtStats(s, words, x.id).total)
      || S.DISTRICTS[0];
    const round = new Round(buildRound(S.districtWords(words, d.id), s.words, { rng }));
    let guard = 0;
    while (!round.finished) {
      const it = round.next();
      if (it.card) { S.markLearned(s, it.wordId, now++); round.answer(); continue; }
      const ok = answerFn('w');
      S.recordWordAnswer(s, it.wordId, it.mode, ok, now++, { maxBox: round.maxBoxFor(it.wordId) });
      round.answer(ok);
      assert.ok(++guard < 50, 'round did not end');
    }
  }
  return { rounds, state: s };
}

test('simulation: a perfect student finishes the game', () => {
  const { rounds, state } = simulate(() => true);
  assert.ok(S.isGameComplete(state, words), `not complete after ${rounds} rounds`);
  assert.equal(S.masteredCount(state, words), 96);
  assert.equal(S.stampCount(state), 5);
  assert.ok(rounds < 300, `too many rounds: ${rounds}`);
});

test('simulation: an always-wrong student is never stuck in a loop', () => {
  const { rounds, state } = simulate(() => false, { maxRounds: 200 });
  assert.equal(rounds, 200);
  assert.equal(S.masteredCount(state, words), 0);
});

test('simulation: a 75% student also finishes', () => {
  const rng = seededRng(42);
  const { rounds, state } = simulate(() => rng() < 0.75, { maxRounds: 5000 });
  assert.ok(S.isGameComplete(state, words), `not complete after ${rounds} rounds`);
});

// QA-02: גישה ל-localStorage שזורקת (אחסון חסום) לא מקריסה את load/save/clear
test('load/save/clear survive a localStorage getter that throws', () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } });
  try {
    assert.equal(S.load(), null);
    assert.equal(S.save(S.newState()), false);
    assert.doesNotThrow(() => S.clear());
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc); else delete globalThis.localStorage;
  }
});
