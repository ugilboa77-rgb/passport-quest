// Generates data/grammar.json. In tiles, a leading '*' marks the V3 tile.
import fs from 'node:fs';
const out = process.argv[2];
const items = [];
let n = 0;
function add(floor, type, o) {
  n++;
  const it = { id: `g${floor}-${String(n).padStart(3, '0')}`, floor, type, ...o };
  if (it.tiles) {
    const v3 = it.tiles.findIndex(t => t.startsWith('*'));
    it.tiles = it.tiles.map(t => t.replace(/^\*/, ''));
    const aux = it.tiles.findIndex(t => /^(have|has|haven't|hasn't|Have|Has)$/.test(t));
    it.hl = { aux, v3 };
  }
  items.push(it);
}
const HAS = 'he / she / it ושם של אדם או דבר אחד מקבלים has.';
const HAVE = 'I / you / we / they ורבים מקבלים have.';

// ---------------- Floor 1: have/has + V3 ----------------
const f1_10 = [
  ['She ___ wrapped the package.', 'has', HAS, ['wrap', 'package']],
  ['We ___ planned a budget for the trip.', 'have', HAVE, ['budget']],
  ['The vet ___ treated the cat.', 'has', 'The vet הוא אדם אחד, כמו he/she, ולכן has.', ['treat']],
  ['My parents ___ approved of my plan.', 'have', 'My parents הם רבים, כמו they, ולכן have.', ['approve-of']],
  ['I ___ lost my wallet.', 'have', 'עם I תמיד משתמשים ב-have.', ['wallet']],
  ['The economy ___ improved.', 'has', 'The economy הוא דבר אחד, כמו it, ולכן has.', ['economy']],
  ['They ___ found cheap accommodations.', 'have', HAVE, ['accommodations']],
  ['Dana ___ represented our class.', 'has', 'Dana היא אדם אחד, כמו she, ולכן has.', ['represent']],
];
for (const [p, a, e, w] of f1_10) add(1, 10, { prompt: p, options: [a, a === 'has' ? 'have' : 'has'], explainHe: e, wordIds: w });

const f1_11 = [
  ['wrap', 'She has ___ the gift.', ['wrapped', 'wraped', 'wrapt'], 'פועל שנגמר בעיצור אחרי תנועה קצרה מכפיל את העיצור: wrap → wrapped.', ['wrap']],
  ['contribute', 'Many people have ___ money.', ['contributed', 'contributeed', 'contribute'], 'פועל שנגמר ב-e שקטה מוסיף רק d: contribute → contributed.', ['contribute']],
  ['commit', 'She has ___ to the project.', ['committed', 'commited', 'committen'], 'commit מכפיל את ה-t לפני ed: committed.', ['commit']],
  ['apply', 'I have ___ for a job.', ['applied', 'applyed', 'appled'], 'y אחרי עיצור הופכת ל-i לפני ed: apply → applied.', ['apply']],
  ['face', 'He has ___ a big problem.', ['faced', 'faceed', 'facen'], 'e שקטה בסוף: מוסיפים רק d: face → faced.', ['face']],
  ['estimate', 'They have ___ the cost.', ['estimated', 'estimatted', 'estimateed'], 'e שקטה בסוף: מוסיפים רק d: estimate → estimated.', ['estimate']],
];
for (const [v1, s, o, e, w] of f1_11) add(1, 11, { prompt: v1, sentence: s, options: o, explainHe: e, wordIds: w });

const f1_12 = [
  [['She', 'has', '*wrapped', 'the package.'], 'היא עטפה את החבילה.', ['wrap', 'package']],
  [['We', 'have', '*paid', 'the tax.'], 'שילמנו את המס.', ['tax']],
  [['He', 'has', '*left', 'a tip.'], 'הוא השאיר טיפ.', ['tip']],
  [['They', 'have', '*visited', 'the sights.'], 'הם ביקרו באתרי התיירות.', ['the-sights']],
  [['I', 'have', '*changed', 'my plans.'], 'שיניתי את התוכניות שלי.', ['change']],
  [['The vet', 'has', '*put', 'a bandage', 'on the dog.'], 'הווטרינר שם תחבושת על הכלב.', ['bandage']],
];
for (const [t, he, w] of f1_12) add(1, 12, { tiles: t, promptHe: he, explainHe: 'הסדר הוא: מי? ← have/has ← V3 ← שאר המשפט.', wordIds: w });

