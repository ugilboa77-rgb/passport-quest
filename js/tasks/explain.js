// הסברים בעברית לטעויות באוצר מילים
export function vocabExplain(word, byId, chosen) {
  let s = `${word.en} = ${word.he}.`;
  const other = chosen && Object.values(byId).find(w => w.en === chosen || w.he === chosen || w.target === chosen || w.label === chosen);
  if (other && other.id !== word.id) s += ` ואילו ${other.en} = ${other.he}.`;
  if (word.altMeaning) s += ` למילה יש גם משמעות נוספת: ${word.altMeaning.he}.`;
  return s;
}
