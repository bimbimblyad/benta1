import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const docs = path.join(process.cwd(), 'docs');
const figures = [
  { title: 'Activity Diagram 1 - Checkout and Payment', image: 'activity-thesis-checkout-payment.png', note: 'Cash vs PayMongo (trust-gated), stock reservation, webhook handling.' },
  { title: 'Activity Diagram 2 - Meetup, Delivery and Completion', image: 'activity-thesis-fulfillment.png', note: 'Handover code validation, escrow release, review and trust update.' },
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
@page { size: A3 portrait; margin: 8mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; font-family: "Times New Roman", Times, serif; }
.page { page-break-after: always; text-align: center; }
.page:last-child { page-break-after: auto; }
h1 { font-size: 16px; margin: 0 0 4px; }
p { font-size: 10px; margin: 0 0 6px; color: #333; }
img { width: 100%; height: auto; }
.legend { font-size: 9px; margin-top: 4px; }
</style></head><body>
${figures
  .map(
    (f) => `<section class="page"><h1>${f.title}</h1><p>${f.note}</p><img src="${images[f.image]}"><div class="legend">Oval = start/end · Box = action · Diamond = decision.</div></section>`
  )
  .join('\n')}
</body></html>`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.pdf({
    path: path.join(docs, 'activity-thesis-combined.pdf'),
    format: 'A3',
    landscape: false,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '8mm', bottom: '8mm', left: '8mm', right: '8mm' },
  });
  console.log('Wrote docs/activity-thesis-combined.pdf');
} finally {
  await browser.close();
}
