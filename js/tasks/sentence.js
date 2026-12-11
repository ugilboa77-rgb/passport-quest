// משימה 7: תרגום משפט – משפט באנגלית עם מילת יעד מודגשת, בוחרים את התרגום מתוך 3.
import { sentenceWith, audioButton, h } from '../ui/dom.js';
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';

export async function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  container.append(kindLabel('מה התרגום של המשפט?'),
    h('div', { class: 'row', style: { flexWrap: 'nowrap', alignItems: 'flex-start' } }, sentenceWith(w.example, w.target), audioButton(w.example, ctx.tts, 'השמעת המשפט')));
  const opts = [w, ...w.distractors.slice(0, 2).map(id => ctx.byId[id])].map(x => ({ text: x.exampleHe }));
  const r = await choose(container, { options: opts, rng: ctx.rng, sentenceOpts: true });
  return { ...r, mode: MODE.SENTENCE, answerText: w.exampleHe, explainHe: `המילה המודגשת היא ${w.target}, ופירושה ${w.he}.`, speak: w.example };
}
