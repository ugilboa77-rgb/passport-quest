// מסך משוב: ירוק או כתום (לא אדום), התשובה הנכונה, הסבר בעברית וכפתור "המשך".
import { h, en, audioButton, mixed } from './dom.js';

const PRAISE = ['מצוין!', 'כל הכבוד!', 'יפה מאוד!', 'בדיוק!', 'נהדר!'];
const NEARLY = ['כמעט!', 'עוד רגע זה יושב!', 'לא נורא, לומדים מזה!'];

export function showFeedback(container, result, app) {
  return new Promise(resolve => {
    const ok = result.correct;
    const pick = arr => arr[Math.floor(Math.random() * arr.length)];
    const ans = result.answerLang === 'en' ? en(result.answerText) : h('span', {}, mixed(result.answerText));
    const panel = h('div', { class: 'feedback ' + (ok ? 'ok' : 'oops'), role: 'status', 'aria-live': 'polite' },
      h('div', { class: 'fb-title' }, ok ? `✓ ${pick(PRAISE)}` : `✗ ${pick(NEARLY)}`),
      ok ? null : h('p', {}, 'התשובה הנכונה:'),
      h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
        h('p', { style: { fontWeight: 700, flex: 1 }, dir: result.answerLang === 'en' ? 'ltr' : null }, ans),
        result.speak ? audioButton(result.speak, app.tts) : null),
      !ok && result.explainHe ? h('p', {}, '💡 ', mixed(result.explainHe)) : null,
      !ok ? h('p', { class: 'muted' }, 'פריט דומה יחזור בהמשך הסבב.') : null);
    const next = h('button', { type: 'button', class: 'btn block' }, 'המשך');
    next.addEventListener('click', () => resolve());
    const wrap = h('div', { class: 'feedback-wrap' }, panel, next);
    // מחליפים את אזור התשובות במשוב, כדי שהכול ייכנס במסך אחד
    container.querySelector('.options')?.remove();
    container.querySelectorAll('.btn:not(.ghost)').forEach(b => { if (b.textContent === 'בדיקה') b.remove(); });
    container.classList.add('has-feedback');
    container.append(wrap);
    app.tts.sfx(ok ? 'ok' : 'oops');
    next.focus({ preventScroll: true });
    wrap.scrollIntoView?.({ block: 'nearest' });
  });
}
