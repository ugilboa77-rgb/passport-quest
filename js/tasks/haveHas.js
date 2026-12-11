// משימה 10: have או has? (וגם haven't/hasn't ו-Have/Has בשאלה)
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';
import { gapSentence, scaffold, hintButton, filled } from './grammarUtil.js';

export async function render(container, item, ctx) {
  container.append(kindLabel('מה מתאים: have או has?'), gapSentence(item.prompt, { cls: scaffold(item) ? 'c-aux' : '' }), hintButton(item, ctx));
  const r = await choose(container, { options: item.options.map(t => ({ text: t, lang: 'en', cls: scaffold(item) ? 'c-aux' : '' })), rng: ctx.rng, two: true });
  return { ...r, mode: 10, answerText: filled(item.prompt, item.options[0]), answerLang: 'en', explainHe: item.explainHe };
}
