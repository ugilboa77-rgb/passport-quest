// משימה 14: בלש הזמנים – Past Simple או Present Perfect? גרסה מתקדמת: מציאת המשפט השגוי מתוך 3.
import { h } from '../ui/dom.js';
import { choose, kindLabel } from './choice.js';
import { gapSentence, hintButton, filled } from './grammarUtil.js';

export async function render(container, item, ctx) {
  if (item.variant === 'findWrong') {
    container.append(kindLabel('בלש הזמנים 🔍'), h('p', { class: 'prompt' }, 'איזה משפט שגוי?'), hintButton(item, ctx));
    const r = await choose(container, { options: item.options.map(t => ({ text: t, lang: 'en' })), rng: ctx.rng, sentenceOpts: true });
    return { ...r, mode: 14, answerText: `המשפט השגוי: ${item.options[0]}`, explainHe: item.explainHe };
  }
  container.append(kindLabel('בלש הזמנים 🔍: Past Simple או Present Perfect?'), gapSentence(item.prompt), hintButton(item, ctx));
  const r = await choose(container, { options: item.options.map(t => ({ text: t, lang: 'en' })), rng: ctx.rng, two: true });
  return { ...r, mode: 14, answerText: filled(item.prompt, item.options[0]), answerLang: 'en', explainHe: item.explainHe };
}
