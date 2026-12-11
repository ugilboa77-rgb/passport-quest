// משימה 6: השלמת משפט – בחירה מתוך 4 מילים.
import { sentenceWith } from '../ui/dom.js';
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';
import { vocabExplain } from './explain.js';

const cap = (s, like) => (/^[A-Z]/.test(like) ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export async function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  container.append(kindLabel('איזו מילה משלימה את המשפט?'), sentenceWith(w.example, w.target, 'gap'));
  const opts = [w, ...w.distractors.map(id => ctx.byId[id])].map(x => ({ text: cap(x.target, w.target), lang: 'en' }));
  const r = await choose(container, { options: opts, rng: ctx.rng });
  return { ...r, mode: MODE.CLOZE, answerText: w.example, answerLang: 'en', explainHe: `${vocabExplain(w, ctx.byId, r.chosen)} התרגום: ${w.exampleHe}`, speak: w.example };
}
