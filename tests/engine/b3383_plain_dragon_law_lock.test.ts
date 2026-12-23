/**
 * B3383 平洋龙法锁 ——《撼龙经》「行到平洋失踪迹，藕断丝连正好寻」
 *                     「此是平洋看龙法，过处如丝或如线」
 *
 * 三态：藕断丝连（可寻）/ 失踪迹（无脊）/ 散断（断而难续）；叠加横向丝线判据与水绕缠护。
 * 纯函数锁：合成 DEM 精确构造串珠地形，验证节点数/间距/起伏/丝线/吉中凶，并锁确定性。
 */
import { describe, it, expect } from 'vitest';
import { assessPlainDragonLaw } from '../../src/engine/fengshui/yin/plain_dragon_law';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const W = 120;
const H = 120;
const RES = 20;

/** 构造 DEM：沿 row=60 铺若干高斯串珠（beads），横向 σ 收窄以形成「丝线」脊 */
function buildDem(beadCols: number[], amp = 3): DEMGrid {
  const data = new Float32Array(W * H).fill(10);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      let v = 10;
      for (const bc of beadCols) {
        v += amp * Math.exp(-((c - bc) ** 2) / (2 * 2 ** 2) - ((r - 60) ** 2) / (2 * 2 ** 2));
      }
      data[r * W + c] = v;
    }
  }
  return { width: W, height: H, data, bbox: [116, 30, 117, 31], resolution: RES };
}

/** 沿 row=60 的行列路径（col 0→119） */
const pathAlong = (): Array<[number, number]> => {
  const p: Array<[number, number]> = [];
  for (let c = 0; c <= W - 1; c += 2) p.push([60, c]);
  return p;
};

describe('B3383 平洋龙法', () => {
  it('① 串珠 200m 间距 + 横向成脊 + 水绕 70 → 藕断丝连 / 吉', () => {
    const beads = Array.from({ length: 8 }, (_, i) => 20 + i * 10); // 10 格 = 200m
    const r = assessPlainDragonLaw(pathAlong(), buildDem(beads), 70);
    expect(r.pattern).toBe('藕断丝连');
    expect(r.nodes).toBeGreaterThanOrEqual(3);
    expect(r.gapMeanM).toBeLessThanOrEqual(400);
    expect(r.reliefM).toBeGreaterThanOrEqual(1);
    expect(r.threadLike).toBe(true);
    expect(r.grade).toBe('吉');
    expect(r.notes.join()).toContain('藕断丝连');
  });

  it('② 全平 DEM → 失踪迹 / 中（B3392：失踪迹是寻法指引，非凶地）', () => {
    const r = assessPlainDragonLaw(pathAlong(), buildDem([]), 70);
    expect(r.pattern).toBe('失踪迹');
    expect(r.nodes).toBe(0);
    expect(r.grade).toBe('中');
    expect(r.notes.join()).toContain('失踪迹');
  });

  it('③ 串珠间距 1200m → 散断 / 凶（断而难续）', () => {
    const beads = [5, 65, 115]; // 间距 60/50 格 = 1200m/1000m，均 > 800m
    const r = assessPlainDragonLaw(pathAlong(), buildDem(beads), 70);
    expect(r.pattern).toBe('散断');
    expect(r.gapMeanM).toBeGreaterThan(800);
    expect(r.grade).toBe('凶');
  });

  it('④ 藕断丝连但无水（水绕 5）→ 降为凶；半绕（25）→ 维持中', () => {
    const beads = Array.from({ length: 8 }, (_, i) => 20 + i * 10);
    const dry = assessPlainDragonLaw(pathAlong(), buildDem(beads), 5);
    expect(dry.pattern).toBe('藕断丝连');
    expect(dry.grade).toBe('凶');
    expect(dry.notes.join()).toContain('平洋无护');

    const half = assessPlainDragonLaw(pathAlong(), buildDem(beads), 25);
    expect(half.grade).toBe('中');
  });

  it('⑤ 确定性：同输入两次调用结果完全一致', () => {
    const beads = Array.from({ length: 6 }, (_, i) => 15 + i * 12);
    const dem = buildDem(beads);
    const a = assessPlainDragonLaw(pathAlong(), dem, 50);
    const b = assessPlainDragonLaw(pathAlong(), dem, 50);
    expect(a).toEqual(b);
  });
});

describe('B3391 路径过短守卫', () => {
  it('⑥ 兜底短脉（~60-100m）→ insufficientSpan + 中性（不得判凶）', () => {
    // 60 格 × 20m = 1.2km 全图，但路径只给 4 个点（跨度约 60m）
    const path: Array<[number, number]> = [[60, 40], [60, 41], [60, 42], [60, 43]];
    const r = assessPlainDragonLaw(path, buildDem([40], 3), 10);
    expect(r.insufficientSpan).toBe(true);
    expect(r.grade).toBe('中');
    expect(r.notes.join()).toContain('判据不适用');
  });

  it('⑦ 长路径（≥300m）不触发该守卫', () => {
    const beads = Array.from({ length: 8 }, (_, i) => 20 + i * 10);
    const r = assessPlainDragonLaw(pathAlong(), buildDem(beads), 70);
    expect(r.insufficientSpan).not.toBe(true);
  });
});

describe('B3393 低分 DEM 不判凶', () => {
  it('⑧ 190m DEM 上散断 → 形态保留、结论降为中（不越界断言凶地）', () => {
    const beads = [5, 65, 115];
    const coarse = buildDem(beads);
    coarse.resolution = 190;
    const r = assessPlainDragonLaw(pathAlong(), coarse, 70);
    expect(r.pattern).toBe('散断');
    expect(r.lowResCaveat).toBe(true);
    expect(r.grade).toBe('中');
  });
});
