// משימה 4: בחירה מרובה HE→EN.
import { h } from '../ui/dom.js';
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';
import { vocabExplain } from './explain.js';

export async function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  container.append(kindLabel('איך אומרים באנגלית?'), h('div', { class: 'big-word' }, w.he));
  const opts = [w, ...w.distractors.map(id => ctx.byId[id])].map(x => ({ text: x.label, lang: 'en' }));
  const r = await choose(container, { options: opts, rng: ctx.rng });
  return { ...r, mode: MODE.HE_EN, answerText: `${w.he} = ${w.en}`, explainHe: vocabExplain(w, ctx.byId, r.chosen), speak: w.en };
}
