// ניתוב בין מסכים (hash), טעינת נתונים ומצב
import * as S from './state.js';
import { tts } from './tts.js';
import { h, toast } from './ui/dom.js';
import { mapScreen, districtScreen, towerScreen, floorScreen } from './ui/map.js';
import { passportScreen, wordsScreen, welcomeScreen, introScreen, settingsScreen } from './ui/passport.js';
import { wordRound, grammarRound, bossIntro, floorLesson, demoTask } from './ui/lesson.js';
import { journalScreen } from './ui/journal.js';
import { certificateScreen } from './ui/certificate.js';

const appEl = document.getElementById('app');
const titleEl = document.getElementById('screen-title');
const backBtn = document.getElementById('back-btn');
const muteBtn = document.getElementById('mute-btn');

const PARENT = {
  map: null, intro: null, '': null,
  district: () => '#/map', tower: () => '#/map', passport: () => '#/map', words: () => '#/map', settings: () => '#/map',
  floor: () => '#/tower', lesson: p => `#/floor/${p}`, grammar: p => `#/floor/${p}`,
  play: p => `#/district/${p}`, boss: p => `#/district/${p}`, weak: () => '#/words',
  journal: () => '#/map', certificate: () => '#/passport', demo: () => '#/map',
};

const app = {
  words: [], byId: {}, grammar: null, gById: {}, state: S.newState(), tts,
  rng: Math.random,
  ctx() { return { words: this.words, byId: this.byId, grammar: this.grammar, tts: this.tts, rng: this.rng, state: this.state }; },
  save() { S.save(this.state); },
  replaceState(s) { this.state = s; this.save(); this.applySettings(); },
  resetState() { S.clear(); this.state = S.newState(); this.applySettings(); },
  mount(node) {
    appEl.replaceChildren(node);
    window.scrollTo(0, 0);
  },
  setTitle(t) { titleEl.replaceChildren(typeof t === 'string' ? document.createTextNode(t) : t); document.title = `${titleEl.textContent} · Passport Quest`; },
  go(hash) { if (location.hash === hash) route(); else location.hash = hash; },
  back() { const p = parentOf(location.hash); app.go(p || '#/map'); },
  toast,
  applySettings() {
    const st = this.state.settings;
    document.documentElement.classList.toggle('big', !!st.big);
    tts.setMuted(st.mute);
    tts.setSlow(st.slow);
    muteBtn.textContent = st.mute ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-pressed', String(!!st.mute));
    muteBtn.setAttribute('aria-label', st.mute ? 'הפעלת אפקטים' : 'השתקת אפקטים');
  },
};

function parse(hash) {
  const [, name = '', param = ''] = (hash || '').replace(/^#/, '').split('/');
  return { name, param };
}
function parentOf(hash) {
  const { name, param } = parse(hash);
  const f = PARENT[name];
  return typeof f === 'function' ? f(param) : null;
}

function route() {
  const { name, param } = parse(location.hash);
  const hasPlayer = !!app.state.name;
  if (!hasPlayer && name !== '') { location.replace('#/'); return; }
  const parent = parentOf(location.hash);
  backBtn.hidden = !parent;
  appEl.focus({ preventScroll: true });
  switch (name) {
    case '': return hasPlayer ? app.go('#/map') : welcomeScreen(app);
    case 'intro': return introScreen(app);
    case 'map': return mapScreen(app);
    case 'district': return districtScreen(app, param);
    case 'play': return S.isDistrictUnlocked(app.state, app.words, param) ? (app.setTitle(S.DISTRICTS.find(d => d.id === param)?.he || ''), wordRound(app, { district: param })) : app.go('#/map');
    case 'weak': app.setTitle('המילים החלשות'); return wordRound(app, { onlyWeak: true });
    case 'boss': return S.bossAvailable(app.state, app.words, param) ? bossIntro(app, param) : app.go(`#/district/${param}`);
    case 'tower': return towerScreen(app);
    case 'floor': return floorScreen(app, Number(param));
    case 'lesson': return S.isFloorOpen(app.state, Number(param)) ? floorLesson(app, Number(param)) : app.go('#/tower');
    case 'grammar': {
      const n = Number(param);
      if (!S.isFloorOpen(app.state, n) || !app.state.floors[n]?.lesson) return app.go(`#/floor/${n}`);
      app.setTitle(`קומה ${n}: תרגול`);
      return grammarRound(app, n);
    }
    case 'passport': return passportScreen(app);
    case 'words': return wordsScreen(app);
    case 'settings': return settingsScreen(app);
    case 'journal': return journalScreen(app);
    case 'certificate': return certificateScreen(app);
    case 'demo': { const [t, id] = param.split(':'); return demoTask(app, Number(t), id); }
    default: return app.go('#/map');
  }
}

async function boot() {
  try {
    const [words, grammar] = await Promise.all([
      fetch('data/words.json').then(r => r.json()),
      fetch('data/grammar.json').then(r => r.json()),
    ]);
    app.words = words;
    app.byId = Object.fromEntries(words.map(w => [w.id, w]));
    app.grammar = grammar;
    app.gById = Object.fromEntries(grammar.items.map(i => [i.id, i]));
  } catch {
    appEl.replaceChildren(h('p', { class: 'loading' }, 'לא הצלחנו לטעון את המשחק. בדקו את החיבור ורעננו את הדף.'));
    return;
  }
  const saved = S.load();
  if (saved) { app.state = saved; S.startSession(app.state); app.save(); }
  tts.setup();
  app.applySettings();
  backBtn.addEventListener('click', () => app.back());
  muteBtn.addEventListener('click', () => { tts.init(); app.state.settings.mute = !app.state.settings.mute; app.applySettings(); app.save(); });
  // iOS: מאתחלים שמע בהקשה הראשונה בכל מקום
  document.addEventListener('pointerdown', () => tts.init(), { once: true, capture: true });
  window.addEventListener('hashchange', route);
  window.__pq = app; // לבדיקות ולתמיכה
  route();
}
boot();
