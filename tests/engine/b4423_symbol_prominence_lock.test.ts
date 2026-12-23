/**
 * B4423 —— 砂峰缺**显著性下限**：7 厘米的 DEM 噪声被当成青龙/白虎
 *
 * 现场（宋陵，平原；Copernicus GLO-30 垂直精度约 ±4m）：
 * ```
 * 青龙 评分56，高度 0.07m，距离 30m
 * 白虎 评分46，高度 0.04m，距离 30m
 * ```
 * 7cm 的"峰"在 ±4m 精度里不可分辨，但 `scoreSymbol()` 仍按"有砂+平岗"给 56/46 分，
 * `sand` 维度因此被噪声撑起来。
 *
 * 处置：低于 `YIN_SYMBOL_MIN_PROMINENCE_M`（默认 **3m**）⇒ 按"无明显砂峰"处理
 * （height 0 / distance 0 / shape '无'），并把实测起伏写进 notes（不静默）。
 *
 * 判据：
 *  ① 噪声脊（0.07m）⇒ height 0、shape '无'、notes 写明"低于显著性阈值"；
 *  ② **反证**：真实砂（12m）⇒ 仍报 height 12、distance 保留（不许把真砂也压平）；
 *  ③ 关闭开关（阈值 0）⇒ 恢复旧行为（0.07m 也算峰），保证可回退。
 */
import { describe, it, expect, afterEach } from 'vitest';
import { analyzeFourSymbols } from '../../src/engine/fengshui/yin/four_symbols.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const LAT = 30, LNG = 120, N = 120, RES = 30;
const cos = Math.cos((LAT * Math.PI) / 180);
const bbox: [number, number, number, number] = [
  LNG - (N / 2) * RES / (111320 * cos), LAT - (N / 2) * RES / 110540,
  LNG + (N / 2) * RES / (111320 * cos), LAT + (N / 2) * RES / 110540,
];
/** 东侧（青龙位）起一道南北向脊，脊高 `riseM` */
const ridgeDem = (riseM: number): DEMGrid => {
  const data = new Float32Array(N * N);
  for (let r = 0; r < N; r += 1) {
    for (let c = 0; c < N; c += 1) {
      const eastM = (c - N / 2) * RES;
      data[r * N + c] = eastM > 250 ? 100 + riseM : 100;
    }
  }
  return { width: N, height: N, data, bbox, resolution: RES };
};

afterEach(() => { delete process.env.YIN_SYMBOL_MIN_PROMINENCE_M; });

describe('B4423 砂峰显著性下限', () => {
  it('① 噪声脊（0.07m）⇒ 无明显砂峰（height 0 / shape 无 / notes 说明）', () => {
    const fs = analyzeFourSymbols(ridgeDem(0.07), [LAT, LNG], 180);
    expect(Math.round(fs.qinglong.height)).toBe(0);
    expect(fs.qinglong.shape).toBe('无');
    expect(fs.qinglong.notes).toContain('低于显著性阈值');
  });

  it('② 反证：12m 的真砂仍然报峰（不许把真砂也压平）', () => {
    const fs = analyzeFourSymbols(ridgeDem(12), [LAT, LNG], 180);
    expect(Math.round(fs.qinglong.height)).toBe(12);
    expect(fs.qinglong.distance).toBeGreaterThan(0);
  });

  it('③ 开关关闭（阈值 0）⇒ 恢复旧行为（0.07m 也算峰）', () => {
    process.env.YIN_SYMBOL_MIN_PROMINENCE_M = '0';
    const fs = analyzeFourSymbols(ridgeDem(0.07), [LAT, LNG], 180);
    expect(fs.qinglong.height).toBeGreaterThan(0);
  });
});
