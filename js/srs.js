// מנוע חזרה מרווחת (Leitner, 5 תאים). קוד טהור, בלי DOM, כדי שאפשר לבדוק אותו ב-node --test.

export const MODE = { LEARN: 1, PAIRS: 2, EN_HE: 3, HE_EN: 4, LISTEN: 5, CLOZE: 6, SENTENCE: 7, FAMILY: 8, SORT: 9 };
export const CONTEXT_MODES = [MODE.CLOZE, MODE.SENTENCE, MODE.FAMILY];
export const MAX_BOX = 5;
export const MASTER_BOX = 4;
export const MASTER_MODES = 3;
export const MAX_REQUEUE = 3;
export const NEW_BATCH = 5;      // מילים חדשות נלמדות במנות של 5–6
export const MIN_GAP = 2;        // לפחות 2 פריטים אחרים בין כרטיס של מילה לשאלה עליה
export const FRESH_CAP_BOX = 2;  // תשובה נכונה באותו סבב שבו הוצג הכרטיס לא מקדמת מעבר לתא 2
export const RETRY_MIN = 3, RETRY_MAX = 5; // טעות: המילה חוזרת בעוד 3–5 פריטים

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
export function applyAnswer(ws, mode, correct, now = Date.now(), { maxBox = MAX_BOX } = {}) {
  const wasMastered = isMastered(ws);
  ws.seen = true;
  ws.lastSeen = now;
  if (correct) {
    // maxBox: מילה שהכרטיס שלה הוצג בסבב הזה לא עוברת את FRESH_CAP_BOX (לא יורדים מתא שכבר הושג)
    ws.box = Math.min(MAX_BOX, ws.box + 1, Math.max(maxBox, ws.box));
    if (mode !== MODE.LEARN && !ws.modes.includes(mode)) ws.modes.push(mode);
  } else {
    if (ws.box > 1) ws.resets++;
    ws.box = 1;
    ws.wrong++;
  }
  return { wasMastered, mastered: isMastered(ws) };
}

/**
 * בונה סבב מילים.
 * 1. מנת מילים חדשות (5–6) – רק כשאין יותר מדי מילים חלשות שמחכות. כרטיסי המנה מוצגים ראשונים, ברצף.
 * 2. תרגול: שאלה אחת לכל מילה חדשה + מילים ישנות שמגיע זמנן (60% מתאים 1–2, 30% מתא 3 ומעלה),
 *    בסדר אקראי, כך שבין כרטיס של מילה לשאלה עליה יש לפחות MIN_GAP פריטים אחרים.
 * מילים בשליטה: לכל היותר אחת לחזרה (לא מתא 5). סבב שלם שלהן רק כשאין מה לתרגל ("סבב סיכום").
 * QA: בלי ההגבלה, כל טעות במילה שכבר בשליטה החזירה אותה לתא 1, ותלמיד עם 60% הצלחה לא סיים לעולם.
 */
export function buildRound(words, wordStates, { size = 8, audio = false, rng = Math.random, batch = NEW_BATCH, maxWeak = 5, onlyWeak = false } = {}) {
  const st = id => wordStates[id] || newWordState();
  const byRecent = arr => arr.sort((a, b) => st(a.id).lastSeen - st(b.id).lastSeen);
  const fresh = words.filter(w => !st(w.id).seen);
  const low = byRecent(words.filter(w => st(w.id).seen && !isMastered(st(w.id)) && st(w.id).box <= 2));
  const mid = byRecent(words.filter(w => st(w.id).seen && !isMastered(st(w.id)) && st(w.id).box >= 3));
  const done = byRecent(words.filter(w => isMastered(st(w.id))));

  // מנה חדשה: 5, או עד 6 כדי לא להשאיר מילה בודדת לסבב נפרד
  let batchWords = [];
  if (!onlyWeak && fresh.length && low.length <= maxWeak) batchWords = fresh.slice(0, fresh.length <= batch + 1 ? fresh.length : batch);

  const reviews = [];
  const slots = Math.max(size - batchWords.length, 3);
  const take = (arr, n) => { while (n-- > 0 && arr.length && reviews.length < slots) reviews.push(arr.shift()); };
  take(low, Math.ceil(slots * 0.6));
  take(mid, Math.round(slots * 0.3));
  take(low, slots);
  take(mid, slots);
  if (!onlyWeak) {
    if (!batchWords.length && !reviews.length) take(done, size);
    else take(done.filter(w => st(w.id).box < MAX_BOX), 1);
  }
  // אם המנה קטנה ואין מספיק מילים ישנות לרווח, משלימים מכל מילה מוכרת
  const need = batchWords.length ? Math.max(0, MIN_GAP + 1 - batchWords.length) : 0;
  if (reviews.length < need) take(done, need - reviews.length);

  const n = batchWords.length;
  const cards = batchWords.map((w, i) => ({ wordId: w.id, card: true, n: i + 1, of: n }));
  // המוקדם ביותר שבו מותרת שאלה על מילה חדשה i: n + p - i - 1 >= MIN_GAP
  const earliest = new Map(batchWords.map((w, i) => [w.id, i + MIN_GAP + 1 - n]));
  const practice = [...batchWords.map(w => ({ w, isNew: true })), ...reviews.map(w => ({ w, isNew: false }))];
  const ordered = [];
  let pool = shuffle(practice, rng);
  for (let p = 0; pool.length; p++) {
    const ok = pool.filter(x => (earliest.get(x.w.id) ?? -Infinity) <= p);
    const pick = ok.length ? ok[0] : pool.reduce((a, b) => (earliest.get(a.w.id) <= earliest.get(b.w.id) ? a : b));
    ordered.push(pick);
    pool = pool.filter(x => x !== pick);
  }
  return [...cards, ...ordered.map(({ w, isNew }) => ({ wordId: w.id, isNew, mode: chooseMode(w, st(w.id), { audio, rng }) }))];
}

