// מפת Wordland, מסך מחוז, מגדל הזמן ומסך קומה
import { h, en, mixed } from './dom.js';
import * as S from '../state.js';
import { wordStatus } from '../srs.js';

export function mapScreen(app) {
  const st = app.state;
  const mastered = S.masteredCount(st, app.words);
  const notVisited = S.DISTRICTS.filter(d => !st.stamps[d.id]);
  const complete = S.isGameComplete(st, app.words);
  app.setTitle(en('Wordland'));

  const status = [
    `You have mastered ${mastered} of 96 words.`,
    S.stampCount(st) ? `You have collected ${S.stampCount(st)} stamp${S.stampCount(st) > 1 ? 's' : ''}.` : "You haven't collected any stamps yet.",
    notVisited.length && notVisited.length < 5 ? `You haven't visited ${notVisited[0].en} yet.` : null,
  ].filter(Boolean);

  const tower = h('button', { type: 'button', class: 'tile tower', onclick: () => app.go('#/tower') },
    h('span', { class: 'ico', 'aria-hidden': 'true' }, '🕰️'),
    h('span', { class: 'stack', style: { gap: '0', alignItems: 'flex-start' } },
      h('span', { class: 'name' }, en('Time Tower'), ' – מגדל הזמן'),
      h('span', { class: 'sub' }, `${[1, 2, 3, 4, 5].filter(f => S.isFloorDone(st, f)).length} מתוך 5 קומות הושלמו · ${S.floorsOpen(st)} פתוחות`)));

  const tiles = S.DISTRICTS.map(d => {
    const unlocked = S.isDistrictUnlocked(st, app.words, d.id);
    const ds = S.districtStats(st, app.words, d.id);
    const pct = Math.round((ds.mastered / ds.total) * 100);
    return h('button', {
      type: 'button', class: 'tile' + (unlocked ? '' : ' locked'),
      'aria-label': `${d.he}${unlocked ? `, ${ds.mastered} מתוך ${ds.total} מילים בשליטה` : ', נעול'}${st.stamps[d.id] ? ', יש חותמת' : ''}`,
      onclick: () => (unlocked ? app.go(`#/district/${d.id}`) : app.toast('המחוז ייפתח כשחצי ממילות המחוז הקודם יהיו בשליטה')),
    },
      st.stamps[d.id] ? h('span', { class: 'stamp-badge', 'aria-hidden': 'true' }, '✅') : null,
      h('span', { class: 'ring', style: { '--p': unlocked ? pct : 0, '--c': d.color }, 'aria-hidden': 'true' }, h('span', {}, unlocked ? d.icon : '🔒')),
      h('span', { class: 'name' }, en(d.en)),
      h('span', { class: 'sub' }, unlocked ? `${d.he} · ${ds.mastered}/${ds.total}` : `${d.he} · נעול`));
  });

  app.mount(h('div', { class: 'screen' },
    h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
      h('span', { style: { fontSize: '2.2rem' }, 'aria-hidden': 'true' }, st.avatar),
      h('div', { class: 'stack', style: { gap: '0' } },
        h('b', {}, `שלום, ${st.name}!`),
        ...status.map(s => h('span', { class: 'status-line', lang: 'en', dir: 'ltr', style: { textAlign: 'right' } }, s)))),
    complete ? h('button', { type: 'button', class: 'btn block', onclick: () => app.go(st.journal.length >= 5 ? '#/certificate' : '#/journal') }, st.journal.length >= 5 ? '🏅 תעודת המסע שלי' : '📔 יומן המסע נפתח!') : null,
    h('div', { class: 'map' }, tower, ...tiles),
    h('nav', { class: 'nav-row', 'aria-label': 'ניווט' },
      h('button', { type: 'button', class: 'btn secondary', onclick: () => app.go('#/passport') }, h('span', { 'aria-hidden': 'true' }, '🛂'), h('span', {}, 'הדרכון')),
      h('button', { type: 'button', class: 'btn secondary', onclick: () => app.go('#/words') }, h('span', { 'aria-hidden': 'true' }, '📚'), h('span', {}, 'המילים שלי')),
      h('button', { type: 'button', class: 'btn secondary', onclick: () => app.go('#/settings') }, h('span', { 'aria-hidden': 'true' }, '⚙️'), h('span', {}, 'הגדרות')))));
}

