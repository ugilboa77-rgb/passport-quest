// משימה 11: מכונת V3 – פועל V1 נכנס, בוחרים את V3 הנכון מתוך 3. בלי הקלדה.
import { h, en } from '../ui/dom.js';
import { choose, kindLabel } from './choice.js';
import { gapSentence, scaffold, hintButton, filled } from './grammarUtil.js';

export async function render(container, item, ctx) {
  const c = scaffold(item) ? 'c-v3' : '';
  container.append(kindLabel('מכונת V3: בחרו את הצורה השלישית'),
    h('div', { class: 'big-word' }, en(item.prompt), ' ⟵ ', h('span', { class: 'gap ' + c }, 'V3')),
    gapSentence(item.sentence, { cls: c }), hintButton(item, ctx));
  const r = await choose(container, { options: item.options.map(t => ({ text: t, lang: 'en', cls: c })), rng: ctx.rng });
  return { ...r, mode: 11, answerText: filled(item.sentence, item.options[0]), answerLang: 'en', explainHe: item.explainHe };
}
