// בדיקות QA בלתי תלויות (ראו docs/QA_REPORT.md). צילומים נשמרים ב-tests/qa-screenshots/.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import * as S from '../../js/state.js';
import { words, grammar, baseState, masteredWords, doneFloor, withState, solveCurrent, continueFeedback, playRound, layoutIssues, verticalOverflow } from './helpers.js';

const ids = d => words.filter(w => w.district === d).map(w => w.id);
const floorIds = f => grammar.items.filter(i => i.floor === f).slice(0, 10).map(i => i.id);
const proj = info => info.project.name.replace(/\s+/g, '-').toLowerCase();
// צילומים מלאים יצאו מהיקף ה-QA; מפעילים עם QA_SHOTS=1
const qshot = (page, info, name) => (process.env.QA_SHOTS ? page.screenshot({ path: `tests/qa-screenshots/${proj(info)}--${name}.png` }) : Promise.resolve());
const allDone = () => baseState({
  words: masteredWords(words.map(w => w.id)),
  floors: { 1: doneFloor(floorIds(1)), 2: doneFloor(floorIds(2)), 3: doneFloor(floorIds(3)), 4: doneFloor(floorIds(4)), 5: doneFloor(floorIds(5)) },
  stamps: { money: true, travel: true, pets: true, people: true, bridge: true },
});

/** אוסף שגיאות console ושגיאות דף */
function watchErrors(page) {
  const errs = [];
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errs.push(m.text()); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  return errs;
}
/** "בואו נזכר בכלל" מופיע אחרי שתי טעויות דקדוק באותה קומה */
async function skipMiniExplain(page) {
  const b = page.getByRole('button', { name: 'הבנתי, ממשיכים' });
  if (await b.isVisible().catch(() => false) && await page.getByText('בואו נזכר בכלל').isVisible().catch(() => false)) await b.click();
}
const goHash = (page, hash) => page.evaluate(h => { location.hash = h; }, hash);