// ---------------- Floor 2: irregular V3 ----------------
const f2_11 = [
  ['seek', 'We have ___ help for the dog.', ['sought', 'seeked', 'seeken'], 'seek הוא פועל לא סדיר: seek – sought – sought.', ['seek']],
  ['bring', 'This dog has ___ us happiness.', ['brought', 'bringed', 'brang'], 'bring – brought – brought. שימו לב: אותה משפחה כמו catch – caught.', ['bring-someone-happiness']],
  ['catch', 'The poster has ___ my attention.', ['caught', 'catched', 'catchen'], 'catch – caught – caught.', ['catch-someone-s-attention']],
  ['do', 'I have ___ my best.', ['done', 'did', 'doed'], 'do – did – done. ב-Present Perfect משתמשים ב-V3: done.', ['do-one-s-best']],
  ['keep', 'We have ___ in touch.', ['kept', 'keeped', 'kepted'], 'keep – kept – kept.', ['keep-in-touch']],
  ['be', 'She has ___ a vegetarian since 2022.', ['been', 'was', 'be'], 'be – was/were – been.', ['vegetarian', 'since']],
  ['spend', 'She has ___ all her savings.', ['spent', 'spended', 'spand'], 'spend – spent – spent.', ['savings']],
  ['lose', 'I have ___ my wallet.', ['lost', 'losed', 'losen'], 'lose – lost – lost.', ['wallet']],
  ['see', 'Have you ___ the new comedy?', ['seen', 'saw', 'seed'], 'see – saw – seen. ב-Present Perfect: seen.', ['comedy']],
  ['find', 'We have ___ a cheap café.', ['found', 'finded', 'fand'], 'find – found – found.', ['caf']],
  ['pay', 'I have already ___ the tax.', ['paid', 'payed', 'payd'], 'pay – paid – paid (לא payed).', ['tax']],
  ['get', 'He has just ___ his driver\'s license.', ['got', 'getted', 'gat'], 'get – got – got (באנגלית אמריקאית גם gotten).', ['driver-s-license']],
  ['make', 'She has ___ a big contribution.', ['made', 'maked', 'maden'], 'make – made – made.', ['contribution']],
  ['buy', 'They have ___ a new vehicle.', ['bought', 'buyed', 'baught'], 'buy – bought – bought. משפחת ought: bring, buy, seek.', ['vehicle']],
];
for (const [v1, s, o, e, w] of f2_11) add(2, 11, { prompt: v1, sentence: s, options: o, explainHe: /[\u0590-\u05FF]/.test(e) ? e : 'פועל לא סדיר: ' + e, wordIds: w });

const f2_12 = [
  [['We', 'have', '*sought', 'help.'], 'ביקשנו עזרה.', ['seek']],
  [['This dog', 'has', '*brought', 'us', 'happiness.'], 'הכלב הזה השמיח אותנו.', ['bring-someone-happiness']],
  [['The poster', 'has', '*caught', 'my attention.'], 'הפוסטר משך את תשומת ליבי.', ['catch-someone-s-attention']],
  [['I', 'have', '*done', 'my best.'], 'עשיתי כמיטב יכולתי.', ['do-one-s-best']],
  [['They', 'have', '*kept', 'in touch.'], 'הם שמרו על קשר.', ['keep-in-touch']],
  [['A stranger', 'has', '*spoken', 'to me.'], 'אדם זר דיבר איתי.', ['stranger']],
];
for (const [t, he, w] of f2_12) add(2, 12, { tiles: t, promptHe: he, explainHe: 'have/has ואחריו צורת V3 של הפועל, גם כשהיא לא סדירה.', wordIds: w });

// ---------------- Floor 3: negative, question, ever/never ----------------
const f3_10 = [
  ['We ___ received the payment yet.', ["haven't", "hasn't"], 'We הם רבים, ולכן השלילה היא haven\'t.', ['payment']],
  ['She ___ visited Money Market yet.', ["hasn't", "haven't"], 'She מקבלת has, ולכן השלילה היא hasn\'t.', []],
  ['___ you ever lost your wallet?', ['Have', 'Has'], 'בשאלה have/has עוברים להתחלה. עם you: Have.', ['wallet']],
  ['___ he ever applied for a job?', ['Has', 'Have'], 'בשאלה has עובר להתחלה. עם he: Has.', ['apply']],
  ['I ___ had much leisure time.', ["haven't", "hasn't"], 'עם I השלילה היא haven\'t.', ['leisure']],
  ['___ the organizer thanked the volunteers?', ['Has', 'Have'], 'The organizer הוא אדם אחד, ולכן Has.', ['organizer']],
];
for (const [p, o, e, w] of f3_10) add(3, 10, { prompt: p, options: o, explainHe: e, wordIds: w });

