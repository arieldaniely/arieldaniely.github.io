# Ariel Daniely — Auto-Updating GitHub Portfolio

אתר פורטפוליו אישי ודפי **GitHub Pages** של [@arieldaniely](https://github.com/arieldaniely), שמתעדכן אוטומטית ישירות מ-GitHub ללא צורך בתחזוקה ידנית.

## מה כלול באתר?
- **סנכרון חי אוטומטי מ-GitHub API** — כל פרויקט חדש או דף GitHub Pages חדש שמופעל באחד המאגרים מופיע באתר אוטומטית.
- **תצוגת דפי GitHub Pages ייעודית** — כרטיסי דפדפן מעוצבים עם קישור ישיר לאתר החי, קישור לקוד המקור ו**תצוגה מקדימה חיה (Preview Modal)** בתוך האתר.
- **סייר פרויקטים מלא** — חיפוש מיידי, סינון לפי שפת תכנות, מיון (עודכנו לאחרונה / כוכבים / פיצולים / שם), וסינון לפי Forks ודפי Pages.
- **התפלגות שפות אינטראקטיבית** — סרגל חזותי של שפות התכנות בכל הפרויקטים (לחיצה מסננת את הפרויקטים).
- **תמיכה מלאה בעברית (RTL) ובאנגלית (LTR)** + **מצב כהה / בהיר** (Dark / Light).
- **גיבוי אוטומטי דרך GitHub Actions** — ה-Workflow ב-`.github/workflows/update-data.yml` מרענן קובץ Snapshot אחת ל-6 שעות כדי להבטיח שהאתר תמיד יעבוד מהר גם אם מגיעים למגבלת הקריאות של GitHub API.

## העלאה ל-GitHub Pages
1. העלה את הקבצים לריפוזיטורי `arieldaniely/arieldaniely.github.io` (ענף `main`).
2. היכנס ל-**Settings → Pages** וודא שהמקור מוגדר ל-`Deploy from a branch` (`main` / `/ (root)`).
3. האתר יעלה אוטומטית בכתובת: `https://arieldaniely.github.io/`.
