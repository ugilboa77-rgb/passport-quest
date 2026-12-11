// משימה 9: מיון לקטגוריות – גוררים מילים לסלים של המחוזות (או מקישים על מילה ואז על סל).
import { h, en } from '../ui/dom.js';
import { MODE, shuffle } from '../srs.js';
import { makeDnD } from '../ui/drag.js';
import { kindLabel } from './choice.js';
import { DISTRICTS } from '../state.js';

export function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  const otherDs = shuffle(DISTRICTS.filter(d => d.id !== w.district), ctx.rng).slice(0, 2);
  const ds = shuffle([DISTRICTS.find(d => d.id === w.district), ...otherDs], ctx.rng);
  const extra = otherDs.map(d => shuffle(ctx.words.filter(x => x.district === d.id), ctx.rng)[0]);
  const set = shuffle([w, ...extra], ctx.rng);
  return new Promise(resolve => {
    let targetOk = null;
    let left = set.length;
    const pool = h('div', { class: 'pool', dir: 'ltr' }, ...set.map(x =>
      h('button', { type: 'button', class: 'word-chip draggable', 'data-id': x.id, 'data-d': x.district, 'aria-pressed': 'false' }, en(x.label))));
    const baskets = h('div', { class: 'baskets' }, ...ds.map(d =>
      h('button', { type: 'button', class: 'basket', 'data-d': d.id, 'aria-label': `סל ${d.he}` },
        h('span', { 'aria-hidden': 'true', style: { fontSize: '1.5rem' } }, d.icon), h('span', { class: 'b-title' }, d.he))));
    const area = h('div', { class: 'stack' }, baskets, pool);
    container.append(kindLabel('לאיזה מחוז שייכת כל מילה? גררו או הקישו על מילה ואז על סל'), area);
    makeDnD({
      container: area, itemSelector: '.word-chip.draggable', targetSelector: '.basket',
      onDrop(chip, basket) {
        const ok = chip.dataset.d === basket.dataset.d;
        if (chip.dataset.id === w.id && targetOk === null) targetOk = ok;
        if (ok) {
          chip.classList.remove('draggable', 'placed-oops'); chip.classList.add('placed-ok'); chip.disabled = true;
          chip.removeAttribute('aria-pressed');
          basket.append(chip);
          ctx.tts.sfx('ok');
          if (--left === 0) {
            const d = DISTRICTS.find(x => x.id === w.district);
            setTimeout(() => resolve({ correct: targetOk !== false, mode: MODE.SORT, answerText: `${w.en} (${w.he}) ← ${d.he}`, explainHe: `${w.en} פירושה ${w.he}, ולכן היא שייכת למחוז ${d.he}.`, speak: w.en }), 400);
          }
        } else {
          chip.classList.add('placed-oops');
          setTimeout(() => chip.classList.remove('placed-oops'), 700);
        }
      },
    });
  });
}
