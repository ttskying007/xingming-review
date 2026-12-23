/**
 * B1212 永久锁：指定范围内寻龙——并行评估主路径 circleMask 透传（B1198 漏网收口）
 *
 * 用户反馈（2026-09-26）：「要求的指定区域寻找龙穴这个也未实现」。
 * 审计实锤：B1198 修复只覆盖了串行回退路径（index.ts evaluateXuePoint 第 10 参），
 * 生产默认并行路径（候选 ≥25 必走 evaluateCandidatesParallel → point_evaluation_worker）
 * 三处全部丢失 circleMask——
 *  ① EvaluateCandidatesContext 无 circleMask 字段；
 *  ② worker.postMessage 不传；
 *  ③ point_evaluation_worker / client 串行补齐 evaluateXuePoint 第 10 参硬编码 undefined。
 * 后果：圆外硬排除仍生效（候选生成期已过滤），但 R2-3 圆边界贴边罚分在并行主路径失效
 * → 贴边穴无罚分、排名可能压过圆心穴 → 观感「穴贴在指定范围边缘 / 约束未实现」。
 * 修复：ctx + postMessage + worker 解构 + 串行补齐 + index.ts 并行调用五点全链透传。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const CLIENT = require('fs').readFileSync('src/engine/fengshui/yin/yin_analysis_client.ts', 'utf-8');
const WORKER = require('fs').readFileSync('src/engine/fengshui/yin/point_evaluation_worker.ts', 'utf-8');
const IDX = require('fs').readFileSync('src/engine/fengshui/yin/index.ts', 'utf-8');

const NORM = (s: string) => s.replace(/\r\n/g, '\n');

describe('B1212 源码锁（并行路径 circleMask 全链透传）', () => {
  const C = NORM(CLIENT);
  const W = NORM(WORKER);
  const I = NORM(IDX);

  it('① EvaluateCandidatesContext 增加 circleMask 可选字段', () => {
    expect(C).toContain('circleMask?: { centerLat: number; centerLng: number; radiusKm: number };');
  });

  it('② worker.postMessage 透传 circleMask', () => {
    expect(C).toContain('circleMask: ctx.circleMask,');
  });

  it('③ point_evaluation_worker 解构 circleMask 并传入 evaluateXuePoint（不再硬编码 undefined）', () => {
    expect(W).toContain('circleMask, // B1212');
    expect(W).toContain('osmCtx, circleMask as { centerLat: number; centerLng: number; radiusKm: number } | undefined');
    // 不允许残留「osmCtx, undefined, xj.peakCtx」形态（旧断点特征）
    expect(W).not.toContain('osmCtx, undefined, xj.peakCtx');
  });

  it('④ client 串行补齐路径传 ctx.circleMask（不再硬编码 undefined）', () => {
    expect(C).toContain("ctx.osm, ctx.circleMask, xj.peakCtx");
    expect(C).not.toContain('ctx.osm, undefined, xj.peakCtx');
  });

  it('⑤ index.ts 并行调用处传入 circleMask: xueCircleMask', () => {
    expect(I).toContain('circleMask: xueCircleMask, // B1212');
  });
});

describe('B1212 行为锁（贴边罚分单源一致性）', () => {
  // 均质 DEM（50m）：罚分仅由 circleMask 距边距离驱动，排除地形噪声
  const dem: DEMGrid = {
    width: 64, height: 64, data: new Float32Array(64 * 64).fill(50),
    bbox: [110.0, 30.0, 110.03, 30.03], resolution: 30,
  };
  // 圆心取 DEM 中心（距方形边缘远，排除旧方形罚分干扰）；半径 1.5km（bbox 半高 ≈1.67km，圆全在 DEM 内）
  const C: [number, number] = [30.015, 110.015];
  const mask = { centerLat: C[0], centerLng: C[1], radiusKm: 1.5 };

  it('⑥ 贴边点（距圆边 <0.3km）带掩码评分更低且产出罚分预警', async () => {
    const { evaluateXuePoint } = await import('../../src/engine/fengshui/yin/point_selection');
    // 1° lat ≈ 111km ⇒ 距圆心 1.45km，距圆边 ≈ 0.05km（贴边带内）且仍在 bbox 内
    const coord: [number, number] = [C[0] + 1.45 / 111, C[1]];
    const noMask = evaluateXuePoint(dem, coord);
    const withMask = evaluateXuePoint(dem, coord, undefined, undefined, undefined, undefined, undefined, '综合', undefined, mask);
    expect(noMask).toBeTruthy();
    expect(withMask).toBeTruthy();
    expect(withMask.score).toBeLessThan(noMask.score);
    expect(withMask.pitfalls.join()).toContain('圆形搜索边界');
  });

  it('⑦ 圆心远端点不触发贴边罚分（评分与无掩码一致）', async () => {
    const { evaluateXuePoint } = await import('../../src/engine/fengshui/yin/point_selection');
    const noMask = evaluateXuePoint(dem, C);
    const withMask = evaluateXuePoint(dem, C, undefined, undefined, undefined, undefined, undefined, '综合', undefined, mask);
    expect(withMask.score).toBe(noMask.score);
  });
});
