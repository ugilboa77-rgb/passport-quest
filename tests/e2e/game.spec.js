import { test, expect } from '@playwright/test';
import { words, grammar, baseState, masteredWords, doneFloor, withState, solveCurrent, continueFeedback, playRound, layoutIssues, verticalOverflow, shot } from './helpers.js';

const ids = d => words.filter(w => w.district === d).map(w => w.id);
const floorIds = f => grammar.items.filter(i => i.floor === f).slice(0, 10).map(i => i.id);

test.describe('Passport Quest', () => {
  test('welcome → intro → map, RTL shell and no horizontal scroll', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'he');
    const vp = await page.locator('meta[name="viewport"]').getAttribute('content');
    expect(vp).toContain('viewport-fit=cover');
    await shot(page, info, '01-welcome');
    expect(await layoutIssues(page)).toEqual([]);
    const go = page.getByRole('button', { name: /יוצאים למסע/ });
    await expect(go).toBeDisabled();
    await page.getByLabel('איך לקרוא לך?').fill('נועה');
    await page.getByRole('radio', { name: /🐼/ }).click();
    await go.click();
    await expect(page).toHaveURL(/#\/intro/);
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'הבא' }).click();
    await page.getByRole('button', { name: 'למפה!' }).click();
    await expect(page).toHaveURL(/#\/map/);
    await expect(page.getByText('You have mastered 0 of 96 words.')).toBeVisible();
    await shot(page, info, '02-map');
    expect(await layoutIssues(page)).toEqual([]);
    // English segments are isolated LTR spans
    const badEn = await page.evaluate(() => [...document.querySelectorAll('[lang="en"]')].filter(e => e.getAttribute('dir') !== 'ltr' && !e.closest('[dir="ltr"]')).length);
    expect(badEn).toBe(0);
  });

  test('every task type renders on one screen and is solvable by touch', async ({ page }, info) => {
    // דרישה: כל משימה נכנסת במסך אחד בלי גלילה ב-360×640
    if (info.project.name !== 'Desktop Chrome') await page.setViewportSize({ width: 360, height: 640 });
    await withState(page, baseState());
    const cases = [[1, 'contribute'], [2, 'budget'], [3, 'budget'], [4, 'tip'], [6, 'contribute'], [7, 'wallet'], [8, 'contribute'], [9, 'seek'],
      [10, 'g1-001'], [11, 'g2-021'], [12, grammar.items.find(i => i.type === 12).id], [13, grammar.items.find(i => i.type === 13 && i.floor === 4).id], [14, 'g5-081'], [14, grammar.items.find(i => i.variant === 'findWrong').id]];
    for (const [type, id] of cases) {
      await page.goto(`/#/demo/${type}:${id}`);
      await page.waitForFunction(() => window.__pq?.current && !window.__pq.current.done);
      expect(await layoutIssues(page), `layout type ${type}`).toEqual([]);
      const over = await verticalOverflow(page);
      expect(over, `type ${type} needs scrolling (${over}px)`).toBeLessThanOrEqual(2);
      await shot(page, info, `task-${String(type).padStart(2, '0')}-${id}`);
      await continueFeedback(page, await solveCurrent(page));
      await expect(page.locator('[data-demo-done]')).toHaveAttribute('data-demo-done', 'true');
      // no text inputs anywhere inside a task: nothing is ever typed in English
      expect(await page.locator('main input, main textarea, main [contenteditable]').count()).toBe(0);
    }
  });

  test('wrong answer: orange feedback with ✗, Hebrew explanation, no red', async ({ page }, info) => {
    await withState(page, baseState());
    await page.goto('/#/demo/3:receipt');
    await page.waitForFunction(() => window.__pq?.current?.word);
    await solveCurrent(page, { wrong: true });
    const fb = page.locator('.feedback.oops');
    await expect(fb).toBeVisible();
    await expect(fb).toContainText('✗');
    await expect(fb).toContainText('receipt');
    await expect(fb).toContainText('💡');
    const bg = await fb.evaluate(e => getComputedStyle(e).backgroundColor);
    const [r, g, b] = bg.match(/\d+/g).map(Number);
    expect(!(r > 200 && g < 120 && b < 120), `feedback looks red: ${bg}`).toBe(true);
    expect(await verticalOverflow(page)).toBeLessThanOrEqual(2);
    await shot(page, info, '03-feedback-oops');
  });

  test('a full word round with mistakes ends with reflection and saves progress', async ({ page }, info) => {
    await withState(page, baseState(), '#/district/money');
    await page.getByRole('button', { name: /סבב תרגול/ }).click();
    await playRound(page, { wrongEvery: 3 });
    await expect(page.getByText(/You have mastered \d+ of 96 words/)).toBeVisible();
    await shot(page, info, '04-reflection');
    await page.getByRole('button', { name: 'ההאזנה' }).click();
    await page.getByRole('button', { name: 'ממשיכים' }).click();
    await expect(page).toHaveURL(/#\/district\/money/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('passport-quest-v1')));
    expect(Object.values(saved.words).filter(w => w.seen).length).toBeGreaterThan(0);
    expect(saved.reflections.length).toBe(1);
  });

  test('drag with pointer events works in the pairs task', async ({ page }) => {
    await withState(page, baseState());
    await page.goto('/#/demo/2:budget');
    await page.waitForFunction(() => window.__pq?.current?.word);
    const ids2 = await page.locator('.pair-item.draggable').evaluateAll(els => els.map(e => e.dataset.id));
    for (const id of ids2) {
      const from = await page.locator(`.pair-item.draggable[data-id="${id}"]`).boundingBox();
      const to = await page.locator(`.pair-item.drop[data-id="${id}"]`).boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(from.x + from.width / 2 + 10, from.y + from.height / 2 + 5, { steps: 3 });
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
      await page.mouse.up();
    }
    await continueFeedback(page);
    await expect(page.locator('[data-demo-done]')).toHaveAttribute('data-demo-done', 'true');
  });

  test('time tower: lesson, check questions, grammar round', async ({ page }, info) => {
    await withState(page, baseState(), '#/tower');
    await shot(page, info, '05-tower');
    await page.getByRole('button', { name: /קומה 1/ }).click();
    await expect(page.getByRole('button', { name: /^▶ תרגול/ })).toBeDisabled();
    await page.getByRole('button', { name: /מיני-שיעור/ }).click();
    await shot(page, info, '06-lesson');
    expect(await verticalOverflow(page)).toBeLessThanOrEqual(2);
    for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'הבא' }).click();
    await page.getByRole('button', { name: 'לשאלות הבדיקה' }).click();
    for (let i = 0; i < 3; i++) { await continueFeedback(page, await solveCurrent(page)); }
    await expect(page).toHaveURL(/#\/floor\/1/);
    await page.getByRole('button', { name: /^▶ תרגול/ }).click();
    await playRound(page);
    const st = await page.evaluate(() => window.__pq.state.floors[1]);
    expect(st.lesson).toBe(true);
    expect(st.correct.length).toBeGreaterThanOrEqual(8);
  });

  test('boss mission awards a stamp and opens floor 2', async ({ page }, info) => {
    const st = baseState({ words: masteredWords(ids('money')), floors: { ...baseState().floors, 1: doneFloor(floorIds(1)) } });
    await withState(page, st, '#/district/money');
    await page.getByRole('button', { name: /משימת בוס/ }).click();
    await page.getByRole('button', { name: /מתחילים/ }).click();
    for (let i = 0; i < 8; i++) { await continueFeedback(page, await solveCurrent(page)); }
    await expect(page.getByRole('heading', { name: /קיבלתם חותמת/ })).toBeVisible();
    await shot(page, info, '07-boss-stamp');
    await page.getByRole('button', { name: 'לדרכון שלי' }).click();
    await expect(page.locator('.stamp.got')).toHaveCount(1);
    await expect(page.getByText(/You have collected 1 stamp/)).toBeVisible();
    await shot(page, info, '08-passport');
  });

  test('journal opens only at the end; certificate shows the summary', async ({ page }, info) => {
    await withState(page, baseState(), '#/journal');
    await expect(page).toHaveURL(/#\/map/);
    const all = baseState({
      words: masteredWords(words.map(w => w.id)),
      floors: { 1: doneFloor(floorIds(1)), 2: doneFloor(floorIds(2)), 3: doneFloor(floorIds(3)), 4: doneFloor(floorIds(4)), 5: doneFloor(floorIds(5)) },
      stamps: { money: true, travel: true, pets: true, people: true, bridge: true },
    });
    await withState(page, all, '#/map');
    await page.getByRole('button', { name: /יומן המסע/ }).click();
    for (let i = 0; i < 5; i++) {
      await page.getByRole('radio', { name: 'My brother' }).click();
      await page.getByRole('radio', { name: 'have', exact: true }).click();
      await expect(page.getByText('כמעט! עם My brother משתמשים ב-has.')).toBeVisible();
      await page.getByRole('radio', { name: 'has', exact: true }).click();
      await page.locator('[aria-label^="מה עשיתם"] .opt').first().click();
      if (i === 0) await shot(page, info, '09-journal');
      await page.getByRole('button', { name: /שמירה/ }).click();
    }
    await expect(page).toHaveURL(/#\/certificate/);
    await expect(page.getByRole('heading', { name: /תעודת סיום/ })).toBeVisible();
    await expect(page.locator('.cert ol li')).toHaveCount(5);
    await expect(page.locator('.cert')).toContainText('96/96');
    await shot(page, info, '10-certificate');
    expect(await layoutIssues(page)).toEqual([]);
  });

  test('backup code restores progress on another device', async ({ page, browser }) => {
    await withState(page, baseState({ words: masteredWords(['budget', 'tax']), stamps: { money: true } }), '#/settings');
    const code = await page.locator('textarea[readonly]').inputValue();
    expect(code.length).toBeGreaterThan(20);
    const ctx2 = await browser.newContext();
    const p2 = await ctx2.newPage();
    await p2.goto('/');
    await p2.getByText('יש לי קוד גיבוי ממכשיר אחר').click();
    await p2.getByLabel('הדביקו כאן את קוד הגיבוי').fill(code);
    await p2.getByRole('button', { name: 'שחזור התקדמות' }).click();
    await expect(p2).toHaveURL(/#\/map/);
    await expect(p2.getByText('You have mastered 2 of 96 words.')).toBeVisible();
    await ctx2.close();
  });

  test('all 96 words appear in "my words"; layout fits on every main screen', async ({ page }, info) => {
    await withState(page, baseState(), '#/words');
    await page.locator('details.district-group').evaluateAll(ds => ds.forEach(d => { d.open = true; }));
    await expect(page.locator('.word-row')).toHaveCount(96);
    await shot(page, info, '11-words');
    for (const h of ['#/map', '#/words', '#/passport', '#/tower', '#/settings', '#/district/money', '#/floor/1', '#/certificate']) {
      await page.goto('/' + h);
      await page.waitForTimeout(150);
      expect(await layoutIssues(page), h).toEqual([]);
    }
  });

  test('landscape: no horizontal overflow on map and tasks', async ({ page }, info) => {
    test.skip(info.project.name === 'Desktop Chrome');
    await page.setViewportSize({ width: 740, height: 360 });
    await withState(page, baseState(), '#/map');
    expect(await layoutIssues(page)).toEqual([]);
    for (const h of ['#/demo/3:budget', '#/demo/12:g1-015', '#/demo/2:budget']) {
      await page.goto('/' + h);
      await page.waitForFunction(() => window.__pq?.current);
      expect(await layoutIssues(page), h).toEqual([]);
    }
    await shot(page, info, '12-landscape');
  });

  test('basic accessibility: names, sizes, contrast tokens', async ({ page }) => {
    await withState(page, baseState(), '#/map');
    for (const h of ['#/map', '#/district/money', '#/demo/3:budget', '#/demo/12:g1-015']) {
      await page.goto('/' + h);
      await page.waitForTimeout(200);
      const res = await page.evaluate(() => {
        const out = { unnamed: [], small: [], tinyText: [] };
        for (const b of document.querySelectorAll('button, [role="button"], a')) {
          if (!b.offsetParent) continue;
          const name = (b.getAttribute('aria-label') || b.textContent || '').trim();
          if (!name) out.unnamed.push(b.outerHTML.slice(0, 60));
          const r = b.getBoundingClientRect();
          if (r.height < 44 && !b.closest('summary')) out.small.push(`${name.slice(0, 20)}:${Math.round(r.height)}`);
        }
        for (const el of document.querySelectorAll('main *')) {
          if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 15) out.tinyText.push(`${el.tagName}:${fs}`);
        }
        return out;
      });
      expect(res.unnamed, h).toEqual([]);
      expect(res.small, h).toEqual([]);
      expect(res.tinyText, h).toEqual([]);
    }
    // audio buttons have aria-labels
    const audio = page.locator('.audio-btn');
    for (const el of await audio.all()) expect(await el.getAttribute('aria-label')).toBeTruthy();
  });
});
