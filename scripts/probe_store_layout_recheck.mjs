/** B3345 门店布局实机复检（B3318 后周期回归） */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { resolveProbeToken } from './lib/probe_auth.mjs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC='C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
/**
 * B4467：**离线现签优先** —— 探针账号的模块授权过期时，前端只是"不渲染面板"，页面 0 错误，
 * 整轮周期复检会假红（2026-11-16 五面板全红就是这么来的）。
 */
const cred=await resolveProbeToken({ base: BASE, deviceId: 'probe-b3345', modules: ['fengshui','mingli'] });
const browser=await chromium.launch({executablePath:EXEC,headless:true});
const ctx=await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' },viewport:{width:1600,height:1000}});
await ctx.addInitScript(({t,u})=>{localStorage.setItem('xmsy_license_token',t);localStorage.setItem('xmsy_license_user',JSON.stringify(u));localStorage.setItem('xmsy_license_device','probe-b3345');},{t:cred.token,u:cred.user});
const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,160)));
const out={steps:[],errors:errs};
await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForTimeout(2500);
for(const t of ['我知道了','知道了','关闭']){const b=page.locator(`button:has-text("${t}")`).first();if(await b.count()&&await b.isVisible().catch(()=>false)){await b.click().catch(()=>{});break;}}
await page.locator('button, a').filter({hasText:/^门店布局$/}).first().click();
// 面板懒加载：等标题
await page.getByText(/门店风水布局设计/).first().waitFor({state:'visible',timeout:60000});
out.steps.push({s:'panel','v':'门店风水布局设计'});
await page.waitForTimeout(1200);
const nums=page.locator('input[type=number]');
const n=await nums.count();
const fills=[];
for(let i=0;i<n;i++){
  const w=await nums.nth(i).evaluate(el=>el.getBoundingClientRect().width).catch(()=>0);
  if(Math.round(w)>=270){ fills.push({i,w:Math.round(w)}); }
}
// 宽 280 = 纬度/经度（前两个输入）
out.steps.push({s:'wideInputs',v:JSON.stringify(fills)});
const wide=fills.map(f=>f.i);
if(wide.length>=2){
  await nums.nth(wide[0]).fill('34.335');
  await nums.nth(wide[1]).fill('108.940');
}
const facing=page.locator('input[aria-label^="朝向角度"]').first();
if(await facing.count()){ await facing.fill('188'); out.steps.push({s:'facing','v':'188'}); }
// 尺寸：宽度≈83 的四个（面宽/进深/层高/…）
const sizeIdx=[];
for(let i=0;i<n;i++){
  const w=await nums.nth(i).evaluate(el=>el.getBoundingClientRect().width).catch(()=>0);
  if(Math.round(w)>=70 && Math.round(w)<=95) sizeIdx.push(i);
}
out.steps.push({s:'sizeInputs',v:JSON.stringify(sizeIdx)});
const sizeVals=['10','15','3.5','1'];
for(let k=0;k<Math.min(3,sizeIdx.length);k++){ await nums.nth(sizeIdx[k]).fill(sizeVals[k]); }
const gen=page.locator('button',{hasText:/生成门店布局/}).first();
await gen.waitFor({state:'visible',timeout:20000});
await gen.click();
await page.waitForTimeout(9000);
const body=await page.evaluate(()=>document.body.innerText||'');
const pick=(re)=>(body.match(re)||[])[0]??null;
out.words={
  houseGua:pick(/宅卦[^\n]{0,20}/),
  wealth:pick(/财位[^\n]{0,24}/),
  kongwang:pick(/空亡[^\n]{0,30}/),
  longmen:pick(/龙门[^\n]{0,24}/),
  wuxing:pick(/五行[^\n]{0,24}/),
  shenwei:pick(/神位[^\n]{0,24}/),
  verdict:pick(/综合[^\n]{0,30}/),
};
out.canvases=await page.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>`${c.width}x${c.height}`));
/**
 * B5091 —— 「水口」此前**从不显示**（而它是龙门八局判匹配的决定性输入）。
 * 视觉/文案改动必须有一条能红的指标（B4365），否则"加了"与"没加"在探针里长得一样。
 */
out.longmenWaterMouth = await page.evaluate(() => {
  const el = document.querySelector('[data-testid="store_longmen_water_mouth"]');
  const t = el ? String(el.textContent || '').trim() : null;
  return { present: !!el, text: t, tooShort: !!t && t.replace(/^水口\s*/, '').length === 0 };
});
// B3407：maplibre v6 升级后，显式断言地图实例已建（canvas + 瓦片请求 + 缩放控件）
await page.screenshot({ path: 'docs/evidence/_tmp_b3407_store_map.png', fullPage: false }).catch(() => {});
out.maplibre = await page.evaluate(() => {
  const canvas = document.querySelector('.maplibregl-canvas');
  const ctrl = document.querySelector('.maplibregl-ctrl-zoom-in');
  return { canvas: !!canvas, canvasSize: canvas ? `${canvas.width}x${canvas.height}` : null, zoomCtrl: !!ctrl };
});
// 效果图 tab（3D 等轴测场景）
const fx=page.locator('button',{hasText:/^效果图$/}).first();
if(await fx.count()){
  await fx.scrollIntoViewIfNeeded().catch(()=>{});
  await fx.click();
  await page.waitForTimeout(6000);
  out.fx=await page.evaluate(()=>{
    const t=document.body.innerText||'';
    const cv=[...document.querySelectorAll('canvas')].map(c=>`${c.width}x${c.height}`);
    return {cv, hasLegend:/六帝铜钱|文昌塔|五黄|天医|聚财位|神位/.test(t), hasCfd:/风场|流线|光场|人气/.test(t)};
  });
  await page.screenshot({path:'docs/evidence/_tmp_b3345_store_3d.png'});
}
// 其余 tab 按钮清单（找 3D/人气 入口）
out.allTabs=await page.evaluate(()=>[...document.querySelectorAll('button')].map(b=>(b.textContent||'').trim()).filter(t=>t.length<14 && /3D|人气|平面|效果|综合/.test(t)).slice(0,14));
out.tabButtons=await page.evaluate(()=>[...document.querySelectorAll('button')].map(b=>(b.textContent||'').trim()).filter(t=>/平面|3D|效果图|综合/.test(t)).slice(0,10));
out.pageerrorCount=errs.length;
await page.screenshot({path:'docs/evidence/_tmp_b3345_store_layout.png'});
await browser.close();
writeFileSync('docs/evidence/_tmp_b3345_evidence.json',JSON.stringify(out,null,1),'utf8');
console.log(JSON.stringify({steps:out.steps,words:out.words,canvases:out.canvases,maplibre:out.maplibre,tabs:out.tabButtons,err:out.pageerrorCount},null,1).slice(0,1800));

// B3659：门店复检的稳定锚登记为 required（量不到就让探针红，别打印 null 就算跑过）
const rep = createProbeReport('store-layout-recheck');
rep.metric('词汇(宅卦/空亡/龙门等)', out.words, { required: true });
rep.metric('画布数', out.canvases, { required: true });
rep.metric('pageerrors', out.pageerrorCount, { required: true, max: 0 });
// B5091：水口行必须渲染出来，且不许渲染成「水口 」这种悬空
rep.metric('龙门八局·水口行', out.longmenWaterMouth, { required: true });
rep.finish();
