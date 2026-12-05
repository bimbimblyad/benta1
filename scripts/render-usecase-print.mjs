import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const docs = path.join(process.cwd(), 'docs');
const imgPath = path.join(docs, 'usecase-thesis-full.png');
const b64 = (await fs.readFile(imgPath)).toString('base64');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A3 portrait; margin: 8mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; font-family: "Times New Roman", Times, serif; }
.page { text-align: center; }
h1 { font-size: 16px; margin: 0 0 4px; }
p { font-size: 10px; margin: 0 0 6px; color: #333; }
img { width: 100%; height: auto; }
.legend { font-size: 9px; margin-top: 4px; }
</style></head><body>
<section class="page">
  <h1>e-benTAU UML Use Case Diagram</h1>
  <p>Single full diagram: actors, use cases, include/extend dependencies, and the system boundary.</p>
  <img src="data:image/png;base64,${b64}">
  <div class="legend">Oval = use case · Box = actor · Dashed arrow = include/extend · Rectangle = system boundary / package.</div>
</section>
</body></html>`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.pdf({
    path: path.join(docs, 'usecase-thesis-full-print.pdf'),
    format: 'A3',
    landscape: false,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '8mm', bottom: '8mm', left: '8mm', right: '8mm' },
  });
  console.log('Wrote docs/usecase-thesis-full-print.pdf');
} finally {
  await browser.close();
}
