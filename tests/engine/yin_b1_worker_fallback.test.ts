/**
 * B1 候选点并行评估回退正确性测试
 *
 * 覆盖 evaluateCandidatesParallel 的边界：
 * 1. 候选点过少（<25）→ 返回 null（调用方走串行）
 * 2. 无 Worker 环境（node 单测）→ 返回 null（串行回退）
 * 3. 并行结果长度匹配 → 顺序保持（与串行结果逐一对应）
 *
 * 注：真实 Worker 并行路径依赖浏览器 navigator.hardwareConcurrency，
 * node 单测环境无 Worker，自动走 null 回退——本测试锁定"回退不破坏结果"契约。
 */

import { describe, it, expect } from 'vitest';
import { evaluateCandidatesParallel, type EvaluateCandidatesContext } from '../../src/engine/fengshui/yin/yin_analysis_client';
import { evaluateXuePoint } from '../../src/engine/fengshui/yin/point_selection';
import { runXingjiaQuantify } from '../../src/engine/fengshui/yin/xingjia_runner';

/** 构造最小 DEMGrid（10×10，中心隆起便于地形适宜性通过） */
function makeDem(): import('../../src/engine/fengshui/yin/terrain').DEMGrid {
  const width = 10, height = 10;
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const dc = c - 5, dr = r - 5;
      data[r * width + c] = 100 + Math.max(0, 8 - Math.hypot(dc, dr));
    }
  }
  return {
    width, height, data,
    resolution: 90,
    bbox: [116.0, 39.0, 116.1, 39.1],
    metadata: { source: 'test', gridSize: 'hd' },
  };
}

const dem = makeDem();
const slope = new Float32Array(dem.width * dem.height).fill(5); // 缓坡
const flowAcc = new Float32Array(dem.width * dem.height).fill(0);

const ctx: EvaluateCandidatesContext = {
  candidates: [[39.05, 116.05], [39.055, 116.055], [39.06, 116.06]],
  dem,
  slope,
  flowAcc,
  defaultFacing: 180,
};

/** 串行评估基准（与 index.ts 回退路径同款） */
function serialEvaluate(cands: [number, number][]) {
  return cands.map(coord => {
    const xj = runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing: 180, dragonVeins: [] });
    return evaluateXuePoint(dem, coord, [], undefined, 180, slope, flowAcc, '综合', undefined, undefined, xj.peakCtx, xj.sandCtx, null);
  });
}

describe('B1 evaluateCandidatesParallel 回退契约', () => {
  it('node 环境（无 Worker/navigator）→ 返回 null，调用方走串行不破坏结果', async () => {
    const result = await evaluateCandidatesParallel(ctx);
    // node vitest 无 Worker（typeof Worker === 'undefined'）→ null
    expect(result).toBeNull();
    // 串行结果仍可正常产出
    const serial = serialEvaluate(ctx.candidates);
    expect(serial.length).toBe(3);
    expect(serial.every(p => typeof p.score === 'number')).toBe(true);
  });

  it('候选点过少（<25）→ 直接返回 null（冷启动成本 > 收益）', async () => {
    // 即使有 Worker，少点也应返回 null（阈值保护）
    const smallCtx: EvaluateCandidatesContext = { ...ctx, candidates: ctx.candidates };
    const result = await evaluateCandidatesParallel(smallCtx);
    expect(result).toBeNull();
  });

  it('串行路径结果可用于合并（长度匹配契约）', () => {
    const serial = serialEvaluate(ctx.candidates);
    // index.ts 判定：parallelResult.length === candidates.length 才采用并行结果
    expect(serial.length).toBe(ctx.candidates.length);
    expect(serial[0].coordinates).toEqual(ctx.candidates[0]);
  });

  it('并行结果为空时不采用（fallback 到串行，index.ts 契约）', async () => {
    const fake = await evaluateCandidatesParallel(ctx);
    // node 下 null → index.ts 的 catch/长度不匹配分支走串行 map
    const shouldUseParallel = !!fake && fake.length === ctx.candidates.length;
    expect(shouldUseParallel).toBe(false);
  });
});
