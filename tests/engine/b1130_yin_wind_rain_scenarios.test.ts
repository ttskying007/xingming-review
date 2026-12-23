/**
 * B1130 永久测试：阴宅寻龙 3D 风场/降雨情景化（用户点名深化：模拟风的流向、
 * 下雨时候的水流向）
 *
 * 承接 B1025（等雨强稳态 + 风场暴露度）与 B1027（3D 接线）：本批补
 * 「情景维度」——
 *   · `RAIN_SCENARIOS`          —— 小雨/中雨/暴雨/大暴雨档位（同一简化模型改强度参数）；
 *   · `WIND_SCENARIOS`          —— 迎面风（B1027 现状）/ 冬夏季风（中国东部季风主导风向，
 *      developer_note 地理口径）/ 昼夜山谷风（热力环流，developer_note 气象口径）；
 *   · `resolveWindScenario`     —— 情景 → computeWindExposure 风向/风速参数；
 *   · `downslopeBearingAt`      —— 参照格下坡方位（与 B1025 aspect 中央差分同律）。
 *
 * 关键不变量：
 *   · 谷风/山风来向相差 180°（昼从低处来、夜从高处来）；
 *   · 暴雨峰值流量 > 小雨（同 DEM 同格，理性公式 Q∝i 线性）；
 *   · 迎面风情景与 B1027 直调 computeWindExposure(facing 对向) 完全一致（向后兼容）；
 *   · 诚实标注保留（非 CFD / 简化模型字样不删）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  simulateRainfallRunoff, computeWindExposure, resolveWindScenario,
  downslopeBearingAt, RAIN_SCENARIOS, WIND_SCENARIOS,
} from '../../src/engine/fengshui/yin/hydrology_flow.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

function makeDem(
  width: number,
  height: number,
  elev: (c: number, r: number) => number,
  resolution = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) data[r * width + c] = elev(c, r);
  }
  return { width, height, data, bbox: [114, 29, 115, 30], resolution };
}

/** 角度差归一 [-180,180] */
function angDiff(a: number, b: number): number {
  let d = (((a - b) % 360) + 360) % 360;
  if (d > 180) d -= 360;
  return d;
}

