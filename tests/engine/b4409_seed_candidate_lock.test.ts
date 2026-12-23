/**
 * B4409 —— 输入中心点**必须进候选**（否则"范围内的最优"可能比你指着问的那块地还差）
 *
 * 现场（名墓实测，半径 2km）：
 * ```
 * 明长陵   候选最高 40 分，而真实墓位（evaluatePoint）44 分   ← 高分点没进候选
 * 其余 5 座：墓位 33–48 分（bad/poor），范围内最高 76–84
 * ```
 * 根因：候选**只**来自龙脉 40–90% 段采样，不在脉上的点永远不会被评。
 * 处置：`generateXueCandidates(..., seedPoints)` —— 输入中心点与 `evaluatePoint.coord` 无条件并入候选
 * （**不过** `isTerrainSuitable`：用户指着的点可能就在水边/陡坡，更需要被如实评出来）。
 *
 * 判据：
 *  ① 无龙脉时，seedPoints 仍被产出（且去重）；
 *  ② seedPoints 越界（bbox 边距外）时不产出；
 *  ③ **反证**：不传 seedPoints 时行为不变（旧调用点不受影响）；
 *  ④ index.ts 确实把 `[latitude, longitude]`（与 evaluatePoint）作为 seedPoints 传进去。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generateXueCandidates } from '../../src/engine/fengshui/yin/point_selection.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const LAT = 30, LNG = 120, N = 80, RES = 30;
const cos = Math.cos((LAT * Math.PI) / 180);
const bbox: [number, number, number, number] = [
  LNG - (N / 2) * RES / (111320 * cos), LAT - (N / 2) * RES / 110540,
  LNG + (N / 2) * RES / (111320 * cos), LAT + (N / 2) * RES / 110540,
];
const flatDem = (): DEMGrid => {
  const data = new Float32Array(N * N).fill(100);
  return { width: N, height: N, data, bbox, resolution: RES };
};

describe('B4409 种子候选（输入中心点必进候选）', () => {
  it('① seedPoints 必进候选（不依赖龙脉；重复传只进一次）', () => {
    const dem = flatDem();
    const seed: [number, number] = [LAT + 0.001, LNG + 0.001];
    const out = generateXueCandidates(dem, [], undefined, undefined, undefined, 'strict', [seed, seed]);
    const hits = out.filter(([la, ln]) => Math.abs(la - seed[0]) < 1e-9 && Math.abs(ln - seed[1]) < 1e-9);
    expect(hits.length).toBe(1);
  });

  it('② 越界种子不产出（bbox 边距之外）', () => {
    const dem = flatDem();
    const outside: [number, number] = [LAT + 5, LNG];
    const out = generateXueCandidates(dem, [], undefined, undefined, undefined, 'strict', [outside]);
    expect(out.filter(([la]) => Math.abs(la - outside[0]) < 1e-9).length).toBe(0);
  });

  it('③ 反证：不传 seedPoints 时，那个点不会被"顺手加进去"（旧行为不变）', () => {
    const dem = flatDem();
    const seed: [number, number] = [LAT + 0.001, LNG + 0.001];
    const out = generateXueCandidates(dem, [], undefined, undefined, undefined, 'strict');
    // 平原兜底可能产出附近的点，但**不会**恰好是种子坐标（种子是靠 seedPoints 通道进来的）
    expect(out.filter(([la, ln]) => Math.abs(la - seed[0]) < 1e-9 && Math.abs(ln - seed[1]) < 1e-9).length).toBe(0);
  });

  it('④ 接线：index.ts 把输入中心点与 evaluatePoint 作为 seedPoints 传入', () => {
    const src = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
    const i = src.indexOf('const seedPoints: Array<[number, number]>');
    expect(i).toBeGreaterThan(0);
    const seg = src.slice(i, i + 600);
    expect(seg).toContain('[input.latitude, input.longitude]');
    expect(seg).toContain('input.evaluatePoint?.coord');
    expect(seg).toContain('searchRangeMode, seedPoints)');
  });
});
