/**
 * B1198 永久锁：指定范围内寻龙——龙穴硬约束在用户指定圆内
 *
 * 用户语义（2026-09-24）：「龙脉类仍然可以超出指定范围，但是龙穴只能在我们指定范围」。
 * 审计发现（B1198）：引擎端两层圆约束均未激活——
 *  ① traceRidgeLine 虽有 circleMask 形参但 dragon_vein.ts 三处调用全传 undefined（龙脉不受圆约束=符合用户语义，保留）；
 *  ② generateXueCandidates 沿脉全路径采样无圆过滤 → 方形角部穴可落圆外 41%；
 *  ③ evaluateXuePoint 圆边界罚分（R2-3）在 index.ts 两处调用均传 undefined → 从未生效。
 * 实装：YinHouseInput.searchRadiusKm → index.ts 构造 xueCircleMask →
 *  generateXueCandidates 硬排除圆外候选 + evaluateXuePoint 贴边软罚激活。
 * 明堂/四象以穴为中心计算，穴在圆内则天然在范围内（登记说明，不另改）。
 */
import { describe, it, expect } from 'vitest';

const TYPES = require('fs').readFileSync('src/engine/fengshui/types.ts', 'utf-8');
const PS = require('fs').readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf-8');
const IDX = require('fs').readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8');
const HOOK = require('fs').readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf-8');

const NORM = (s: string) => s.replace(/\r\n/g, '\n');
const PSN = NORM(PS);

describe('B1198 源码锁（范围硬约束接线）', () => {
  it('① YinHouseInput 增加 searchRadiusKm 可选字段', () => {
    expect(TYPES).toContain('searchRadiusKm?: number');
  });

  it('② generateXueCandidates 接收 circleMask 并硬排除圆外候选', () => {
    // B3287 演进：候选生成/评分函数增末位 rangeMode（strict 缺省保持 B1198 硬约束语义）
    expect(PSN).toContain("rangeMode: 'strict' | 'prefer' = 'strict',");
    expect(PSN).toContain('maskExcludedCount');
    // B3287 演进：排除条件加 mode 门控（strict 才排除；prefer 交由出界分级扣分）
    expect(PSN).toContain("if (circleMask && rangeMode === 'strict'");
    expect(PSN).toContain('!withinRadius(lat, lng, circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm)) {');
  });

  it('③ index.ts 构造 xueCircleMask 并传入候选生成 + 两处 evaluateXuePoint（激活贴边罚分）', () => {
    expect(IDX).toContain('input.searchRadiusKm && input.searchRadiusKm > 0');
    // B3287 演进：透传 searchRangeMode（末位）
    /**
     * B4409 按能力迁移：调用点多了第 7 个参数 `seedPoints`（用户中心点必须进候选）。
     * 本锁的本意是"**圆掩码必须传给候选生成**"，所以按参数名断言，不锁整行字面量。
     */
    const call = IDX.slice(IDX.indexOf('generateXueCandidates(dem, dragonVeins'));
    expect(call.slice(0, 220)).toContain('xueCircleMask');
    expect(call.slice(0, 220)).toContain('searchRangeMode');
    // 两处 evaluateXuePoint 均不再传 undefined 作 circleMask
    expect(IDX).toContain('}, xueCircleMask, xj.peakCtx');
    /**
     * B4441 按能力迁移：末位又追加了可选参数 `imageryAnalysis`（影像水缘兜底）。
     * 本锁本意是"**searchRangeMode 必须传到 evaluateXuePoint**"，故按出现次数断言，不锁末位字面量。
     */
    expect((IDX.match(/, searchRangeMode, /g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('④ 前端 useYinAnalysis 透传 searchRadiusKm 到引擎 input', () => {
    expect(HOOK).toContain('searchRadiusKm,');
    expect(HOOK).toContain('// B1198');
  });

  it('⑤ 龙脉追踪保持不传 circleMask（用户语义：龙脉可超范围）', () => {
    const DV = require('fs').readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf-8');
    // traceRidgeLine 三处调用的第 8 参（circleMask）保持 undefined
    // B3415：调用签名/换行随实现演进；锁意=追踪阶段不传 circleMask（龙脉可超范围）
    expect(DV).toContain('traceRidgeLine(dem, slope, flowAcc, start, flowThreshold, maxFlatSteps, terrainType,');
    expect(DV).not.toContain('maxFlatSteps, terrainType, circleMask');
  });
});
