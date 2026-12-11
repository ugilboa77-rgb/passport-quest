// משימה 8: משפחות מילים – בוחרים את הצורה הנכונה (פועל / שם עצם / תואר) לפי המשפט.
import { h, en, sentenceWith } from '../ui/dom.js';
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';

export async function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  const q = w.familyQuiz;
  const fam = Object.values(w.family).join(' · ');
  container.append(kindLabel('משפחת מילים: איזו צורה מתאימה למשפט?'),
    h('p', { class: 'muted' }, 'המשפחה של ', en(w.en), ': ', en(fam)),
    sentenceWith(q.sentence, '___', 'gap'));
  const r = await choose(container, { options: q.options.map(t => ({ text: t, lang: 'en' })), rng: ctx.rng });
  return { ...r, mode: MODE.FAMILY, answerText: q.sentence.replace('___', q.options[0]), answerLang: 'en',
    explainHe: `במשפט הזה צריך את הצורה ${q.options[0]}. המשפחה: ${fam}.` };
}
