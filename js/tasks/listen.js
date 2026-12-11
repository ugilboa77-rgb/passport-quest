// משימה 5: האזן ובחר – המילה מושמעת, בוחרים תרגום מתוך 4.
import { h } from '../ui/dom.js';
import { MODE } from '../srs.js';
import { choose, kindLabel } from './choice.js';
import { vocabExplain } from './explain.js';

export async function render(container, item, ctx) {
  const w = ctx.byId[item.wordId];
  const play = h('button', { type: 'button', class: 'btn secondary', style: { minHeight: '88px', fontSize: '1.4rem' }, 'aria-label': 'השמעת המילה שוב' }, '🔊 האזינו שוב');
  play.addEventListener('click', () => ctx.tts.speak(w.en));
  container.append(kindLabel('האזינו למילה ובחרו את התרגום'), play);
  setTimeout(() => ctx.tts.speak(w.en), 250);
  const opts = [w, ...w.distractors.map(id => ctx.byId[id])].map(x => ({ text: x.he }));
  const r = await choose(container, { options: opts, rng: ctx.rng });
  return { ...r, mode: MODE.LISTEN, answerText: `${w.en} = ${w.he}`, explainHe: vocabExplain(w, ctx.byId, r.chosen), speak: w.en };
}
