import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const words = JSON.parse(fs.readFileSync(new URL('../../data/words.json', import.meta.url), 'utf8'));
const grammar = JSON.parse(fs.readFileSync(new URL('../../data/grammar.json', import.meta.url), 'utf8'));
const byId = Object.fromEntries(words.map(w => [w.id, w]));
const FIELDS = ['id', 'en', 'label', 'pos', 'he', 'district', 'example', 'exampleHe', 'target', 'distractors', 'altMeaning', 'family', 'familyQuiz', 'v3', 'golden'];

test('96 unique words in 5 districts with expected counts', () => {
  assert.equal(words.length, 96);
  assert.equal(new Set(words.map(w => w.id)).size, 96);
  const counts = {};
  words.forEach(w => counts[w.district] = (counts[w.district] || 0) + 1);
  assert.deepEqual(counts, { money: 18, travel: 17, pets: 22, people: 21, bridge: 18 });
});

test('every word has all fields', () => {
  for (const w of words) {
    for (const f of FIELDS) assert.ok(f in w, `${w.id} missing ${f}`);
    for (const f of ['en', 'he', 'pos', 'example', 'exampleHe', 'target']) assert.ok(typeof w[f] === 'string' && w[f].length > 0, `${w.id}.${f} empty`);
  }
});

test('example contains the target and the Hebrew example is Hebrew', () => {
  for (const w of words) {
    assert.ok(w.example.includes(w.target), `${w.id}: target "${w.target}" not in example`);
    assert.match(w.exampleHe, /[֐-׿]/, `${w.id}: exampleHe not Hebrew`);
  }
});

test('3 distractors exist, are distinct, from the same district and differ from the word', () => {
  for (const w of words) {
    assert.equal(w.distractors.length, 3, w.id);
    assert.equal(new Set(w.distractors).size, 3, `${w.id} duplicate distractors`);
    for (const d of w.distractors) {
      assert.ok(byId[d], `${w.id}: distractor ${d} not a word`);
      assert.notEqual(d, w.id, `${w.id}: distractor equals word`);
      assert.equal(byId[d].district, w.district, `${w.id}: distractor ${d} from other district`);
      assert.notEqual(byId[d].he, w.he, `${w.id}: distractor ${d} same translation`);
    }
  }
});

test('verbs have v3; family quizzes are consistent', () => {
  for (const w of words) {
    if (w.pos === 'v') assert.ok(w.v3, `${w.id} verb without v3`);
    if (w.familyQuiz) {
      assert.ok(w.family, `${w.id}: familyQuiz without family`);
      assert.ok(w.familyQuiz.sentence.includes('___'));
      assert.equal(new Set(w.familyQuiz.options).size, 3);
    }
    if (w.altMeaning) for (const f of ['he', 'en', 'exampleHe']) assert.ok(w.altMeaning[f], `${w.id}.altMeaning.${f}`);
  }
  assert.ok(words.filter(w => w.familyQuiz).length >= 15);
});

test('golden words: since, the other day, experience', () => {
  assert.deepEqual(words.filter(w => w.golden).map(w => w.id).sort(), ['experience', 'since', 'the-other-day']);
});

test('grammar: ~20 items per floor, valid structure, word ids exist', () => {
  for (let f = 1; f <= 5; f++) {
    const its = grammar.items.filter(i => i.floor === f);
    assert.ok(its.length >= 18, `floor ${f}: ${its.length}`);
    assert.ok(grammar.lessons[f].length >= 4);
  }
  for (const it of grammar.items) {
    assert.ok(it.type >= 10 && it.type <= 14, it.id);
    assert.ok(it.explainHe && /[֐-׿]/.test(it.explainHe), it.id);
    if (it.type === 12) { assert.ok(it.tiles.length >= 3, it.id); assert.ok(it.promptHe, it.id); }
    else { assert.ok(it.options.length >= 2 && new Set(it.options).size === it.options.length, it.id); }
    for (const id of it.wordIds) assert.ok(byId[id], `${it.id}: unknown word ${id}`);
  }
  assert.equal(new Set(grammar.items.map(i => i.id)).size, grammar.items.length);
});
