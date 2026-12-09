const { chromium } = require('playwright');
const fs=require('fs'), path=require('path');
const OUT='/workspace/site-assets/strips';
const APP='http://127.0.0.1:8899/Lens-Atlas-%E7%BB%93%E4%B8%9A%E7%89%88-%E6%BA%90%E7%A0%81.html?theme=light';
const CMP_TARGETS=['Canon EOS R5','Sony a7R IV','Fujifilm X-T5','Canon EOS R6'];

/* 关键修正：
   1) content-visibility:auto → visible：视口外元素不渲染会导致整页截图空白 + 滚动时高度跳变
   2) 全局禁动画：视口外的入场动画停在 opacity:0
   3) sticky → static：吸附元素在长页里会重复出现
   4) 内层滚动容器展开为文档流：整页一次渲染，避免分帧拼接误差 */
const EXPAND_CSS = `
  *,*::before,*::after{content-visibility:visible !important;animation:none !important;animation-delay:0s !important;transition:none !important;}
  html,body{height:auto !important;overflow:visible !important;}
  #app{position:static !important;height:auto !important;min-height:100vh;}
  #main{position:static !important;height:auto !important;max-height:none !important;overflow:visible !important;}
  #nav,#tabbar,#devbar,#scrim,#sheet,#toast{display:none !important;}
  .cmp-scroll{overflow:visible !important;}
`;

async function killSticky(p){
  const n=await p.evaluate(()=>{let c=0;document.querySelectorAll('*').forEach(e=>{
    if(getComputedStyle(e).position==='sticky'){e.style.setProperty('position','static','important');c++;}});return c;});
  await p.waitForTimeout(500);
  return n;
}

(async () => {
  fs.mkdirSync(OUT,{recursive:true});
  const b = await chromium.launch({headless:true});
  const ctx = await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2});
  await ctx.addInitScript(()=>{try{localStorage.setItem('oobeDone','1');localStorage.setItem('la.beta','1');}catch(e){}});
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message.slice(0,140)));
  const fresh=async()=>{ await p.goto(APP,{waitUntil:'load'}); await p.waitForTimeout(2600); };

  async function grabFull(name){
    await killSticky(p);
    await p.addStyleTag({content:EXPAND_CSS});
    await p.waitForTimeout(1200);
    await p.evaluate(()=>window.scrollTo(0,0));
    await p.waitForTimeout(400);
    const info=await p.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,
      title:((document.querySelector('#view h1')||{}).textContent||'').trim().slice(0,20)}));
    const buf=await p.screenshot({type:'png',fullPage:true});
    fs.writeFileSync(path.join(OUT,name+'.png'),buf);
    const over = info.h*2>16000 ? '  ⚠超过16384位图上限' : '';
    console.log(name,'->',info.w+'x'+info.h,'|',info.title,'|',(buf.length/1024|0)+'KB'+over);
  }

  /* 1 相机列表 */
  await fresh();
  await p.evaluate(()=>window.go('gear')); await p.waitForTimeout(800);
  await p.evaluate(()=>{document.querySelector('[data-act="gear-view"][data-v="cat"]').click();}); await p.waitForTimeout(1000);
  await p.evaluate(()=>{document.querySelector('[data-act="gear-cat"][data-v="swap"]').click();}); await p.waitForTimeout(1600);
  await grabFull('camlist');

  /* 2 品牌页（佳能，60 条，避免超出 16384 位图上限） */
  await fresh();
  await p.evaluate(()=>window.go('gear')); await p.waitForTimeout(800);
  await p.evaluate(()=>{document.querySelector('[data-act="gear-view"][data-v="cat"]').click();}); await p.waitForTimeout(1000);
  await p.evaluate(()=>{document.querySelector('[data-act="gear-cat"][data-v="swap"]').click();}); await p.waitForTimeout(1600);
  await p.evaluate(()=>{document.querySelector('#view [data-act="brand"][data-v="CANON"]').click();}); await p.waitForTimeout(1800);
  await grabFull('brand');

  /* 3 对比页（4 台并排） */
  await fresh();
  await p.evaluate(()=>window.go('compare')); await p.waitForTimeout(1300);
  for(const name of CMP_TARGETS){
    await p.evaluate(()=>{const x=document.querySelector('#view [data-act="cmp-pick"]'); if(x)x.click();});
    await p.waitForTimeout(900);
    await p.fill('#pickSearch', name); await p.waitForTimeout(600);
    const got=await p.evaluate((nm)=>{
      const rows=[...document.querySelectorAll('#pickList [data-act="cmp-add"]')];
      const exact=rows.find(r=>(r.querySelector('.row-t')||{}).textContent===nm);
      const el=exact||rows[0]; if(!el) return null; el.click();
      return (el.querySelector('.row-t')||{}).textContent;
    }, name);
    console.log('  cmp选 ->', got);
    await p.waitForTimeout(1100);
  }
  await p.evaluate(()=>window.go('compare')); await p.waitForTimeout(1800);
  await grabFull('compare');

  /* 4 设置 */
  await fresh();
  await p.evaluate(()=>window.go('mine')); await p.waitForTimeout(1100);
  await p.evaluate(()=>{const e=document.querySelector('#view [data-act="open-settings"]'); if(e)e.click();}); await p.waitForTimeout(1600);
  await grabFull('settings');

  /* 5 机身详情（弹层 sheet） */
  await fresh();
  await p.evaluate(()=>window.openDetail('cam','C296_canon_eos_r5')); await p.waitForTimeout(2200);
  await killSticky(p);
  await p.addStyleTag({content:`
    html,body{height:auto !important;overflow:visible !important;background:#fff !important;}
    #app{position:static !important;height:auto !important;min-height:100vh;display:block !important;}
    #main,#nav,#tabbar,#devbar,#scrim,#toast{display:none !important;}
    #sheet{position:static !important;height:auto !important;max-height:none !important;
           inset:auto !important;top:auto !important;left:auto !important;right:auto !important;bottom:auto !important;
           transform:none !important;opacity:1 !important;visibility:visible !important;
           background:#fff !important;box-shadow:none !important;border-radius:0 !important;overflow:visible !important;display:block !important;}
    #sheetBody{height:auto !important;max-height:none !important;overflow:visible !important;padding-bottom:0 !important;}
  `});
  await p.waitForTimeout(1200);
  await p.evaluate(()=>window.scrollTo(0,0));
  await p.waitForTimeout(300);
  const di=await p.evaluate(()=>({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight}));
  fs.writeFileSync(path.join(OUT,'detail.png'), await p.screenshot({type:'png',fullPage:true}));
  console.log('detail ->',di.w+'x'+di.h,'|',(fs.statSync(path.join(OUT,'detail.png')).size/1024|0)+'KB');

  console.log('errs',errs.slice(0,6));
  await b.close();
})().catch(e=>{console.log('ERR',e.message,e.stack);process.exit(1)});
