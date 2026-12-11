// עזרי DOM קטנים
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** מקטע באנגלית: תמיד עטוף ב-span lang=en dir=ltr */
export function en(text, attrs = {}) {
  return h('span', { lang: 'en', dir: 'ltr', ...attrs }, text);
}

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** משפט אנגלי שבו מחרוזת היעד מודגשת או מוחלפת בחסר */
export function sentenceWith(sentence, target, mode = 'mark') {
  const i = sentence.indexOf(target);
  const p = h('p', { class: 'sentence', lang: 'en', dir: 'ltr' });
  if (i < 0) { p.textContent = sentence; return p; }
  p.append(sentence.slice(0, i));
  if (mode === 'gap') p.append(h('span', { class: 'gap', 'aria-label': 'מילה חסרה' }, '___'));
  else p.append(h('mark', { class: 'target' }, target));
  p.append(sentence.slice(i + target.length));
  return p;
}

let toastTimer;
export function toast(msg) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

export function audioButton(text, tts, label = 'השמעה') {
  const b = h('button', { type: 'button', class: 'audio-btn', 'aria-label': `${label}: ${text}` }, '🔈');
  b.addEventListener('click', e => { e.stopPropagation(); tts.speak(text); });
  return b;
}

/** טקסט מעורב: כל רצף באנגלית נעטף ב-span lang=en dir=ltr, כדי שהסדר לא יתהפך */
// QA-28: גם " + " בין מילים לטיניות שייך לאותו רצף, כדי ש-"have/has + V3" לא יתהפך
const LATIN_RUN = /([A-Za-z][A-Za-z0-9'’\/+…\-]*(?:[ .,?!:+]+[A-Za-z0-9][A-Za-z0-9'’\/+…\-]*)*[.?!]?)/g;
export function mixed(text) {
  const frag = document.createDocumentFragment();
  String(text).split(LATIN_RUN).forEach((part, i) => {
    if (!part) return;
    frag.append(i % 2 ? en(part) : document.createTextNode(part));
  });
  return frag;
}