const f3_13 = [
  ['Have you ___ seen the sights of London?', ['ever', 'never'], 'בשאלה "האם אי פעם" משתמשים ב-ever.', ['the-sights']],
  ['I have ___ used a foreign currency. This is my first time!', ['never', 'ever'], 'never = אף פעם. המשפט אומר שזו הפעם הראשונה.', ['currency']],
  ['Has she ___ been a volunteer?', ['ever', 'never'], 'בשאלה משתמשים ב-ever.', []],
  ['We have ___ forgotten her kindness.', ['never', 'ever'], 'never נותן משמעות שלילית: אף פעם לא שכחנו.', ['kindness']],
  ['He has ___ faced such a big problem before.', ['never', 'ever'], 'במשפט חיובי עם משמעות של "אף פעם" משתמשים ב-never.', ['face']],
  ['Have they ___ watched a comedy together?', ['ever', 'never'], 'Have they ever…? = האם הם אי פעם…?', ['comedy']],
];
for (const [p, o, e, w] of f3_13) add(3, 13, { prompt: p, options: o, explainHe: e, wordIds: w });

const f3_12 = [
  [['We', "haven't", '*received', 'the payment', 'yet.'], 'עוד לא קיבלנו את התשלום.', ['payment']],
  [['Have', 'you', 'ever', '*lost', 'your wallet?'], 'האם איבדת פעם את הארנק שלך?', ['wallet']],
  [['She', "hasn't", '*postponed', 'the trip.'], 'היא לא דחתה את הטיול.', ['postpone']],
  [['Has', 'he', '*applied', 'for the job?'], 'האם הוא הגיש מועמדות לעבודה?', ['apply']],
  [['I', 'have', 'never', '*seen', 'a cartoon', 'like this.'], 'אף פעם לא ראיתי סרט מצויר כזה.', ['cartoon']],
  [['Have', 'they', '*kept', 'in touch?'], 'האם הם שמרו על קשר?', ['keep-in-touch']],
  [['He', "hasn't", '*caught', 'my attention.'], 'הוא לא משך את תשומת ליבי.', ['catch-someone-s-attention']],
  [['Have', 'you', 'ever', '*met', 'a stranger', 'like him?'], 'פגשת פעם אדם זר כמוהו?', ['stranger']],
];
for (const [t, he, w] of f3_12) add(3, 12, { tiles: t, promptHe: he, explainHe: 'שלילה: haven\'t/hasn\'t לפני V3. שאלה: Have/Has בהתחלה, ואחריו מי, ואז V3.', wordIds: w });

// ---------------- Floor 4: for/since, just/already/yet ----------------
const f4_fs = [
  ['They have kept in touch ___ 2023.', ['since', 'for'], 'since + נקודת זמן (2023).', ['keep-in-touch', 'since']],
  ['She has been a vegetarian ___ three years.', ['for', 'since'], 'for + משך זמן (three years).', ['vegetarian']],
  ['We have lived here ___ 2019.', ['since', 'for'], 'since + נקודת זמן (2019).', ['since']],
  ['He has worked at the café ___ six months.', ['for', 'since'], 'for + משך זמן (six months).', ['caf']],
  ['I have missed my grandmother ___ Monday.', ['since', 'for'], 'since + נקודת זמן (Monday).', ['miss-someone', 'since']],
  ['The shelter has offered this service ___ a long time.', ['for', 'since'], 'for + משך זמן (a long time).', ['service']],
  ['She has committed to helping ___ last summer.', ['since', 'for'], 'since + נקודת זמן (last summer).', ['commit', 'since']],
  ['They have stayed at the hotel ___ two weeks.', ['for', 'since'], 'for + משך זמן (two weeks).', ['stay']],
];
for (const [p, o, e, w] of f4_fs) add(4, 13, { prompt: p, options: o, explainHe: e, wordIds: w });

