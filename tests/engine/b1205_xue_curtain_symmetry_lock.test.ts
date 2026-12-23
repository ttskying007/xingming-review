/**
 * B1205 永久锁：15-4「穴点未严格沿开帐」收敛——「穴在帐中」对称性评分。
 * 形家依据：穴居开帐两翼正中为帐中真结，偏侧为游穴（《撼龙经》开帐义）。
 * 实现：evaluateXuePoint 第 14 参 curtain（R15-T1.2 detectCurtainSpread 产出），
 * 全路径透传（index 串行/并行 fallback + yin_analysis_client worker + point_evaluation_worker）。
 */
import { describe, it, expect } from 'vitest';

const PS = require('fs').readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf-8').replace(/\r\n/g, '\n');
const IDX = require('fs').readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8').replace(/\r\n/g, '\n');
const CLIENT = require('fs').readFileSync('src/engine/fengshui/yin/yin_analysis_client.ts', 'utf-8').replace(/\r\n/g, '\n');
const WORKER = require('fs').readFileSync('src/engine/fengshui/yin/point_evaluation_worker.ts', 'utf-8').replace(/\r\n/g, '\n');

describe('B1205 源码锁（穴在帐中对称性评分）', () => {
  it('① evaluateXuePoint 第 14 参 curtain + 对称度公式与 ±4/±2/-3 分档', () => {
    expect(PS).toContain("curtain?: import('../types.ts').CurtainSpreadInfo | null,");
    expect(PS).toContain('const sym = 1 - Math.abs(dL - dR) / (dL + dR);');
    expect(PS).toContain('const symAdj = sym >= 0.7 ? 4 : sym >= 0.5 ? 2 : sym < 0.35 ? -3 : 0;');
    expect(PS).toContain('haversineDistanceKm,');
  });

  it('② index.ts：主脉开帐提前探测一次 + 两处 evaluateXuePoint 透传 + B2607 裁断透传', () => {
    expect(IDX).toContain('const curtainMain = mainVeinForCurtain ? detectCurtainSpread(mainVeinForCurtain.path, dem) : null;');
    // B2607：+1 = runYinExtendedAnalysis(... slope, flowAcc, curtainMain) 龙真伪联合裁断佐证源
    // B3415：后续批次新增一处 curtainMain 使用；锁意=开帐探测+透传链仍在（≥5 处）
    expect(IDX.match(/curtainMain/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
  });

  it('③ worker 链路透传：client ctx 类型 + postMessage + 串行补齐 + worker 解构与调用', () => {
    expect(CLIENT).toContain('curtain?: import(\'../types.ts\').CurtainSpreadInfo | null;');
    expect(CLIENT).toContain('curtain: ctx.curtain,');
    expect(CLIENT).toContain('ctx.satelliteCtx, ctx.curtain));');
    expect(WORKER).toContain('curtain, // B1205（15-4）：开帐真形态上下文');
    expect(WORKER).toContain('satelliteCtx, curtain);');
  });
});
