/**
 * B3343 住宅布局（阳宅）实机复检 — B3186 后周期回归
 * 稳定锚（B2942/B2951/B3030 定谳）：八宅八方位星值 / 气场 52 / 路径 28 / 太极场 5 / canvas 588x457
 * 注：布局方案综合评分随坐向/预设参数变（B2942 归因），不作稳定锚。
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { resolveProbeToken } from './lib/probe_auth.mjs';
import { writeFileSync } from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC='C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
// B4467：离线现签优先（账号授权过期会让面板不渲染 ⇒ 假红）
const cred=await resolveProbeToken({ base: BASE, deviceId: 'probe-b3343', modules: ['fengshui','mingli'] });
const browser=await chromium.launch({executablePath:EXEC,headless:true});
const ctx=await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' },viewport:{width:1600,height:1000}});
const BAZHAI_SRC = readFileSync(new URL('./lib/bazhai_parse.mjs', import.meta.url), 'utf8')
  .replace(/^export /gm, '');   // 去掉 export，作为函数体注入页面
await ctx.addInitScript(({t,u,src})=>{localStorage.setItem('xmsy_license_token',t);localStorage.setItem('xmsy_license_user',JSON.stringify(u));localStorage.setItem('xmsy_license_device','probe-b3343');
  // eslint-disable-next-line no-new-func
  const mod=(new Function(src+'; return {parseBazhaiDirs};'))();
  window.__probeParseBazhai=mod.parseBazhaiDirs;
  },{t:cred.token,u:cred.user,src:BAZHAI_SRC});
const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,160)));
const out={steps:[],errors:errs};
await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForTimeout(2500);
for(const t of ['我知道了','知道了','关闭']){const b=page.locator(`button:has-text("${t}")`).first();if(await b.count()&&await b.isVisible().catch(()=>false)){await b.click().catch(()=>{});break;}}
await page.locator('button, a').filter({hasText:/^住宅布局$/}).first().click();
await page.getByText('住宅风水设计').first().waitFor({state:'visible',timeout:60000});
await page.waitForTimeout(800);
await page.getByText('预设户型模板').first().click();
await page.waitForTimeout(500);
const plan=page.locator('button',{hasText:'两室一厅'}).first();
await plan.waitFor({state:'visible',timeout:20000});
await plan.click();
out.steps.push({s:'preset',v:(await plan.innerText()).replace(/\n/g,' ').slice(0,40)});
await page.waitForTimeout(500);
await page.locator('button',{hasText:'启动多维风水推算'}).first().click();
await page.waitForTimeout(12000);

// 滚动触发 LazyReveal，直到**八宅数值真的出现**（B3654 修正：原来只等标题文案，
// 标题在"步骤说明"里也有，会在内容还没渲染时就 break，导致八方位全 null；
// 另外 B3344 已实证该区块**默认展开**，无脑点击反而会把它关掉——所以这里只滚动、不点击）
let bazhaiReady=false;
for(let i=0;i<20;i++){
  await page.evaluate(()=>window.scrollBy(0,900));
  await page.waitForTimeout(400);
  bazhaiReady=await page.evaluate(()=>{
    const t=document.body.innerText||'';
    return /生气\s*[+\-−]?\d+/.test(t) || /八宅吉凶方位/.test(t) && /伏位\s*[+\-−]?\d+/.test(t);
  });
  if(bazhaiReady) break;
}
out.bazhaiReady=bazhaiReady;
out.eightDirs=await page.evaluate(()=>{
  // B3655：解析逻辑抽到 scripts/lib/bazhai_parse.mjs（纯函数，node 下可单测）——
  // 这里只负责取文本，避免"在页面里拼正则"再次踩转义坑（`'\s'` 在普通字符串里就是字母 s）。
  return window.__probeParseBazhai ? window.__probeParseBazhai(document.body.innerText || '') : null;
});

// 真3D tab
const tab=page.locator('button',{hasText:/^真3D$/}).first();
if(await tab.count()){ await tab.click(); }
for(let i=0;i<60;i++){
  await page.waitForTimeout(1500);
  const t=await page.evaluate(()=>document.body.innerText||'');
  if(t.includes('气场评分')) break;
}
const body=await page.evaluate(()=>document.body.innerText||'');
const pick=(re)=>(body.match(re)||[])[0]??null;
out.words={
  qi:pick(/气场评分[：:]\s*\d+\/100/),
  paths:pick(/路径[：:]\s*\d+条/),
  taiji:pick(/太极场[：:]\s*\d+个/),
  bazhai:pick(/八宅\s*\+\s*紫白飞星.*/),
  layoutScore:pick(/综合评分\s*\d+\/100/),
  missing:pick(/缺角[^\n]{0,12}/),
  schools:pick(/流派[^\n]{0,16}/),
};
// B3654：**解析到 0 个方位时不许静默通过**——`eightDirs` 全 null 有两种可能：
//   ①区块确实没渲染（真回归）②数字在 SVG/属性里、innerText 拿不到（探针缺陷）。
// 两种情况都不能当"正常"。这里显式记录解析状态与提示，供人一眼分辨。
const parsedDirs=Object.values(out.eightDirs).filter(v=>v!==null).length;
out.eightDirsParsed=parsedDirs;
if(out.bazhaiReady && parsedDirs===0){
  out.eightDirsWarning='八宅区块标题在，但 8 个方位数值一个都没解析到——先怀疑探针（数字可能在 SVG/属性里），'
    + '再看是否真回归；不要把 null 当成"引擎没输出"或"没问题"';
  console.warn('[probe] ⚠ ' + out.eightDirsWarning);
}

out.canvases=await page.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>`${c.width}x${c.height}`).slice(0,8));
out.qiLine=out.words.qi;
out.pageerrorCount=errs.length;
await page.screenshot({path:'docs/evidence/_tmp_b3343_home_layout.png'});
await browser.close();
writeFileSync('docs/evidence/_tmp_b3343_evidence.json',JSON.stringify(out,null,1),'utf8');
console.log(JSON.stringify(out,null,1).slice(0,1600));

// B3658：稳定锚 + 八宅八方位全部登记为 required（B3654/B3655 的教训：量不到不许静默通过）
const rep = createProbeReport('home-layout-recheck');
rep.metric('气场评分', out.words?.qi, { required: true });
rep.metric('路径', out.words?.paths, { required: true });
rep.metric('太极场', out.words?.taiji, { required: true });
rep.metric('八宅八方位解析数', out.eightDirsParsed, { required: true, min: 8 });
rep.metric('pageerrors', out.pageerrorCount, { required: true, max: 0 });
rep.finish();
