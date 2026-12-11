# Passport Quest

משחק דפדפן לתרגול 96 מילים באנגלית ו-Present Perfect, לחטיבת הביניים. ממשק בעברית, תוכן באנגלית, מותאם קודם כול לטלפון.

**לשחק:** https://ugilboa77-rgb.github.io/passport-quest/

## מה יש במשחק
- 5 מחוזות מילים ומגדל זמן עם 5 קומות של Present Perfect.
- 14 סוגי משימות: בחירה, גרירה, התאמה והאזנה. **אין אף משימת הקלדה או איות.**
- חזרה מרווחת (Leitner, 5 תאים). מילה "בשליטה" אחרי 3 סוגי משימות, מהם אחד בהקשר.
- המשחק נגמר רק כשכל 96 המילים בשליטה וכל 5 הקומות הושלמו. אז נפתחים יומן המסע ותעודת הסיום.
- ההתקדמות נשמרת במכשיר. קוד גיבוי (בהגדרות) מעביר אותה למכשיר אחר.
- תעודת מסע לצילום או להדפסה, להגשה ב-Google Classroom.
- תצוגה מקדימה למורה של כל סוג משימה: `#/demo/<מספר משימה>:<מזהה>`, למשל `#/demo/6:contribute` או `#/demo/12:g1-015`.

## פיתוח
```
npm install
npm run serve        # http://localhost:4173
npm test             # בדיקות יחידה + Playwright (Pixel 7, iPhone 13, Desktop Chrome)
```
אתר סטטי בלי שלב build: HTML, CSS ו-JavaScript (ES modules). פריטי הדקדוק נוצרים מ-`tools/build-grammar.mjs`.

מסמכים: [אפיון](docs/SPEC.md) · [החלטות](docs/DECISIONS.md) · [התקדמות](docs/PROGRESS.md)
