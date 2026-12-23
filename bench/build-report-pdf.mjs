// Converts report/REPORT.md into report/REPORT.pdf (A4) with headless Chrome.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { marked } from 'marked';
import puppeteer from 'puppeteer-core';
import { CHROME_PATH, ROOT } from './lib/config.mjs';

const reportDir = path.join(ROOT, 'report');
const md = fs.readFileSync(path.join(reportDir, 'REPORT.md'), 'utf8');
const body = marked.parse(md);
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Technical report</title><style>
  @page { size: A4; margin: 20mm 18mm 20mm 18mm; }
  body { font-family: 'Times New Roman', Times, serif; font-size: 12pt; line-height: 1.4; color: #111; }
  h1 { font-size: 19pt; margin: 0 0 4pt; line-height: 1.2; }
  h2 { font-size: 14pt; margin: 16pt 0 6pt; break-after: avoid; border-bottom: 1px solid #bbb; padding-bottom: 2pt; }
  h3 { font-size: 12pt; margin: 12pt 0 4pt; break-after: avoid; }
  p { margin: 0 0 6pt; text-align: justify; }
  ul, ol { margin: 0 0 6pt; padding-left: 18pt; } li { margin-bottom: 2pt; }
  table { border-collapse: collapse; width: 100%; margin: 6pt 0 10pt; font-size: 9.5pt; break-inside: avoid; font-family: Arial, Helvetica, sans-serif; }
  th, td { border: 1px solid #c8c8c8; padding: 3pt 5pt; vertical-align: top; }
  th { background: #f0f0f0; text-align: left; }
  td[align='right'], th[align='right'] { white-space: nowrap; }
  code { font-family: Menlo, Consolas, monospace; font-size: 9pt; background: #f4f4f4; padding: 0 2pt; border-radius: 2px; }
  pre { background: #f6f6f6; padding: 6pt 8pt; font-size: 8.5pt; line-height: 1.3; border-radius: 3px; break-inside: avoid; white-space: pre-wrap; }
  pre code { background: none; padding: 0; }
  img { max-width: 100%; display: block; margin: 6pt auto 2pt; border: 1px solid #ddd; }
  p[align='center'] { text-align: center; break-inside: avoid; }
  p[align='center'] img { display: inline-block; width: 49%; margin: 0; vertical-align: top; }
  p:has(> em:only-child):has(+ table) { break-after: avoid; }
  em { color: #333; }
  p:has(> img) > em, p[align] + p > em:only-child { display: block; text-align: center; font-size: 9.5pt; }
  blockquote { margin: 6pt 0; padding: 2pt 10pt; border-left: 3px solid #999; color: #333; }
  hr { border: none; border-top: 1px solid #bbb; margin: 10pt 0; }
  .pagebreak { break-before: page; }
</style></head><body>${body}</body></html>`;
const htmlFile = path.join(reportDir, '.report.html');
fs.writeFileSync(htmlFile, html);
const browser = await puppeteer.launch({ executablePath: CHROME_PATH, headless: true });
const page = await browser.newPage();
await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'networkidle0' });
await page.pdf({
  path: path.join(reportDir, 'REPORT.pdf'),
  format: 'A4',
  printBackground: true,
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: '<div style="font-size:8pt;width:100%;text-align:center;color:#666;"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
  margin: { top: '18mm', bottom: '18mm', left: '18mm', right: '18mm' },
});
await browser.close();
fs.rmSync(htmlFile);
console.log('[report] wrote report/REPORT.pdf');
