/**
 * B4320 / B4321 —— **OSM 取数半径必须跟随寻龙范围**（用户反馈：「水系只覆盖选中后小部分范围」）
 *
 * 三处独立夹死（少改一处等于没改）：
 *  1. 取数半径 `Math.min(3000, halfExtent + 500)` ⇒ 20km 分析也只取 3km；
 *  2. 转换层 `convertOsmWaterToFeatures(..., maxDist 默认 3000)` ⇒ 3–10km 的水取回来又被丢；
 *  3. 空结果缓存 24h（见 `b4320c`）。
 *
 * 实测（半径变大几乎不增耗时）：3km 4,728/2,920ms 元素 23/7 ｜ 10km 3,050/3,733ms 90/81 ｜ 14km 3,385/3,631ms 115/124
 * 真机（20km 请求）：radius 3,000 → **10,490m**；水系 23 → **85 条**；最远点 9.85 → **20.63km**；端到端 33.2s → 32.8s。
 *
 * B4321：常量抽到 `fengshui/constants.ts` 作**单一真源** —— 首版让面板 `await import('…/yin/index')` 取常量，
 * 等于把整个阴宅引擎拉进前端 chunk（B3878 的教训）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { OSM_RADIUS_MAX_M, resolveOsmRadius, resolveOsmNearRadius } from '../../../src/engine/fengshui/constants.ts';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const CLIENT = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');
const CONST = fs.readFileSync('src/engine/fengshui/constants.ts', 'utf8');

describe('B4320 半径跟随寻龙范围', () => {
  it('① 纯函数：跟随范围、下限 2000、上限 OSM_RADIUS_MAX_M（不再是 3000）', () => {
    expect(OSM_RADIUS_MAX_M).toBeGreaterThanOrEqual(10000);
    expect(resolveOsmRadius(100)).toBe(2000);            // 极小范围走下限
    expect(resolveOsmRadius(9000)).toBe(9500);           // 20km 框（halfExtent≈8.9km）⇒ 9.5km
    expect(resolveOsmRadius(50000)).toBe(OSM_RADIUS_MAX_M); // 超大范围夹到上限
  });

  it('② 引擎主路径与 earlyRadius 都走同一个推导函数（不许一处 3km 一处 15km）', () => {
    expect(ENGINE).toContain('const osmRadius = resolveOsmRadius(halfExtent);');
    expect(ENGINE).toContain('const earlyRadius = resolveOsmRadius(halfExtentM);');
  });

  it('③ 前端预取与引擎同口径（否则"预取只覆盖 3km、引擎要 9km"仍漏）', () => {
    expect(CLIENT).toContain('resolveOsmRadius(halfExtent)');
    expect(CLIENT).not.toContain('Math.min(3000, Math.round(halfExtent + 500))');
  });

  it('④ 反证：不许再出现硬编码 3000 上限（注释里可以提，代码行不行）', () => {
    const codeLines = (src: string) => src.split(String.fromCharCode(10))
      .filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//'));
    for (const [name, src] of [['engine', ENGINE], ['client', CLIENT], ['constants', CONST]] as const) {
      expect(codeLines(src).some((l) => l.includes('Math.min(3000')), `${name} 仍有硬编码 3000 上限`).toBe(false);
    }
  });
});

describe('B4320b 转换层 maxDist 也跟随范围', () => {
  it('⑤ 两个调用点都显式传 maxDist=范围半径（不再落到默认 3000）', () => {
    expect(ENGINE.split('maxDist: Math.max(3000, earlyRadius)').length - 1).toBe(2);
    const codeLines = ENGINE.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//'));
    expect(codeLines.some((l) => l.includes('maxDist: 3000'))).toBe(false);
  });
});

describe('B4321 常量单一真源（不许把引擎拉进前端 chunk）', () => {
  it('⑥ 常量与推导函数在 constants.ts，引擎/面板都从它引入', () => {
    expect(CONST).toContain('export const OSM_RADIUS_MAX_M');
    expect(CONST).toContain('export function resolveOsmRadius(');
    // B4321b：引擎同时引入 range 半径与近场半径（同一行 import）
    expect(ENGINE).toMatch(/import \{ resolveOsmRadius, resolveOsmNearRadius \} from '\.\.\/constants\.ts'/);
    expect(CLIENT).toMatch(/import \{ resolveOsmRadius, resolveOsmNearRadius \} from '\.\.\/\.\.\/\.\.\/engine\/fengshui\/constants'/);
  });

  it('⑦ 反证：面板不许取值型 import 阴宅引擎（只允许 import type）', () => {
    expect(CLIENT).not.toContain("await import('../../../engine/fengshui/yin/index')");
    const valueImports = CLIENT.split(String.fromCharCode(10))
      .filter((l) => /^\s*import\s+(?!type\b)/.test(l) && l.includes('fengshui/yin/index'));
    expect(valueImports).toEqual([]);
  });

  it('⑧ 反证：引擎不许再自己定义该常量（两份真源会漂移）', () => {
    expect(ENGINE).not.toContain('export const OSM_RADIUS_MAX_M');
  });
});

describe('B4321b 道路/桥塔守近场（放大即 502）', () => {
  it('⑨ 纯函数：near 半径默认 3000，且不超过它', () => {
    expect(resolveOsmNearRadius(9000)).toBeLessThanOrEqual(3000);
    expect(resolveOsmNearRadius(9000)).toBeGreaterThanOrEqual(2000);
    expect(resolveOsmNearRadius(100)).toBe(2000);
  });

  it('⑩ 引擎：water 用范围半径、roads/bridgeTower 用近场半径（不许混用）', () => {
    expect(ENGINE).toContain('const osmRadius = resolveOsmRadius(halfExtent);');
    expect(ENGINE).toContain('const osmNearRadius = resolveOsmNearRadius(halfExtent);');
    expect(ENGINE).toContain('fetchOSMRoads(centerLat, centerLng, osmNearRadius)');
    expect(ENGINE).toContain('fetchOSMBridgesTowers(centerLat, centerLng, Math.max(1000, osmNearRadius))');
    expect(ENGINE).toContain('fetchOSMWaterBodies(centerLat, centerLng, Math.max(2000, osmRadius))');
  });

  it('⑪ 前端预取同口径（水系范围 / 道路桥塔近场）', () => {
    expect(CLIENT).toContain('fetchOSMRoads(selectedPoint[0], selectedPoint[1], nearRadius)');
    expect(CLIENT).toContain('Math.max(1000, nearRadius)');
  });

  it('⑫ 台账要能看见两个半径（否则"为什么水系 10km、道路 3km"无从解释）', () => {
    expect(ENGINE).toContain('nearRadius');
    expect(ENGINE).toContain('phaseTimings.radius = osmRadius;');
  });
});
