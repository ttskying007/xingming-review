import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3344 — 住宅布局：八宅八方位星值 + 五视图逐 tab 复检证据锁（补 B3343 登记）
 *
 * 实机证据：docs/_b3344_evidence.json + docs/_b3344_<tab>.png（5 张 + 汇总）
 * 探针：scripts/probe_home_layout_views.mjs
 *
 * 关键配方勘误（B3344 实测）：推演成功后「📊 八宅 + 紫白飞星综合分析」区块**默认即展开**
 * ——旧探针再点一次会把它关掉，导致八宅星值恒取不到（B3343 即中此坑）。
 *
 * 稳定锚：八宅八方位星值集合 = {+15,+30,+40,+35,-25,-35,-15,-40}（引擎常量，随宅卦换位不换值）；
 * 五视图 canvas：效果图 850x550 / 真3D 604x600 / 气场模拟 588x457（B2910/B2942/B3030 同值）/ 家具五行 720x460。
 */

const EV = JSON.parse(readFileSync(join(__dirname, '../../docs/_b3344_evidence.json'), 'utf8'));
const PROBE = readFileSync(join(__dirname, '../../scripts/probe_home_layout_views.mjs'), 'utf8');

describe('B3344 八宅星值 + 五视图复检', () => {
  it('锁1：八宅八方位星值集合与引擎常量一致（八方位各一值）', () => {
    const vals = [...EV.bazhaiText.matchAll(/[+\-−]\d+/g)].map((m) => m[0].replace('−', '-'));
    const houseVals = vals.slice(0, 8); // 前八为宅卦盘
    expect(houseVals.length).toBe(8);
    expect(houseVals.sort()).toEqual(['+15', '+30', '+35', '+40', '-15', '-25', '-35', '-40'].sort());
    const dirs = (EV.bazhaiText.match(/伏位|天医|生气|延年|六煞|五鬼|祸害|绝命/g) || []).slice(0, 8);
    expect(new Set(dirs).size).toBe(8);
  });

  it('锁2：宅卦/命卦对照与玄空九宫均渲染', () => {
    expect(EV.bazhaiText).toContain('八宅吉凶方位（宅卦');
    expect(EV.bazhaiText).toContain('命卦乾（西四命）');
    expect(EV.bazhaiText).toContain('宅命不配');
    expect(EV.bazhaiText).toContain('玄空飞星九宫');
  });

  it('锁3：五视图全部可切换且 canvas 尺寸与基线一致', () => {
    expect(EV.tabs['效果图'].cv).toEqual(['850x550']);
    expect(EV.tabs['真3D'].cv).toEqual(['604x600']);
    expect(EV.tabs['气场模拟'].cv).toEqual(['588x457']);
    expect(EV.tabs['家具五行'].cv).toEqual(['720x460']);
    expect(EV.tabs['平面图'].exists).toBe(true);
    expect(EV.pageerrorCount).toBe(0);
  });

  it('锁4：探针记录「八宅默认已展开」勘误（防回退到点开再关闭的老配方）', () => {
    expect(PROBE).toContain('bazhaiAlreadyOpen');
    expect(PROBE).toContain('默认即为展开态');
  });

  it('锁5：五张 tab 截图均 >100KB（渲染非空白）', () => {
    for (const f of ['平面图', '效果图', '真3D', '气场模拟', '家具五行']) {
      const p = join(__dirname, `../../docs/_b3344_${f}.png`);
      expect(statSync(p).size).toBeGreaterThan(100 * 1024);
    }
  });
});
