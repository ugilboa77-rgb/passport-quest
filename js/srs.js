// מנוע חזרה מרווחת (Leitner, 5 תאים). קוד טהור, בלי DOM, כדי שאפשר לבדוק אותו ב-node --test.

export const MODE = { LEARN: 1, PAIRS: 2, EN_HE: 3, HE_EN: 4, LISTEN: 5, CLOZE: 6, SENTENCE: 7, FAMILY: 8, SORT: 9 };
export const CONTEXT_MODES = [MODE.CLOZE, MODE.SENTENCE, MODE.FAMILY];
export const MAX_BOX = 5;
export const MASTER_BOX = 4;
export const MASTER_MODES = 3;
export const MAX_REQUEUE = 3;

export function newWordState() {
  return { box: 1, modes: [], seen: false, lastSeen: 0, wrong: 0, resets: 0 };
}

export function isMastered(ws) {
  if (!ws) return false;
  const modes = new Set(ws.modes.filter(m => m !== MODE.LEARN));
  return ws.box >= MASTER_BOX && modes.size >= MASTER_MODES && [...modes].some(m => CONTEXT_MODES.includes(m));
}

export function wordStatus(ws) {
  if (!ws || !ws.seen) return 'new';
  return isMastered(ws) ? 'mastered' : 'learning';
}

/** סוגי המשימות שאפשריים למילה */
export function availableModes(word, { audio = false } = {}) {
  const m = [MODE.PAIRS, MODE.EN_HE, MODE.HE_EN, MODE.SORT, MODE.CLOZE, MODE.SENTENCE];
  if (audio) m.push(MODE.LISTEN);
  if (word.familyQuiz) m.push(MODE.FAMILY);
  return m;
}

/** בוחר סוג משימה לפי התא: מילה חדשה מקבלת זיהוי, ומילה מתקדמת מקבלת הקשר. */
export function chooseMode(word, ws, { audio = false, rng = Math.random } = {}) {
  const avail = availableModes(word, { audio });
  const passed = new Set(ws.modes);
  const hasContext = ws.modes.some(m => CONTEXT_MODES.includes(m));
  let prefs;
  if (ws.box <= 1) prefs = [MODE.EN_HE, MODE.PAIRS, MODE.LISTEN, MODE.HE_EN];
  else if (ws.box === 2) prefs = [MODE.HE_EN, MODE.SORT, MODE.LISTEN, MODE.PAIRS, MODE.EN_HE];
  else prefs = hasContext
    ? [MODE.FAMILY, MODE.SENTENCE, MODE.CLOZE, MODE.HE_EN, MODE.LISTEN, MODE.SORT, MODE.PAIRS, MODE.EN_HE]
    : shuffle([MODE.CLOZE, MODE.SENTENCE, MODE.FAMILY], rng);
  prefs = prefs.filter(m => avail.includes(m));
  // בתא 4 ומעלה ועדיין לא בשליטה: חייבים סוג חדש, ועדיפות להקשר אם אין עדיין
  if (ws.box >= MASTER_BOX && !hasContext) {
    const ctx = CONTEXT_MODES.filter(m => avail.includes(m) && !passed.has(m));
    if (ctx.length) return ctx[Math.floor(rng() * ctx.length)];
  }
  const fresh = prefs.filter(m => !passed.has(m));
  if (fresh.length) return fresh[0];
  const anyFresh = avail.filter(m => !passed.has(m));
  if (ws.box >= MASTER_BOX && anyFresh.length) return anyFresh[0];
  return prefs[Math.floor(rng() * prefs.length)] ?? MODE.EN_HE;
}

/** עדכון אחרי תשובה. מחזיר את מצב המילה החדש (משנה במקום). */
export function applyAnswer(ws, mode, correct, now = Date.now()) {
  const wasMastered = isMastered(ws);
  ws.seen = true;
  ws.lastSeen = now;
  if (correct) {
    ws.box = Math.min(MAX_BOX, ws.box + 1);
    if (mode !== MODE.LEARN && !ws.modes.includes(mode)) ws.modes.push(mode);
  } else {
    if (ws.box > 1) ws.resets++;
    ws.box = 1;
    ws.wrong++;
  }
  return { wasMastered, mastered: isMastered(ws) };
}