const f4_jay = [
  ["We haven't received the payment ___.", ['yet', 'already', 'just'], 'yet בא בסוף משפט שלילה או שאלה.', ['payment']],
  ['I have ___ paid the tax. I did it before you asked.', ['already', 'yet', 'just'], 'already = כבר, מוקדם מהצפוי. בא בין have ל-V3.', ['tax']],
  ['My brother has ___ got his driver\'s license – one minute ago!', ['just', 'yet', 'already'], 'just = הרגע, ממש עכשיו. בא בין have ל-V3.', ['driver-s-license']],
  ['Have you converted your money ___?', ['yet', 'just', 'never'], 'yet בסוף שאלה = כבר? / עד עכשיו?', ['convert']],
  ['She has ___ wrapped the gift. Look, it is ready!', ['already', 'yet', 'never'], 'already במשפט חיובי = כבר.', ['wrap']],
  ['The organizer has ___ arrived. He is taking off his coat.', ['just', 'yet', 'ever'], 'just = הרגע קרה.', ['organizer']],
];
for (const [p, o, e, w] of f4_jay) add(4, 13, { prompt: p, options: o, explainHe: e, wordIds: w });

const f4_12 = [
  [['They', 'have', '*kept', 'in touch', 'since', '2023.'], 'הם שומרים על קשר מאז 2023.', ['keep-in-touch', 'since']],
  [['She', 'has', '*contributed', 'to the shelter', 'for', 'two years.'], 'היא תורמת למקלט כבר שנתיים.', ['contribute']],
  [['I', 'have', 'already', '*paid', 'the tax.'], 'כבר שילמתי את המס.', ['tax']],
  [['We', "haven't", '*seen', 'the sights', 'yet.'], 'עוד לא ראינו את אתרי התיירות.', ['the-sights']],
  [['He', 'has', 'just', '*got', 'his license.'], 'הוא בדיוק קיבל את הרישיון שלו.', ['driver-s-license']],
  [['Have', 'you', '*applied', 'yet?'], 'כבר הגשת מועמדות?', ['apply']],
];
for (const [t, he, w] of f4_12) add(4, 12, { tiles: t, promptHe: he, explainHe: 'just/already באים בין have/has ל-V3. yet בא בסוף. for/since באים עם ביטוי הזמן.', wordIds: w });

// ---------------- Floor 5: Present Perfect vs Past Simple ----------------
const f5 = [
  ['I ___ the tax the other day.', ['paid', 'have paid'], 'the other day הוא זמן מוגדר בעבר, ולכן Past Simple.', ['tax', 'the-other-day']],
  ["I ___ the tax yet.", ["haven't paid", "didn't pay"], 'yet בסוף משפט שלילה: Present Perfect.', ['tax']],
  ['We ___ in this city since 2019.', ['have lived', 'lived'], 'since מחבר את העבר להווה: Present Perfect.', ['since']],
  ['She ___ the sights yesterday.', ['saw', 'has seen'], 'yesterday הוא זמן מוגדר: Past Simple.', ['the-sights']],
  ['___ you ever ___ a foreign currency?', ['Have … used', 'Did … used'], 'שאלה על ניסיון חיים: Have you ever + V3 (used). אחרי Did לא באה צורת V3.', ['currency']],
  ['They ___ the flight last week.', ['postponed', 'have postponed'], 'last week הוא זמן מוגדר: Past Simple.', ['postpone']],
  // QA: "I lost my wallet. I can't find it!" נכון גם הוא, ולכן הוחלף בפריט חד-משמעי
  ['He ___ slim since he started running.', ['has been', 'was'], 'since מחבר את העבר להווה (הוא עדיין רזה): Present Perfect.', ['slim', 'since']],
  ['He ___ for the job in 2024.', ['applied', 'has applied'], 'in 2024 הוא זמן מוגדר: Past Simple.', ['apply']],
  ['We ___ in touch for ten years, and we still talk every week.', ['have kept', 'kept'], 'for + משך שנמשך עד היום (still): Present Perfect.', ['keep-in-touch']],
  ['I ___ your brother the other day.', ['met', 'have met'], 'the other day = לפני כמה ימים, זמן בעבר: Past Simple.', ['the-other-day']],
  ['She ___ a vegetarian since she was ten.', ['has been', 'was'], 'since מחבר את העבר להווה: Present Perfect.', ['vegetarian', 'since']],
  ['The vet ___ the cat two hours ago.', ['treated', 'has treated'], 'ago מסמן זמן מוגדר: Past Simple.', ['treat']],
  ['Have you had any ___ with animals?', ['experience', 'the other day'], 'experience (ניסיון) הוא בדיוק המשמעות של Present Perfect.', ['experience']],
  ['My parents ___ of my plan yet.', ["haven't approved", "didn't approve"], 'yet מסמן שעדיין לא קרה עד עכשיו: Present Perfect.', ['approve-of']],
];
for (const [p, o, e, w] of f5) add(5, 14, { prompt: p, options: o, explainHe: e, wordIds: w });

