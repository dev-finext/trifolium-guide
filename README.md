# המעבר למערכת טריפוליום החדשה: מדריך למטפל

- לקריאה באתר: https://dev-finext.github.io/trifolium-guide/
- להורדה כ-PDF: [trifolium-guide.pdf](trifolium-guide.pdf)

כל צילומי המסך במדריך הם של נתוני הדגמה בלבד.

## מקור אחד, שתי גרסאות זהות

האתר (`index.html`) וה-PDF נבנים יחד מאותו מקור, בתיקייה `src/`:

- `src/body.html`: התוכן. כאן עורכים.
- `src/head.html`: העיצוב. `src/tail.html`: התפריט באתר.
- `src/version.json`: מספר הגרסה והתאריך, שמופיעים בשער ובתחתית של שניהם.

לעדכון: עורכים את `src/`, מעלים את מספר הגרסה, מריצים `node src/build.cjs`, ומכניסים את `index.html` ואת `trifolium-guide.pdf` לאותו commit. לא עורכים את `index.html` ישירות.

הבנייה צריכה Playwright (מתוך `C:/BUS/Trifolium_2026/node_modules`), `pdftotext` ו-`ffprobe`.
