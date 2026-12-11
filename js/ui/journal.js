// יומן המסע: 5 משפטי "Things I have done" שנבנים מאריחים – נושא, have/has, V3 + המשך, וסיום. בלי הקלדה.
import { h, en, toast } from './dom.js';
import * as S from '../state.js';

export function journalScreen(app) {
  if (!S.isGameComplete(app.state, app.words)) { toast('היומן ייפתח בסוף המסע'); return app.go('#/map'); }
  const J = app.grammar.journal;
  const sentences = app.state.journal.slice(0, 5);
  let idx = Math.min(sentences.length, 4);
  if (sentences.length >= 5) idx = 0;
  const render = () => {
    app.setTitle(`יומן המסע · ${idx + 1}/5`);
    const pick = { subj: null, aux: null, pred: null, end: '' };
    // {poss} = my / our / his / her לפי הנושא, כדי שלא ייווצר "We have done my best"
    const poss = t => t.replace(/\{poss\}/g, (J.possessive || {})[pick.subj] || 'my');
    const predText = p => `${p[0]} ${poss(p[1])}`;
    const preds = J.sentences[idx].predicates;
    const strip = h('p', { class: 'build', 'aria-live': 'polite', lang: 'en', dir: 'ltr', style: { fontSize: '1.125rem' } });
    const save = h('button', { type: 'button', class: 'btn block', disabled: true }, idx < 4 ? 'שמירה וממשיכים' : 'שמירה – סיימתי!');
    const auxNote = h('p', { class: 'muted', 'aria-live': 'polite' });
    const update = () => {
      strip.replaceChildren();
      const parts = [pick.subj, pick.aux && h('span', { class: 'c-aux' }, pick.aux), pick.pred && h('span', { class: 'c-v3' }, pick.pred[0]), pick.pred && poss(pick.pred[1]), pick.end].filter(Boolean);
      predBtns.forEach((b, i) => { b.textContent = predText(preds[i]); });
      parts.forEach((p, i) => { if (i) strip.append(' '); strip.append(p); });
      if (parts.length) strip.append('.');
      const needHas = pick.subj && !['I', 'We', 'You', 'They'].includes(pick.subj);
      const auxOk = pick.aux && pick.subj && (needHas ? pick.aux === 'has' : pick.aux === 'have');
      auxNote.textContent = pick.aux && pick.subj && !auxOk ? `כמעט! עם ${pick.subj} משתמשים ב-${needHas ? 'has' : 'have'}.` : '';
      save.disabled = !(pick.subj && auxOk && pick.pred);
    };
    const group = (label, opts, key, fmt = o => o) => h('div', { class: 'stack' }, h('p', { class: 'task-kind' }, label),
      h('div', { class: 'options two', dir: 'ltr', role: 'radiogroup', 'aria-label': label }, ...opts.map(o => {
        const b = h('button', { type: 'button', class: 'opt', role: 'radio', 'aria-checked': 'false', lang: 'en' }, fmt(o) || '—');
        b.addEventListener('click', () => {
          pick[key] = o;
          b.parentElement.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-checked', String(x === b)));
          b.parentElement.querySelectorAll('.opt').forEach(x => x.classList.toggle('ok', x === b));
          update();
        });
        return b;
      })));
    save.addEventListener('click', () => {
      sentences[idx] = strip.textContent.replace(/\s+\./, '.');
      app.state.journal = sentences.slice();
      app.save();
      if (idx < 4 && sentences.filter(Boolean).length < 5) { idx++; render(); }
      else { app.state.finishedAt = app.state.finishedAt || Date.now(); app.save(); app.tts.sfx('stamp'); app.go('#/certificate'); }
    });
    const predGroup = group('מה עשיתם? (V3 + מילה מהרשימה)', preds, 'pred', predText);
    const predBtns = [...predGroup.querySelectorAll('.opt')];
    app.mount(h('div', { class: 'screen' },
      h('p', {}, h('b', {}, en('Things I have done')), ' – בנו משפט על המסע שלכם:'),
      strip,
      group('מי?', J.subjects, 'subj'),
      group('have או has?', ['have', 'has'], 'aux'),
      auxNote,
      predGroup,
      group('סיום (רשות)', J.endings, 'end'),
      save));
    update();
  };
  render();
}
