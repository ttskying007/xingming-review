/**
 * B2773 永久锁：山脊游走 maxStep 分辨率自适应（ridge_valley_lines.ts）。
 *
 * 真值：秦始皇陵 5km 窗 100×100 Copernicus GLO-30（resolution≈46m）真实地形——
 *   修复前 maxStep 固定 6m（按 ~10-14m 网格调校），46m 网格陡坡单格落差天然 30-90m
 *   （实测种子邻格落差 44.9m），92 颗脊种子游走全部第一步即断 → 山脊 0 条 →
 *   骨架卡「龙脊对偶 / 等高线形态」行消失（B2546 advisory 链条前端不可见）。
 *   修复后 maxStep = max(6, resolution × 0.87)（30° 坡 × 1.5 裕度），46m → ≈40m。
 *
 * 合成 DEM 复现：半穹丘地形（中心高、辐射坡），46m 分辨率下单格落差 ~35-50m；
 *   固定 6m 时 extractRidgeLines=0 条；自适应后 ≥1 条（脊顶 TPI≥2.5 种子可游走成线）。
 * 同时锁低分辨率（12m）行为不回退：12m 网格 maxStep≈10.4m，穹丘脊线照常提取。
 */
import { describe, expect, it } from 'vitest';
import { extractRidgeLines } from '../../src/engine/fengshui/yin/ridge_valley_lines';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

/** 对角高斯山脊合成 DEM：沿对角线高斯脊（窄向 σ⊥、走向无限）+噪声消除对称简并；分辨率 res 米 */
function makeDomeDEM(n: number, res: number, hMax = 900): DEMGrid {
  const data = new Float32Array(n * n);
  const sigmaPerp = n * res * 0.10; // 垂脊方向窄（陡坡）
  const rng = (() => { let s = 42; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const u = (((r - n / 2) + (c - n / 2)) / Math.SQRT2) * res; // 沿脊向（米）
      const v = (((c - n / 2) - (r - n / 2)) / Math.SQRT2) * res; // 垂脊向（米）
      const ridge = hMax * Math.exp(-(v * v) / (2 * sigmaPerp * sigmaPerp));
      const undulate = 30 * Math.sin(u / (6 * res)) ; // 沿脊起伏（供上脊/下脊游走）
      data[r * n + c] = ridge + undulate + rng() * 0.4;
    }
  }
  // bbox=[minLng,minLat,maxLng,maxLat]
  return { width: n, height: n, data, bbox: [109.2, 34.3, 109.2 + n * res / 111000 / Math.cos(34.3 * Math.PI / 180), 34.3 + n * res / 111000], resolution: res };
}

describe('B2773 山脊游走 maxStep 分辨率自适应', () => {
  it('锁1：46m 粗网格陡坡穹丘——固定 6m 时代山脊 0 条，自适应后 ≥1 条', () => {
    const dem = makeDomeDEM(100, 46);
    // 前提：陡坡断言——46m 单格垂脊落差须显著超 6m（否则锁失去针对性）
    // 垂脊向 = (1,-1)/√2 方向：取 (52,48) 与 (53,47)（v 相差 2/√2·格）
    const a = 52 * 100 + 48;
    const b = 53 * 100 + 47;
    const dropPerCell = Math.abs(dem.data[a] - dem.data[b]);
    expect(dropPerCell).toBeGreaterThan(15); // σ⊥=4.6 格 高斯：2 格落差 ~46m 量级
    const lines = extractRidgeLines(dem);
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines[0].coords.length).toBeGreaterThanOrEqual(8); // minPoints*2
  });

  it('锁2：12m 细网格行为不回退——同一山地脊线照常提取（自适应不劣化细网格）', () => {
    // 12m 细网格同一锥形：格落差 ≈12×0.28=3.4m>旧固定 6m 断言不适用——
    // 直接验证细网格脊线可提取（旧实现 6m 时代即可），证明自适应对细网格无回归
    const dem = makeDomeDEM(140, 12);
    const lines = extractRidgeLines(dem);
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines[0].coords.length).toBeGreaterThanOrEqual(8);
  });

  it('锁3：显式 opts.ridgeMaxStep 仍最高优先（覆盖自适应缺省）', () => {
    const dem = makeDomeDEM(100, 46);
    // 显式给 0.001m → 游走必断 → 0 条（证明 opts 覆盖自适应）
    const lines = extractRidgeLines(dem, { ridgeMaxStep: 0.001 });
    expect(lines.length).toBe(0);
  });
});

/**
 * 锁4（B2773）：阴宅分析客户端缓存 schema 升版——terrainSkeleton 语义变更必须递增
 * YIN_ANALYSIS_SCHEMA_VERSION，否则旧 v5 IndexedDB 缓存回放修复前骨架卡
 * （山脊 0 条 → 龙脊对偶/等高线形态行消失，用户侧表现为「改了但看不见」）。
 */
import { YIN_ANALYSIS_SCHEMA_VERSION } from '../../src/utils/cache_service';

describe('B2773 阴宅缓存 schema 版本', () => {
  it('锁4：YIN_ANALYSIS_SCHEMA_VERSION ≥ v6（山脊 maxStep 自适应语义变更）', () => {
    const m = YIN_ANALYSIS_SCHEMA_VERSION.match(/^v(\d+)$/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThanOrEqual(6);
  });
});

/**
 * 锁5（B2773b）：粗网格（≥100m/格）噪声 DEM 下行游走回弹容忍——
 * 实测秦始皇陵 40km 窗 terrarium 228m：148 种子全部 1-2 步「最低邻格反升」断线 →
 * 山脊 0 条。修复：下行遇「反升 ≤ bounceTol(=maxStep/3)」不断线（累计回弹不设
 * 单独上限但贪心走最低，反弹次数有限）。合成复现：粗网格噪声山脊 DEM。
 */
describe('B2773b 粗网格回弹容忍', () => {
  it('锁5：228m 噪声山脊 DEM 提取 ≥1 条山脊（旧逻辑 0 条）', () => {
    // 对角高斯脊 + 噪声 + 局部洼地（模拟 terrarium z15 重采样噪声）
    const n = 120;
    const res = 228;
    const data = new Float32Array(n * n);
    const sigmaPerp = n * res * 0.10;
    let seedState = 42;
    const rng = () => ((seedState = (seedState * 16807) % 2147483647) / 2147483647);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const u = (((r - n / 2) + (c - n / 2)) / Math.SQRT2) * res;
        const v = (((c - n / 2) - (r - n / 2)) / Math.SQRT2) * res;
        const ridge = 900 * Math.exp(-(v * v) / (2 * sigmaPerp * sigmaPerp));
        const undulate = 30 * Math.sin(u / (6 * res));
        const noise = (rng() - 0.5) * 18; // ±9m 噪声
        const pit = (r % 23 === 0 && c % 19 === 0) ? -25 : 0; // 稀疏洼地点
        data[r * n + c] = ridge + undulate + noise + pit;
      }
    }
    const dem: DEMGrid = { width: n, height: n, data, bbox: [109.2, 34.3, 109.3, 34.4], resolution: res };
    const lines = extractRidgeLines(dem);
    expect(lines.length).toBeGreaterThanOrEqual(1);
    expect(lines[0].coords.length).toBeGreaterThanOrEqual(8);
  });
});
