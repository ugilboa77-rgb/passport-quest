// זרימת הלמידה: מנות של כרטיסים, ריווח בין כרטיס לשאלה, תקרת תא 2 בסבב של הכרטיס, וכרטיס + החזרה אחרי טעות.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MODE, buildRound, Round, seededRng, isMastered, MIN_GAP, FRESH_CAP_BOX, RETRY_MIN, RETRY_MAX } from '../../js/srs.js';
import * as S from '../../js/state.js';

const words = JSON.parse(fs.readFileSync(new URL('../../data/words.json', import.meta.url), 'utf8'));
const dist = id => S.districtWords(words, id);

/**
 * מריץ סבב כמו הממשק ומחזיר את רצף המסכים: {t:'card'|'q', id, ok}.
 * כרטיס חוזר אחרי טעות נרשם כמסך כרטיס, בדיוק כמו בממשק.
 */
function play(s, round, answerFn, now = { t: 1 }) {
  const seq = [];
  while (!round.finished) {
    const it = round.next();
    if (it.card) { S.markLearned(s, it.wordId, now.t++); seq.push({ t: 'card', id: it.wordId }); round.answer(); continue; }
    const ok = answerFn(it);
    S.recordWordAnswer(s, it.wordId, it.mode, ok, now.t++, { maxBox: round.maxBoxFor(it.wordId) });
    seq.push({ t: 'q', id: it.wordId, ok });
    const out = round.answer(ok);
    if (out.relearn) seq.push({ t: 'card', id: it.wordId, relearn: true });
    assert.ok(seq.length < 80, 'round did not end');
  }
  return seq;
}

/** לכל שאלה: כמה פריטים אחרים עברו מאז הכרטיס האחרון של אותה מילה (Infinity אם לא היה כרטיס) */
function gapsAfterCard(seq) {
  const lastCard = {};
  const gaps = [];
  seq.forEach((x, i) => {
    if (x.t === 'card') lastCard[x.id] = i;
    else if (x.id in lastCard) gaps.push({ id: x.id, gap: i - lastCard[x.id] - 1 });
  });
  return gaps;
}

test('batch: new words come as 5–6 cards in a row, before any question', () => {
  for (const d of S.DISTRICTS) {
    const r = buildRound(dist(d.id), S.newState().words, { rng: seededRng(3) });
    const n = r.findIndex(i => !i.card);
    assert.ok(n >= 5 && n <= 6, `${d.id}: ${n} cards`);
    assert.ok(r.slice(n).every(i => !i.card), 'a card after practice started');
    assert.ok(r.slice(0, n).every((c, i) => c.n === i + 1 && c.of === n));
  }
});

test('batch: 6 new words left → one batch of 6; 7 left → 5 (no single word left alone)', () => {
  const dw = dist('money');
  const mk = fresh => {
    const s = S.newState();
    dw.slice(0, dw.length - fresh).forEach(w => { s.words[w.id] = { box: 3, modes: [3], seen: true, lastSeen: 1, wrong: 0, resets: 0 }; });
    return buildRound(dw, s.words, { rng: seededRng(1) }).filter(i => i.card).length;
  };
  assert.equal(mk(6), 6);
  assert.equal(mk(7), 5);
});

test('batch: practice mixes the new words with old words that are due', () => {
  const s = S.newState();
  const dw = dist('travel');
  dw.slice(0, 4).forEach((w, i) => { s.words[w.id] = { box: 2, modes: [3], seen: true, lastSeen: i, wrong: 0, resets: 0 }; });
  const r = buildRound(dw, s.words, { rng: seededRng(2) });
  const qs = r.filter(i => !i.card);
  assert.equal(r.filter(i => i.card).length, 5);
  assert.ok(qs.some(i => !i.isNew), 'no review words mixed in');
  assert.ok(qs.some(i => i.isNew));
});

test('no question on a word right after its card: at least 2 other items between (many rounds, with mistakes)', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const rng = seededRng(seed);
    const s = S.newState();
    const now = { t: 1 };
    for (let k = 0; k < 12; k++) {
      const d = S.DISTRICTS[k % 5].id;
      const round = new Round(buildRound(dist(d), s.words, { rng }), { rng });
      const seq = play(s, round, () => rng() < 0.6, now);
      for (const g of gapsAfterCard(seq)) assert.ok(g.gap >= MIN_GAP, `seed ${seed}: ${g.id} asked ${g.gap} items after its card`);
    }
  }
});

