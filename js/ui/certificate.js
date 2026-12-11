// תעודת מסע – מסך לצילום (או הדפסה ל-PDF) והגשה למורה ב-Google Classroom
import { h, en, mixed } from './dom.js';
import * as S from '../state.js';

export function certificateScreen(app) {
  const st = app.state;
  const complete = S.isGameComplete(st, app.words);
  const mastered = S.masteredCount(st, app.words);
  const hard = S.hardestWords(st, app.words);
  const err = S.commonGrammarError(st);
  const mins = Math.round(st.stats.playMs / 60000);
  const date = new Date(st.finishedAt || Date.now()).toLocaleDateString('he-IL');
  app.setTitle('תעודת מסע');
  const print = h('button', { type: 'button', class: 'btn secondary block no-print' }, '🖨️ הדפסה / שמירה כ-PDF');
  print.addEventListener('click', () => window.print());
  app.mount(h('div', { class: 'screen' },
    h('div', { class: 'cert', id: 'certificate' },
      h('h2', {}, complete ? '🏅 תעודת סיום מסע' : '🧭 תעודת מסע – תמונת מצב'),
      h('p', { class: 'center' }, h('span', { style: { fontSize: '2rem' }, 'aria-hidden': 'true' }, st.avatar), ' ', h('b', { style: { fontSize: '1.25rem' } }, st.name), ` · ${date}`),
      h('p', { class: 'center', lang: 'en', dir: 'ltr' }, complete ? 'You have completed Passport Quest!' : `You have mastered ${mastered} of 96 words.`),
      h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'מחוז'), h('th', {}, 'בשליטה'), h('th', {}, 'חותמת'))),
        h('tbody', {}, ...S.DISTRICTS.map(d => {
          const ds = S.districtStats(st, app.words, d.id);
          return h('tr', {}, h('td', {}, `${d.icon} ${d.he}`), h('td', {}, `${ds.mastered}/${ds.total}`), h('td', {}, st.stamps[d.id] ? '✓' : '–'));
        }), h('tr', {}, h('td', {}, h('b', {}, 'סה״כ')), h('td', {}, h('b', {}, `${mastered}/96`)), h('td', {}, `${S.stampCount(st)}/5`)))),
      h('table', {},
        h('thead', {}, h('tr', {}, h('th', {}, 'קומה במגדל הזמן'), h('th', {}, 'הושלמה'), h('th', {}, 'הצלחה'))),
        h('tbody', {}, ...app.grammar.floors.map(f => {
          const fs = st.floors[f.floor];
          return h('tr', {}, h('td', {}, mixed(`${f.floor}. ${f.titleHe}`)), h('td', {}, S.isFloorDone(st, f.floor) ? '✓' : '–'), h('td', {}, fs.answered ? `${Math.round((fs.right / fs.answered) * 100)}%` : '–'));
        }))),
      h('p', {}, h('b', {}, 'המילים הקשות ביותר: '), hard.length ? en(hard.map(w => w.en).join(', ')) : 'אין עדיין'),
      h('p', {}, h('b', {}, 'טעות הדקדוק הנפוצה: '), err ? mixed(err) : 'אין'),
      st.journal.length ? h('div', {}, h('b', {}, 'יומן המסע:'), h('ol', { class: 'ltr-list', lang: 'en', dir: 'ltr' }, ...st.journal.map(s => h('li', {}, s)))) : null,
      h('p', { class: 'muted' }, `זמן משחק: ${mins} דקות · ${st.stats.sessions} מפגשים · ${st.stats.days} ימים`)),
    h('p', { class: 'no-print' }, '📸 צלמו את המסך (או שמרו כ-PDF) והגישו ב-Google Classroom.'),
    print));
}