test.describe('QA', () => {
  test('wrong answer in each of the 14 task types: orange ✗ feedback, correct answer and Hebrew explanation', async ({ page }, info) => {
    const errs = watchErrors(page);
    if (info.project.name !== 'Desktop Chrome') await page.setViewportSize({ width: 360, height: 640 });
    await withState(page, baseState());
    const overflow = {};
    const cases = [[2, 'budget'], [3, 'tip'], [4, 'tip'], [6, 'wallet'], [7, 'wallet'], [8, 'contribute'], [9, 'seek'],
      [10, 'g1-001'], [11, 'g2-021'], [12, 'g3-054'], [13, 'g4-061'], [14, 'g5-081'], [14, 'g5-099']];
    for (const [type, id] of cases) {
      await page.goto(`/#/demo/${type}:${id}`);
      await page.waitForFunction(() => window.__pq?.current && !window.__pq.current.done);
      await solveCurrent(page, { wrong: true });
      const fb = page.locator('.feedback.oops');
      await expect(fb, `type ${type}`).toBeVisible();
      await expect(fb).toContainText('✗');
      await expect(fb).toContainText('התשובה הנכונה');
      await expect(fb.locator('p', { hasText: '💡' }), `type ${type} has no Hebrew explanation`).toHaveCount(1);
      overflow[`${type}:${id}`] = await verticalOverflow(page);
      // QA-10: המשוב נכנס במסך אחד ב-360×640
      if (info.project.name === 'Mobile Chrome') expect(overflow[`${type}:${id}`], `type ${type} feedback needs scrolling`).toBeLessThanOrEqual(2);
      expect(await layoutIssues(page)).toEqual([]);
      // הכפתור "המשך" חייב להיות גלוי גם כשהמשוב ארוך (QA-M: גלילה במשוב ב-360×640)
      await expect(page.locator('.feedback-wrap .btn')).toBeInViewport();
      await qshot(page, info, `wrong-${String(type).padStart(2, '0')}-${id}`);
      await page.locator('.feedback-wrap .btn').click();
      await expect(page.locator('[data-demo-done]')).toHaveAttribute('data-demo-done', 'false');
    }
    // משימה 1 (כרטיס לימוד) ומשימה 5 (האזנה) – בלי שמע מוחלפת ב-EN→HE; הכרטיס נבדק בנפרד
    await page.goto('/#/demo/1:the-other-day');
    await page.waitForFunction(() => window.__pq?.current?.word);
    await page.locator('.flip-inner').click();
    await expect(page.locator('.face.back')).toContainText('לפני כמה ימים');
    await qshot(page, info, 'task-01-learn-card-back');
    fs.mkdirSync('tests/qa-screenshots', { recursive: true });
    fs.writeFileSync(`tests/qa-screenshots/feedback-overflow-${proj(info)}.json`, JSON.stringify(overflow, null, 1));
    expect(errs).toEqual([]);
  });

  // QA-27: מילה ארוכה בסל הרחיבה את המסך (גלילה אופקית ב-360px)
  test('sort task: long words placed in baskets never widen the screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await withState(page, baseState());
    const longest = [...words].sort((a, b) => b.label.length - a.label.length).slice(0, 6);
    for (const w of longest) {
      for (const seed of [0.01, 0.5, 0.99]) {
        await page.evaluate(v => { window.__pq.rng = () => v; }, seed);
        await goHash(page, '#/map');
        await goHash(page, `#/demo/9:${w.id}`);
        await page.waitForFunction(() => window.__pq?.current?.word && document.querySelector('.basket'));
        await solveCurrent(page);
        await page.locator('.feedback-wrap .btn').waitFor();
        expect(await layoutIssues(page), `${w.id} / ${seed}`).toEqual([]);
      }
    }
  });

  test('phone display: 48px drop target, "have/has + V3" stays left-to-right, floor progress "0/10"', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await withState(page, baseState(), '#/demo/13:g4-061');
    await page.waitForFunction(() => window.__pq?.current?.grammar);
    expect((await page.locator('.drop-gap').boundingBox()).height).toBeGreaterThanOrEqual(48);
    await goHash(page, '#/tower');
    const run = page.locator('.floor-btn [lang="en"]', { hasText: 'have/has + V3' });
    await expect(run).toHaveCount(1);
    await expect(page.getByText('0/10').first()).toBeVisible();
  });

  // הקשה על מילה שכבר בסל נחשבת הקשה על הסל (בדיקת התנהגות)
  test('sort task: tapping on a word already inside a basket drops into that basket', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await withState(page, baseState(), '#/demo/9:accommodations');
    await page.waitForFunction(() => window.__pq?.current?.word && document.querySelector('.basket'));
    const chips = await page.locator('.pool .word-chip').evaluateAll(els => els.map(e => ({ id: e.dataset.id, d: e.dataset.d })));
    for (const c of chips) {
      await page.locator(`.word-chip[data-id="${c.id}"]`).click();
      const placed = page.locator(`.basket[data-d="${c.d}"] .word-chip`);
      if (await placed.count()) await placed.first().click({ force: true }); // מקישים על המילה שבסל, לא על הסל
      else await page.locator(`.basket[data-d="${c.d}"]`).click();
    }
    await expect(page.locator('.feedback')).toBeVisible();
  });

  test('a mistake shows the word card again, and the word returns 3–5 items later in another task type', async ({ page }) => {
    await withState(page, baseState({ words: Object.fromEntries(ids('money').map(id => [id, { box: 2, modes: [3], seen: true, lastSeen: 1, wrong: 0, resets: 0 }])) }), '#/district/money');
    await page.getByRole('button', { name: /סבב תרגול/ }).click();
    await page.waitForFunction(() => window.__pq?.current?.item);
    const first = await page.evaluate(() => window.__pq.current);
    await continueFeedback(page, await solveCurrent(page, { wrong: true }));
    // מיד אחרי המשוב: כרטיס המילה שוב
    await page.waitForFunction(id => window.__pq.current?.item?.mode === 1 && window.__pq.current.word.id === id, first.word.id);
    await expect(page.getByText('בואו נחזור על המילה')).toBeVisible();
    await solveCurrent(page);
    let k = 0, found = null;
    while (k < 7 && !found) {
      await page.waitForFunction(() => window.__pq?.current?.item?.mode !== 1);
      const cur = await page.evaluate(() => window.__pq.current);
      if (cur.word.id === first.word.id) { found = cur; break; }
      k++;
      await continueFeedback(page, await solveCurrent(page));
    }
    expect(found, 'word did not return').toBeTruthy();
    expect(k, 'returned too early or too late').toBeGreaterThanOrEqual(3);
    expect(k).toBeLessThanOrEqual(5);
    expect(found.item.mode).not.toBe(first.item.mode);
  });

  test('new words: a batch of cards with "הבא" first, and no question right after its card', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await withState(page, baseState(), '#/district/money');
    await page.getByRole('button', { name: /סבב תרגול/ }).click();
    const seq = [];
    for (let i = 0; i < 40; i++) {
      await page.waitForFunction(() => window.__pq?.current?.item || document.querySelector('h2'));
      if (await page.getByRole('heading', { name: /נכונות/ }).isVisible().catch(() => false)) break;
      const cur = await page.evaluate(() => window.__pq.current);
      if (cur.item.mode === 1) {
        seq.push({ t: 'card', id: cur.word.id });
        if (seq.length === 1) await expect(page.getByText(/מילה חדשה 1 מתוך 5/)).toBeVisible();
        await page.locator('.flip-inner').click();
        const label = (await page.locator('.learn-next').textContent()).trim();
        expect(label).toBe(seq.filter(x => x.t === 'card').length < 5 ? 'הבא' : 'מתחילים לתרגל');
        await page.locator('.learn-next').click();
        await page.waitForFunction(b => JSON.stringify(window.__pq.current) !== b, JSON.stringify(cur));
      } else {
        seq.push({ t: 'q', id: cur.word.id });
        await continueFeedback(page, await solveCurrent(page));
      }
    }
    expect(seq.slice(0, 5).every(x => x.t === 'card')).toBe(true);
    expect(seq.slice(5).every(x => x.t === 'q')).toBe(true);
    seq.forEach((x, i) => {
      if (x.t !== 'q') return;
      const c = seq.findIndex(y => y.t === 'card' && y.id === x.id);
      if (c >= 0) expect(i - c - 1, `${x.id} asked right after its card`).toBeGreaterThanOrEqual(2);
    });
    // מילים חדשות שנענו נכון בסבב של הכרטיס לא עוברות את תא 2
    const boxes = await page.evaluate(ids => ids.map(id => window.__pq.state.words[id].box), seq.slice(0, 5).map(x => x.id));
    expect(Math.max(...boxes)).toBeLessThanOrEqual(2);
  });

  test('locks: districts, floors, boss and journal do not open early; stamp needs 80%', async ({ page }, info) => {
    await withState(page, baseState(), '#/map');
    await expect(page.locator('.tile.locked')).toHaveCount(4);
    for (const h of ['#/district/travel', '#/play/travel', '#/boss/money', '#/lesson/2', '#/grammar/1', '#/grammar/2', '#/journal', '#/floor/3']) {
      await goHash(page, h);
      await page.waitForTimeout(150);
      expect(page.url(), h).not.toContain(h.slice(1));
    }
    await goHash(page, '#/district/money');
    await expect(page.getByRole('button', { name: /משימת בוס/ })).toBeDisabled();
    await expect(page.getByText(/להשלים את קומה 1/)).toBeVisible();
    // 9 מילים בשליטה (חצי) פותחות את המחוז הבא, 8 לא
    await withState(page, baseState({ words: masteredWords(ids('money').slice(0, 8)) }), '#/map');
    await expect(page.locator('.tile.locked')).toHaveCount(4);
    await withState(page, baseState({ words: masteredWords(ids('money').slice(0, 9)) }), '#/map');
    await expect(page.locator('.tile.locked')).toHaveCount(3);
    // בוס: 6/8 (75%) לא מקבל חותמת, 7/8 כן
    for (const [wrongCount, stamp] of [[2, false], [1, true]]) {
      await withState(page, baseState({ words: masteredWords(ids('money')), floors: { ...baseState().floors, 1: doneFloor(floorIds(1)) } }), '#/boss/money');
      await page.getByRole('button', { name: /מתחילים/ }).click();
      for (let i = 0; i < 8; i++) { await skipMiniExplain(page); await continueFeedback(page, await solveCurrent(page, { wrong: i < wrongCount })); }
      await expect(page.getByText(`${8 - wrongCount} מתוך 8 נכונות.`)).toBeVisible();
      expect(await page.evaluate(() => !!window.__pq.state.stamps.money)).toBe(stamp);
      if (!stamp) await qshot(page, info, 'boss-failed');
    }
    // חותמת אחת פותחת בדיוק קומה 2
    await goHash(page, '#/tower');
    await expect(page.locator('.floor-btn.locked')).toHaveCount(3);
  });

  test('refresh in the middle of a round keeps progress; quitting mid-round is safe', async ({ page }) => {
    const errs = watchErrors(page);
    await withState(page, baseState(), '#/district/money');
    await page.getByRole('button', { name: /סבב תרגול/ }).click();
    for (let i = 0; i < 3; i++) {
      await page.waitForFunction(() => window.__pq?.current?.item);
      const m = await solveCurrent(page);
      if (m === 1) await page.waitForTimeout(150); else await continueFeedback(page, m);
    }
    // QA-21: גם כרטיס לימוד שאושר נשמר מיד
    const answered = () => page.evaluate(() => JSON.stringify(window.__pq.state.words));
    const before = await answered();
    await page.reload();
    await page.waitForFunction(() => window.__pq && window.__pq.words.length === 96);
    expect(await answered()).toBe(before);
    expect(Object.keys(JSON.parse(before)).length).toBeGreaterThan(0);
    // יציאה באמצע סבב
    await goHash(page, '#/play/money');
    await page.waitForFunction(() => window.__pq?.current?.item);
    await page.getByRole('button', { name: 'יציאה מהסבב' }).click();
    await expect(page).toHaveURL(/#\/district\/money/);
    expect(errs).toEqual([]);
  });

  for (const mode of ['throws on access', 'getItem/setItem throw', 'quota full']) {
    test(`storage ${mode}: the game still loads and plays`, async ({ page }) => {
      const errs = watchErrors(page);
      await page.addInitScript(m => {
        if (m === 'throws on access') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } });
        else if (m === 'getItem/setItem throw') { Storage.prototype.getItem = () => { throw new Error('denied'); }; Storage.prototype.setItem = () => { throw new Error('denied'); }; }
        else Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
      }, mode);
      await page.goto('/');
      await page.getByLabel('איך לקרוא לך?').fill('דן');
      await page.getByRole('button', { name: /יוצאים למסע/ }).click();
      await expect(page).toHaveURL(/#\/intro/);
      await page.getByRole('button', { name: 'דילוג' }).click();
      await expect(page.getByText('You have mastered 0 of 96 words.')).toBeVisible();
      await goHash(page, '#/play/money');
      await page.waitForFunction(() => window.__pq?.current?.item);
      await solveCurrent(page);
      expect(errs).toEqual([]);
    });
  }

  test('backup code: bad code is handled; restored state equals the original', async ({ page, browser }) => {
    const errs = watchErrors(page);
    await page.goto('/');
    await page.getByText('יש לי קוד גיבוי ממכשיר אחר').click();
    for (const bad of ['abc', 'eyJ2IjoxfQ==', '']) {
      await page.getByLabel('הדביקו כאן את קוד הגיבוי').fill(bad);
      await page.getByRole('button', { name: 'שחזור התקדמות' }).click();
      await expect(page.locator('#toast')).toContainText('הקוד לא תקין');
    }
    const orig = allDone();
    orig.journal = ['I have visited the sights of a new city.'];
    await withState(page, orig, '#/settings');
    const code = await page.locator('textarea[readonly]').inputValue();
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await p2.goto('/');
    await p2.getByText('יש לי קוד גיבוי ממכשיר אחר').click();
    await p2.getByLabel('הדביקו כאן את קוד הגיבוי').fill(code);
    await p2.getByRole('button', { name: 'שחזור התקדמות' }).click();
    await expect(p2.getByText('You have mastered 96 of 96 words.')).toBeVisible();
    await expect(p2.getByRole('button', { name: /תעודת המסע שלי|יומן המסע/ })).toBeVisible();
    await ctx2.close();
    expect(errs).toEqual([]);
  });

  test('Present Perfect status lines are grammatical for 0 and 1', async ({ page }) => {
    await withState(page, baseState(), '#/map');
    await expect(page.getByText("You haven't collected any stamps yet.")).toBeVisible();
    await goHash(page, '#/passport');
    await expect(page.getByText(/You have collected 0 stamps\./)).toBeVisible();
    await withState(page, baseState({ words: masteredWords(['budget']), stamps: { money: true } }), '#/map');
    await expect(page.getByText('You have mastered 1 of 96 words.')).toBeVisible();
    await expect(page.getByText('You have collected 1 stamp.')).toBeVisible();
    await goHash(page, '#/passport');
    await expect(page.getByText(/You have collected 1 stamp\. /)).toBeVisible();
    await goHash(page, '#/certificate');
    await expect(page.getByText('You have mastered 1 of 96 words.')).toBeVisible();
    const texts = await page.evaluate(() => document.body.innerText);
    expect(texts).not.toMatch(/\b1 (words|stamps)\b|\b(0|[2-9]\d*) (word|stamp)\b(?!s)/);
  });

  test('audio: buttons hidden without an English voice; with a voice they speak and are labelled', async ({ page }, info) => {
    await withState(page, baseState(), '#/demo/1:contribute');
    await page.waitForFunction(() => window.__pq?.current?.word);
    const hasVoice = await page.evaluate(() => window.__pq.tts.available());
    if (!hasVoice) await expect(page.locator('.audio-btn').first()).toBeHidden();
    test.skip(info.project.name === 'Mobile Safari', 'WebKit לא מאפשר להחליף את speechSynthesis; נבדק ב-Chromium ובטלפון אמיתי');
    const p2 = await page.context().newPage();
    await p2.addInitScript(() => {
      const spoken = []; window.__spoken = spoken;
      const v = { lang: 'en-US', name: 'Test Voice', default: true, localService: true, voiceURI: 'test' };
      Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [v], speak: u => spoken.push(u.text), cancel() {}, addEventListener() {} } });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    });
    await p2.goto('/#/demo/1:contribute');
    await p2.waitForFunction(() => window.__pq?.current?.word);
    const btn = p2.locator('.audio-btn').first();
    await expect(btn).toBeVisible();
    expect(await btn.getAttribute('aria-label')).toMatch(/השמעה/);
    await btn.click();
    expect(await p2.evaluate(() => window.__spoken)).toContain('contribute');
    await p2.close();
  });

  test('keyboard only: answer a choice task and flip a learn card', async ({ page }, info) => {
    test.skip(info.project.name !== 'Desktop Chrome', 'keyboard navigation is a desktop concern');
    await withState(page, baseState(), '#/demo/3:budget');
    await page.waitForFunction(() => window.__pq?.current?.word);
    const right = words.find(w => w.id === 'budget').he;
    for (let i = 0; i < 12; i++) {
      const txt = await page.evaluate(() => document.activeElement?.textContent || '');
      if (txt === right) break;
      await page.keyboard.press('Tab');
    }
    await page.keyboard.press('Enter');
    await expect(page.locator('.feedback.ok')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-demo-done]')).toHaveAttribute('data-demo-done', 'true');
    await page.goto('/#/demo/1:budget');
    await page.waitForFunction(() => window.__pq?.current?.word);
    await page.locator('.flip-inner').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.flip')).toHaveClass(/flipped/);
  });

  // כל מסך: בדיקה נפרדת לכל מסך (כל אחת מתחת ל-60 שניות)
  const mid = () => baseState({ words: { ...masteredWords(ids('money')), budget: { box: 2, modes: [3], seen: true, lastSeen: 1, wrong: 2, resets: 1 } }, stamps: { money: true }, floors: { ...baseState().floors, 1: doneFloor(floorIds(1)) } });
  const SCREENS = [
    ['welcome', null, '#/'], ['intro', mid, '#/intro'], ['map', mid, '#/map'], ['district', mid, '#/district/money'], ['tower', mid, '#/tower'],
    ['floor', mid, '#/floor/1'], ['lesson', mid, '#/lesson/4'], ['passport', mid, '#/passport'], ['words', mid, '#/words'], ['settings', mid, '#/settings'],
    ['boss-intro', () => ({ ...mid(), stamps: {} }), '#/boss/money'], ['journal', allDone, '#/journal'], ['certificate', allDone, '#/certificate'],
    ['task-pairs', mid, '#/demo/2:budget'], ['task-sort', mid, '#/demo/9:seek'], ['task-tiles', mid, '#/demo/12:g3-060'], ['task-gap', mid, '#/demo/13:g4-071'],
    ['task-sentence', mid, '#/demo/7:the-other-day'], ['task-detective', mid, '#/demo/14:g5-098'], ['task-family', mid, '#/demo/8:successfully'],
  ];
  const AXE_SCREENS = ['map', 'district', 'passport', 'words', 'settings', 'certificate', 'task-pairs', 'task-tiles'];
  async function openScreen(page, st, hash) {
    if (st) await withState(page, st(), hash);
    else { await page.goto('/'); await page.evaluate(() => localStorage.clear()); await page.goto('/' + hash); }
    await page.waitForTimeout(300);
  }
  async function measure(page) {
    const m = await page.evaluate(() => {
      const out = { smallButtons: [], smallText: [], clipped: [] };
      for (const b of document.querySelectorAll('button, [role="button"], summary, textarea, input')) {
        if (!b.offsetParent) continue;
        const r = b.getBoundingClientRect();
        if (r.height < 48) out.smallButtons.push(`${(b.getAttribute('aria-label') || b.textContent || b.tagName).trim().slice(0, 24)}:${Math.round(r.height)}`);
      }
      for (const el of document.querySelectorAll('body *')) {
        if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || !el.offsetParent) continue;
        const cs = getComputedStyle(el);
        if (parseFloat(cs.fontSize) < 16) out.smallText.push(`${el.tagName}.${el.className}:${parseFloat(cs.fontSize)}`);
        if ((cs.overflow === 'hidden' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1) out.clipped.push(`${el.tagName}.${el.className}:${el.textContent.trim().slice(0, 20)}`);
      }
      out.smallButtons = [...new Set(out.smallButtons)]; out.smallText = [...new Set(out.smallText)];
      return out;
    });
    m.layout = await layoutIssues(page);
    m.verticalOverflow = await verticalOverflow(page);
    return m;
  }
  for (const [name, st, hash] of SCREENS) {
    test(`screen ${name}: no horizontal overflow (360×640, landscape / desktop); screenshot + metrics`, async ({ page }, info) => {
      const errs = watchErrors(page);
      const sizes = info.project.name === 'Desktop Chrome' ? [['desktop', null]] : [['360x640', { width: 360, height: 640 }], ['390x844', { width: 390, height: 844 }], ['landscape', { width: 740, height: 360 }]];
      const out = {};
      for (const [sz, vp] of sizes) {
        if (vp) await page.setViewportSize(vp);
        await openScreen(page, st, hash);
        out[sz] = await measure(page);
        expect(out[sz].layout, `${sz}/${name}`).toEqual([]);
        await qshot(page, info, `${sz}--${name}`);
      }
      fs.mkdirSync('tests/qa-screenshots/metrics', { recursive: true });
      fs.writeFileSync(`tests/qa-screenshots/metrics/${proj(info)}--${name}.json`, JSON.stringify(out, null, 1));
      expect(errs).toEqual([]);
    });
  }
  for (const name of AXE_SCREENS) {
    test(`axe-core ${name}: no critical violations`, async ({ page }, info) => {
      test.skip(info.project.name === 'Mobile Safari', 'axe זהה בין מנועים; WebKit איטי מאוד ב-Windows (QA-ENV-1)');
      const [, st, hash] = SCREENS.find(s => s[0] === name);
      await openScreen(page, st, hash);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const v = r.violations.map(x => ({ id: x.id, impact: x.impact, n: x.nodes.length, sample: x.nodes[0]?.target?.join(' ') }));
      fs.mkdirSync('tests/qa-screenshots/metrics', { recursive: true });
      fs.writeFileSync(`tests/qa-screenshots/metrics/axe-${proj(info)}--${name}.json`, JSON.stringify(v, null, 1));
      expect(v.filter(x => x.impact === 'critical')).toEqual([]);
    });
  }
});

