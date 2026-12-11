// משימה 2: התאמת זוגות – 6 מילים מול 6 תרגומים, בגרירה או בהקשה (מילה ואז תרגום).
import { h, en } from '../ui/dom.js';
import { MODE, shuffle } from '../srs.js';
import { makeDnD } from '../ui/drag.js';
import { kindLabel } from './choice.js';
import { vocabExplain } from './explain.js';

export function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  const others = shuffle(ctx.words.filter(x => x.district === w.district && x.id !== w.id), ctx.rng).slice(0, 5);
  const set = [w, ...others];
  return new Promise(resolve => {
    let targetMistake = false;
    let left = set.length;
    const enCol = h('div', { class: 'col', dir: 'ltr' }, ...shuffle(set, ctx.rng).map(x =>
      h('button', { type: 'button', class: 'pair-item draggable', 'data-id': x.id, 'aria-pressed': 'false' }, en(x.label))));
    const heCol = h('div', { class: 'col' }, ...shuffle(set, ctx.rng).map(x =>
      h('button', { type: 'button', class: 'pair-item drop', 'data-id': x.id }, x.he)));
    const grid = h('div', { class: 'pairs' }, heCol, enCol);
    container.append(kindLabel('התאימו כל מילה לתרגום שלה: גררו, או הקישו על מילה ואז על התרגום'), grid);
    makeDnD({
      container: grid, itemSelector: '.pair-item.draggable:not(.matched)', targetSelector: '.pair-item.drop:not(.matched)',
      onDrop(a, b) {
        if (a.dataset.id === b.dataset.id) {
          a.classList.add('matched'); b.classList.add('matched'); a.disabled = b.disabled = true;
          ctx.tts.sfx('ok');
          if (--left === 0) setTimeout(() => resolve({ correct: !targetMistake, mode: MODE.PAIRS, answerText: `${w.en} = ${w.he}`, explainHe: vocabExplain(w, ctx.byId), speak: w.en }), 350);
        } else {
          if (a.dataset.id === w.id || b.dataset.id === w.id) targetMistake = true;
          for (const el of [a, b]) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
          setTimeout(() => { a.classList.remove('shake'); b.classList.remove('shake'); }, 600);
        }
      },
    });
  });
}
