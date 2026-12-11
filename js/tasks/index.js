// מיפוי סוג משימה → מודול
import * as learnCard from './learnCard.js';
import * as pairs from './pairs.js';
import * as enHe from './enHe.js';
import * as heEn from './heEn.js';
import * as listen from './listen.js';
import * as cloze from './cloze.js';
import * as sentence from './sentence.js';
import * as family from './family.js';
import * as sort from './sort.js';
import * as haveHas from './haveHas.js';
import * as v3 from './v3.js';
import * as tiles from './tiles.js';
import * as gapDrop from './gapDrop.js';
import * as detective from './detective.js';

export const TASKS = { 1: learnCard, 2: pairs, 3: enHe, 4: heEn, 5: listen, 6: cloze, 7: sentence, 8: family, 9: sort, 10: haveHas, 11: v3, 12: tiles, 13: gapDrop, 14: detective };
export const TASK_NAMES = { 1: 'כרטיס לימוד', 2: 'התאמת זוגות', 3: 'בחירה EN→HE', 4: 'בחירה HE→EN', 5: 'האזן ובחר', 6: 'השלמת משפט', 7: 'תרגום משפט', 8: 'משפחות מילים', 9: 'מיון לקטגוריות', 10: 'have או has?', 11: 'מכונת V3', 12: 'בניית משפט', 13: 'מילת זמן למקומה', 14: 'בלש הזמנים' };
