// הדרכון, "המילים שלי", מסך פתיחה והגדרות
import { h, en, audioButton, toast, mixed } from './dom.js';
import * as S from '../state.js';
import { wordStatus } from '../srs.js';

export function passportScreen(app) {
  const st = app.state;
  const mastered = S.masteredCount(st, app.words);
  const notVisited = S.DISTRICTS.filter(d => !st.stamps[d.id]);
  app.setTitle('הדרכון שלי');
  app.mount(h('div', { class: 'screen' },
    h('div', { class: 'passport' },
      h('div', { class: 'pp-avatar', 'aria-hidden': 'true' }, st.avatar),
      h('div', { class: 'stack', style: { gap: '2px' } },
        h('b', { style: { fontSize: '1.2rem' } }, st.name),
        h('span', { lang: 'en', dir: 'ltr', style: { textAlign: 'right' } }, 'PASSPORT · WORDLAND'),
        h('span', {}, `🔥 רצף: ${st.stats.streak} ימים`))),
    h('p', { lang: 'en', dir: 'ltr', style: { textAlign: 'left' } },
      `You have mastered ${mastered} of 96 words. You have collected ${S.stampCount(st)} stamp${S.stampCount(st) === 1 ? '' : 's'}.`
      + (notVisited.length ? ` You haven't visited ${notVisited[0].en} yet.` : ' You have visited every district!')),
    h('h3', {}, 'חותמות'),
    h('div', { class: 'stamps' }, ...S.DISTRICTS.map(d => st.stamps[d.id]
      ? h('div', { class: 'stamp got', style: { '--c': d.color }, 'aria-label': `חותמת ${d.stamp} של ${d.he}` }, h('span', { class: 's-ico', 'aria-hidden': 'true' }, d.icon), h('span', {}, d.stamp))
      : h('div', { class: 'stamp', 'aria-label': `עוד אין חותמת של ${d.he}` }, h('span', { class: 's-ico', style: { opacity: .35 }, 'aria-hidden': 'true' }, d.icon), h('span', {}, d.he))),
    h('div', { class: 'stamp' + ([1, 2, 3, 4, 5].every(f => S.isFloorDone(st, f)) ? ' got' : ''), 'aria-label': 'חותמת מגדל הזמן' }, h('span', { class: 's-ico' }, '🕰️'), h('span', {}, 'שעון'))),
    h('h3', {}, 'מגדל הזמן'),
    h('p', {}, `${[1, 2, 3, 4, 5].filter(f => S.isFloorDone(st, f)).length} מתוך 5 קומות הושלמו.`),
    h('button', { type: 'button', class: 'btn secondary block', onclick: () => app.go('#/certificate') }, '🏅 תעודת מסע (לצילום והגשה למורה)'),
    S.isGameComplete(st, app.words) ? h('button', { type: 'button', class: 'btn block', onclick: () => app.go('#/journal') }, '📔 יומן המסע') : null));
}

export function wordsScreen(app) {
  const st = app.state;
  app.setTitle('המילים שלי');
  const weak = app.words.filter(w => wordStatus(st.words[w.id]) === 'learning').length;
  const label = { new: '○ חדשה', learning: '◐ בתרגול', mastered: '⭐ בשליטה' };
  app.mount(h('div', { class: 'screen' },
    h('p', {}, `${S.masteredCount(st, app.words)} מתוך 96 בשליטה · ${weak} בתרגול`),
    h('button', { type: 'button', class: 'btn block', disabled: !weak, onclick: () => app.go('#/weak') }, '🎯 תרגול המילים החלשות שלי'),
    ...S.DISTRICTS.map((d, i) => h('details', { class: 'district-group card', open: i === 0 },
      h('summary', {}, `${d.icon} ${d.he} (${S.districtStats(st, app.words, d.id).mastered}/${S.districtWords(app.words, d.id).length})`),
      ...S.districtWords(app.words, d.id).map(w => {
        const s = wordStatus(st.words[w.id]);
        return h('div', { class: 'word-row' },
          h('span', { class: 'w-en', lang: 'en', dir: 'ltr', style: { textAlign: 'right' } }, w.label),
          h('span', { class: 'w-he' }, w.he),
          h('span', { class: 'status ' + s }, label[s]),
          audioButton(w.en, app.tts));
      })))));
}

