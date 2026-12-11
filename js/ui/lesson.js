// מריץ סבבים (מילים, דקדוק, בוס), מיני-שיעורים במגדל, ומסך רפלקציה בסוף מפגש.
import { h, en, toast, mixed } from './dom.js';
import { TASKS } from '../tasks/index.js';
import { showFeedback } from './feedback.js';
import { Round, MODE, buildRound, isMastered, shuffle } from '../srs.js';
import * as S from '../state.js';

const BOSS = {
  money: { en: "Help the Cohen family plan their trip budget", he: 'עזרו למשפחת כהן לתכנן את תקציב הטיול' },
  travel: { en: "Help Maya write a postcard from her trip", he: 'עזרו למאיה לכתוב גלויה מהטיול' },
  pets: { en: "Help Dana write the shelter's weekly report", he: 'עזרו לדנה לכתוב את הדו״ח השבועי של המקלט' },
  people: { en: 'Help Tom write a profile for the school paper', he: 'עזרו לתום לכתוב כתבת היכרות לעיתון בית הספר' },
  bridge: { en: 'Help Noa finish her travel blog', he: 'עזרו לנועה לסיים את בלוג המסע שלה' },
};

function playScreen(app) {
  const bar = h('i');
  const count = h('span', { class: 'progress-count', 'aria-live': 'polite' });
  const quit = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'יציאה מהסבב', style: { color: 'var(--ink)' } }, '✕');
  const task = h('section', { class: 'task', 'aria-live': 'polite' });
  const root = h('div', { class: 'play' }, h('div', { class: 'progress' }, quit, h('div', { class: 'progress-bar', role: 'progressbar', 'aria-label': 'התקדמות בסבב' }, bar), count), task);
  app.mount(root);
  return {
    task, quit,
    setProgress(done, total) {
      bar.style.width = `${Math.round((done / Math.max(1, total)) * 100)}%`;
      count.textContent = `${Math.min(done + 1, total)} מתוך ${total}`;
      bar.parentElement.setAttribute('aria-valuenow', String(done));
      bar.parentElement.setAttribute('aria-valuemax', String(total));
    },
  };
}

/** מריץ סבב. מחזיר את התוצאות, או null אם יצאו באמצע. */
export async function runRound(app, items, { boss = false, grammarFloor = null } = {}) {
  const round = new Round(items, { boss }); // בבוס אין החזרות; פריטים שגויים חוזרים לתרגול הרגיל
  const ui = playScreen(app);
  const t0 = Date.now();
  let quit = false;
  ui.quit.addEventListener('click', () => { quit = true; app.back(); });
  const shownHelp = new Set();
  const session = { newWords: new Set(), practiced: new Set(), grammar: 0 };

  const showCard = async (item, w) => {
    ui.task.replaceChildren();
    ui.task.classList.remove('has-feedback');
    app.current = { item: { ...item, mode: MODE.LEARN }, word: w };
    await TASKS[MODE.LEARN].render(ui.task, item, app.ctx());
    if (quit) return;
    S.markLearned(app.state, w.id);
    app.save(); // QA-21: רענון מיד אחרי כרטיס לימוד לא מאבד אותו
  };

  while (!round.finished && !quit) {
    const item = round.next();
    const p = round.progress;
    ui.setProgress(p.done, p.total);
    ui.task.replaceChildren();
    ui.task.classList.remove('has-feedback');
    // כרטיסי המנה החדשה: ברצף, לפני התרגול
    if (item.card) {
      const w = app.byId[item.wordId];
      await showCard(item, w);
      if (quit) break;
      session.newWords.add(w.id);
      round.answer();
      continue;
    }
    let result;
    if (item.grammar) {
      const g = app.gById[item.id];
      // טעות שחוזרת פעמיים מפעילה מיני-הסבר מחדש
      const floorWrong = round.results.filter(r => r.grammar && !r.correct && app.gById[r.id].floor === g.floor).length;
      if (floorWrong >= 2 && !shownHelp.has(g.floor)) {
        shownHelp.add(g.floor);
        await miniExplain(app, ui.task, g.floor);
        if (quit) break;
        ui.task.replaceChildren();
      }
      app.current = { grammar: g };
      result = await TASKS[g.type].render(ui.task, g, app.ctx());
      if (quit) break;
      S.recordGrammarAnswer(app.state, g, result.correct);
      session.grammar++;
    } else {
      const w = app.byId[item.wordId];
      if (!app.state.words[w.id]?.seen) S.markLearned(app.state, w.id);
      let mode = item.mode;
      if (mode === MODE.LISTEN && !app.tts.available()) mode = MODE.EN_HE;
      if (mode === MODE.FAMILY && !w.familyQuiz) mode = MODE.CLOZE;
      const before = isMastered(app.state.words[w.id]);
      app.current = { item: { ...item, mode }, word: w };
      result = await TASKS[mode].render(ui.task, { ...item, mode }, app.ctx());
      if (quit) break;
      // מילה שהכרטיס שלה הוצג בסבב הזה לא עוברת את תא 2 (שליטה רק בסבב מאוחר יותר)
      const r = S.recordWordAnswer(app.state, w.id, mode, result.correct, Date.now(), { maxBox: round.maxBoxFor(w.id) });
      session.practiced.add(w.id);
      if (!before && r.mastered) toast(`⭐ ${w.en} בשליטה!`);
    }
    app.save();
    if (!result.skipFeedback) await showFeedback(ui.task, result, app);
    if (quit) break;
    const out = round.answer(result.correct);
    // טעות במילה: מציגים שוב את הכרטיס, והמילה חוזרת לתור בעוד 3–5 פריטים
    if (out.relearn) {
      await showCard({ wordId: out.wordId, relearn: true }, app.byId[out.wordId]);
      if (quit) break;
    }
    // פריט דקדוק דומה: אותה קומה ואותו סוג, פריט אחר
    if (item.grammar && !result.correct) {
      const retry = round.queue.find(q => q.retry && q.id === item.id);
      if (retry) {
        const g = app.gById[item.id];
        const used = new Set([...round.queue.map(q => q.id), ...round.results.map(r => r.id)]);
        const alt = app.grammar.items.find(x => x.floor === g.floor && x.type === g.type && !used.has(x.id))
          || app.grammar.items.find(x => x.floor === g.floor && !used.has(x.id));
        if (alt) retry.id = alt.id;
      }
    }
  }
  app.state.stats.playMs += Date.now() - t0;
  app.save();
  if (quit) return null;
  return { results: round.results, session, grammarFloor };
}

