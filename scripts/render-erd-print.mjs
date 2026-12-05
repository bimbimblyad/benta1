import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const docs = path.join(process.cwd(), 'docs');
const figures = [
  {
    title: 'Figure A. e-benTAU Core Marketplace and Payment ERD',
    image: 'erd-thesis-core-gv.png',
    note: 'Identity, business, listing, order, escrow, wallet, review, and moderation entities.',
  },
  {
    title: 'Figure B. e-benTAU Community, Tutoring, and Moderation ERD',
    image: 'erd-thesis-community-gv.png',
    note: 'Needs board, tutoring, events, promotions, messaging, reports, sanctions, and appeals.',
  },
];

const images = Object.fromEntries(
  await Promise.all(
    figures.map(async (f) => [
      f.image,
      'data:image/png;base64,' + (await fs.readFile(path.join(docs, f.image))).toString('base64'),
    ])
  )
);

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A3 landscape; margin: 8mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; font-family: "Times New Roman", Times, serif; }
.page { page-break-after: always; text-align: center; }
.page:last-child { page-break-after: auto; }
h1 { font-size: 18px; margin: 0 0 4px; }
p { font-size: 11px; margin: 0 0 8px; color: #333; }
img { width: 100%; height: auto; }
.legend { font-size: 9.5px; margin-top: 4px; }
</style></head><body>
${figures
  .map(
    (f) => `<section class="page"><h1>${f.title}</h1><p>${f.note}</p><img src="${images[f.image]}"><div class="legend">PK primary key · FK foreign key · UK unique key · 1 exactly one · 0..1 zero or one · 0..* zero or more · 1..* one or more · crow's foot marks the many end.</div></section>`
  )
  .join('\n')}
</body></html>`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.pdf({
    path: path.join(docs, 'erd-thesis-combined-gv.pdf'),
    format: 'A3',
    landscape: true,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '8mm', bottom: '8mm', left: '8mm', right: '8mm' },
  });
  console.log('Wrote docs/erd-thesis-combined-gv.pdf');
} finally {
  await browser.close();
}
