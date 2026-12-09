/* 补采对比两台 + 二手行情（用内部状态直接加对比，走真实渲染） */
const { chromium } = require('playwright');
const path = require('path');
const OUT = '/workspace/site-assets/shots';
const URL = 'file:///workspace/Lens-Atlas-%E7%BB%93%E4%B8%9A%E7%89%88-%E6%BA%90%E7%A0%81.html';

(async () => {
  const b = await chromium.launch({ headless: true });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  await p.addInitScript(() => { localStorage.setItem('oobeDone', '1'); });
  await p.goto(URL);
  await p.waitForTimeout(1800);

  const shot = async (name) => {
    await p.evaluate(() => {
      const m = document.getElementById('main'); if (m) m.scrollTop = 0;
      const sb = document.getElementById('sheetBody'); if (sb) sb.scrollTop = 0;
    });
    await p.waitForTimeout(450);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('  ✓', name);
  };
  const sheetScroll = async (y) => {
    await p.evaluate(yy => { const sb = document.getElementById('sheetBody'); if (sb) sb.scrollTop = yy; }, y);
    await p.waitForTimeout(450);
  };

  /* ===== 对比：挑三台热门机身 ===== */
  const cmpInfo = await p.evaluate(() => {
    const cams = DB.cams();
    const want = ['Canon EOS R6 Mark II', 'Sony A7 IV', 'Nikon Z6 II', 'Fujifilm X-T5'];
    const picked = [];
    want.forEach(w => {
      const x = cams.find(c => c.name === w) || cams.find(c => c.name.indexOf(w.split(' ').pop()) >= 0);
      if (x) picked.push(x);
    });
    state.cmp = picked.map(x => 'cam:' + x.id);
    store.set('cmp', JSON.stringify(state.cmp));
    state.beta = true;
    go('compare', { keepScroll: false });
    return picked.map(x => x.name);
  });
  console.log('对比机型', JSON.stringify(cmpInfo));
  await p.waitForTimeout(900);
  await shot('23-compare-three');
  await p.evaluate(() => { const m = document.getElementById('main'); if (m) m.scrollTop = 520; });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '24-compare-scroll.png') });
  console.log('  ✓ 24-compare-scroll');
  await p.evaluate(() => { const m = document.getElementById('main'); if (m) m.scrollTop = 1100; });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '25-compare-scroll2.png') });
  console.log('  ✓ 25-compare-scroll2');

  /* ===== 二手行情：找一台有二手价的机身 ===== */
  const used = await p.evaluate(() => {
    const cams = DB.cams();
    const x = cams.filter(c => c.priceUsed > 0 && c.priceNew > 0 && /Canon EOS|Sony A7|Nikon Z/.test(c.name))
      .sort((a, c2) => c2.priceUsed - a.priceUsed)[0] || cams.find(c => c.priceUsed > 0);
    state.beta = true;
    openDetail('cam', x.id);
    return { name: x.name, priceNew: x.priceNew, priceUsed: x.priceUsed };
  });
  console.log('二手机型', JSON.stringify(used));
  await p.waitForTimeout(900);
  await sheetScroll(700);
  await p.screenshot({ path: path.join(OUT, '26-used-market.png') });
  console.log('  ✓ 26-used-market');
  await sheetScroll(1400);
  await p.screenshot({ path: path.join(OUT, '27-used-market2.png') });
  console.log('  ✓ 27-used-market2');

  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
