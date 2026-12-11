// עזרים למשימות מגדל הזמן: צביעה (פיגומים בקומות 1–2) ותצוגת משפט עם חסר
import { h, en, mixed } from '../ui/dom.js';

export const AUX = /^(have|has|haven't|hasn't|Have|Has)$/;
export function scaffold(item) { return item.floor <= 2; }

/** משפט עם ___ : מחזיר p עם חסר. אם fill נתון, מציג אותו במקום החסר. */
export function gapSentence(prompt, { cls = '', fill = null } = {}) {
  const p = h('p', { class: 'sentence', lang: 'en', dir: 'ltr' });
  const parts = prompt.split('___');
  parts.forEach((part, i) => {
    p.append(part);
    if (i < parts.length - 1) p.append(h('span', { class: 'gap ' + cls, 'aria-label': 'מקום חסר' }, fill ?? '___'));
  });
  return p;
}
export function hintButton(item, ctx) {
  const floor = ctx.grammar.floors.find(f => f.floor === item.floor);
  const b = h('button', { type: 'button', class: 'btn ghost', style: { alignSelf: 'flex-start' } }, '💡 רמז');
  const tip = h('p', { class: 'card', hidden: true }, mixed(floor.hint));
  b.addEventListener('click', () => { tip.hidden = !tip.hidden; ctx.onHint?.(); });
  return h('div', { class: 'stack' }, b, tip);
}
export function filled(prompt, answer) {
  const parts = answer.split(' … ');
  let i = 0;
  return prompt.replace(/___/g, () => parts[i++] ?? parts[parts.length - 1]);
}
export { en };
