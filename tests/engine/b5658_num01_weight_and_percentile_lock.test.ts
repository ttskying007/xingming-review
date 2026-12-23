/**
 * B5658（复审 NUM-01）—— 两处数值边界：
 *  ① `calculateWeightedScore` 的 `|| 5` 把"用户禁用（权重 0）"还原成 5（反例 A=100/B=0 应得 100，旧给 50）；
 *  ② `meanElevationPercentile` 只有 1 个有效样本时分母 0 ⇒ NaN。
 */
import { describe, it, expect } from 'vitest';
import { calculateWeightedScore, calculateWeightedScoreDetail } from '../../src/engine/fengshui/yang/scoring.ts';
import { meanElevationPercentile } from '../../src/engine/fengshui/yin/water_valley_snap.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const R = (school: string, score: number) => ({ school, score } as { school: string; score: number; [k: string]: unknown });

describe('B5658 · 零权重是关闭', () => {
  it('复审反例：A=100/B=0，B 权重 0 ⇒ 100（旧实现 50）', () => {
    const results = [R('a', 100), R('b', 0)];
    const w = { a: 1, b: 0 };
    expect(calculateWeightedScore(results, w)).toBe(100);
  });

  it('权重 0 不参与分母（不是"按默认 5 加权"）', () => {
    const results = [R('a', 100), R('b', 0)];
    const w = { a: 1, b: 0 };
    const d = calculateWeightedScoreDetail(results, w);
    expect(d.totalWeight).toBe(1);
    expect(d.usedSchools).toEqual(['a']);
    expect(d.score).toBe(100);
  });

  it('未配置（undefined）仍回退默认 5（旧行为保留）', () => {
    const results = [R('unknown', 100), R('a', 0)];
    const w = { a: 5 };
    // unknown 无配置 ⇒ 5；a=5 ⇒ (100*5 + 0*5)/10 = 50
    expect(calculateWeightedScore(results, w)).toBe(50);
  });

  it('全部权重 0 ⇒ 详情 score=null（不可评估），兼容 API 仍返回 0', () => {
    const results = [R('a', 100)];
    const d = calculateWeightedScoreDetail(results, { a: 0 });
    expect(d.score).toBeNull();
    expect(d.totalWeight).toBe(0);
    expect(calculateWeightedScore(results, { a: 0 })).toBe(0);
  });

  it('NaN/Infinity 权重按"未配置"处理（不透传 NaN）', () => {
    const results = [R('a', 80)];
    expect(calculateWeightedScore(results, { a: Number.NaN })).toBe(80);
    expect(calculateWeightedScore(results, { a: Number.POSITIVE_INFINITY })).toBe(80);
  });
});

describe('B5658 · 单样本高程分位', () => {
  const dem1 = {
    data: new Float32Array([42]),
    width: 1, height: 1,
    bbox: [110, 30, 110.001, 30.001] as [number, number, number, number],
    resolution: 30, minElevation: 42, maxElevation: 42,
  } as unknown as DEMGrid;

  it('只有 1 个有效样本 ⇒ null（不是 NaN/Infinity）', () => {
    const v = meanElevationPercentile([[30, 110]], dem1);
    expect(v).toBeNull();
  });

  it('2 个以上样本 ⇒ 合法分位 [0,1]', () => {
    const dem = {
      data: new Float32Array([10, 20, 30, 40]),
      width: 2, height: 2,
      bbox: [110, 30, 110.002, 30.002] as [number, number, number, number],
      resolution: 30, minElevation: 10, maxElevation: 40,
    } as unknown as DEMGrid;
    const v = meanElevationPercentile([[30, 110]], dem);
    expect(v).not.toBeNull();
    expect(Number.isFinite(v as number)).toBe(true);
    expect(v as number).toBeGreaterThanOrEqual(0);
    expect(v as number).toBeLessThanOrEqual(1);
  });
});