async function miniExplain(app, container, floor) {
  const slides = app.grammar.lessons[floor];
  const f = app.grammar.floors.find(x => x.floor === floor);
  return new Promise(resolve => {
    const b = h('button', { type: 'button', class: 'btn block' }, 'הבנתי, ממשיכים');
    b.addEventListener('click', resolve);
    container.append(h('div', { class: 'card stack' },
      h('h3', {}, '🧭 בואו נזכר בכלל'),
      h('p', {}, mixed(f.hint)),
      ...slides.slice(0, 2).map(s => h('p', {}, h('b', {}, mixed(s.titleHe + ': ')), mixed(s.textHe))),
      ...slides[1].examples.map(x => h('p', { class: 'sentence', lang: 'en', dir: 'ltr' }, x))), h('div', { style: { marginTop: 'auto' } }, b));
    b.focus();
  });
}

// ---------- סבב מילים ----------
export async function wordRound(app, { district = null, onlyWeak = false } = {}) {
  const pool = district ? S.districtWords(app.words, district) : app.words.filter(w => app.state.words[w.id]?.seen);
  const items = buildRound(pool, app.state.words, { audio: app.tts.available(), onlyWeak });
  if (!items.length) { toast('אין כרגע מילים לתרגול כאן'); app.back(); return; }
  const res = await runRound(app, items);
  if (res) reflection(app, res, district ? `#/district/${district}` : '#/words');
}

// ---------- סבב דקדוק ----------
export async function grammarRound(app, floor) {
  const items = S.buildGrammarRound(app.grammar, app.state, floor);
  const res = await runRound(app, items, { grammarFloor: floor });
  if (res) {
    if (S.isFloorDone(app.state, floor)) toast(`🕰️ קומה ${floor} הושלמה!`);
    reflection(app, res, `#/floor/${floor}`);
  }
}

