// מצב המשחק: שמירה, טעינה, קוד גיבוי, וכללי ההתקדמות (פתיחת מחוזות, קומות, בוסים, סיום).
// קוד טהור ככל האפשר; localStorage נגיש רק דרך load/save בתוך try/catch.
import { newWordState, isMastered, applyAnswer, shuffle, MODE } from './srs.js';

export const STORAGE_KEY = 'passport-quest-v1';
export const DISTRICTS = [
  { id: 'money', en: 'Money Market', he: 'שוק הכסף', icon: '💰', stamp: 'מטבע זהב', color: '#B7791F' },
  { id: 'travel', en: 'Travel Port', he: 'נמל הנוסעים', icon: '✈️', stamp: 'מטוס', color: '#2B6CB0' },
  { id: 'pets', en: 'Save the Pets Center', he: 'מרכז ההתנדבות', icon: '🐾', stamp: 'כף רגל', color: '#2F855A' },
  { id: 'people', en: 'People Plaza', he: 'כיכר האנשים', icon: '🧑‍🤝‍🧑', stamp: 'פרצוף', color: '#B83280' },
  { id: 'bridge', en: 'Word Bridge', he: 'גשר המילים', icon: '🌉', stamp: 'גשר', color: '#6B46C1' },
];
export const FLOOR_GOAL = 10;          // פריטים שונים שנענו נכון כדי להשלים קומה
export const UNLOCK_SHARE = 0.5;       // חלק מהמחוז הקודם בשליטה כדי לפתוח מחוז
export const BOSS_SHARE = 0.6;         // חלק מהמחוז בשליטה כדי לפתוח את הבוס
export const BOSS_PASS = 0.8;          // 80% הצלחה בבוס
export const AVATARS = ['🧑‍🚀', '🦊', '🐼', '🦁', '🐙', '🦄', '🐸', '🐧'];

export function newState() {
  return {
    v: 1,
    name: '',
    avatar: AVATARS[0],
    createdAt: Date.now(),
    words: {},
    floors: { 1: fl(), 2: fl(), 3: fl(), 4: fl(), 5: fl() },
    stamps: {},
    journal: [],
    freeText: '',
    settings: { mute: false, slow: false, big: false },
    stats: { sessions: 0, playMs: 0, lastDay: '', streak: 0, days: 0, grammarErrors: {} },
    reflections: [],
    finishedAt: 0,
  };
}
function fl() { return { lesson: false, correct: [], answered: 0, right: 0 }; }

export function wordState(state, id) {
  if (!state.words[id]) state.words[id] = newWordState();
  return state.words[id];
}

