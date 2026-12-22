# האפליקציות של Havivon

דף נחיתה (GitHub Pages) לכל האפליקציות: כרטיס קצר לכל אפליקציה בדף הבית, ודף פירוט עם
יתרונות, צילומי מסך והורדה.

אתר: https://havivon.github.io/Havivons-apps/

## מבנה

| קובץ / תיקייה | מה יש בו | מי מעדכן |
|---|---|---|
| `index.html`, `app.html`, `assets/` | האתר עצמו (Tailwind + Lucide, RTL, בהיר/כהה) | ידני |
| `data/apps.json` | גרסה, תאריך, קישור הורדה וגודל לכל אפליקציה | `sync.py` (לא לערוך ידנית) |
| `data/content.json` | שם, תיאור קצר וארוך, יתרונות, דרישות, הוראות התקנה | ידני |
| `data/screens.json` + `apps/<id>/` | אייקון וצילומי מסך (WebP, עד 1600px גובה) | ידני |
| `downloads/` | קבצי ההורדה (APK / HTML / ZIP) | `sync.py` |
| `web/<id>/` | עותק מתארח של כלי ווב מקומיים | `sync.py` |
| `sync-sources.json` | איפה נמצאת הבנייה העדכנית של כל אפליקציה | ידני |

מחלקת Tailwind חדשה בקובצי האתר: להריץ `python build-css.py` (בונה את `assets/tailwind.css`; אין Tailwind בדפדפן),
ולהעלות את `?v=` בקישורים ל-CSS ול-JS ב-`index.html` וב-`app.html`.
האתר מצויר מיד מהנתונים שנשמרו בביקור הקודם, ומתעדכן אם הקבצים ב-`data/` השתנו.

## סטטיסטיקות

`visits.html` (מוגן בסיסמה, לא מקושר מהאתר): כניסות, מבקרים, הורדות ופתיחות לכל אתר, עם מעבר ביניהם.

- `assets/stats.js` סופר. דף הבית ודפי האפליקציות טוענים אותו ישירות; לעותקים שב-`web/<id>/` מוסיף אותו `sync.py`
  בכל הרצה (`add_counter`), ולקובצי ההורדה לא. מי שמעתיק בנייה ל-`web/` ידנית: להריץ אחר כך `python sync.py <id>`.
- אתרים בריפו משלהם (`child-behavior`, `Whatsapp-incognito`, `zmaneitfila`, `newgame`) טוענים אותו מתוך ה-`index.html` שלהם.
- הנתונים בסכמה `stats` בפרויקט Supabase של CHKOBBA (`stats/schema.sql`). CHKOBBA סופר בעצמו
  (`private.site_visits`), והדוח קורא גם משם: שינוי בטבלה הזו מחייב לעדכן את `stats_report`.
- לא לתת לדף באתר שם שמתחיל ב-`s`: באנדרואיד SeeYouLater פותחת כל כתובת שמתחילה ב-`/Havivons-apps/s` (קישורי השיתוף שלה).
- שכחת סיסמה: השורה שבסוף `stats/schema.sql`.

## עדכון גרסה

```bash
python sync.py                  # כל האפליקציות
python sync.py pigeon           # רק אחת
python sync.py --push pigeon    # כולל commit + push
```

הסקריפט לוקח את הבנייה החדשה ביותר מהנתיבים ב-`sync-sources.json`, קורא את מספר הגרסה מתוך ה-APK
(או מקובץ ה-gradle), ומעדכן את `data/apps.json`. אפליקציות שמתפרסמות ב-GitHub Releases
(NewPlayer, BabyMonitor, Print My Bingo) מתעדכנות מה-Release האחרון.
ריפו פרטי (SeeYouLater): `"mirror": true` ב-`remote` מעתיק את ה-APK מה-Release ל-`downloads/<id>.apk`, כי מבקרים לא יכולים להוריד מריפו פרטי. לזה נדרש `GITHUB_TOKEN`.
אם ה-API של GitHub חוסם (60 בקשות לשעה), אפשר להגדיר `GITHUB_TOKEN`.

אפליקציה חדשה: להוסיף ל-`sync-sources.json`, ל-`data/content.json` ול-`data/screens.json`, ולהריץ sync.
`"hidden": "<סיבה>"` מוריד אפליקציה מהאתר בלי למחוק את ההגדרות שלה.
כלי ווב שיש לו גם אפליקציה (ממיר PDF): `"apk": ["<תבנית>"]` מוסיף כפתור הורדה שני של ה-APK, לצד ההורדה הראשית.
אתר שיושב בריפו משלו (Print My Bingo): `remote.host` מעתיק את הענף הראשי ל-`web/<id>/`, מסיר Analytics ופרסומות, הופך קישורים לקישורים יחסיים ואורז ZIP להורדה.
עם `"dir": "web"` ב-`remote.host` מועתקת רק התיקייה הזו מהריפו (אחורנית: המשחק ב-`web/`, וה-APK ב-`dist/`).

## צילומי מסך

- 3–5 מסכים, המסך הראשי ראשון, ממשק בעברית.
- אנדרואיד: באמולטור (AVD `Zochrim`), לא בטלפון האישי, עם נתוני דוגמה בלבד.
- ווב: viewport של טלפון (412×915, DPR 2).
- WebP באיכות 80, עד 1600px גובה. בלי מידע אישי (שמות, מספרים, הודעות).

---
Created By Havivon
