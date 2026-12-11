// משימה 1: כרטיס לימוד – מילה, שמע, תרגום ומשפט דוגמה. הכרטיס הופך בהקשה.
import { h, en, audioButton, sentenceWith } from '../ui/dom.js';
import { MODE } from '../srs.js';

const POS = { n: 'שם עצם', v: 'פועל', adj: 'תואר', adv: 'תואר הפועל', prep: 'מילת יחס', conj: 'מילת חיבור', phrase: 'צירוף', modal: 'פועל עזר' };

export function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  return new Promise(resolve => {
    const kind = item.relearn ? 'בואו נחזור על המילה'
      : item.of ? `מילה חדשה ${item.n} מתוך ${item.of} – הקישו על הכרטיס`
      : 'מילה חדשה – הקישו על הכרטיס כדי להפוך אותו';
    container.append(h('p', { class: 'task-kind' }, kind));
    const front = h('div', { class: 'face front' },
      w.golden ? h('span', { class: 'golden' }, '⭐ מילת זהב') : null,
      h('div', { class: 'big-word' }, en(w.label)),
      h('div', { class: 'pos' }, POS[w.pos] || ''),
      audioButton(w.en, ctx.tts),
      h('p', { class: 'muted' }, 'הקישו כדי לראות תרגום'));
    const back = h('div', { class: 'face back' },
      h('div', { class: 'he' }, w.he),
      sentenceWith(w.example, w.target),
      h('p', {}, w.exampleHe),
      audioButton(w.example, ctx.tts, 'השמעת המשפט'),
      w.altMeaning ? h('p', { class: 'alt' }, `משמעות נוספת: ${w.altMeaning.he} – `, en(w.altMeaning.en)) : null);
    const inner = h('div', { class: 'flip-inner', role: 'button', tabindex: '0', 'aria-label': `כרטיס המילה ${w.en}. הקישו כדי להפוך` }, front, back);
    const flip = h('div', { class: 'flip' }, inner);
    // במנת כרטיסים: "הבא", ובכרטיס האחרון "מתחילים לתרגל"
    const label = item.of && !item.relearn ? (item.n < item.of ? 'הבא' : 'מתחילים לתרגל') : 'הבנתי, ממשיכים';
    const next = h('button', { type: 'button', class: 'btn block learn-next' }, label);
    next.hidden = true;
    const toggle = () => { flip.classList.toggle('flipped'); next.hidden = false; };
    inner.addEventListener('click', e => { if (!e.target.closest('.audio-btn')) toggle(); });
    inner.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    next.addEventListener('click', () => resolve({ correct: true, mode: MODE.LEARN, skipFeedback: true }));
    container.append(flip, next);
    ctx.tts.speak(w.en);
  });
}
