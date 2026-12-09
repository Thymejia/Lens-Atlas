const { chromium } = require('playwright');
const { spawn } = require('child_process');
const { once } = require('events');

const OUT = process.env.DECK_OUT || '/workspace/Lens-Atlas-产品演示-16x9.mp4';
const CAL_OUT = '/tmp/deck_cal.mp4';
const FPS = 30;
const STEP = 1000 / FPS;   // 33.333ms 成片时间轴/帧

/* 非滚动页的停留时长（毫秒，成片时间轴），按内容密度分配。
   滚动页不写在这里 —— 由演示稿里的 --delay/--sdur 自动推导，
   避免「页序变动 → 时序错位」这类问题。 */
const BASE = [
  4800, 5200, 5400, 5100, 2900, 5500, 4800, 2900, 5500, 5500,
  5500, 5500, 5500, 5500, 2900, 5400, 5100, 5100, 5100
];

/* 滚动页停留时长 = delay + 0.9×sdur(滚动段) + 底部停顿(800) */
function scrollDur(p){ return Math.round(p.delay + 0.9 * p.dur + 800); }


function startFF(out) {
  return spawn('ffmpeg', [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
    '-vf', 'scale=1920:1080:flags=lanczos:in_range=pc:out_range=tv,format=yuv420p',
    '-c:v', 'libopenh264', '-b:v', '9M', '-maxrate', '14M', '-bufsize', '20M',
    '-profile:v', 'high', '-level', '4.2',
    '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-movflags', '+faststart', '-r', String(FPS), out
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
}

(async () => {
  const b = await chromium.launch({ headless: true, args: ['--force-device-scale-factor=1', '--disable-lcd-text'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));

  await p.goto('file:///workspace/Lens-Atlas-%E4%BA%A7%E5%93%81%E6%BC%94%E7%A4%BA.html?rec=1');
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.fonts.ready);
  await p.evaluate(() => Promise.all(Array.from(document.images).map(i => i.decode().catch(() => {}))));

  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'pause' });

  /* ---- 从演示稿实际结构推导每页停留时长 ----
     滚动页的时长由它自己的 --delay/--sdur 决定，普通页用 BASE。
     这样即使插入/调整页面顺序，时序也不会错位。 */
  const pageInfo = await p.evaluate(() => {
    const slides = Array.from(document.querySelectorAll('#deck .slide'));
    return slides.map(s => {
      const tr = s.querySelector('.scroller .track');
      if (!tr) return null;
      const cs = getComputedStyle(tr);
      const num = n => { const v = parseFloat(cs.getPropertyValue(n)); return isNaN(v) ? 0 : v; };
      return { dist: num('--sdist'), dur: num('--sdur'), delay: num('--ddelay') };
    });
  });
  if (pageInfo.length !== BASE.length) throw new Error('页数与 BASE 不符：' + pageInfo.length + ' vs ' + BASE.length);
  const DUR = pageInfo.map((pi, i) => (pi && pi.dur > 0) ? scrollDur(pi) : BASE[i]);
  const total = DUR.reduce((a, b) => a + b, 0);
  const frames = Math.round(total / STEP);
  console.log('总时长', (total / 1000).toFixed(1) + 's', '帧数', frames);
  const rollPages = pageInfo.map((pi, i) => (pi && pi.dur > 0) ? (i + 1) : 0).filter(Boolean);
  console.log('页面结构推导的停留时长(ms) =', DUR.join(', '));
  console.log('滚动页 =', rollPages.join('/'), '｜总时长',
              (DUR.reduce((a, b) => a + b, 0) / 1000).toFixed(1) + 's');
  require('fs').writeFileSync('/root/.codebuddy/artifact/2f8a7d30-9c21-4f0b-1d8a-b0f48e43f000/timing.json',
    JSON.stringify({ DUR, pageInfo, rollPages }, null, 1));

  /* ---- 阶段一：倍率校准 ----
     Chromium 的 CSS transform 动画由 compositor 线程驱动，时间源是真实时钟；
     逐帧截图每帧要花上百毫秒真实时间，动画相对成片时间轴因此加速。
     解决：把 CSS 的 duration/delay 统一乘以实测倍率，成片里观感速度即设计速度。
     校准必须走与正式录制完全一致的管线（含 ffmpeg 写入），否则倍率会漂。 */
  await p.evaluate(() => DECK.go(10));
  const calFf = startFF(CAL_OUT);
  const cal = [];
  for (let i = 0; i < 34; i++) {
    const a = Date.now();
    await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: Math.round(STEP) });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 91 });
    if (!calFf.stdin.write(Buffer.from(shot.data, 'base64'))) await once(calFf.stdin, 'drain');
    cal.push(Date.now() - a);
  }
  calFf.stdin.end();
  await once(calFf, 'close');
  const sorted = cal.slice(10).sort((x, y) => x - y);
  const med = sorted[Math.floor(sorted.length / 2)];       /* 中位数：抗 GC / 调度抖动 */
  const spd = med / STEP;
  console.log('校准: 真实帧耗时中位数', med, 'ms → --spd =', spd.toFixed(3),
              '（样本', cal.join(','), '）');

  await p.evaluate(s => document.documentElement.style.setProperty('--spd', s), spd.toFixed(4));

  /* 回到第 1 页并让入场动画从 0 重放（改 duration 会重启动画） */
  await p.evaluate(() => {
    DECK.go(0);
    const s = document.querySelector('.slide');
    s.classList.remove('on'); void s.offsetWidth; s.classList.add('on');
    document.querySelector('.veil').classList.remove('hit');
  });


  /* ---- 阶段二：正式录制 ---- */
  const ff = startFF(OUT);
  let ffErr = '';
  ff.stderr && ff.stderr.on('data', d => { ffErr += d.toString(); });

  let cue = 0, acc = 0, cur = 0, written = 0, pageT0 = 0;
  const realCost = [];
  const t0 = Date.now();

  for (let f = 0; f < frames; f++) {
    /* 到了下一张的切换点就先切页，再推进时间 */
    acc += STEP;
    if (cue + 1 < DUR.length && acc >= DUR[cue]) {
      acc -= DUR[cue];
      cue++;
      /* 每次切页用最近 60 帧的实测中位耗时刷新倍率：
         机器负载在录制全程会漂移，静态校准只能管住开头。
         改 --spd 会重启动画，而新页动画本就要从 0 开始，故无副作用。 */
      const recent = realCost.slice(-60).sort((x, y) => x - y);
      const med = recent.length ? recent[Math.floor(recent.length / 2)] : STEP;
      await p.evaluate(args => {
        DECK.go(args[0]);
        document.documentElement.style.setProperty('--spd', args[1]);
      }, [cue, (med / STEP).toFixed(4)]);
      cur = cue;
      pageT0 = f;              /* 本页起始帧号 → 滚动时间轴基准 */
    }

    /* 推进虚拟时间 → 直接抓帧。
       必须用 CDP Page.captureScreenshot：Playwright 的 page.screenshot() 会等待
       渲染稳定，在虚拟时间下触发真实时钟渲染帧，污染动画时间线。
       录制循环内不插入任何 evaluate —— 那会把每帧真实耗时抬高约 16%，导致倍率漂移。 */
    const fa = Date.now();
    await cdp.send('Emulation.setVirtualTimePolicy', { policy: 'advance', budget: Math.round(STEP) });
    /* 滚动位置按成片帧号写入：位置 = f(本页已流逝的成片毫秒)，
       与 compositor 真实时钟、虚拟时钟都无关，逐帧严格 1:1。 */
    await cdp.send('Runtime.evaluate', {
      expression: 'DECK.recTick(' + ((f - pageT0) * STEP).toFixed(3) + ')',
      returnByValue: true
    });
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 91 });
    if (!shot || !shot.data) throw new Error('第 ' + f + ' 帧截图失败');
    const buf = Buffer.from(shot.data, 'base64');
    if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
    written++;
    realCost.push(Date.now() - fa);

    if (f % 300 === 0) {
      const el = ((Date.now() - t0) / 1000).toFixed(0);
      console.log('帧', f, '/', frames, '当前页', cur + 1, '用时', el + 's');
    }
  }

  ff.stdin.end();
  await once(ff, 'close');
  const rc = realCost.slice(30).reduce((x, y) => x + y, 0) / Math.max(1, realCost.length - 30);
  console.log('实测每帧真实耗时', rc.toFixed(1), 'ms → 实际倍率', (rc / STEP).toFixed(3),
              '（校准值', spd.toFixed(3) + '，偏差', ((rc / STEP / spd - 1) * 100).toFixed(1) + '%）');
  console.log('写入帧数', written, '| pageerror', errs.length ? errs : '无',
              ffErr ? '| ffmpeg: ' + ffErr.slice(0, 300) : '');
  await b.close();
})().catch(e => { console.log('ERR', e.message); process.exit(1); });
