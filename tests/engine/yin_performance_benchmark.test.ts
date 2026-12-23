/**
 * 关键路径性能基准测试（评审 DEFER 3：锁定性能回归）
 *
 * 覆盖最常被触及的纯函数/热路径，设定耗时阈值（ms）。
 * node vitest 环境（无网络/浏览器依赖）；import 放在模块顶层，
 * 且测量前预热一次（消除模块加载冷启动），阈值留宽松余量（CI 硬件差异 ±2×）。
 *
 * 用途：检测明显的性能回归（如 ringMean 又退回全图扫描、重复评分恢复双算）。
 */

// B715：性能基准对系统负载敏感（全量并发时中位数可被拖至阈值外），
// 全部用例 retries: 2 隔离偶发抖动（flaky 溯源：B709 全量首跑失败即此文件）。
import { describe, it, expect } from 'vitest';
import { analyzeFourSymbols } from '../../src/engine/fengshui/yin/four_symbols.ts';
import { evaluateXuePoint } from '../../src/engine/fengshui/yin/point_selection.ts';
import { analyzeXueStar } from '../../src/engine/fengshui/yin/xingjia_xue.ts';
import { runXingjiaQuantify } from '../../src/engine/fengshui/yin/xingjia_runner.ts';
import { computePointFacing } from '../../src/engine/fengshui/yin/point_selection.ts';
import { extractDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein.ts';

// 构造 30×30 DEM（~HD 级网格大小）
const W = 30, H = 30;
const demData = new Float32Array(W * H);
for (let r = 0; r < H; r++) {
  for (let c = 0; c < W; c++) {
    const dc = c - W / 2, dr = r - H / 2;
    demData[r * W + c] = 100 + Math.max(0, 15 - Math.hypot(dc, dr) * 0.8);
  }
}
const dem = {
  width: W, height: H, data: demData,
  resolution: 90,
  bbox: [116.0, 39.0, 116.1, 39.1] as [number, number, number, number],
  metadata: { source: 'test', gridSize: 'hd' as const },
};

const coord: [number, number] = [39.05, 116.05];
const facing = 180;

/** 预热 + 测 3 次取中位数（消除冷启动与 GC 抖动） */
function medianMs(fn: () => void): number {
  const times: number[] = [];
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now();
    fn();
    times.push(performance.now() - t0);
  }
  return times.sort((a, b) => a - b)[1];
}

describe('性能基准 — evaluateXuePoint 热路径', () => {
  it('evaluateXuePoint 单候选点 ≤ 25ms（含四象/砂/水/穴/向五维）', { retries: 2 }, () => {
    const slope = new Float32Array(W * H).fill(5);
    const flowAcc = new Float32Array(W * H).fill(0);
    const xj = runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing, dragonVeins: [] });
    // 预热
    evaluateXuePoint(dem, coord, [], undefined, facing, slope, flowAcc, '综合', undefined, undefined, xj.peakCtx, xj.sandCtx, null);
    const dt = medianMs(() => {
      evaluateXuePoint(dem, coord, [], undefined, facing, slope, flowAcc, '综合', undefined, undefined, xj.peakCtx, xj.sandCtx, null);
    });
    expect(dt).toBeLessThan(25);
  });

  it('ringMean 局部扫描 ≤ 2ms（优化后局部邻域而非全图；100×100 全网格回归会超 2ms）', { retries: 2 }, () => {
    // 评审 S4：30×30 DEM 全网格扫描 ~900 点 × 3 ringMean ≈ 2700 hypot < 0.5ms，无法区分优化前后；
    // 用 100×100（10000 点 × 3 ≈ 30000 hypot ≈ 3-6ms）确保全网格回归必超阈值。
    const bigData = new Float32Array(100 * 100);
    for (let r = 0; r < 100; r++) {
      for (let c = 0; c < 100; c++) {
        const dc = c - 50, dr = r - 50;
        bigData[r * 100 + c] = 100 + Math.max(0, 15 - Math.hypot(dc, dr) * 0.8);
      }
    }
    const bigDem = {
      width: 100, height: 100, data: bigData,
      resolution: 90,
      bbox: [116.0, 39.0, 116.1, 39.1] as [number, number, number, number],
      metadata: { source: 'test', gridSize: 'hd' as const },
    };
    const bigCoord: [number, number] = [39.05, 116.05];
    analyzeXueStar(bigDem as any, { lat: bigCoord[0], lng: bigCoord[1], facing }); // 预热
    const dt = medianMs(() => {
      analyzeXueStar(bigDem as any, { lat: bigCoord[0], lng: bigCoord[1], facing });
    });
    expect(dt).toBeLessThan(2);
  });

  it('computePointFacing ≤ 12ms（含坡向/朝山/明堂全链；阈值留余量防 CI 抖动）', async () => {
    const veins = await extractDragonVeins(dem as any);
    computePointFacing(coord, veins, dem); // 预热
    const dt = medianMs(() => {
      computePointFacing(coord, veins, dem);
    });
    expect(typeof dt).toBe('number');
    expect(dt).toBeLessThan(12);
  });

  it('runXingjiaQuantify 单候选点 ≤ 10ms（峰态/穴星/砂向）', { retries: 2 }, () => {
    runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing, dragonVeins: [] }); // 预热
    const dt = medianMs(() => {
      runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing, dragonVeins: [] });
    });
    expect(dt).toBeLessThan(10);
  });

  it('analyzeFourSymbols 单候选点 ≤ 10ms（四象搜索）', { retries: 2 }, () => {
    analyzeFourSymbols(dem, coord, facing); // 预热
    const dt = medianMs(() => {
      analyzeFourSymbols(dem, coord, facing);
    });
    expect(dt).toBeLessThan(10);
  });
});