const f5_wrong = [
  [['I have paid the tax the other day.', 'I paid the tax the other day.', 'I have already paid the tax.'], 'עם the other day (זמן מוגדר) לא משתמשים ב-Present Perfect.', ['tax', 'the-other-day']],
  [['She has seen the sights yesterday.', 'She saw the sights yesterday.', 'She has seen the sights.'], 'עם yesterday לא משתמשים ב-Present Perfect.', ['the-sights']],
  [['We live here since 2019.', 'We have lived here since 2019.', 'We moved here in 2019.'], 'עם since צריך Present Perfect: have lived.', ['since']],
  [['He has applied for the job last month.', 'He applied for the job last month.', 'He has just applied for the job.'], 'last month הוא זמן מוגדר: Past Simple.', ['apply']],
  // QA: "Did you ever lose your wallet?" הוא משפט תקין (בעיקר באנגלית אמריקאית), ולכן לא יכול להיות "המשפט השגוי"
  [['Have you lost your wallet yesterday?', 'Have you ever lost your wallet?', 'Did you lose your wallet yesterday?'], 'עם yesterday (זמן מוגדר) לא משתמשים ב-Present Perfect, גם לא בשאלה.', ['wallet']],
  [['They have postponed the trip two days ago.', 'They postponed the trip two days ago.', "They haven't postponed the trip yet."], 'ago מסמן זמן מוגדר: Past Simple.', ['postpone']],
];
for (const [o, e, w] of f5_wrong) add(5, 14, { variant: 'findWrong', prompt: 'איזה משפט שגוי?', options: o, explainHe: e, wordIds: w });

const floors = [
  { floor: 1, titleHe: 'המבנה: have/has + V3', titleEn: 'Present Perfect', hint: 'מי עשה? ← have/has ← V3' },
  { floor: 2, titleHe: 'V3 לא סדירים', titleEn: 'Irregular verbs', hint: 'משפחות: bring–brought, catch–caught, seek–sought' },
  { floor: 3, titleHe: 'שלילה, שאלה, ever/never', titleEn: "Negatives & questions", hint: "haven't / hasn't · Have you ever…?" },
  { floor: 4, titleHe: 'for/since, just/already/yet', titleEn: 'Time words', hint: 'for + משך · since + נקודת זמן' },
  { floor: 5, titleHe: 'Present Perfect מול Past Simple', titleEn: 'Tense detective', hint: 'זמן מוגדר בעבר ← Past Simple' },
];

