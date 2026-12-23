/** B3346 门店效果图子视图（综合/人气）复检 — 补 B3345 登记 */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC='C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const r=await fetch(`${BASE}/api/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identifier:'13800002700',password:'Probe2757#ok',deviceId:'probe-b3346'})});
const cred=await r.json();
const browser=await chromium.launch({executablePath:EXEC,headless:true});
const ctx=await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' },viewport:{width:1600,height:1000}});
await ctx.addInitScript(({t,u})=>{localStorage.setItem('xmsy_license_token',t);localStorage.setItem('xmsy_license_user',JSON.stringify(u));localStorage.setItem('xmsy_license_device','probe-b3346');},{t:cred.token,u:cred.user});
const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,160)));
const out={subviews:{},errors:errs};
await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForTimeout(2500);
for(const t of ['我知道了','知道了','关闭']){const b=page.locator(`button:has-text("${t}")`).first();if(await b.count()&&await b.isVisible().catch(()=>false)){await b.click().catch(()=>{});break;}}
await page.locator('button, a').filter({hasText:/^门店布局$/}).first().click();
await page.getByText(/门店风水布局设计/).first().waitFor({state:'visible',timeout:60000});
await page.waitForTimeout(1000);
const nums=page.locator('input[type=number]');
const n=await nums.count();
const wide=[];const narrow=[];
for(let i=0;i<n;i++){const w=Math.round(await nums.nth(i).evaluate(el=>el.getBoundingClientRect().width).catch(()=>0));if(w>=270)wide.push(i);else if(w>=70&&w<=95)narrow.push(i);}
if(wide.length>=2){await nums.nth(wide[0]).fill('34.335');await nums.nth(wide[1]).fill('108.940');}
const facing=page.locator('input[aria-label^="朝向角度"]').first();
if(await facing.count())await facing.fill('188');
for(let k=0;k<Math.min(3,narrow.length);k++)await nums.nth(narrow[k]).fill(['10','15','3.5'][k]);
await page.locator('button',{hasText:/生成门店布局/}).first().click();
await page.waitForTimeout(9000);
await page.locator('button',{hasText:/^效果图$/}).first().click();
await page.waitForTimeout(5000);

const snap=async(label)=>{
  const info=await page.evaluate(()=>{
    const t=document.body.innerText||'';
    return {
      cv:[...document.querySelectorAll('canvas')].map(c=>`${c.width}x${c.height}`),
      has:(re)=>{try{return new RegExp(re).test(t)}catch{return false}},
      words:['热力','动线','客流','风场','流线','光场','图例','人气'].filter(w=>t.includes(w)),
      textLen:t.length,
    };
  });
  return info;
};
// 人气子视图
const renqi=page.locator('button',{hasText:/^人气$/}).first();
if(await renqi.count()){await renqi.click();await page.waitForTimeout(6000);out.subviews.renqi=await snap('renqi');await page.screenshot({path:'docs/evidence/_tmp_b3346_store_renqi.png'});}
// 综合（科技 3D）子视图
const zonghe=page.locator('button',{hasText:/^综合$/}).first();
if(await zonghe.count()){await zonghe.click();await page.waitForTimeout(6000);out.subviews.zonghe=await snap('zonghe');await page.screenshot({path:'docs/evidence/_tmp_b3346_store_zonghe.png'});}
out.pageerrorCount=errs.length;
await browser.close();
writeFileSync('docs/evidence/_tmp_b3346_evidence.json',JSON.stringify(out,null,1),'utf8');
console.log(JSON.stringify(out,null,1).slice(0,1600));

// B3659：门店子视图（人气/综合）稳定锚：各 **两张 780×480 画布**、0 错误（据 B3346/B3403 基线）
const rep = createProbeReport('store-subviews-recheck');
const subs = Object.entries(out.subviews || {});
rep.metric('子视图数量', subs.length, { required: true, min: 2 });
rep.metric('每视图画布≥2 的数量', subs.filter(([, v]) => Array.isArray(v?.cv) && v.cv.length >= 2).length, { required: true, min: 2 });
rep.metric('画布尺寸均为780x480', subs.every(([, v]) => (v?.cv || []).every((c) => c === '780x480')), { required: true });
rep.metric('pageerrors', out.pageerrorCount, { required: true, max: 0 });
rep.finish();
