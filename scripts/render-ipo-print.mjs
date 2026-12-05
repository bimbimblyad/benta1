import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const docs = path.join(process.cwd(), 'docs');
const imgPath = path.join(docs, 'ipo-thesis.png');
const b64 = (await fs.readFile(imgPath)).toString('base64');

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@page { size: A3 portrait; margin: 10mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; font-family: "Times New Roman", Times, serif; }
.page { text-align: center; }
h1 { font-size: 16px; margin: 0 0 4px; }
p { font-size: 10px; margin: 0 0 6px; color: #333; }
img { width: 100%; height: auto; }
</style></head><body>
<section class="page">
  <h1>Input-Process-Output (IPO) Diagram of e-benTAU</h1>
  <p>Principal inputs, processing in the route handlers, and system outputs.</p>
  <img src="data:image/png;base64,${b64}">
</section>
</body></html>`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
  await page.pdf({
    path: path.join(docs, 'ipo-thesis-print.pdf'),
    format: 'A3',
    landscape: false,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
  });
  console.log('Wrote docs/ipo-thesis-print.pdf');
} finally {
  await browser.close();
}