/**
 * בונה סבב: 60% מתאים 1–2, 30% מתא 3 (ומעלה, שעוד לא בשליטה), 10% חדשות.
 * חוסרים מתמלאים לפי סדר עדיפויות, כך שכל המילים מופיעות בהכרח.
 */
export function buildRound(words, wordStates, { size = 8, audio = false, rng = Math.random, maxNew = 4, onlyWeak = false } = {}) {
  const st = id => wordStates[id] || newWordState();
  const byRecent = arr => arr.sort((a, b) => st(a.id).lastSeen - st(b.id).lastSeen);
  const fresh = words.filter(w => !st(w.id).seen);
  const low = byRecent(words.filter(w => st(w.id).seen && !isMastered(st(w.id)) && st(w.id).box <= 2));
  const mid = byRecent(words.filter(w => st(w.id).seen && !isMastered(st(w.id)) && st(w.id).box >= 3));
  const done = byRecent(words.filter(w => isMastered(st(w.id))));

  const picked = [];
  const take = (arr, n) => { while (n-- > 0 && arr.length && picked.length < size) picked.push(arr.shift()); };
  take(low, Math.ceil(size * 0.6));
  take(mid, Math.round(size * 0.3));
  if (!onlyWeak) take(fresh, Math.max(1, Math.round(size * 0.1)));
  take(low, size);
  take(mid, size);
  if (!onlyWeak) {
    const newSoFar = picked.filter(w => !st(w.id).seen).length;
    take(fresh, Math.max(0, maxNew - newSoFar));
    // מילים בשליטה: לכל היותר מילה אחת לחזרה (לא מתא 5). סבב שלם של מילים בשליטה רק כשאין מה לתרגל ("סבב סיכום").
    // QA: בלי ההגבלה, כל טעות במילה שכבר בשליטה החזירה אותה לתא 1, ותלמיד עם 60% הצלחה לא סיים לעולם.
    if (picked.length === 0) take(done, size);
    else take(done.filter(w => st(w.id).box < MAX_BOX), 1);
  }

  return shuffle(picked, rng).map(w => {
    const ws = st(w.id);
    return { wordId: w.id, isNew: !ws.seen, mode: chooseMode(w, ws, { audio, rng }) };
  });
}

/**
 * מריץ סבב: תור פריטים. טעות מכניסה "פריט דומה" (אותה מילה, סוג זיהוי אחר) שני מקומות אחר כך,
 * לכל היותר MAX_REQUEUE פעמים בסבב ופעם אחת לכל מילה, כדי שהסבב תמיד יסתיים.
 */
export class Round {
  constructor(items) {
    this.queue = items.map(i => ({ ...i }));
    this.total = items.length;
    this.done = 0;
    this.requeued = 0;
    this.requeuedWords = new Set();
    this.wrongCount = {};
    this.results = [];
  }
  get finished() { return this.queue.length === 0; }
  get progress() { return { done: this.done, total: this.total + this.requeued }; }
  next() { return this.queue[0] || null; }
  answer(correct) {
    const item = this.queue.shift();
    this.done++;
    this.results.push({ ...item, correct });
    if (!correct) {
      const key = item.wordId || item.id;
      this.wrongCount[key] = (this.wrongCount[key] || 0) + 1;
      if (this.requeued < MAX_REQUEUE && !this.requeuedWords.has(key)) {
        this.requeued++;
        this.requeuedWords.add(key);
        const retry = { ...item, isNew: false, retry: true, relearn: true };
        if (item.wordId) retry.mode = item.mode === MODE.EN_HE ? MODE.HE_EN : MODE.EN_HE;
        this.queue.splice(Math.min(2, this.queue.length), 0, retry);
      }
    }
    return item;
  }
}

export function shuffle(arr, rng = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** מחולל אקראי עם זרע, לבדיקות */
export function seededRng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