test('also when the batch is tiny (1 new word): old words are put in between', () => {
  const s = S.newState();
  const dw = dist('pets');
  dw.slice(1).forEach((w, i) => { s.words[w.id] = { box: 4, modes: [3, 4, 6], seen: true, lastSeen: i, wrong: 0, resets: 0 }; });
  const r = buildRound(dw, s.words, { rng: seededRng(4) });
  assert.equal(r.filter(i => i.card).length, 1);
  const seq = play(s, new Round(r), () => true);
  for (const g of gapsAfterCard(seq)) assert.ok(g.gap >= MIN_GAP, `${g.id} gap ${g.gap}`);
});

test('a correct answer in the round of the card never goes past box 2', () => {
  const s = S.newState();
  const dw = dist('people');
  const round = new Round(buildRound(dw, s.words, { rng: seededRng(5) }));
  const cards = round.queue.filter(i => i.card).map(i => i.wordId);
  play(s, round, () => true);
  for (const id of cards) assert.ok(s.words[id].box <= FRESH_CAP_BOX, `${id} reached box ${s.words[id].box}`);
  // בסבב הבא, תשובה נכונה כבר מקדמת
  const r2 = new Round(buildRound(dw, s.words, { rng: seededRng(6) }));
  play(s, r2, () => true);
  assert.ok(cards.some(id => s.words[id].box === FRESH_CAP_BOX + 1));
});

test('mastery only after a correct answer in a later round than the card', () => {
  const rng = seededRng(8);
  const s = S.newState();
  const now = { t: 1 };
  const lastCardRound = {};
  for (let k = 0; k < 400 && S.masteredCount(s, words) < 96; k++) {
    const d = S.DISTRICTS.find(x => S.districtStats(s, words, x.id).mastered < S.districtStats(s, words, x.id).total).id;
    const before = new Set(words.filter(w => isMastered(s.words[w.id])).map(w => w.id));
    const round = new Round(buildRound(dist(d), s.words, { rng }), { rng });
    const seq = play(s, round, () => rng() < 0.8, now);
    seq.filter(x => x.t === 'card').forEach(x => { lastCardRound[x.id] = k; });
    for (const w of words) {
      if (isMastered(s.words[w.id]) && !before.has(w.id)) assert.ok(lastCardRound[w.id] < k, `${w.id} mastered in the round of its card`);
    }
  }
  assert.equal(S.masteredCount(s, words), 96);
});

test('a mistake shows the card again and the word returns 3–5 items later', () => {
  const s = S.newState();
  const dw = dist('money');
  dw.forEach((w, i) => { s.words[w.id] = { box: 3, modes: [3], seen: true, lastSeen: i, wrong: 0, resets: 0 }; });
  const items = buildRound(dw, s.words, { rng: seededRng(1) });
  assert.ok(items.length >= 8 && items.every(i => !i.card));
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const round = new Round(items, { rng: seededRng(seed) });
    const first = round.next();
    const out = round.answer(false);
    assert.equal(out.relearn, true, 'card not shown again');
    const pos = round.queue.findIndex(q => q.retry && q.wordId === first.wordId);
    assert.ok(pos >= RETRY_MIN && pos <= RETRY_MAX, `retry at ${pos}`);
    assert.notEqual(round.queue[pos].mode, first.mode, 'retry uses another task type');
    assert.equal(round.maxBoxFor(first.wordId), FRESH_CAP_BOX, 'after the card, the cap applies in this round');
  }
});

test('mistake near the end of a round: other words are added so the retry is not right after the card', () => {
  const s = S.newState();
  const dw = dist('money').slice(0, 3);
  dw.forEach((w, i) => { s.words[w.id] = { box: 3, modes: [3], seen: true, lastSeen: i, wrong: 0, resets: 0 }; });
  const round = new Round(dw.map(w => ({ wordId: w.id, mode: MODE.EN_HE })), { rng: seededRng(1) });
  round.answer(true); round.answer(true);
  const last = round.next();
  assert.equal(round.answer(false).relearn, true);
  const pos = round.queue.findIndex(q => q.retry);
  assert.ok(pos >= MIN_GAP, `retry only ${pos} items after the card`);
  assert.ok(round.queue.slice(0, pos).every(q => q.wordId !== last.wordId));
});

test('boss: no cards and no requeue after a mistake', () => {
  const round = new Round([{ wordId: 'budget', mode: MODE.CLOZE, boss: true }, { wordId: 'tax', mode: MODE.SENTENCE, boss: true }], { boss: true });
  assert.equal(round.answer(false).relearn, false);
  assert.equal(round.queue.length, 1);
  assert.equal(round.progress.total, 2);
});
