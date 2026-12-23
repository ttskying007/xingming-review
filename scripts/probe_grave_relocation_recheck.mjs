/** B3347 迁坟面板实机复检（B3187 后周期回归） */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { resolveProbeToken } from './lib/probe_auth.mjs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC='C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
// B4467：离线现签优先（账号授权过期会让面板不渲染 ⇒ 假红）
const cred=await resolveProbeToken({ base: BASE, deviceId: 'probe-b3347', modules: ['fengshui','mingli'] });
const browser=await chromium.launch({executablePath:EXEC,headless:true});
const ctx=await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' },viewport:{width:1600,height:1000}});
await ctx.addInitScript(({t,u})=>{localStorage.setItem('xmsy_license_token',t);localStorage.setItem('xmsy_license_user',JSON.stringify(u));localStorage.setItem('xmsy_license_device','probe-b3347');},{t:cred.token,u:cred.user});
const page=await ctx.newPage();
const errs=[];page.on('pageerror',e=>errs.push(String(e).slice(0,160)));
const out={steps:[],errors:errs};
await page.goto(BASE,{waitUntil:'domcontentloaded',timeout:60000});
await page.waitForTimeout(2500);
for(const t of ['我知道了','知道了','关闭']){const b=page.locator(`button:has-text("${t}")`).first();if(await b.count()&&await b.isVisible().catch(()=>false)){await b.click().catch(()=>{});break;}}
// 前置：命盘分析
const ba=page.locator('button, a').filter({hasText:/^八字$/}).first();
if(await ba.count()){await ba.click();await page.waitForTimeout(2500);}
const calc=page.locator('#calculate_btn');
if(await calc.count()){await calc.click();await page.waitForTimeout(12000);}
out.steps.push({s:'analysis','v': await calc.count()>0});
// 迁坟面板
await page.locator('button, a').filter({hasText:/^迁坟计算$/}).first().click();
await page.waitForTimeout(8000);
const map=page.locator('.leaflet-container').first();
await map.waitFor({state:'visible',timeout:40000});
const box=await map.boundingBox();
out.steps.push({s:'mapBox','v':box});
const pickPoint=async(btnText,dx,dy)=>{
  await page.locator('button',{hasText:btnText}).first().click();
  await page.waitForTimeout(600);
  await page.mouse.click(box.x+box.width/2+dx, box.y+box.height/2+dy);
  await page.waitForTimeout(1800);
};
await pickPoint('点选原坟',-60,-40);
await pickPoint('点选新坟',80,50);
out.hadStartBtn = await page.locator('button',{hasText:'开始迁坟计算'}).count()>0;
if(out.hadStartBtn){
  await page.locator('button',{hasText:'开始迁坟计算'}).first().click();
  /**
   * B4038：**等到"内容真的算出来"，而不是等固定 30 秒**。
   * 实测（2026-11-08 第一次跑）：30s 轮询 + 3s 后仍读不到五维数值 ⇒ 探针报 FAIL，
   * 紧接着第二次跑就全绿（`hasFiveDims/hasZeriStages` 都为 true、lineCount 196）——
   * 典型的"冷启动比基线慢一点就假红"（B3582/B3632 同族）。
   * 现在：轮询到 `五维出数值 && 择日三阶段` 出现，最多 60s；超时仍继续（让断言给出诊断而不是抛异常）。
   */
  const t0 = Date.now();
  for(let i=0;i<40;i++){
    await page.waitForTimeout(1500);
    const t=await page.evaluate(()=>document.body.innerText||'');
    const gotDims=/来龙\s*\d+/.test(t) && /穴情\s*[\d.]+/.test(t) && /朝向\s*[\d.]+/.test(t);
    const gotZeri=/破土/.test(t) && /起金/.test(t) && /安葬/.test(t);
    if(gotDims && gotZeri) break;
    if(Date.now()-t0 > 60000) break;
  }
}
await page.waitForTimeout(1500);
const body=await page.evaluate(()=>document.body.innerText||'');
const pick=(re)=>(body.match(re)||[])[0]??null;
out.words={
  orig:pick(/原坟[^\n]{0,24}/),
  neu:pick(/新坟[^\n]{0,24}/),
  five:pick(/五维[^\n]{0,60}/),
  zeri:pick(/择日[^\n]{0,50}/),
  steps:pick(/步骤[^\n]{0,30}/),
  taboo:pick(/禁忌[^\n]{0,40}/),
  score:pick(/综合[^\n]{0,30}/),
};
// B3660：内容级锚点（不只是“区块标题在”）——五维真的出数值、择日真的出阶段
out.hasFiveDims=/来龙\s*\d+/.test(body) && /穴情\s*[\d.]+/.test(body) && /朝向\s*[\d.]+/.test(body);
out.hasZeriStages=/破土/.test(body) && /起金/.test(body) && /安葬/.test(body);
out.lineCount=(body.split(/\r?\n/).filter(Boolean)).length;
out.pageerrorCount=errs.length;
await page.screenshot({path:'docs/evidence/_tmp_b3347_grave.png'});
await browser.close();
// B3415：探针输出改到临时文件——原先直接覆盖 docs/_b3347_evidence.json（被 B3347 锁当证据），
// 后续任何一次重跑都会破坏已归档证据（本轮实测把 dims/total 冲成 steps/words，锁直接红）。
writeFileSync(process.env.PROBE_OUT || '_tmp_b3347_probe.json', JSON.stringify(out, null, 1), 'utf8');
console.log(JSON.stringify(out,null,1).slice(0,2000));

// B3660：迁坟复检稳定锚（B3347/B3403 基线：五维 65/65 · 择日三阶段 · lineCount≈194 · 0 错误）
const rep = createProbeReport('grave-relocation-recheck');
rep.metric('五维区块', out.words?.five, { required: true });
rep.metric('五维出数值', out.hasFiveDims, { required: true });
rep.metric('择日三阶段(破土/起金/安葬)', out.hasZeriStages, { required: true });
rep.metric('综合评分区块', out.words?.score, { required: true });
rep.metric('lineCount', out.lineCount, { required: true, min: 100 });
rep.metric('pageerrors', out.pageerrorCount, { required: true, max: 0 });
rep.finish();
