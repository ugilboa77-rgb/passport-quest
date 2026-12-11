// משימה 13: for או since? / just-already-yet / ever-never – גוררים את המילה למקומה במשפט, או מקישים עליה ואז על החסר.
import { h, en } from '../ui/dom.js';
import { shuffle } from '../srs.js';
import { makeDnD } from '../ui/drag.js';
import { kindLabel } from './choice.js';
import { gapSentence, hintButton, filled } from './grammarUtil.js';

export function render(container, item, ctx) {
  return new Promise(resolve => {
    const sent = gapSentence(item.prompt, { cls: 'c-time' });
    const gap = sent.querySelector('.gap');
    gap.classList.add('drop-gap');
    gap.setAttribute('role', 'button');
    gap.setAttribute('tabindex', '0');
    const chips = shuffle(item.options.map((t, i) => ({ t, ok: i === 0 })), ctx.rng).map(o =>
      h('button', { type: 'button', class: 'word-chip draggable c-time', 'data-ok': o.ok ? '1' : '', 'aria-pressed': 'false', lang: 'en', dir: 'ltr' }, o.t));
    const pool = h('div', { class: 'pool' }, ...chips);
    const area = h('div', { class: 'stack' }, sent, pool);
    container.append(kindLabel('גררו את המילה המתאימה אל החסר (או הקישו עליה ואז על החסר)'), area, hintButton(item, ctx));
    // הקשה כפולה = מקש Enter על החסר אחרי בחירה
    gap.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); gap.click(); } });
    let done = false;
    makeDnD({
      container: area, itemSelector: '.word-chip.draggable', targetSelector: '.drop-gap',
      onDrop(chip) {
        if (done) return;
        done = true;
        const ok = chip.dataset.ok === '1';
        gap.textContent = chip.textContent;
        gap.classList.add(ok ? 'ok' : 'oops');
        chip.classList.add(ok ? 'placed-ok' : 'placed-oops');
        chips.forEach(c => { c.disabled = true; });
        setTimeout(() => resolve({ correct: ok, mode: 13, chosen: chip.textContent, answerText: filled(item.prompt, item.options[0]), answerLang: 'en', explainHe: item.explainHe }), 650);
      },
    });
  });
}
