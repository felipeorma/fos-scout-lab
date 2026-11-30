// Renders report.html -> PDF (1600x900 pages) and one PNG per slide.
// Run from report-6-8/:  node scripts/render.js
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const LANG = process.env.REPORT_LANG || 'es';
const PDF = path.join(ROOT, LANG === 'es' ? 'Tarea9_El_6_y_el_8_Perfil_por_Posicion_ES.pdf' : 'Task9_The_6_and_the_8_Position_Specific_Profile_EN.pdf');
const PNG_DIR = path.join(ROOT, 'png_' + LANG);
const scale = Number(process.env.SCALE || 1);

(async () => {
  fs.mkdirSync(PNG_DIR, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: scale });
  await page.goto('file://' + path.join(ROOT, 'report_' + LANG + '.html'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + ' ' + f.weight));
  console.log('fonts loaded:', fonts.join(', '));
  const broken = await page.evaluate(() => [...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src));
  if (broken.length) console.log('BROKEN IMAGES:', broken);
  const slides = await page.$$('.slide');
  for (let i = 0; i < slides.length; i++) {
    await slides[i].screenshot({ path: path.join(PNG_DIR, `slide_${i + 1}.png`) });
  }
  // overflow / clipping report: any element whose text is wider/taller than its box
  const issues = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.slide').forEach((s, si) => {
      const sr = s.getBoundingClientRect();
      s.querySelectorAll('*').forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        if (r.right > sr.right + 1 || r.bottom > sr.bottom + 1 || r.left < sr.left - 1 || r.top < sr.top - 1)
          out.push(`slide ${si + 1}: <${el.tagName.toLowerCase()} class="${el.className}"> outside slide`);
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible')
          out.push(`slide ${si + 1}: <${el.tagName.toLowerCase()} class="${el.className}"> horizontal overflow`);
      });
    });
    return out;
  });
  console.log(issues.length ? issues.slice(0, 40).join('\n') : 'no elements outside slides');
  await page.pdf({ path: PDF, width: '1600px', height: '900px', printBackground: true, preferCSSPageSize: true });
  await browser.close();
  console.log('pdf:', PDF);
})();