describe('性能基准 — 指纹化 JSON.stringify 开销', () => {
  it('layerChanged JSON.stringify 大数组 ≤ 2ms', { retries: 2 }, () => {
    const bigPath: [number, number][] = [];
    for (let i = 0; i < 100; i++) bigPath.push([39.0 + i * 0.001, 116.0 + i * 0.001]);
    const obj = { dragonVeins: [{ path: bigPath, level: 'main' as const, strength: 80 }], showSubBranches: true, dragonFeatures: null };
    const t0 = performance.now();
    const fp = JSON.stringify(obj);
    const dt = performance.now() - t0;
    expect(typeof fp).toBe('string');
    expect(fp.length).toBeGreaterThan(100);
    expect(dt).toBeLessThan(2);
  });
});

describe('性能基准 — extractDragonVeins 大 DEM 全链（B168）', () => {
  // 台账 2026-08-28 ③：extractDragonVeins 无性能基线守护（原基准仅 30×30 为
  // computePointFacing 供料），深度调参回归无哨兵。合成多峰龙脉链 DEM 标定：
  // 200×200@30m ≈ 2.0s（38 脉/452 点）、333×333@30m ≈ 6.7s（72 脉/837 点，超线性增长；
  // vitest 内单跑可涨至 ~2.1×，故不设 333² 用例，阈值取标定 3×余量 + 三次中位数稳抖）。
  function makeRidgeDem(W: number, H: number, res: number) {
    const data = new Float32Array(W * H);
    // 九峰龙脉链（六主峰链 + 三支峰），高斯叠加 + 微起伏
    const peaks: Array<[number, number, number, number]> = [
      [0.22, 0.25, 380, 900], [0.35, 0.35, 420, 1100], [0.5, 0.42, 400, 1000],
      [0.62, 0.55, 430, 1150], [0.75, 0.68, 390, 950], [0.85, 0.8, 360, 850],
      [0.3, 0.7, 260, 500], [0.65, 0.25, 280, 550], [0.45, 0.8, 250, 450],
    ];
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        let h = 40;
        for (const [fx, fy, amp, sigma] of peaks) {
          const dc = c - fx * W, dr = r - fy * H;
          h += amp * Math.exp(-(dc * dc + dr * dr) / (2 * sigma * sigma));
        }
        data[r * W + c] = h + Math.sin(r * 0.7) * 6 + Math.cos(c * 0.9) * 5;
      }
    }
    return {
      width: W, height: H, data, resolution: res,
      bbox: [116.0, 39.0, 116.0 + W * res / 111000, 39.0 + H * res / 111000] as [number, number, number, number],
      metadata: { source: 'test', gridSize: 'fhd' as const },
    };
  }

  it('200×200@30m 合成龙脉链 DEM ≤ 6s（标定 2.0s × 3 余量，三次取中位数稳抖）', { retries: 2 }, () => {
    const dem = makeRidgeDem(200, 200, 30);
    const times: number[] = [];
    let lastVeins: unknown[] = [];
    for (let i = 0; i < 3; i++) {
      const t0 = performance.now();
      lastVeins = extractDragonVeins(dem as any);
      times.push(performance.now() - t0);
    }
    const median = times.sort((a, b) => a - b)[1];
    expect(lastVeins.length).toBeGreaterThan(0);
    expect(median).toBeLessThan(6000);
  });
});