const lessons = {
  1: [
    { titleHe: 'מה זה Present Perfect?', textHe: 'מדברים על משהו שקרה בעבר, אבל חשוב עכשיו. לא אומרים מתי בדיוק.', examples: ['I have lost my wallet.'], timeline: 'pp' },
    { titleHe: 'הנוסחה', textHe: 'מי? + have/has + V3 (הצורה השלישית של הפועל).', examples: ['She has wrapped the package.'] },
    { titleHe: 'have או has?', textHe: 'I / you / we / they ← have. ‏he / she / it ← has.', examples: ['We have paid.', 'He has paid.'] },
    { titleHe: 'V3 של פעלים סדירים', textHe: 'מוסיפים ed. שימו לב לכתיב: wrap → wrapped, apply → applied, face → faced.', examples: ['I have applied for a job.'] },
  ],
  2: [
    { titleHe: 'פעלים לא סדירים', textHe: 'לחלק מהפעלים יש V3 מיוחד שצריך לזכור.', examples: ['seek → sought', 'keep → kept'] },
    { titleHe: 'משפחת ought', textHe: 'bring → brought, buy → bought, seek → sought, catch → caught.', examples: ['This dog has brought us happiness.'] },
    { titleHe: 'משפחת -en / -n', textHe: 'see → seen, do → done, be → been.', examples: ['I have done my best.'] },
    { titleHe: 'אותה צורה ב-V2 וב-V3', textHe: 'keep – kept – kept, lose – lost – lost, pay – paid – paid.', examples: ['We have kept in touch.'] },
  ],
  3: [
    { titleHe: 'שלילה', textHe: "מוסיפים not: have not = haven't, has not = hasn't.", examples: ["We haven't received the payment."] },
    { titleHe: 'שאלה', textHe: 'have/has עוברים להתחלה: Have you…? Has she…?', examples: ['Has he applied for the job?'] },
    { titleHe: 'ever – אי פעם', textHe: 'בשאלות על ניסיון חיים: Have you ever…?', examples: ['Have you ever lost your wallet?'], timeline: 'ever' },
    { titleHe: 'never – אף פעם', textHe: 'never כבר שלילי, אז לא מוסיפים not.', examples: ['I have never seen the sights of Rome.'] },
  ],
  4: [
    { titleHe: 'for – משך זמן', textHe: 'for three years, for a week, for a long time.', examples: ['She has been a vegetarian for three years.'], timeline: 'for' },
    { titleHe: 'since – נקודת התחלה', textHe: 'since 2023, since Monday, since last summer. ‏since היא מילת זהב מהרשימה!', examples: ['They have kept in touch since 2023.'], timeline: 'since' },
    { titleHe: 'just / already', textHe: 'just = הרגע. already = כבר. שתיהן באות בין have/has ל-V3.', examples: ['I have just paid.', 'I have already paid.'] },
    { titleHe: 'yet', textHe: 'yet בא בסוף משפט שלילה (עוד לא) או שאלה (כבר?).', examples: ["We haven't paid yet.", 'Have you paid yet?'] },
  ],
  5: [
    { titleHe: 'שני זמנים, שני תפקידים', textHe: 'Past Simple: זמן מוגדר שנגמר. Present Perfect: בלי זמן מוגדר, או עד עכשיו.', examples: ['I paid the tax the other day.', 'I have already paid the tax.'], timeline: 'vs' },
    { titleHe: 'רמזים ל-Past Simple', textHe: 'yesterday, last week, ago, in 2020, the other day (מילת זהב!).', examples: ['I met him the other day.'] },
    { titleHe: 'רמזים ל-Present Perfect', textHe: 'ever, never, just, already, yet, for, since.', examples: ['Have you ever met him?'] },
    { titleHe: 'experience', textHe: 'Present Perfect מספר על experience – ניסיון חיים. גם זו מילת זהב.', examples: ['Have you had any experience with animals?'] },
  ],
};

const data = { floors, lessons, items, journal: buildJournal() };
function buildJournal() {
  return {
    // {poss} מוחלף לפי הנושא, כדי שלא ייווצר "We have done my best" (ממצא QA)
    subjects: ['I', 'We', 'My brother', 'My sister'],
    possessive: { I: 'my', We: 'our', 'My brother': 'his', 'My sister': 'her' },
    sentences: [
      { predicates: [['visited', 'the sights of a new city', 'the-sights'], ['found', 'a lovely café', 'caf'], ['stayed', 'at great accommodations', 'accommodations']] },
      { predicates: [['contributed', 'to an animal shelter', 'contribute'], ['done', '{poss} best to help others', 'do-one-s-best'], ['treated', 'a hurt bird kindly', 'treat']] },
      { predicates: [['kept', 'in touch with an old friend', 'keep-in-touch'], ['missed', '{poss} grandmother', 'miss-someone'], ['met', 'a kind stranger', 'stranger']] },
      { predicates: [['faced', 'a lot of stress', 'stress'], ['applied', 'for a summer program', 'program'], ['had', 'an amazing experience', 'experience']] },
      { predicates: [['added', 'money to {poss} savings', 'savings'], ['converted', 'shekels into dollars', 'convert'], ['planned', 'a budget for a trip', 'budget']] },
    ],
    endings: ['', 'since 2024', 'for a long time', 'this year'],
  };
}
fs.writeFileSync(out, JSON.stringify(data, null, 1) + '\n');
const byFloor = {}; items.forEach(i => byFloor[i.floor] = (byFloor[i.floor] || 0) + 1);
console.log('items', items.length, byFloor);
