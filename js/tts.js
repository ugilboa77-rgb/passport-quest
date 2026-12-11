// שמע: Web Speech API עם קול en-US, ואפקטים קצרים ב-WebAudio.
// ב-iOS מאתחלים רק אחרי מגע של המשתמש (init נקרא מהקשה במסך הפתיחה).

let voice = null;
let ready = false;
let slow = false;
let muted = false;
let ctx = null;
const listeners = new Set();

function pickVoice() {
  if (!('speechSynthesis' in globalThis)) return null;
  const voices = speechSynthesis.getVoices() || [];
  return voices.find(v => v.lang === 'en-US' && /Samantha|Google|Microsoft|Aria|Jenny/i.test(v.name))
    || voices.find(v => v.lang === 'en-US')
    || voices.find(v => /^en[-_]US/i.test(v.lang))
    || voices.find(v => /^en/i.test(v.lang))
    || null;
}
function update() {
  voice = pickVoice();
  document.documentElement.classList.toggle('no-tts', !voice);
  listeners.forEach(fn => fn(!!voice));
}

export const tts = {
  available() { return !!voice; },
  onChange(fn) { listeners.add(fn); },
  setup() {
    if (!('speechSynthesis' in globalThis)) { update(); return; }
    update();
    speechSynthesis.addEventListener?.('voiceschanged', update);
    // יש דפדפנים שטוענים קולות באיחור
    setTimeout(update, 600);
    setTimeout(update, 2000);
  },
  /** נקרא מתוך אירוע מגע/לחיצה ראשון */
  init() {
    if (ready) return;
    ready = true;
    try {
      if ('speechSynthesis' in globalThis) {
        const u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        speechSynthesis.speak(u);
        update();
      }
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (AC && !ctx) ctx = new AC();
    } catch { /* ignore */ }
  },
  setSlow(v) { slow = !!v; },
  setMuted(v) { muted = !!v; },
  speak(text) {
    if (!voice || !text) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang || 'en-US';
      u.rate = slow ? 0.7 : 0.95;
      speechSynthesis.speak(u);
    } catch { /* ignore */ }
  },
  /** אפקט קצר: 'ok' | 'oops' | 'stamp' */
  sfx(kind) {
    if (muted || !ctx) return;
    try {
      const notes = { ok: [660, 880], oops: [330, 300], stamp: [523, 659, 784, 1047] }[kind] || [440];
      let t = ctx.currentTime;
      for (const f of notes) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f;
        o.type = 'triangle';
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g).connect(ctx.destination);
        o.start(t); o.stop(t + 0.18);
        t += 0.11;
      }
    } catch { /* ignore */ }
  },
};
