// עזר משותף למשימות בחירה. אף משימה לא דורשת הקלדה.
import { h, en } from '../ui/dom.js';
import { shuffle } from '../srs.js';

/**
 * options: [{ text, lang?: 'en'|'he', cls? }] – הראשונה היא הנכונה; מעורבבות בהצגה.
 * מחזיר Promise<{ correct, chosen }>
 */
export function choose(container, { options, rng = Math.random, two = false, sentenceOpts = false }) {
  return new Promise(resolve => {
    const list = shuffle(options.map((o, i) => ({ ...o, ok: i === 0 })), rng);
    const box = h('div', { class: 'options' + (two ? ' two' : ''), role: 'group', 'aria-label': 'אפשרויות תשובה' });
    const buttons = list.map(o => {
      const content = o.lang === 'en' ? en(o.text, o.cls ? { class: o.cls } : {}) : h('span', {}, o.text);
      const b = h('button', { type: 'button', class: 'opt' + (sentenceOpts ? ' sentence-opt' : ''), dir: o.lang === 'en' ? 'ltr' : null }, content);
      if (o.lang === 'en' && sentenceOpts) b.style.textAlign = 'left';
      b.addEventListener('click', () => {
        buttons.forEach(x => { x.disabled = true; });
        b.classList.add(o.ok ? 'ok' : 'oops');
        if (!o.ok) buttons[list.findIndex(x => x.ok)].classList.add('ok');
        setTimeout(() => resolve({ correct: o.ok, chosen: o.text }), o.ok ? 450 : 900);
      });
      return b;
    });
    box.append(...buttons);
    container.append(box);
    buttons[0].focus({ preventScroll: true });
  });
}

export function kindLabel(text) { return h('p', { class: 'task-kind' }, text); }
