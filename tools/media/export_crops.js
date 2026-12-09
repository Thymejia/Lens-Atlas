const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ headless: true, args: ['--force-device-scale-factor=1'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await p.goto('file:///workspace/Lens-Atlas-%E4%BA%A7%E5%93%81%E6%BC%94%E7%A4%BA.html');
  await p.waitForTimeout(1200);
  const out = {};
  for (const idx of [10, 11, 12, 13, 18]) {
    await p.evaluate(i => DECK.go(i), idx);
    await p.waitForTimeout(1800);           // 等 simIn 动画结束，取稳定态
    const r = await p.evaluate(() => {
      const s = document.querySelector('.slide.on .screen');
      const q = e => { const x = e.getBoundingClientRect(); return [Math.round(x.left), Math.round(x.top), Math.round(x.width), Math.round(x.height)]; };
      return s ? q(s) : null;
    });
    out[idx + 1] = r;
    console.log('第' + (idx + 1) + '页 稳定态屏幕框 =', r ? r.join(',') : 'null');
  }
  fs.writeFileSync('/root/.codebuddy/artifact/2f8a7d30-9c21-4f0b-1d8a-b0f48e43f000/crops.json', JSON.stringify(out));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
