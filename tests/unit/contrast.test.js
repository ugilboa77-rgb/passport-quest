// ניגודיות 4.5:1 לזוגות הצבעים העיקריים, במצב בהיר ובמצב כהה
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../../css/style.css', import.meta.url), 'utf8');
function vars(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) out[m[1]] = m[2];
  return out;
}
const light = vars(css.slice(css.indexOf(':root {'), css.indexOf('@media (prefers-color-scheme: dark)')));
const darkBlock = css.slice(css.indexOf('@media (prefers-color-scheme: dark)'));
const dark = { ...light, ...vars(darkBlock.slice(0, darkBlock.indexOf('}\n}') + 1)) };

function lum(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const PAIRS = [
  ['ink', 'bg'], ['ink', 'surface'], ['ink-soft', 'bg'], ['ink-soft', 'surface'], ['ink-soft', 'surface-2'],
  ['primary-ink', 'primary'], ['primary', 'surface'], ['primary', 'bg'],
  ['ok', 'ok-bg'], ['oops', 'oops-bg'], ['ink', 'ok-bg'], ['ink', 'oops-bg'],
  ['aux', 'surface'], ['v3', 'surface'], ['time', 'surface'], ['v3', 'surface-2'], ['aux', 'surface-2'], ['accent', 'surface-2'],
];
for (const [name, theme] of [['light', light], ['dark', dark]]) {
  test(`contrast ≥ 4.5:1 (${name})`, () => {
    for (const [fg, bg] of PAIRS) {
      const r = ratio(theme[fg], theme[bg]);
      assert.ok(r >= 4.5, `${name}: --${fg} on --${bg} = ${r.toFixed(2)}`);
    }
  });
}