// ---------- בוס ----------
export function bossIntro(app, d) {
  const dist = S.DISTRICTS.find(x => x.id === d);
  const sc = BOSS[d];
  app.setTitle(`משימת בוס – ${dist.he}`);
  const start = h('button', { type: 'button', class: 'btn block' }, '👑 מתחילים');
  start.addEventListener('click', () => bossRun(app, d));
  app.mount(h('div', { class: 'screen fill' },
    h('div', { class: 'card stack center' },
      h('div', { style: { fontSize: '3rem' } }, dist.icon),
      h('h2', {}, en(sc.en)),
      h('p', {}, sc.he),
      h('p', { class: 'muted' }, '8 פריטים מעורבים: מילים מהמחוז ו-Present Perfect. כדי לקבל חותמת צריך 80% הצלחה. אין עונש: אם לא הצלחתם, רק הפריטים השגויים חוזרים לתרגול.')),
    h('div', { class: 'spacer' }), start));
  start.focus();
}
async function bossRun(app, d) {
  const items = S.buildBoss(app.words, app.grammar, app.state, d);
  const res = await runRound(app, items, { boss: true });
  if (!res) return;
  const out = S.finishBoss(app.state, d, res.results);
  app.save();
  const dist = S.DISTRICTS.find(x => x.id === d);
  const next = h('button', { type: 'button', class: 'btn block' }, out.passed ? 'לדרכון שלי' : 'חזרה למחוז');
  next.addEventListener('click', () => app.go(out.passed ? '#/passport' : `#/district/${d}`));
  app.setTitle('תוצאות הבוס');
  if (out.passed) app.tts.sfx('stamp');
  app.mount(h('div', { class: 'screen fill center' },
    h('h2', {}, out.passed ? '🎉 קיבלתם חותמת!' : 'כמעט! עוד קצת תרגול'),
    h('p', {}, `${out.right} מתוך ${out.total} נכונות.`),
    out.passed
      ? h('div', { class: 'stamps', style: { gridTemplateColumns: '1fr', maxWidth: '180px', margin: '0 auto' } },
        h('div', { class: 'stamp got new', style: { '--c': dist.color } }, h('span', { class: 's-ico' }, dist.icon), h('span', {}, dist.stamp)))
      : h('p', {}, 'הפריטים שטעיתם בהם חזרו לתרגול. נסו שוב אחרי סבב או שניים.'),
    out.passed && S.floorsOpen(app.state) <= 5 ? h('p', {}, `🕰️ נפתחה קומה ${S.floorsOpen(app.state)} במגדל הזמן!`) : null,
    h('p', { lang: 'en', dir: 'ltr' }, `You have collected ${S.stampCount(app.state)} of 5 stamps.`),
    h('div', { class: 'spacer' }), next));
  next.focus();
}

// ---------- רפלקציה ----------
function reflection(app, res, backTo) {
  const learned = res.session.newWords.size;
  const practiced = res.session.practiced.size;
  const right = res.results.filter(r => r.correct).length;
  app.setTitle('סיכום הסבב');
  const lines = [];
  if (learned) lines.push(`Today you have learned ${learned} new word${learned > 1 ? 's' : ''}.`);
  if (practiced) lines.push(`You have practiced ${practiced} word${practiced > 1 ? 's' : ''}.`);
  if (res.grammarFloor) {
    const topic = { 1: 'have/has + V3', 2: 'irregular verbs', 3: "negatives and questions", 4: 'for, since, just, already and yet', 5: 'Past Simple and Present Perfect' }[res.grammarFloor];
    lines.push(`You have practiced ${topic}.`);
  }
  lines.push(`You have mastered ${S.masteredCount(app.state, app.words)} of 96 words.`);
  const opts = ['המילים החדשות', 'הדקדוק', 'ההאזנה', 'לא היה קשה'];
  const done = h('button', { type: 'button', class: 'btn block' }, 'ממשיכים');
  done.addEventListener('click', () => app.go(backTo));
  const group = h('div', { class: 'options two', role: 'group', 'aria-label': 'מה היה הכי קשה היום?' }, ...opts.map(o => {
    const b = h('button', { type: 'button', class: 'opt' }, o);
    b.addEventListener('click', () => {
      app.state.reflections.push({ t: Date.now(), a: o });
      app.save();
      group.querySelectorAll('.opt').forEach(x => { x.disabled = true; });
      b.classList.add('ok');
      toast('תודה! זה עוזר לנו להבין מה לתרגל.');
    });
    return b;
  }));
  app.mount(h('div', { class: 'screen fill' },
    h('h2', {}, `${app.state.name}, ${right} מתוך ${res.results.length} נכונות!`),
    h('div', { class: 'card stack' }, ...lines.map(l => h('p', { lang: 'en', dir: 'ltr', style: { textAlign: 'left' } }, l))),
    h('h3', {}, 'מה היה הכי קשה היום?'), group,
    h('div', { class: 'spacer' }), done));
  done.focus();
}

