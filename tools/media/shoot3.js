/* 采集第三批：镜头清单 / 对比有数据 / 二手行情 / 配镜头结果 / OOBE 公告关卡 */
const { chromium } = require('playwright');
const fs = require('fs');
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
    await p.waitForTimeout(580);
    if (!ok) console.log('  !! 未找到', sel, idx || 0);
    return ok;
  };
  const shot = async (name) => {
    await p.evaluate(() => {
      const m = document.getElementById('main'); if (m) m.scrollTop = 0;
      const sb = document.getElementById('sheetBody'); if (sb) sb.scrollTop = 0;
    });
    await p.waitForTimeout(420);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('  ✓', name);
  };
  const acts = async (tag) => {
    const r = await p.evaluate(() => ({
      nav: document.getElementById('navInline').textContent,
      h1: (document.querySelector('#view .head h1') || {}).textContent || null,
      sheet: document.getElementById('sheet').classList.contains('on'),
      sheetTitle: document.getElementById('sheetTitle').textContent,
      viewActs: Array.from(document.querySelectorAll('#view [data-act]'))
        .map(x => x.dataset.act + (x.dataset.v !== undefined ? '=' + x.dataset.v : '')).slice(0, 26),
      sheetActs: Array.from(document.querySelectorAll('#sheetBody [data-act]'))
        .map(x => x.dataset.act + (x.dataset.v !== undefined ? '=' + x.dataset.v : '')).slice(0, 26)
    }));
    console.log('[' + tag + ']', JSON.stringify(r));
    return r;
  };
  const goTab = async (t) => { await p.evaluate(tt => go(tt, { keepScroll: false }), t); await p.waitForTimeout(560); };
  const closeSheet = async () => {
    await p.evaluate(() => { const c = document.getElementById('sheetClose'); if (c) c.click(); });
    await p.waitForTimeout(460);
  };
  const sheetScroll = async (y) => {
    await p.evaluate(yy => { const sb = document.getElementById('sheetBody'); if (sb) sb.scrollTop = yy; }, y);
    await p.waitForTimeout(420);
  };

  /* ===== 机身详情 → 镜头清单 ===== */
  await goTab('gear');
  await tap('#view [data-act="cam-type"]', 0);
  await tap('#view [data-act="detail"]', 0);
  await acts('detail');
  /* 找「查看清单」按钮 */
  const hasList = await p.evaluate(() => {
    const el = Array.from(document.querySelectorAll('#sheetBody *')).find(x => x.children.length === 0 && /查看清单/.test(x.textContent));
    if (!el) return false;
    let n = el; while (n && !(n.dataset && n.dataset.act)) n = n.parentElement;
    if (!n) return false;
    n.scrollIntoView({ block: 'center' }); n.click(); return true;
  });
  console.log('查看清单', hasList);
  await p.waitForTimeout(900);
  await acts('lens-list');
  await shot('21-lens-list');
  await sheetScroll(700);
  await p.screenshot({ path: path.join(OUT, '22-lens-list-scroll.png') });
  console.log('  ✓ 22-lens-list-scroll');
  await closeSheet();
  if (await p.evaluate(() => document.getElementById('sheet').classList.contains('on'))) await closeSheet();

  /* ===== 对比：加两台 ===== */
  await goTab('gear');
  await tap('#view [data-act="cam-type"]', 0);
  await tap('#view [data-act="detail"]', 0);
  await tap('#sheetBody [data-act="cmp-add"]');
  await closeSheet();
  await tap('#view [data-act="detail"]', 1);
  await tap('#sheetBody [data-act="cmp-add"]');
  await closeSheet();
  await goTab('compare');
  await acts('compare2');
  await shot('23-compare-two');
  await p.evaluate(() => { const m = document.getElementById('main'); if (m) m.scrollTop = 620; });
  await p.waitForTimeout(450);
  await p.screenshot({ path: path.join(OUT, '24-compare-scroll.png') });
  console.log('  ✓ 24-compare-scroll');

  /* ===== 配镜头 ===== */
  await goTab('pick');
  await tap('#view [data-act="pick-mode"][data-v="lens"]');
  await acts('lens-mode');
  await shot('25-lens-mode');

  /* ===== 二手行情：找一个有二手价的机身 ===== */
  await goTab('gear');
  await tap('#view [data-act="cam-type"]', 0);
  await p.evaluate(() => {
    const c = (window.CAMS || window.DATA || []);
    return 0;
  });
  await tap('#view [data-act="detail"]', 3);
  await acts('detail-used');
  /* 打开 beta 以显示二手走势 */
  await p.evaluate(() => { if (window.state) state.beta = true; });
  await closeSheet();
  await tap('#view [data-act="detail"]', 3);
  await sheetScroll(900);
  await p.screenshot({ path: path.join(OUT, '26-used-market.png') });
  console.log('  ✓ 26-used-market');
  await closeSheet();

  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
