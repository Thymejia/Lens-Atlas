/* 采集 Lens Atlas 真实界面截图：全程走真实点击路径，不改源码 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = '/workspace/site-assets/shots';
const URL = 'file:///workspace/Lens-Atlas-%E7%BB%93%E4%B8%9A%E7%89%88-%E6%BA%90%E7%A0%81.html';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch({ headless: true });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 140)); });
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
    await p.waitForTimeout(540);
    if (!ok) console.log('  !! 未找到', sel, idx || 0);
    return ok;
  };
  const shot = async (name) => {
    await p.evaluate(() => {
      const m = document.getElementById('main'); if (m) m.scrollTop = 0;
      const sb = document.getElementById('sheetBody'); if (sb) sb.scrollTop = 0;
    });
    await p.waitForTimeout(400);
    await p.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('  ✓', name);
  };
  const acts = async (tag) => {
    const r = await p.evaluate(() => ({
      nav: document.getElementById('navInline').textContent,
      step: (window.state && state.step) || null,
      pm: (window.state && state.pm) || null,
      mtStep: (window.state && state.mt && state.mt.step) || null,
      rankView: !!(window.state && state.rankView),
      sheet: document.getElementById('sheet').classList.contains('on'),
      sheetTitle: document.getElementById('sheetTitle').textContent,
      h1: (document.querySelector('#view .head h1') || {}).textContent || null,
      acts: Array.from(document.querySelectorAll('#view [data-act]'))
        .map(x => x.dataset.act + (x.dataset.v !== undefined ? '=' + x.dataset.v : '')).slice(0, 36)
    }));
    console.log('[' + tag + ']', JSON.stringify(r));
    return r;
  };
  const goTab = async (t) => { await p.evaluate(tt => go(tt, { keepScroll: false }), t); await p.waitForTimeout(540); };
  const closeSheet = async () => {
    await p.evaluate(() => { const c = document.getElementById('sheetClose'); if (c) c.click(); });
    await p.waitForTimeout(450);
  };
  /* 通用作答：点当前题的选项；单选自动跳题，多选取前 2 个再点下一步 */
  const answer = async () => {
    return await p.evaluate(() => {
      const q = (sel) => Array.from(document.querySelectorAll('#view [data-act="' + sel + '"]'));
      const scene = q('mt-scene'), opt = q('mt-opt'), bud = q('mt-budget'), next = q('mt-next');
      const before = state.mt && state.mt.step;
      const pick = (el) => { el.scrollIntoView({ block: 'center' }); el.click(); };
      if (scene.length) { pick(scene[0]); return { kind: 'scene', n: scene.length, before }; }
      if (bud.length) { pick(bud[1] || bud[0]); return { kind: 'budget', n: bud.length, before }; }
      if (opt.length) { pick(opt[0]); return { kind: 'opt', n: opt.length, before }; }
      if (next.length) { pick(next[0]); return { kind: 'next', before }; }
      return { kind: 'none', before };
    });
  };

  /* ===== 1 桌面首页 ===== */
  await shot('01-home');

  /* ===== 2 公告 ===== */
  await tap('#view [data-act="news"]');
  await acts('notice');
  await shot('02-notice');
  await closeSheet();

  /* ===== 3 配器材四模式 ===== */
  await goTab('pick');
  await shot('03-pick-mode');

  /* ===== 4 选机身 → 详细问卷 ===== */
  await tap('#view [data-act="pick-mode"][data-v="cam"]');
  await acts('cam-mode');
  await shot('04-cam-mode');
  await tap('#view [data-act="mt-mode"][data-v="detail"]');
  await acts('q1');
  await shot('05-cam-q1-scene');

  /* ===== 5 逐题作答 ===== */
  const wantShots = { 2: '06-cam-q3', 5: '07-cam-q6', 8: '08-cam-q9' };
  for (let i = 0; i < 16; i++) {
    const r = await answer();
    await p.waitForTimeout(600);
    const st = await p.evaluate(() => ({ step: state.mt && state.mt.step, rankView: !!state.rankView, busy: state.cf && state.cf.busy }));
    console.log('  a' + (i + 1), JSON.stringify(r), '→', JSON.stringify(st));
    if (wantShots[i]) await shot(wantShots[i]);
    if (st.rankView || st.step == null) break;
  }
  await acts('after-q');
  await shot('09-after-q');

  /* ===== 6 AI 精排等待 / 结果 ===== */
  await p.waitForTimeout(2500);
  await acts('rank');
  await shot('10-rank-result');

  console.log('ERRORS', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
