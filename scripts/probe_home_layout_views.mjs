/** B3344 住宅布局：八宅八方位星值 + 五视图逐 tab 复检 */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { resolveProbeToken } from './lib/probe_auth.mjs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC='C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
// B4467：离线现签优先（账号授权过期会让面板不渲染 ⇒ 假红）
const cred=await resolveProbeToken({ base: BASE, deviceId: 'probe-b3344', modules: ['fengshui','mingli'] });
const browser=await chromium.launch({executablePath:EXEC,headless:true});
const ctx=await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' },viewport:{width:1600,height:1000}});
await ctx.addInitScript(({t,u})=>{localStorage.setItem('xmsy_license_token',t);localStorage.setItem('xmsy_license_user',JSON.stringify(u));localStorage.setItem('xmsy_license_device','probe-b3344');},{t:cred.token,u:cred.user});
const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,160)));
const out={steps:[],tabs:{},errors:errs};
await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForTimeout(2500);
for(const t of ['我知道了','知道了','关闭']){const b=page.locator(`button:has-text("${t}")`).first();if(await b.count()&&await b.isVisible().catch(()=>false)){await b.click().catch(()=>{});break;}}
await page.locator('button, a').filter({hasText:/^住宅布局$/}).first().click();
await page.getByText('住宅风水设计').first().waitFor({state:'visible',timeout:60000});
await page.waitForTimeout(700);
await page.getByText('预设户型模板').first().click();
await page.waitForTimeout(500);
await page.locator('button',{hasText:'两室一厅'}).first().click();
await page.waitForTimeout(400);
await page.locator('button',{hasText:'启动多维风水推算'}).first().click();
await page.waitForTimeout(12000);

// 展开八宅手风琴（精确按钮）并滚动触发 LazyReveal
// 推算成功后「八宅 + 紫白飞星综合分析」区块默认即为展开态（B3344 实测：再点会关闭）
const bazhaiBtn=page.locator('button',{hasText:'八宅 + 紫白飞星综合分析'}).first();
await bazhaiBtn.scrollIntoViewIfNeeded().catch(()=>{});
const alreadyOpen=await page.getByText('八宅吉凶方位').count()>0;
out.steps.push({s:'bazhaiAlreadyOpen',v:alreadyOpen});
if(!alreadyOpen){ await bazhaiBtn.click(); }
for(let i=0;i<12;i++){
  await page.evaluate(()=>window.scrollBy(0,700));
  await page.waitForTimeout(400);
  if(await page.getByText('八宅吉凶方位').count()) break;
}
out.bazhaiText=await page.evaluate(()=>{
  const t=document.body.innerText||'';
  const i=t.indexOf('八宅吉凶方位');
  return i>=0? t.slice(i,i+700).replace(/\n+/g,' | ') : null;
});
out.bazhaiScore=await page.evaluate(()=>{
  const t=document.body.innerText||'';
  const m=t.slice(t.indexOf('八宅 + 紫白飞星综合分析'), t.indexOf('八宅 + 紫白飞星综合分析')+900).match(/综合评分:\s*(\d+)\/100/);
  return m?m[1]:null;
});

// 五视图 tabs（平面图/效果图/真3D/气场模拟/家具五行）
for(const tabName of ['平面图','效果图','真3D','气场模拟','家具五行']){
  const tab=page.locator('button',{hasText:new RegExp('^'+tabName+'$')}).first();
  if(!(await tab.count())) { out.tabs[tabName]={exists:false}; continue; }
  await tab.click().catch(()=>{});
  await page.waitForTimeout(2500);
  const info=await page.evaluate(()=>{
    const cv=[...document.querySelectorAll('canvas')].map(c=>`${c.width}x${c.height}`);
    const t=document.body.innerText||'';
    return { cv:cv.slice(0,6), hasQi:/气场评分/.test(t), hasLegend:/太极场|煞位|罗盘/.test(t), len:t.length };
  });
  out.tabs[tabName]={exists:true,...info};
  await page.screenshot({path:`docs/evidence/_tmp_b3344_${tabName.replace(/[^\w\u4e00-\u9fa5]/g,'')}.png`});
}
out.pageerrorCount=errs.length;
await page.screenshot({path:'docs/evidence/_tmp_b3344_home_views.png'});
await browser.close();
writeFileSync('docs/evidence/_tmp_b3344_evidence.json',JSON.stringify(out,null,1),'utf8');
console.log(JSON.stringify({bazhaiScore:out.bazhaiScore,bazhaiText:(out.bazhaiText||'').slice(0,260),tabs:out.tabs,err:out.pageerrorCount},null,1).slice(0,1800));

// B3659：五视图逐 tab 复检——**每个 tab 都必须真的渲染出画布**，否则探针要红
const rep = createProbeReport('home-layout-views');
const tabs = Object.entries(out.tabs || {});
// 实测（2026-10-25）：5 个 tab 里 **平面图是 SVG/HTML（无 canvas）**，其余 4 个各有一张 canvas
// （效果图 850×550 / 真3D 604×600 / 气场模拟 588×457 / 家具五行 720×460）。
// 所以锚点是"5 个 tab、其中 ≥4 个有画布"，而不是"5 个都有画布"——断言写错会把正常当失败。
rep.metric('tab 数量', tabs.length, { required: true, min: 5 });
rep.metric('有画布的 tab 数', tabs.filter(([, v]) => Array.isArray(v?.cv) && v.cv.length > 0).length, { required: true, min: 4 });
rep.metric('含平面图 tab', tabs.some(([k]) => k.includes('平面')), { required: true });
rep.metric('pageerrors', out.pageerrorCount, { required: true, max: 0 });
rep.finish();
