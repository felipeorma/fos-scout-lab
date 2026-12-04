const { chromium } = require('playwright');
const path = require('path'); const fs = require('fs');
const ROOT = path.resolve(__dirname, '..');
(async () => {
  fs.mkdirSync(path.join(ROOT, 'png'), { recursive: true });
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(ROOT, 'report.html'), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const broken = await page.evaluate(() => [...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src));
  if (broken.length) console.log('BROKEN IMAGES:', broken);
  const slides = await page.$$('.slide');
  for (let i = 0; i < slides.length; i++) await slides[i].screenshot({ path: path.join(ROOT, 'png', `slide_${i + 1}.png`) });
  const over = await page.evaluate(() => { const out = []; document.querySelectorAll('.slide').forEach((s, si) => { const sb = s.getBoundingClientRect(); s.querySelectorAll('.card,.ftr,.body').forEach(e => { const r = e.getBoundingClientRect(); if (e.scrollHeight > e.clientHeight + 2 && !e.classList.contains('slide')) out.push(`slide ${si + 1}: ${e.className} scroll ${e.scrollHeight} > ${e.clientHeight}`); if (r.bottom > sb.bottom + 1) out.push(`slide ${si + 1}: ${e.className} below the slide`); }); }); return out; });
  console.log(over.length ? over.join('\n') : 'no overflow');
  await page.pdf({ path: path.join(ROOT, 'Scouting_Carlos_Sosa_Deportivo_Tachira.pdf'), width: '1600px', height: '900px', printBackground: true });
  console.log('pdf ok'); await b.close();
})();
