/* 采集第二批：详情页 / 镜头清单 / 对比 / 器材库 / 搜索 / 设置 / 二手 */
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
    await p.waitForTimeout(560);
    if (!ok) console.log('  !! 未找到', sel, idx || 0);
    return ok;
  };
  const shot = async (name, keepScroll) => {
    await p.evaluate((k) => {
      if (k) return;
      const m = document.getElementById('main'); if (m) m.scrollTop = 0;
      const sb = document.getElementById('sheetBody'); if (sb) sb.scrollTop = 0;
    }, !!keepScroll);
    await p.waitForTimeout(420);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('  ✓', name);
  };
  const acts = async (tag) => {
    const r = await p.evaluate(() => ({
      nav: document.getElementById('navInline').textContent,
      sheet: document.getElementById('sheet').classList.contains('on'),
      sheetTitle: document.getElementById('sheetTitle').textContent,
      h1: (document.querySelector('#view .head h1') || {}).textContent || null,
      acts: Array.from(document.querySelectorAll('#view [data-act]'))
        .map(x => x.dataset.act + (x.dataset.v !== undefined ? '=' + x.dataset.v : '')).slice(0, 30),
      sheetActs: Array.from(document.querySelectorAll('#sheetBody [data-act]'))
        .map(x => x.dataset.act + (x.dataset.v !== undefined ? '=' + x.dataset.v : '')).slice(0, 30)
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

  /* ===== 器材库首页 ===== */
  await goTab('gear');
  await acts('gear');
  await shot('11-gear-home');

  /* ===== 可换镜头机身列表 ===== */
  await tap('#view [data-act="cam-type"]', 0);
  await acts('cam-list');
  await shot('12-cam-list');

  /* ===== 机身详情 ===== */
  await tap('#view [data-act="detail"]', 0);
  await acts('detail');
  await shot('13-detail-top');
  await sheetScroll(520);
  await shot('14-detail-spec', true);
  await sheetScroll(1100);
  await shot('15-detail-more', true);

  /* 详情页里的镜头清单 / 跳转 */
  const sa = await p.evaluate(() => Array.from(document.querySelectorAll('#sheetBody [data-act]')).map(x => x.dataset.act + '=' + (x.dataset.v || '')));
  console.log('sheetActs', JSON.stringify(sa));
  await closeSheet();

  /* ===== 搜索：600D ===== */
  await goTab('gear');
  await p.evaluate(() => { const a = document.getElementById('navAction'); if (a) a.click(); });
  await p.waitForTimeout(520);
  await acts('search-open');
  const typed = await p.evaluate(() => {
    const inp = document.querySelector('#view input[type="search"], #view input[type="text"], #view .search input');
    if (!inp) return null;
    inp.focus(); inp.value = '600D';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    return inp.className + '|' + inp.id;
  });
  console.log('typed', typed);
  await p.waitForTimeout(700);
  await acts('search-600d');
  await shot('16-search-600d');

  /* ===== 对比页 ===== */
  await goTab('compare');
  await acts('compare');
  await shot('17-compare-empty');

  /* ===== 我的 ===== */
  await goTab('mine');
  await acts('mine');
  await shot('18-mine');

  /* ===== 设置 ===== */
  await tap('#view [data-act="open-settings"]');
  await acts('settings');
  await shot('19-settings-top');
  await p.evaluate(() => { const m = document.getElementById('main'); if (m) m.scrollTop = 99999; });
  await p.waitForTimeout(450);
  await shot('20-settings-bottom', true);

  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