/**
 * מריץ סבב: תור פריטים (כרטיסי לימוד ושאלות).
 * טעות במילה: הכרטיס מוצג שוב מיד (relearn), והמילה חוזרת בסוג זיהוי אחר בעוד 3–5 פריטים.
 * לכל היותר MAX_REQUEUE החזרות בסבב ואחת לכל מילה, כדי שהסבב תמיד יסתיים. בבוס אין החזרות וכרטיסים.
 */
export class Round {
  constructor(items, { boss = false, rng = Math.random } = {}) {
    this.queue = items.map(i => ({ ...i }));
    this.total = items.length;
    this.done = 0;
    this.requeued = boss ? MAX_REQUEUE : 0;
    this.boss = boss;
    this.rng = rng;
    this.requeuedWords = new Set();
    this.cardShown = new Set();
    this.wrongCount = {};
    this.results = [];
  }
  get finished() { return this.queue.length === 0; }
  get progress() { return { done: this.done, total: this.total + this.added }; }
  get added() { return this.done + this.queue.length - this.total; }
  next() { return this.queue[0] || null; }
  /** התא המקסימלי למילה בסבב הזה */
  maxBoxFor(wordId) { return this.cardShown.has(wordId) ? FRESH_CAP_BOX : MAX_BOX; }
  /** מחזיר את הפריט, ו-relearn=true כשצריך להציג שוב את כרטיס המילה */
  answer(correct = true) {
    const item = this.queue.shift();
    this.done++;
    if (item.card) { this.cardShown.add(item.wordId); return { ...item, relearn: false }; }
    this.results.push({ ...item, correct });
    let relearn = false;
    if (!correct) {
      const key = item.wordId || item.id;
      this.wrongCount[key] = (this.wrongCount[key] || 0) + 1;
      if (item.wordId && !this.boss) { relearn = true; this.cardShown.add(item.wordId); }
      if (this.requeued < MAX_REQUEUE && !this.requeuedWords.has(key)) {
        this.requeued++;
        this.requeuedWords.add(key);
        const retry = { ...item, isNew: false, retry: true };
        if (item.wordId) {
          retry.mode = item.mode === MODE.EN_HE ? MODE.HE_EN : MODE.EN_HE;
          this.addFillers(key);
          const k = RETRY_MIN + Math.floor(this.rng() * (RETRY_MAX - RETRY_MIN + 1));
          this.queue.splice(Math.min(k, this.queue.length), 0, retry);
        } else {
          this.queue.splice(Math.min(2, this.queue.length), 0, retry);
        }
      }
    }
    if (relearn) this.spaceAfterCard(item.wordId);
    return { ...item, relearn };
  }
  /** אחרי כרטיס חוזר צריך לפחות MIN_GAP פריטים אחרים לפני שאלה על אותה מילה: משלימים במילים שכבר נענו בסבב */
  addFillers(key) {
    const others = [...new Map(this.results.filter(r => r.wordId && r.wordId !== key && !r.filler).map(r => [r.wordId, r])).values()];
    while (this.queue.filter(q => q.wordId !== key).length < MIN_GAP && others.length) {
      const o = others.shift();
      this.queue.push({ wordId: o.wordId, mode: o.mode, isNew: false, filler: true });
    }
  }
  /** מזיז פריטים של המילה שנמצאים מיד אחרי הכרטיס שלה */
  spaceAfterCard(key) {
    const moved = this.queue.slice(0, MIN_GAP).filter(q => q.wordId === key);
    if (!moved.length) return;
    this.queue = this.queue.filter(q => !moved.includes(q));
    this.addFillers(key);
    this.queue.splice(Math.min(MIN_GAP, this.queue.length), 0, ...moved);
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