export function welcomeScreen(app) {
  app.setTitle(en('Passport Quest'));
  let avatar = app.state.avatar || S.AVATARS[0];
  const name = h('input', { id: 'name', type: 'text', maxlength: '20', autocomplete: 'nickname', lang: 'he', dir: 'auto', placeholder: 'כינוי (לא שם מלא)' });
  const go = h('button', { type: 'button', class: 'btn block', disabled: true }, '🛫 יוצאים למסע');
  name.addEventListener('input', () => { go.disabled = !name.value.trim(); });
  const avatars = h('div', { class: 'avatars', role: 'radiogroup', 'aria-label': 'בחירת דמות' }, ...S.AVATARS.map(a => {
    const b = h('button', { type: 'button', class: 'avatar-opt', role: 'radio', 'aria-checked': String(a === avatar), 'aria-label': `דמות ${a}` }, a);
    b.addEventListener('click', () => { avatar = a; avatars.querySelectorAll('.avatar-opt').forEach(x => x.setAttribute('aria-checked', String(x === b))); app.tts.init(); });
    return b;
  }));
  go.addEventListener('click', () => {
    app.tts.init(); // iOS: אתחול שמע בהקשה הראשונה
    app.state.name = name.value.trim().slice(0, 20);
    app.state.avatar = avatar;
    S.startSession(app.state);
    app.save();
    app.go('#/intro');
  });
  const restore = h('details', { class: 'card' },
    h('summary', { style: { minHeight: '48px', display: 'flex', alignItems: 'center', cursor: 'pointer' } }, 'יש לי קוד גיבוי ממכשיר אחר'),
    restoreForm(app));
  app.mount(h('div', { class: 'screen' },
    h('div', { class: 'hero' },
      h('img', { src: 'assets/logo.svg', alt: '' }),
      h('div', { class: 'title' }, en('Passport Quest')),
      h('p', {}, 'מסע בעיר ', en('Wordland'), ': ‏96 מילים, 5 מחוזות ומגדל זמן אחד.')),
    h('div', { class: 'field' }, h('label', { for: 'name' }, 'איך לקרוא לך?'), name),
    h('div', { class: 'field' }, h('span', { id: 'av-l' }, 'בחרו דמות'), avatars),
    go, restore));
}

export function introScreen(app) {
  const slides = [
    ['🛂', 'קיבלתם דרכון ריק', 'בכל מחוז ב-Wordland לומדים מילים. מי שמנצח את משימת הבוס מקבל חותמת בדרכון.'],
    ['🃏', 'לומדים, מתרגלים, שולטים', 'כל מילה חדשה מופיעה קודם ככרטיס. אחר כך בוחרים, גוררים, מתאימים ומאזינים. אין צורך להקליד אף מילה.'],
    ['⭐', 'מתי מילה "בשליטה"?', 'אחרי שעניתם עליה נכון בשלושה סוגי משימות שונים, ואחד מהם במשפט. טעות? מקבלים הסבר, והמילה חוזרת בהמשך.'],
    ['🕰️', 'מגדל הזמן', 'קומה 1 פתוחה כבר עכשיו: Present Perfect. כל חותמת פותחת קומה נוספת. המסע נגמר כשכל 96 המילים וכל 5 הקומות בשליטה.'],
  ];
  let i = 0;
  const render = () => {
    app.setTitle('איך משחקים');
    const [ico, t, p] = slides[i];
    const next = h('button', { type: 'button', class: 'btn block' }, i < slides.length - 1 ? 'הבא' : 'למפה!');
    next.addEventListener('click', () => { app.tts.init(); if (i < slides.length - 1) { i++; render(); } else { app.go('#/map'); } });
    const skip = h('button', { type: 'button', class: 'btn ghost block' }, 'דילוג');
    skip.addEventListener('click', () => app.go('#/map'));
    app.mount(h('div', { class: 'screen fill' },
      h('div', { class: 'slide card center', style: { justifyContent: 'center' } },
        h('div', { style: { fontSize: '4rem' }, 'aria-hidden': 'true' }, ico), h('h2', {}, mixed(t)), h('p', { class: 'prompt' }, mixed(p))),
      h('div', { class: 'dots', 'aria-hidden': 'true' }, ...slides.map((_, k) => h('i', { class: k === i ? 'on' : '' }))),
      next, i < slides.length - 1 ? skip : null));
    next.focus();
  };
  render();
}

