// עזרים לבדיקות: הכנת מצב, פתרון משימה נוכחית במגע/הקשה, ובדיקות פריסה
import fs from 'node:fs';

export const words = JSON.parse(fs.readFileSync(new URL('../../data/words.json', import.meta.url), 'utf8'));
export const grammar = JSON.parse(fs.readFileSync(new URL('../../data/grammar.json', import.meta.url), 'utf8'));
export const KEY = 'passport-quest-v1';

/** מצב התחלתי עם שחקן, ואפשרות לדרוס חלקים */
export function baseState(over = {}) {
  const fl = () => ({ lesson: false, correct: [], answered: 0, right: 0 });
  return {
    v: 1, name: 'נועה', avatar: '🦊', createdAt: 1, words: {},
    floors: { 1: fl(), 2: fl(), 3: fl(), 4: fl(), 5: fl() }, stamps: {}, journal: [], freeText: '',
    settings: { mute: true, slow: false, big: false },
    stats: { sessions: 1, playMs: 0, lastDay: '', streak: 1, days: 1, grammarErrors: {} },
    reflections: [], finishedAt: 0, ...over,
  };
}
export function masteredWords(ids) {
  return Object.fromEntries(ids.map(id => [id, { box: 5, modes: [3, 4, 6], seen: true, lastSeen: 1, wrong: 0, resets: 0 }]));
}
export function doneFloor(ids) { return { lesson: true, correct: ids, answered: ids.length, right: ids.length }; }

export async function withState(page, state, hash = '#/map') {
  await page.goto('/');
  await page.evaluate(([k, s]) => localStorage.setItem(k, JSON.stringify(s)), [KEY, state]);
  await page.goto('about:blank');
  await page.goto('/' + hash);
  await page.waitForFunction(() => window.__pq && window.__pq.words.length === 96);
}

const cap = (s, like) => (/^[A-Z]/.test(like) ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** פותר את המשימה הנוכחית (נכון, או בכוונה לא נכון) רק בהקשות. מחזיר את סוג המשימה. */
export async function solveCurrent(page, { wrong = false } = {}) {
  await page.waitForFunction(() => window.__pq?.current);
  const cur = await page.evaluate(() => window.__pq.current);
  const tap = loc => loc.click();
  if (cur.grammar) {
    const g = cur.grammar;
    if (g.type === 12) {
      const order = wrong ? [...g.tiles].reverse() : g.tiles;
      for (const t of order) await tap(page.locator('.tiles .tile-w', { hasText: new RegExp(`^${esc(t)}$`) }).first());
      await tap(page.getByRole('button', { name: 'בדיקה' }));
    } else if (g.type === 13) {
      const ans = wrong ? g.options[1] : g.options[0];
      await tap(page.locator('.pool .word-chip', { hasText: new RegExp(`^${esc(ans)}$`) }));
      await tap(page.locator('.drop-gap'));
    } else {
      await tap(page.locator('.opt', { hasText: new RegExp(`^${esc(wrong ? g.options[1] : g.options[0])}$`) }));
    }
    return g.type;
  }
  const w = cur.word;
  const mode = cur.item.mode;
  const byId = Object.fromEntries(words.map(x => [x.id, x]));
  const other = byId[w.distractors[0]];
  switch (mode) {
    case 1:
      await tap(page.locator('.flip-inner'));
      await tap(page.locator('.learn-next'));
      break;
    case 2: {
      const ids = await page.locator('.pair-item.draggable').evaluateAll(els => els.map(e => e.dataset.id));
      if (wrong) {
        await tap(page.locator(`.pair-item.draggable[data-id="${w.id}"]`));
        await tap(page.locator(`.pair-item.drop:not([data-id="${w.id}"])`).first());
      }
      for (const id of ids) {
        await tap(page.locator(`.pair-item.draggable[data-id="${id}"]`));
        await tap(page.locator(`.pair-item.drop[data-id="${id}"]`));
      }
      break;
    }
    case 9: {
      const chips = await page.locator('.pool .word-chip').evaluateAll(els => els.map(e => ({ id: e.dataset.id, d: e.dataset.d })));
      for (const c of chips) {
        await tap(page.locator(`.word-chip[data-id="${c.id}"]`));
        let d = c.d;
        if (wrong && c.id === w.id) {
          const others = await page.locator('.basket').evaluateAll((els, dd) => els.map(e => e.dataset.d).filter(x => x !== dd), c.d);
          await tap(page.locator(`.basket[data-d="${others[0]}"]`));
          await page.waitForTimeout(750); // אנימציית placed-oops מזיזה את המילה; הקשה מהירה מדי מחטיאה
          await tap(page.locator(`.word-chip[data-id="${c.id}"]`));
        }
        await tap(page.locator(`.basket[data-d="${d}"]`));
      }
      break;
    }
    default: {
      const right = { 3: w.he, 5: w.he, 4: w.label, 6: cap(w.target, w.target), 7: w.exampleHe, 8: w.familyQuiz?.options[0] }[mode];
      const bad = { 3: other.he, 5: other.he, 4: other.label, 6: cap(other.target, w.target), 7: other.exampleHe, 8: w.familyQuiz?.options[1] }[mode];
      await tap(page.locator('.opt', { hasText: new RegExp(`^${esc(wrong ? bad : right)}$`) }));
    }
  }
  return mode;
}
function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/** אחרי משימה: לוחצים "המשך" אם יש משוב */
export async function continueFeedback(page, mode) {
  if (mode === 1) return;
  const btn = page.locator('.feedback-wrap .btn');
  try { await btn.waitFor({ state: 'visible', timeout: 3000 }); } catch { return; }
  await btn.click();
}

/** מריץ סבב שלם עד מסך הסיכום */
export async function playRound(page, { wrongEvery = 0, max = 80 } = {}) {
  let n = 0;
  while (n++ < max) {
    if (await page.getByRole('heading', { name: /נכונות/ }).isVisible().catch(() => false)) return n;
    if (await page.locator('.flip-inner, .opt:not([disabled]), .pair-item.draggable, .word-chip.draggable, .tile-w').first().isVisible().catch(() => false)) {
        const before = await page.evaluate(() => JSON.stringify(window.__pq.current));
      const mode = await solveCurrent(page, { wrong: wrongEvery > 0 && n % wrongEvery === 0 });
      // כרטיס חוזר יכול להיות המסך האחרון בסבב: מחכים לפריט אחר או למסך הסיכום
      if (mode === 1) await page.waitForFunction(b => JSON.stringify(window.__pq.current) !== b || !document.querySelector('.flip-inner'), before, { timeout: 5000 }).catch(() => {});
      else await continueFeedback(page, mode);
    } else await page.waitForTimeout(200);
  }
  throw new Error('round did not finish');
}

/** בודק שאין גלילה אופקית ושאין אלמנט שחורג מרוחב המסך */
export async function layoutIssues(page) {
  return page.evaluate(() => {
    const issues = [];
    const W = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > W + 1) issues.push(`horizontal scroll: ${document.documentElement.scrollWidth} > ${W}`);
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).position === 'fixed') continue;
      if (el.closest('.dragging, .flip-inner, .toast')) continue;
      if (r.right > W + 1 || r.left < -1) issues.push(`${el.tagName}.${el.className} [${Math.round(r.left)},${Math.round(r.right)}]`);
    }
    return issues.slice(0, 10);
  });
}
export async function verticalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
}
export function shot(page, testInfo, name) {
  const proj = testInfo.project.name.replace(/\s+/g, '-').toLowerCase();
  return page.screenshot({ path: `tests/screenshots/${proj}--${name}.png` });
}