// ---------- אחסון ----------
// QA: כשהדפדפן חוסם אחסון (למשל "חסימת כל העוגיות"), עצם הגישה ל-localStorage זורקת SecurityError.
// לכן הגישה נעשית בתוך try, ולא כערך ברירת מחדל של פרמטר (שמחושב מחוץ ל-try ומקריס את הטעינה).
function defaultStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}
export function load(storage = defaultStorage()) {
  try {
    const raw = storage && storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return migrate(JSON.parse(raw));
  } catch { return null; }
}
export function save(state, storage = defaultStorage()) {
  if (!storage) return false;
  try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function clear(storage = defaultStorage()) {
  try { storage && storage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}
function migrate(s) {
  const base = newState();
  return { ...base, ...s, settings: { ...base.settings, ...(s.settings || {}) }, stats: { ...base.stats, ...(s.stats || {}) }, floors: { ...base.floors, ...(s.floors || {}) } };
}

// ---------- קוד גיבוי ----------
// כל מילה מקודדת כמספר: box + 8 * (מסיכת סוגי משימות) + 8192 * resets(עד 7), ואם לא נראתה 0.
export function exportCode(state, words) {
  const w = words.map(word => {
    const ws = state.words[word.id];
    if (!ws || !ws.seen) return 0;
    const mask = ws.modes.reduce((m, mode) => m | (1 << (mode - 1)), 0);
    return ws.box + 8 * mask + 8192 * Math.min(7, ws.resets);
  });
  const f = [1, 2, 3, 4, 5].map(i => [state.floors[i].lesson ? 1 : 0, state.floors[i].correct, state.floors[i].answered, state.floors[i].right]);
  const payload = { v: 1, n: state.name, a: state.avatar, w: w.map(x => x.toString(36)).join('.'), f, s: Object.keys(state.stamps), j: state.journal, t: state.freeText, st: [state.stats.sessions, state.stats.playMs, state.stats.streak, state.stats.days, state.stats.lastDay], ge: state.stats.grammarErrors, fin: state.finishedAt };
  return toB64(JSON.stringify(payload));
}
export function importCode(code, words) {
  const p = JSON.parse(fromB64(code.trim()));
  if (p.v !== 1 || typeof p.w !== 'string') throw new Error('bad code');
  const s = newState();
  s.name = String(p.n || '').slice(0, 20);
  s.avatar = p.a || AVATARS[0];
  const vals = p.w.split('.').map(x => parseInt(x, 36) || 0);
  words.forEach((word, i) => {
    const v = vals[i] || 0;
    if (!v) return;
    const ws = newWordState();
    ws.seen = true;
    ws.box = v % 8;
    const mask = Math.floor(v / 8) % 1024;
    ws.modes = [];
    for (let m = 1; m <= 10; m++) if (mask & (1 << (m - 1))) ws.modes.push(m);
    ws.resets = Math.floor(v / 8192);
    s.words[word.id] = ws;
  });
  (p.f || []).forEach((f, i) => { s.floors[i + 1] = { lesson: !!f[0], correct: f[1] || [], answered: f[2] || 0, right: f[3] || 0 }; });
  (p.s || []).forEach(d => { s.stamps[d] = true; });
  s.journal = p.j || [];
  s.freeText = p.t || '';
  if (p.st) [s.stats.sessions, s.stats.playMs, s.stats.streak, s.stats.days, s.stats.lastDay] = p.st;
  s.stats.grammarErrors = p.ge || {};
  s.finishedAt = p.fin || 0;
  return s;
}
function toB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin);
}
function fromB64(b64) {
  const bin = atob(b64);
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

// ---------- כללי התקדמות ----------
export function districtWords(words, d) { return words.filter(w => w.district === d); }

export function districtStats(state, words, d) {
  const ws = districtWords(words, d);
  const mastered = ws.filter(w => isMastered(state.words[w.id])).length;
  const seen = ws.filter(w => state.words[w.id]?.seen).length;
  return { total: ws.length, mastered, seen };
}
export function masteredCount(state, words) {
  return words.filter(w => isMastered(state.words[w.id])).length;
}
export function isDistrictUnlocked(state, words, d) {
  const i = DISTRICTS.findIndex(x => x.id === d);
  if (i <= 0) return true;
  const prev = DISTRICTS[i - 1].id;
  if (state.stamps[prev]) return true;
  const st = districtStats(state, words, prev);
  return st.mastered >= Math.ceil(st.total * UNLOCK_SHARE);
}
export function stampCount(state) { return Object.keys(state.stamps).length; }
export function floorsOpen(state) { return Math.min(5, 1 + stampCount(state)); }
export function isFloorOpen(state, f) { return f <= floorsOpen(state); }
export function isFloorDone(state, f) { return state.floors[f].correct.length >= FLOOR_GOAL; }
export function bossAvailable(state, words, d) {
  if (state.stamps[d] || !isFloorDone(state, 1) || !isDistrictUnlocked(state, words, d)) return false;
  const st = districtStats(state, words, d);
  return st.mastered >= Math.ceil(st.total * BOSS_SHARE);
}
export function isGameComplete(state, words) {
  return masteredCount(state, words) === words.length && [1, 2, 3, 4, 5].every(f => isFloorDone(state, f));
}

// ---------- עדכונים ----------
export function recordWordAnswer(state, wordId, mode, correct, now = Date.now(), opts = {}) {
  return applyAnswer(wordState(state, wordId), mode, correct, now, opts);
}
export function markLearned(state, wordId, now = Date.now()) {
  const ws = wordState(state, wordId);
  if (!ws.seen) { ws.seen = true; ws.lastSeen = now; }
}
export function recordGrammarAnswer(state, item, correct, now = Date.now()) {
  const f = state.floors[item.floor];
  f.answered++;
  if (correct) {
    f.right++;
    if (!f.correct.includes(item.id)) f.correct.push(item.id);
  } else {
    const key = grammarErrorType(item);
    state.stats.grammarErrors[key] = (state.stats.grammarErrors[key] || 0) + 1;
  }
  // כל פריט דקדוק הוא גם מפגש עם מילות הרשימה שבו
  for (const id of item.wordIds || []) { const ws = state.words[id]; if (ws && ws.seen) ws.lastSeen = now; }
}
export function grammarErrorType(item) {
  if (item.floor === 4) return item.options?.includes('since') ? 'for/since' : 'just/already/yet';
  return { 1: 'have/has + V3', 2: 'V3 לא סדירים', 3: 'שלילה ושאלה', 5: 'Past Simple מול Present Perfect' }[item.floor];
}

export function buildGrammarRound(grammar, state, floor, { size = 8, rng = Math.random } = {}) {
  const items = grammar.items.filter(i => i.floor === floor);
  const done = new Set(state.floors[floor].correct);
  const todo = shuffle(items.filter(i => !done.has(i.id)), rng);
  const rest = shuffle(items.filter(i => done.has(i.id)), rng);
  return [...todo, ...rest].slice(0, size).map(i => ({ id: i.id, grammar: true }));
}

/** משימת בוס: 4–5 פריטי אוצר מילים בהקשר מהמחוז + 3 פריטי דקדוק מהקומות הפתוחות. */
export function buildBoss(words, grammar, state, d, { rng = Math.random } = {}) {
  const dw = shuffle(districtWords(words, d), rng).slice(0, 5);
  const vocab = dw.map((w, i) => ({ wordId: w.id, mode: i % 2 === 0 ? MODE.CLOZE : MODE.SENTENCE, boss: true }));
  const maxFloor = Math.max(1, Math.min(floorsOpen(state), 5));
  const g = shuffle(grammar.items.filter(i => i.floor <= maxFloor && i.type !== 12), rng).slice(0, 3)
    .map(i => ({ id: i.id, grammar: true, boss: true }));
  return shuffle([...vocab, ...g], rng);
}
export function finishBoss(state, d, results) {
  const right = results.filter(r => r.correct).length;
  const passed = results.length > 0 && right / results.length >= BOSS_PASS;
  if (passed) state.stamps[d] = true;
  return { passed, right, total: results.length };
}

// ---------- סטטיסטיקה ----------
export function startSession(state, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  state.stats.sessions++;
  if (state.stats.lastDay !== day) {
    const y = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
    state.stats.streak = state.stats.lastDay === y ? state.stats.streak + 1 : 1;
    state.stats.days++;
    state.stats.lastDay = day;
  }
}
export function hardestWords(state, words, n = 5) {
  return words.map(w => ({ w, r: state.words[w.id]?.resets || 0, x: state.words[w.id]?.wrong || 0 }))
    .filter(o => o.r + o.x > 0)
    .sort((a, b) => (b.r - a.r) || (b.x - a.x))
    .slice(0, n).map(o => o.w);
}
export function commonGrammarError(state) {
  const e = Object.entries(state.stats.grammarErrors).sort((a, b) => b[1] - a[1]);
  return e.length ? e[0][0] : null;
}
