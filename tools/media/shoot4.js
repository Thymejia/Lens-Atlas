/* 补采：镜头清单展开 / 对比两台 / 二手行情 */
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

  const tap = async (sel, idx) => {
    const ok = await p.evaluate(([s, i]) => {
      const list = Array.from(document.querySelectorAll(s));
      const el = list[i || 0];
      if (!el) return false;
      el.scrollIntoView({ block: 'center' }); el.click(); return true;
    }, [sel, idx || 0]);
    await p.waitForTimeout(600);
    if (!ok) console.log('  !! 未找到', sel, idx || 0);
    return ok;
  };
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
  const goTab = async (t) => { await p.evaluate(tt => go(tt, { keepScroll: false }), t); await p.waitForTimeout(560); };
  const closeSheet = async () => {
    await p.evaluate(() => { const c = document.getElementById('sheetClose'); if (c) c.click(); });
    await p.waitForTimeout(480);
  };

  /* ===== 镜头清单展开 ===== */
  await goTab('gear');
  await tap('#view [data-act="cam-type"]', 0);
  await tap('#view [data-act="detail"]', 0);
  await tap('#fitBtn');
  await p.waitForTimeout(700);
  await p.evaluate(() => { const f = document.getElementById('fitBtn'); if (f) f.scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '21-lens-list.png') });
  console.log('  ✓ 21-lens-list');
  await p.evaluate(() => { const f = document.getElementById('fitBox'); if (f) f.scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '22-lens-list-scroll.png') });
  console.log('  ✓ 22-lens-list-scroll');
  await closeSheet();

  /* ===== 对比两台 ===== */
  await goTab('gear');
  await tap('#view [data-act="cam-type"]', 0);
  await tap('#view [data-act="detail"]', 0);
  await tap('#sheetBody [data-act="cmp-add"]');
  await closeSheet();
  await p.waitForTimeout(400);
  await tap('#view [data-act="detail"]', 2);
  await tap('#sheetBody [data-act="cmp-add"]');
  await closeSheet();
  await goTab('compare');
  await p.waitForTimeout(600);
  const cmpN = await p.evaluate(() => state.cmp.length);
  console.log('对比台数', cmpN);
  await shot('23-compare-two');
  await p.evaluate(() => { const m = document.getElementById('main'); if (m) m.scrollTop = 560; });
  await p.waitForTimeout(500);
  await p.screenshot({ path: path.join(OUT, '24-compare-scroll.png') });
  console.log('  ✓ 24-compare-scroll');

  /* ===== 二手行情（开 beta） ===== */
  await p.evaluate(() => { state.beta = true; });
  await goTab('gear');
  await tap('#view [data-act="cam-type"]', 0);
  /* 找一台有二手价的机身 */
  const idx = await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#view [data-act="detail"]'));
    const cams = DB.cams();
    for (let i = 0; i < rows.length; i++) {
      const id = rows[i].dataset.id || rows[i].dataset.v;
      const x = cams.find(c => c.id === id);
      if (x && x.priceUsed > 0) return i;
    }
    return 0;
  });
  console.log('二手价机身序号', idx);
  await tap('#view [data-act="detail"]', idx);
  await p.waitForTimeout(700);
  await sheetScroll(760);
  await p.screenshot({ path: path.join(OUT, '26-used-market.png') });
  console.log('  ✓ 26-used-market');
  await sheetScroll(1500);
  await p.screenshot({ path: path.join(OUT, '27-used-market2.png') });
  console.log('  ✓ 27-used-market2');
  await closeSheet();

  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
