// משימה 12: בניית משפט מאריחים – גוררים או מקישים על אריחים לפי הסדר (משמאל לימין).
import { h, en } from '../ui/dom.js';
import { shuffle } from '../srs.js';
import { makeDnD } from '../ui/drag.js';
import { kindLabel } from './choice.js';
import { scaffold, hintButton } from './grammarUtil.js';

export function render(container, item, ctx) {
  return new Promise(resolve => {
    const colorOf = i => (!scaffold(item) ? '' : i === item.hl?.aux ? ' c-aux' : i === item.hl?.v3 ? ' c-v3' : '');
    let order = shuffle(item.tiles.map((t, i) => ({ t, i })), ctx.rng);
    if (order.every((o, k) => o.i === k) && order.length > 1) order = [...order.slice(1), order[0]];
    const build = h('div', { class: 'build', 'aria-label': 'המשפט שלכם', role: 'list' });
    const pool = h('div', { class: 'tiles', 'aria-label': 'אריחים' });
    const mk = o => h('button', { type: 'button', class: 'tile-w draggable' + colorOf(o.i), 'data-i': o.i, 'aria-pressed': 'false', lang: 'en', dir: 'ltr' }, o.t);
    pool.append(...order.map(mk));
    const check = h('button', { type: 'button', class: 'btn block', disabled: true }, 'בדיקה');
    const area = h('div', { class: 'stack' }, build, pool);
    container.append(kindLabel('סדרו את האריחים למשפט באנגלית:'), h('p', { class: 'prompt' }, item.promptHe), hintButton(item, ctx), area,
      h('div', { style: { marginTop: 'auto' } }, check));
    const refresh = () => { check.disabled = pool.children.length > 0; };
    // הקשה על אריח במאגר מוסיפה אותו לסוף המשפט; הקשה על אריח במשפט מחזירה אותו
    area.addEventListener('click', e => {
      if (dnd.recentDrag()) { e.stopPropagation(); return; }
      const t = e.target.closest('.tile-w');
      if (!t || t.disabled) return;
      e.stopPropagation();
      (t.parentElement === pool ? build : pool).append(t);
      t.setAttribute('aria-pressed', 'false');
      refresh();
    }, true);
    const dnd = makeDnD({
      container: area, itemSelector: '.tile-w', targetSelector: '.build, .tiles, .build .tile-w',
      onDrop(tile, target) {
        if (target.classList.contains('tile-w') && target !== tile) target.before(tile);
        else if (target === build || target === pool) target.append(tile);
        refresh();
      },
    });
    check.addEventListener('click', () => {
      const got = [...build.children].map(b => item.tiles[+b.dataset.i]);
      const ok = got.join(' ') === item.tiles.join(' ');
      [...build.children].forEach(b => { b.disabled = true; b.classList.add(ok ? 'placed-ok' : 'placed-oops'); });
      check.disabled = true;
      setTimeout(() => resolve({ correct: ok, mode: 12, chosen: got.join(' '), answerText: item.tiles.join(' '), answerLang: 'en', explainHe: item.explainHe, speak: item.tiles.join(' ') }), 500);
    });
  });
}