function restoreForm(app) {
  const ta = h('textarea', { id: 'restore-code', 'aria-label': 'הדביקו כאן את קוד הגיבוי', spellcheck: 'false', autocomplete: 'off' });
  const b = h('button', { type: 'button', class: 'btn secondary block' }, 'שחזור התקדמות');
  b.addEventListener('click', () => {
    try {
      const s = S.importCode(ta.value, app.words);
      app.replaceState(s);
      toast('ההתקדמות שוחזרה!');
      app.go('#/map');
    } catch { toast('הקוד לא תקין. בדקו שהעתקתם את כולו.'); }
  });
  return h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'מדביקים את הקוד שהעתקתם במכשיר הקודם (לחיצה ארוכה ← הדבקה).'), ta, b);
}

export function settingsScreen(app) {
  const st = app.state;
  app.setTitle('הגדרות');
  const toggle = (key, label, apply) => {
    const b = h('button', { type: 'button', class: 'btn secondary block', role: 'switch', 'aria-checked': String(!!st.settings[key]) }, `${st.settings[key] ? '✓' : '○'} ${label}`);
    b.addEventListener('click', () => {
      st.settings[key] = !st.settings[key];
      apply?.(st.settings[key]);
      app.save();
      b.setAttribute('aria-checked', String(st.settings[key]));
      b.textContent = `${st.settings[key] ? '✓' : '○'} ${label}`;
    });
    return b;
  };
  const code = S.exportCode(st, app.words);
  const ta = h('textarea', { readonly: true, 'aria-label': 'קוד הגיבוי שלכם', rows: '4' }, code);
  const copy = h('button', { type: 'button', class: 'btn secondary block' }, '📋 העתקת קוד הגיבוי');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(code); toast('הקוד הועתק'); } catch { ta.select(); toast('סמנו והעתיקו את הקוד'); }
  });
  const reset = h('button', { type: 'button', class: 'btn ghost block' }, 'התחלה מחדש (מחיקת ההתקדמות)');
  reset.addEventListener('click', () => {
    if (confirm('בטוחים? כל ההתקדמות במכשיר הזה תימחק. כדאי להעתיק קודם את קוד הגיבוי.')) { app.resetState(); app.go('#/'); }
  });
  app.mount(h('div', { class: 'screen' },
    h('div', { class: 'card stack' },
      h('h3', {}, 'נוחות'),
      toggle('mute', 'השתקת אפקטים (השמעת המילים נשארת)', v => app.applySettings()),
      h('div', { class: 'needs-tts' }, toggle('slow', 'מצב לאט (השמעה איטית)', v => app.tts.setSlow(v))),
      toggle('big', 'הגדלת טקסט', () => app.applySettings())),
    h('p', { class: 'muted no-tts-msg' }, app.tts.available() ? '🔈 השמע פועל במכשיר הזה.' : 'במכשיר הזה אין קול באנגלית, ולכן כפתורי השמע מוסתרים. המשחק עובד גם בלי שמע.'),
    h('div', { class: 'card stack' },
      h('h3', {}, 'קוד גיבוי'),
      h('p', {}, 'כדי להמשיך ממכשיר אחר: מעתיקים את הקוד, ובמכשיר השני בוחרים במסך הפתיחה "יש לי קוד גיבוי".'),
      h('div', { class: 'field' }, ta), copy),
    h('div', { class: 'card stack' }, h('h3', {}, 'שחזור מקוד'), restoreForm(app)),
    reset));
}
