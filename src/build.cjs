// Builds the guide from one source: src/head.html + src/body.html + src/tail.html, with the version
// from src/version.json. Writes index.html (the Pages site) and trifolium-guide.pdf at the repo root,
// so both always carry the same version. Usage: node src/build.cjs
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('C:/BUS/Trifolium_2026/node_modules/playwright');

const SRC = __dirname;
const ROOT = path.join(SRC, '..');
const PDF = path.join(ROOT, 'trifolium-guide.pdf');
const { version, date } = JSON.parse(fs.readFileSync(path.join(SRC, 'version.json'), 'utf8'));

const html = (fs.readFileSync(path.join(SRC, 'head.html'), 'utf8')
  + fs.readFileSync(path.join(SRC, 'body.html'), 'utf8')
  + fs.readFileSync(path.join(SRC, 'tail.html'), 'utf8'))
  .replace(/\{\{VERSION\}\}/g, version).replace(/\{\{DATE\}\}/g, date);

for (const m of html.matchAll(/src="(img\/[^"]+)"/g)) {
  if (!fs.existsSync(path.join(ROOT, m[1]))) { throw new Error('missing image ' + m[1]); }
}

async function renderPdf(browser, file, out) {
  const page = await browser.newPage();
  await page.goto('file:///' + file.replace(/\\/g, '/'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: out, format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: `<div style="width:100%;font-family:Arial,sans-serif;font-size:8px;color:#54614f;direction:rtl;text-align:right;padding:0 16mm;">המעבר למערכת טריפוליום החדשה · ${version}</div>`,
    footerTemplate: '<div style="width:100%;font-family:Arial,sans-serif;font-size:8.5px;color:#54614f;direction:rtl;text-align:center;">עמוד <span class="pageNumber"></span> מתוך <span class="totalPages"></span></div>',
  });
  await page.close();
}

(async () => {
  // Print loads every image up front; lazy images off screen never reach the PDF.
  const printHtml = html.replace(/ loading="lazy"/g, '');
  const coverCss = '<style>@page :first { margin: 0 } @media print { .cover { min-height: 0 !important; height: 297mm; box-sizing: border-box; padding: 34mm 26mm 24mm !important; overflow: hidden; } }</style>';
  const browser = await chromium.launch();

  // Pass 1: an invisible marker at the top of each chapter, found again in the PDF's text.
  const pass1 = printHtml
    .replace('</head>', coverCss + '<style>.chapter{position:relative}.pg-marker{position:absolute;top:0;left:0;font-size:2px;color:#fff;direction:ltr}</style></head>')
    .replace(/<section id="ch-(\d+)"([^>]*)>/g, (m, n) => `${m}<span class="pg-marker">QQCH${n}QQ</span>`);
  const tmp = path.join(ROOT, '_tmp.html');
  fs.writeFileSync(tmp, pass1);
  await renderPdf(browser, tmp, PDF);
  const pages = execFileSync('pdftotext', ['-enc', 'UTF-8', PDF, '-']).toString('utf8').split('\f');
  const pageOf = {};
  pages.forEach((t, i) => { for (const m of t.matchAll(/QQCH(\d+)QQ/g)) { pageOf['ch-' + m[1]] ??= i + 1; } });
  const chapters = [...html.matchAll(/<section id="(ch-\d+)"/g)].map((m) => m[1]);
  const missing = chapters.filter((c) => !pageOf[c]);
  if (missing.length) { throw new Error('no page found for ' + missing.join(', ')); }

  // Pass 2: the real page numbers in the contents.
  fs.writeFileSync(tmp, printHtml.replace('</head>', coverCss + '</head>')
    .replace(/<span class="toc-page" data-for="(ch-\d+)"><\/span>/g, (m, id) => `<span class="toc-page" data-for="${id}">${pageOf[id]}</span>`));
  await renderPdf(browser, tmp, PDF);
  await browser.close();
  fs.unlinkSync(tmp);

  // The web page: no page numbers, and each image with its real size so lazy images keep their place.
  const sized = html.replace(/<img ([^>]*?)src="(img\/[^"]+)"/g, (m, before, src) => {
    if (/ width=/.test(m)) { return m; }
    const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(ROOT, src)]).toString().trim().split(',');
    return `<img ${before}width="${w}" height="${h}" src="${src}"`;
  });
  fs.writeFileSync(path.join(ROOT, 'index.html'), sized.replace('</head>', '<style>img { height: auto; }</style></head>'));
  console.log(version, '·', date, '· pages:', pages.length - 1, JSON.stringify(pageOf), '· pdf bytes:', fs.statSync(PDF).size);
})().catch((e) => { console.error(e); process.exit(1); });