// משחק מלא מההתחלה ועד הסוף, רק דרך הממשק, בטלפון 360×640. מחולק לשלבים של פחות מ-60 שניות;
// המצב עובר בין השלבים דרך קובץ, כמו "המשך מחר" של תלמיד אמיתי (נטען מחדש מ-localStorage).
test.describe.serial('QA full game (Mobile Chrome, 360×640)', () => {
  const STATE_FILE = 'test-results/qa-full-state.json';
  const LOG_FILE = 'test-results/qa-full-log.json';
  const CHUNKS = 9;
  test.beforeEach(({}, info) => { test.skip(info.project.name !== 'Mobile Chrome', 'one full run on the phone profile'); });

  async function resume(page) {
    await page.setViewportSize({ width: 360, height: 640 });
    const st = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    await withState(page, st, '#/map');
  }
  const getState = page => page.evaluate(() => JSON.parse(JSON.stringify(window.__pq.state)));
  const readLog = () => (fs.existsSync(LOG_FILE) ? JSON.parse(fs.readFileSync(LOG_FILE, 'utf8')) : { rounds: 0, floors: 0, lessons: 0, bosses: 0, bossFails: 0, items: 0, errors: [] });

  test('full game 0: welcome, avatar, intro', async ({ page }, info) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await page.evaluate(() => localStorage.clear());
    await page.goto('/');
    await page.getByLabel('איך לקרוא לך?').fill('נועה');
    await page.getByRole('radio', { name: /🦊/ }).click();
    await page.getByRole('button', { name: /יוצאים למסע/ }).click();
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'הבא' }).click();
    await page.getByRole('button', { name: 'למפה!' }).click();
    await expect(page.getByText('You have mastered 0 of 96 words.')).toBeVisible();
    fs.mkdirSync('test-results', { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify(await getState(page)));
    if (fs.existsSync(LOG_FILE)) fs.unlinkSync(LOG_FILE);
  });

  for (let c = 1; c <= CHUNKS; c++) {
    test(`full game ${c}: play districts, floors and bosses (≈50s)`, async ({ page }, info) => {
      const errs = watchErrors(page);
      await resume(page);
      const log = readLog();
      const t0 = Date.now();
      while (Date.now() - t0 < 45_000) {
        const st = await getState(page);
        if (S.isGameComplete(st, words)) break;
        await goHash(page, '#/map');
        await page.waitForTimeout(80);
        const floor = [1, 2, 3, 4, 5].find(f => S.isFloorOpen(st, f) && !S.isFloorDone(st, f));
        const boss = S.DISTRICTS.find(d => S.bossAvailable(st, words, d.id));
        if (floor) {
          await page.locator('.tile.tower').click();
          await page.getByRole('button', { name: new RegExp(`^קומה ${floor}:`) }).click();
          if (!st.floors[floor].lesson) {
            await page.getByRole('button', { name: /מיני-שיעור/ }).click();
            await qshot(page, info, `full-lesson-${floor}`);
            for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'הבא' }).click();
            await page.getByRole('button', { name: 'לשאלות הבדיקה' }).click();
            for (let i = 0; i < 3; i++) await continueFeedback(page, await solveCurrent(page));
            await expect(page).toHaveURL(new RegExp(`#/floor/${floor}`));
            log.lessons++;
          }
          await page.getByRole('button', { name: /^▶ תרגול/ }).click();
          log.items += await playRound(page);
          await page.getByRole('button', { name: 'ממשיכים' }).click();
          log.floors++;
        } else if (boss) {
          await page.getByRole('button', { name: new RegExp(`^${boss.he}`) }).click();
          await page.getByRole('button', { name: /משימת בוס/ }).click();
          await page.getByRole('button', { name: /מתחילים/ }).click();
          for (let i = 0; i < 8; i++) { await continueFeedback(page, await solveCurrent(page)); log.items++; }
          await qshot(page, info, `full-boss-${boss.id}`);
          if (await page.getByRole('heading', { name: /קיבלתם חותמת/ }).isVisible()) { log.bosses++; await page.getByRole('button', { name: 'לדרכון שלי' }).click(); }
          else { log.bossFails++; await page.getByRole('button', { name: 'חזרה למחוז' }).click(); }
        } else {
          const d = S.DISTRICTS.find(x => S.isDistrictUnlocked(st, words, x.id) && S.districtStats(st, words, x.id).mastered < S.districtStats(st, words, x.id).total);
          expect(d, 'nothing left to do but the game is not complete').toBeTruthy();
          await page.getByRole('button', { name: new RegExp(`^${d.he}`) }).click();
          await page.getByRole('button', { name: /סבב תרגול/ }).click();
          log.items += await playRound(page);
          await page.getByRole('button', { name: 'ממשיכים' }).click();
          log.rounds++;
        }
      }
      const st = await getState(page);
      log.mastered = S.masteredCount(st, words); log.stamps = S.stampCount(st);
      log.errors.push(...errs);
      fs.writeFileSync(STATE_FILE, JSON.stringify(st));
      fs.writeFileSync(LOG_FILE, JSON.stringify(log));
      await qshot(page, info, `full-chunk-${c}`);
      expect(errs).toEqual([]);
    });
  }

  test('full game end: journal (5 sentences) and certificate', async ({ page }, info) => {
    await resume(page);
    const log = readLog();
    const st = await getState(page);
    expect(S.isGameComplete(st, words), `game not complete: ${JSON.stringify(log)}`).toBe(true);
    expect(S.masteredCount(st, words)).toBe(96);
    await page.getByRole('button', { name: /יומן המסע נפתח/ }).click();
    const subs = grammar.journal.subjects;
    for (let i = 0; i < 5; i++) {
      const subj = subs[i % subs.length];
      await page.getByRole('radio', { name: subj, exact: true }).click();
      await page.getByRole('radio', { name: ['I', 'We'].includes(subj) ? 'have' : 'has', exact: true }).click();
      await page.locator('[aria-label^="מה עשיתם"] .opt').nth(i % 3).click();
      if (i === 1) await qshot(page, info, 'full-journal');
      await page.getByRole('button', { name: /שמירה/ }).click();
    }
    await expect(page).toHaveURL(/#\/certificate/);
    await expect(page.locator('.cert')).toContainText('96/96');
    await qshot(page, info, 'full-certificate');
    const journal = (await getState(page)).journal;
    expect(journal).toHaveLength(5);
    for (const s of journal) expect(s).not.toMatch(/\{poss\}|\bWe have done my\b|\bhas done my\b/);
    fs.mkdirSync('tests/qa-screenshots', { recursive: true });
    fs.writeFileSync('tests/qa-screenshots/full-run.json', JSON.stringify({ ...log, journal }, null, 1));
  });
});