describe('B1130 风场/降雨情景化', () => {
  // ── 降雨情景 ──
  it('RAIN_SCENARIOS：四档雨强单调递增，档位含标签与时长', () => {
    expect(RAIN_SCENARIOS.length).toBe(4);
    for (let i = 1; i < RAIN_SCENARIOS.length; i++) {
      expect(RAIN_SCENARIOS[i].intensityMmPerHour)
        .toBeGreaterThan(RAIN_SCENARIOS[i - 1].intensityMmPerHour);
    }
    expect(RAIN_SCENARIOS[1].intensityMmPerHour).toBe(30); // 默认档 = B1026 现状口径
    expect(RAIN_SCENARIOS[1].durationMinutes).toBe(60);
    expect(RAIN_SCENARIOS.every((s) => s.label.length > 0)).toBe(true);
  });

  it('暴雨峰值流量 > 中雨 > 小雨（同 DEM 同格，Q∝i 线性）', () => {
    const dem = makeDem(14, 14, (c, r) => 1000 - c * 6 - r * 4);
    const at = (id: string) => {
      const s = RAIN_SCENARIOS.find((x) => x.id === id)!;
      return simulateRainfallRunoff(dem, {
        intensityMmPerHour: s.intensityMmPerHour,
        durationMinutes: s.durationMinutes,
      });
    };
    const drizzle = at('drizzle'), steady = at('steady'), storm = at('storm');
    const mid = 14 * 7 + 7; // 中心格
    expect(storm.peakFlowM3s[mid]).toBeGreaterThan(steady.peakFlowM3s[mid]);
    expect(steady.peakFlowM3s[mid]).toBeGreaterThan(drizzle.peakFlowM3s[mid]);
    // 线性比：storm/steady = 80/30
    expect(storm.peakFlowM3s[mid] / steady.peakFlowM3s[mid]).toBeCloseTo(80 / 30, 5);
  });

  // ── 风场情景 ──
  it('WIND_SCENARIOS：五情景含迎面风与 B1027 现状兼容；季风方向为西北/东南', () => {
    expect(WIND_SCENARIOS.map((s) => s.id)).toEqual(
      expect.arrayContaining(['facing', 'winterMonsoon', 'summerMonsoon', 'valleyDay', 'mountainNight']),
    );
    const dem = makeDem(20, 20, (c, r) => 900 + c * 5 + r * 3);
    const facing = 45; // 坐东北朝西南之类，任意
    const wf = resolveWindScenario(dem, facing, 'facing');
    expect(wf.windDirDeg).toBe((facing + 180) % 360); // 迎面风 = 朝向对向（现状口径）
    expect(wf.windSpeedMs).toBe(3);
    expect(resolveWindScenario(dem, facing, 'winterMonsoon').windDirDeg).toBe(315);
    expect(resolveWindScenario(dem, facing, 'summerMonsoon').windDirDeg).toBe(135);
  });

  it('山谷风：谷风来向 = 下坡方位，山风来向 = 上坡方位（相差 180°）', () => {
    // DEM：均匀西坡（高西低东 → 下坡方位 = 东 = 90°）
    const dem = makeDem(20, 20, (c) => 1000 - c * 8);
    const ds = downslopeBearingAt(dem, 10, 10);
    expect(ds).not.toBeNull();
    expect(angDiff(ds!, 90)).toBeLessThan(1e-6);
    const valley = resolveWindScenario(dem, 0, 'valleyDay', { col: 10, row: 10 });
    const mountain = resolveWindScenario(dem, 0, 'mountainNight', { col: 10, row: 10 });
    expect(angDiff(valley.windDirDeg, 90)).toBeLessThan(1e-6); // 昼：风从谷底（低处/东）来
    expect(angDiff(mountain.windDirDeg, 270)).toBeLessThan(1e-6); // 夜：风从坡上（高处/西）来
    expect(Math.abs(angDiff(valley.windDirDeg, mountain.windDirDeg))).toBeCloseTo(180, 6);
    // 热力环流弱风量级（非 CFD：强度为 developer_note 经验值）
    expect(valley.windSpeedMs).toBeLessThan(3);
    expect(mountain.windSpeedMs).toBeLessThan(valley.windSpeedMs);
  });

  it('情景接入 computeWindExposure：山风 vs 谷风迎/背风坡互换（同坡向场）', () => {
    const dem = makeDem(20, 20, (c) => 1000 - c * 8);
    const valley = resolveWindScenario(dem, 0, 'valleyDay', { col: 10, row: 10 });
    const mountain = resolveWindScenario(dem, 0, 'mountainNight', { col: 10, row: 10 });
    const fv = computeWindExposure(dem, { windDirDeg: valley.windDirDeg, windSpeedMs: valley.windSpeedMs });
    const fm = computeWindExposure(dem, { windDirDeg: mountain.windDirDeg, windSpeedMs: mountain.windSpeedMs });
    // 风向翻转 → 迎/背风格互换（B1025 既有不变量的情景化表达）
    expect(fv.speedupCells + fm.speedupCells).toBeGreaterThan(0);
    // 风向翻转 → 迎/背风坡互换（均匀西坡内部格：谷风迎风加速 >1.3、山风背风风影 <1.0；
    // 边缘格 aspect 不可用 aTerm=0，不纳入不变量）——B1025 既有不变量的情景化表达
    let checked = 0;
    for (let r = 1; r < 19; r++) {
      for (let c = 1; c < 19; c++) {
        const i = r * 20 + c;
        expect(fv.speedRatio[i], `interior ${c},${r}`).toBeGreaterThan(1.3);
        expect(fm.speedRatio[i], `interior ${c},${r}`).toBeLessThan(1.0);
        checked++;
      }
    }
    expect(checked).toBe(324);
    expect(fv.speedupCells).toBeGreaterThan(0);
    expect(fm.shelterCells).toBeGreaterThan(0);
  });

  it('诚实标注锁：resolveWindScenario basis 含口径来源；简化模型字样保留', () => {
    const dem = makeDem(10, 10, (c, r) => 900 + c * 5);
    for (const id of WIND_SCENARIOS.map((s) => s.id)) {
      const sc = resolveWindScenario(dem, 0, id);
      expect(sc.basis.length).toBeGreaterThan(8);
      expect(sc.basis).toMatch(/developer_note|B1027/);
    }
    const src = readFileSync('src/engine/fengshui/yin/hydrology_flow.ts', 'utf-8');
    expect(src).toContain('非 CFD'); // 简化模型诚实标注不删
    expect(src).toContain('非气象预报');
  });
});
