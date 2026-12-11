// משימה 3: בחירה מרובה EN→HE. המסיחים מאותו מחוז.
import { h, en, audioButton } from '../ui/dom.js';
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';
import { vocabExplain } from './explain.js';

export async function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  container.append(kindLabel('מה התרגום?'),
    h('div', { class: 'row', style: { justifyContent: 'center' } }, h('div', { class: 'big-word' }, en(w.label)), audioButton(w.en, ctx.tts)));
  const opts = [w, ...w.distractors.map(id => ctx.byId[id])].map(x => ({ text: x.he }));
  const r = await choose(container, { options: opts, rng: ctx.rng });
  return { ...r, mode: MODE.EN_HE, answerText: `${w.en} = ${w.he}`, explainHe: vocabExplain(w, ctx.byId, r.chosen), speak: w.en };
}