// ---------- מיני-שיעור ----------
export function floorLesson(app, floor) {
  const slides = app.grammar.lessons[floor];
  const f = app.grammar.floors.find(x => x.floor === floor);
  let i = 0;
  const render = () => {
    app.setTitle(`קומה ${floor}: מיני-שיעור`);
    const s = slides[i];
    const prev = h('button', { type: 'button', class: 'btn secondary', disabled: i === 0 }, 'הקודם');
    const next = h('button', { type: 'button', class: 'btn' }, i < slides.length - 1 ? 'הבא' : 'לשאלות הבדיקה');
    prev.addEventListener('click', () => { i--; render(); });
    next.addEventListener('click', () => { if (i < slides.length - 1) { i++; render(); } else checks(); });
    app.mount(h('div', { class: 'screen fill' },
      h('p', { class: 'task-kind' }, mixed(`${f.titleHe} · שקף ${i + 1} מתוך ${slides.length}`)),
      h('div', { class: 'slide card' },
        h('h2', {}, mixed(s.titleHe)),
        s.timeline ? timeline(s.timeline) : null,
        h('p', { class: 'prompt' }, mixed(s.textHe)),
        ...s.examples.map(x => h('p', { class: 'ex', lang: 'en', dir: 'ltr' }, colorize(x, floor)))),
      h('div', { class: 'dots', 'aria-hidden': 'true' }, ...slides.map((_, k) => h('i', { class: k === i ? 'on' : '' }))),
      h('div', { class: 'btn-row' }, prev, next)));
    next.focus();
  };
  const checks = async () => {
    const items = shuffle(app.grammar.items.filter(x => x.floor === floor && x.type !== 12)).slice(0, 3).map(x => ({ id: x.id, grammar: true }));
    const res = await runRound(app, items, { boss: true, grammarFloor: floor });
    if (!res) return;
    app.state.floors[floor].lesson = true;
    app.save();
    toast('המיני-שיעור הושלם. עכשיו לתרגול!');
    app.go(`#/floor/${floor}`);
  };
  render();
}

function colorize(text, floor) {
  if (floor > 2) return text;
  const frag = document.createDocumentFragment();
  text.split(/(\s+)/).forEach(tok => {
    const clean = tok.replace(/[.,!?]/g, '');
    if (/^(have|has|haven't|hasn't|Have|Has)$/.test(clean)) frag.append(h('span', { class: 'c-aux' }, tok));
    else if (/^(wrapped|paid|applied|sought|kept|brought|done|caught|lost|received)$/.test(clean)) frag.append(h('span', { class: 'c-v3' }, tok));
    else frag.append(tok);
  });
  return frag;
}

function timeline(kind) {
  const tl = h('div', { class: 'timeline', role: 'img' });
  const lbl = (x, t) => h('span', { class: 'lbl', style: { left: x + '%' } }, t);
  const dot = (x, c) => h('span', { class: 'dot ' + c, style: { left: x + '%' } });
  tl.append(h('span', { class: 'axis' }));
  if (kind === 'pp' || kind === 'ever') {
    tl.setAttribute('aria-label', 'ציר זמן: משהו קרה בעבר, בלי זמן מוגדר, והתוצאה חשובה עכשיו');
    tl.append(dot(30, 'ev'), lbl(30, '?'), dot(90, 'now'), lbl(90, 'now'), h('span', { class: 'span', style: { left: '30%', width: '60%', opacity: '.35' } }));
  } else if (kind === 'for' || kind === 'since') {
    tl.setAttribute('aria-label', kind === 'for' ? 'ציר זמן: משך זמן שנמשך עד עכשיו' : 'ציר זמן: מנקודת התחלה ועד עכשיו');
    tl.append(dot(20, 'ev'), lbl(20, kind === 'since' ? '2023' : ''), h('span', { class: 'span', style: { left: '20%', width: '70%' } }), dot(90, 'now'), lbl(90, 'now'), lbl(55, kind === 'for' ? '3 years' : ''));
  } else {
    tl.setAttribute('aria-label', 'ציר זמן: Past Simple בנקודה מוגדרת בעבר, Present Perfect מחובר לעכשיו');
    tl.append(dot(25, 'ev'), lbl(25, 'the other day'), dot(90, 'now'), lbl(90, 'now'), h('span', { class: 'span', style: { left: '55%', width: '35%', opacity: '.4' } }));
  }
  return tl;
}

/** תצוגה של משימה בודדת בלי לשמור התקדמות (תצוגה מקדימה למורה ולבדיקות) */
export async function demoTask(app, type, id) {
  const ui = playScreen(app);
  ui.quit.addEventListener('click', () => app.go('#/map'));
  ui.setProgress(0, 1);
  app.setTitle('תצוגה מקדימה');
  let result;
  if (type >= 10) {
    const g = app.gById[id] || app.grammar.items.find(i => i.type === type);
    app.current = { grammar: g };
    result = await TASKS[g.type].render(ui.task, g, app.ctx());
  } else {
    const w = app.byId[id] || app.byId['contribute'];
    const item = { wordId: w.id, mode: type };
    app.current = { item, word: w };
    result = await TASKS[type].render(ui.task, item, app.ctx());
  }
  if (!result.skipFeedback) await showFeedback(ui.task, result, app);
  app.current = { done: true, correct: result.correct };
  ui.task.append(h('p', { class: 'center', 'data-demo-done': String(result.correct) }, 'סוף התצוגה המקדימה'));
}

export { BOSS };
