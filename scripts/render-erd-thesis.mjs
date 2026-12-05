import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const root = process.cwd();
const docs = path.join(root, 'docs');
const mermaidJs = await fs.readFile(
  'C:/Users/Kentlee/AppData/Local/Temp/opencode/mermaid.min.js',
  'utf8'
);

const diagrams = [
  {
    id: 'conceptual',
    source: 'erd-thesis-conceptual.mmd',
    title: 'e-benTAU Conceptual Entity-Relationship Diagram',
    subtitle:
      'High-level entities and relationships across identity, marketplace, payments, community, tutoring, messaging, and moderation.',
  },
  {
    id: 'core',
    source: 'erd-thesis-core.mmd',
    title: 'e-benTAU Core Marketplace and Payment ERD',
    subtitle:
      'Identity, business, listing, order, escrow, wallet, review, and moderation entities derived from the Prisma schema.',
  },
  {
    id: 'community',
    source: 'erd-thesis-community.mmd',
    title: 'e-benTAU Community, Tutoring, and Moderation ERD',
    subtitle:
      'Needs board, tutoring, events, promotions, messaging, reports, sanctions, appeals, and audit entities derived from the Prisma schema.',
  },
];

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function shell({ title, subtitle, diagram, extraClass = '' }) {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A3 landscape; margin: 10mm; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; }
  body { width: max-content; min-width: 100%; font-family: "Times New Roman", Times, serif; color: #111; }
  .sheet {
    display: inline-block;
    padding: 34px 42px 26px;
    background: #fff;
    ${extraClass}
  }
  h1 {
    margin: 0 0 4px;
    text-align: center;
    font-size: 27px;
    line-height: 1.2;
    letter-spacing: 0.2px;
  }
  .subtitle {
    margin: 0 0 20px;
    text-align: center;
    font-size: 13px;
    line-height: 1.35;
    color: #333;
    max-width: 1100px;
  }
  .mermaid { text-align: center; }
  .mermaid svg { max-width: none; height: auto; }
  .legend {
    margin-top: 18px;
    padding-top: 10px;
    border-top: 1px solid #888;
    text-align: center;
    font-size: 11.5px;
    line-height: 1.6;
    color: #222;
  }
  .legend span { display: inline-block; margin: 0 9px; white-space: nowrap; }
  .source {
    margin-top: 6px;
    text-align: center;
    font-size: 10.5px;
    color: #555;
    font-style: italic;
  }
  @media print {
    .sheet { padding: 0; }
    .mermaid svg { max-width: 100%; height: auto; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <h1>${escapeHtml(title)}</h1>
    <div class="subtitle">${escapeHtml(subtitle)}</div>
    <pre class="mermaid">${escapeHtml(diagram)}</pre>
    <div class="legend">
      <span><b>PK</b> primary key</span>
      <span><b>FK</b> foreign key</span>
      <span><b>UK</b> unique key</span>
      <span><b>||</b> exactly one</span>
      <span><b>o|</b> zero or one</span>
      <span><b>o{</b> zero or more</span>
      <span><b>|{</b> one or more</span>
    </div>
    <div class="source">Source: prisma/schema.prisma · e-benTAU thesis manuscript</div>
  </div>
  <script>${mermaidJs}</script>
  <script>
    mermaid.initialize({
      startOnLoad: true,
      theme: 'base',
      securityLevel: 'loose',
      themeVariables: {
        fontFamily: '"Times New Roman", Times, serif',
        fontSize: '15px',
        primaryColor: '#eef4ff',
        primaryTextColor: '#111111',
        primaryBorderColor: '#4b6b9a',
        lineColor: '#555555',
        secondaryColor: '#f7f7f7',
        tertiaryColor: '#ffffff'
      },
      er: {
        diagramPadding: 18,
        entityPadding: 9,
        useMaxWidth: false
      }
    });
  </script>
</body>
</html>`;
}

async function render(browser, spec, source) {
  const page = await browser.newPage({
    viewport: { width: 1800, height: 1200 },
    deviceScaleFactor: 2,
  });

  await page.setContent(shell({ ...spec, diagram: source }), { waitUntil: 'load' });
  await page.waitForSelector('.mermaid svg', { timeout: 30000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });

  const size = await page.evaluate(() => {
    const sheet = document.querySelector('.sheet');
    const rect = sheet.getBoundingClientRect();
    return {
      width: Math.ceil(Math.max(rect.width, document.body.scrollWidth)),
      height: Math.ceil(Math.max(rect.height, document.body.scrollHeight)),
    };
  });

  await page.setViewportSize({
    width: Math.max(1200, Math.min(size.width, 7000)),
    height: Math.max(800, Math.min(size.height, 7000)),
  });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  const png = path.join(docs, `erd-thesis-${spec.id}.png`);
  const pdf = path.join(docs, `erd-thesis-${spec.id}.pdf`);
  await page.screenshot({ path: png, fullPage: true });
  await page.pdf({
    path: pdf,
    format: 'A3',
    landscape: true,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
  });

  const finalSize = await page.evaluate(() => ({
    width: document.body.scrollWidth,
    height: document.body.scrollHeight,
  }));

  await page.close();
  return { ...spec, png, pdf, size: finalSize };
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const results = [];
  for (const spec of diagrams) {
    const source = await fs.readFile(path.join(docs, spec.source), 'utf8');
    results.push(await render(browser, spec, source));
  }

  // Combined PDF with one diagram per page.
  const combinedPage = await browser.newPage({
    viewport: { width: 1800, height: 1200 },
    deviceScaleFactor: 2,
  });
  const core = await fs.readFile(path.join(docs, 'erd-thesis-core.mmd'), 'utf8');
  const community = await fs.readFile(path.join(docs, 'erd-thesis-community.mmd'), 'utf8');
  const combinedHtml = shell({
    title: 'e-benTAU Entity-Relationship Diagrams',
    subtitle: 'Core marketplace and payment ERD · Community, tutoring, and moderation ERD',
    diagram: core,
  }).replace(
    '</body>',
    `</body>`
  );
  // Render the combined document as two explicit sheets.
  const combined = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { size: A3 landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: #fff; }
    body { font-family: "Times New Roman", Times, serif; color: #111; }
    .page { page-break-after: always; padding: 0; }
    .page:last-child { page-break-after: auto; }
    h1 { margin: 0 0 4px; text-align: center; font-size: 24px; }
    .subtitle { margin: 0 0 14px; text-align: center; font-size: 12px; color: #333; }
    .mermaid { text-align: center; }
    .mermaid svg { max-width: 100%; height: auto; }
    .legend { margin-top: 10px; padding-top: 8px; border-top: 1px solid #888; text-align: center; font-size: 10.5px; }
    .legend span { display: inline-block; margin: 0 7px; white-space: nowrap; }
    .source { margin-top: 4px; text-align: center; font-size: 9.5px; color: #555; font-style: italic; }
  </style></head><body>
  <section class="page">
    <h1>${escapeHtml(diagrams[0].title)}</h1>
    <div class="subtitle">${escapeHtml(diagrams[0].subtitle)}</div>
    <pre class="mermaid">${escapeHtml(core)}</pre>
    <div class="legend"><span><b>PK</b> primary key</span><span><b>FK</b> foreign key</span><span><b>UK</b> unique key</span><span><b>||</b> exactly one</span><span><b>o|</b> zero or one</span><span><b>o{</b> zero or more</span><span><b>|{</b> one or more</span></div>
    <div class="source">Source: prisma/schema.prisma · e-benTAU thesis manuscript</div>
  </section>
  <section class="page">
    <h1>${escapeHtml(diagrams[1].title)}</h1>
    <div class="subtitle">${escapeHtml(diagrams[1].subtitle)}</div>
    <pre class="mermaid">${escapeHtml(community)}</pre>
    <div class="legend"><span><b>PK</b> primary key</span><span><b>FK</b> foreign key</span><span><b>UK</b> unique key</span><span><b>||</b> exactly one</span><span><b>o|</b> zero or one</span><span><b>o{</b> zero or more</span><span><b>|{</b> one or more</span></div>
    <div class="source">Source: prisma/schema.prisma · e-benTAU thesis manuscript</div>
  </section>
  <script>${mermaidJs}</script>
  <script>mermaid.initialize({ startOnLoad: true, theme: 'base', securityLevel: 'loose', themeVariables: { fontFamily: '"Times New Roman", Times, serif', fontSize: '14px', primaryColor: '#eef4ff', primaryTextColor: '#111111', primaryBorderColor: '#4b6b9a', lineColor: '#555555', secondaryColor: '#f7f7f7', tertiaryColor: '#ffffff' }, er: { diagramPadding: 16, entityPadding: 8, useMaxWidth: false } });</script>
  </body></html>`;
  await combinedPage.setContent(combined, { waitUntil: 'load' });
  await combinedPage.waitForSelector('.mermaid svg', { timeout: 30000 });
  await combinedPage.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const combinedPdf = path.join(docs, 'erd-thesis-combined.pdf');
  await combinedPage.pdf({
    path: combinedPdf,
    format: 'A3',
    landscape: true,
    printBackground: true,
    preferCSSPageSize: true,
    margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' },
  });
  await combinedPage.close();

  console.log(JSON.stringify({ results, combinedPdf }, null, 2));
} finally {
  await browser.close();
}