export function districtScreen(app, id) {
  const d = S.DISTRICTS.find(x => x.id === id);
  if (!d || !S.isDistrictUnlocked(app.state, app.words, id)) return app.go('#/map');
  const st = app.state;
  const ws = S.districtWords(app.words, id);
  const counts = { new: 0, learning: 0, mastered: 0 };
  ws.forEach(w => counts[wordStatus(st.words[w.id])]++);
  app.setTitle(d.he);

  const bossOk = S.bossAvailable(st, app.words, id);
  let bossNote;
  if (st.stamps[id]) bossNote = '✅ כבר קיבלתם את החותמת של המחוז.';
  else if (!S.isFloorDone(st, 1)) bossNote = '🔒 כדי לפתוח את הבוס צריך להשלים את קומה 1 במגדל הזמן.';
  else if (!bossOk) bossNote = `🔒 הבוס ייפתח כש-${Math.ceil(ws.length * S.BOSS_SHARE)} מילים יהיו בשליטה.`;
  else bossNote = '👑 הבוס מחכה לכם!';

  app.mount(h('div', { class: 'screen' },
    h('div', { class: 'row', style: { flexWrap: 'nowrap' } },
      h('span', { style: { fontSize: '2.4rem' }, 'aria-hidden': 'true' }, d.icon),
      h('div', {}, h('h2', {}, en(d.en)), h('p', { class: 'muted' }, `${d.he} · ${ws.length} מילים`))),
    h('div', { class: 'stages' },
      h('div', { class: 'stage' }, h('b', {}, counts.new), 'למד (חדשות)'),
      h('div', { class: 'stage' }, h('b', {}, counts.learning), 'תרגל'),
      h('div', { class: 'stage' }, h('b', {}, counts.mastered), 'שלוט ⭐')),
    h('button', { type: 'button', class: 'btn block', onclick: () => app.go(`#/play/${id}`) }, '▶ סבב תרגול (8 פריטים)'),
    h('div', { class: 'card stack' },
      h('p', {}, bossNote),
      h('button', { type: 'button', class: 'btn secondary block', disabled: !bossOk, onclick: () => app.go(`#/boss/${id}`) }, '👑 משימת בוס')),
    h('h3', {}, 'המילים במחוז'),
    h('div', { class: 'chips', dir: 'ltr' }, ...ws.map(w => {
      const s = wordStatus(st.words[w.id]);
      return h('span', { class: 'chip ' + s, lang: 'en', title: w.he }, s === 'mastered' ? '⭐ ' : s === 'learning' ? '◐ ' : '○ ', w.label);
    })),
    h('p', { class: 'muted' }, '○ חדשה · ◐ בתרגול · ⭐ בשליטה')));
}

export function towerScreen(app) {
  const st = app.state;
  app.setTitle(en('Time Tower'));
  const floors = [...app.grammar.floors].reverse().map(f => {
    const open = S.isFloorOpen(st, f.floor);
    const done = S.isFloorDone(st, f.floor);
    const n = st.floors[f.floor].correct.length;
    return h('button', {
      type: 'button', class: 'btn block floor-btn' + (open ? '' : ' locked'),
      onclick: () => (open ? app.go(`#/floor/${f.floor}`) : app.toast(`הקומה תיפתח אחרי ${f.floor - 1} חותמות`)),
      'aria-label': `קומה ${f.floor}: ${f.titleHe}. ${done ? 'הושלמה' : open ? `${Math.min(n, S.FLOOR_GOAL)} מתוך ${S.FLOOR_GOAL}` : 'נעולה'}`,
    },
      h('span', { class: 'f-num' }, f.floor),
      h('span', { class: 'stack', style: { gap: '0', flex: 1 } }, h('b', {}, mixed(f.titleHe)),
        h('span', { class: 'muted' }, done ? '✓ הושלמה' : open ? `${Math.min(n, S.FLOOR_GOAL)} / ${S.FLOOR_GOAL}` : `🔒 נפתחת אחרי ${f.floor - 1} חותמות`)));
  });
  app.mount(h('div', { class: 'screen' },
    h('p', {}, 'כל חותמת בדרכון פותחת קומה נוספת. כל המשפטים בנויים ממילות הרשימה.'),
    h('p', { class: 'muted' }, 'קוד הצבעים: ', h('span', { class: 'c-aux', lang: 'en' }, 'have/has'), ' · ', h('span', { class: 'c-v3', lang: 'en' }, 'V3'), ' · ', h('span', { class: 'c-time', lang: 'en' }, 'since / for')),
    ...floors));
}

export function floorScreen(app, n) {
  const f = app.grammar.floors.find(x => x.floor === n);
  if (!f || !S.isFloorOpen(app.state, n)) return app.go('#/tower');
  const fs = app.state.floors[n];
  const pct = fs.answered ? Math.round((fs.right / fs.answered) * 100) : 0;
  app.setTitle(`קומה ${n}`);
  app.mount(h('div', { class: 'screen' },
    h('h2', {}, mixed(f.titleHe)),
    h('p', { class: 'muted' }, mixed(f.hint)),
    h('div', { class: 'stages', style: { gridTemplateColumns: '1fr 1fr' } },
      h('div', { class: 'stage' }, h('b', {}, `${Math.min(fs.correct.length, S.FLOOR_GOAL)}/${S.FLOOR_GOAL}`), 'פריטים שונים נכונים'),
      h('div', { class: 'stage' }, h('b', {}, fs.answered ? `${pct}%` : '–'), 'אחוז הצלחה')),
    S.isFloorDone(app.state, n) ? h('p', { class: 'card' }, '✓ הקומה הושלמה! אפשר להמשיך לתרגל.') : null,
    h('button', { type: 'button', class: 'btn block' + (fs.lesson ? ' secondary' : ''), onclick: () => app.go(`#/lesson/${n}`) }, fs.lesson ? '📖 חזרה על המיני-שיעור' : '📖 מיני-שיעור (חובה לפני התרגול)'),
    h('button', { type: 'button', class: 'btn block', disabled: !fs.lesson, onclick: () => app.go(`#/grammar/${n}`) }, '▶ תרגול (8 פריטים)')));
}
