const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--force-device-scale-factor=1'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await p.goto('file:///workspace/Lens-Atlas-%E4%BA%A7%E5%93%81%E6%BC%94%E7%A4%BA.html');
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => {
    const slides = Array.from(document.querySelectorAll('#deck .slide'));
    return slides.map((s, i) => {
      const tr = s.querySelector('.scroller .track');
      const sc = s.querySelector('.screen');
      const h2 = s.querySelector('h1, h2, .h2');
      const cs = tr ? getComputedStyle(tr) : null;
      return {
        idx: i, page: i + 1,
        sec: s.dataset.sec || '',
        title: h2 ? h2.textContent.trim().replace(/\s+/g, ' ').slice(0, 22) : '',
        hasScreen: !!sc, hasTrack: !!tr,
        sdist: tr ? cs.getPropertyValue('--sdist').trim() : '',
        sdur: tr ? cs.getPropertyValue('--sdur').trim() : '',
        screen: sc ? (r => [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)])(sc.getBoundingClientRect()) : null
      };
    });
  });
  console.log('页 | 章节 | 标题 | 屏幕 | track | sdist/sdur');
  for (const r of rows) {
    console.log(String(r.page).padStart(2), '|', String(r.sec).padEnd(4), '|', r.title.padEnd(24), '|',
      (r.hasScreen ? '有' : '无'), '|', (r.hasTrack ? (r.sdist + ' / ' + r.sdur) : '-'), '|',
      r.screen ? r.screen.join(',') : '');
  }
  fs.writeFileSync('/root/.codebuddy/artifact/2f8a7d30-9c21-4f0b-1d8a-b0f48e43f000/pages.json', JSON.stringify(rows, null, 1));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
