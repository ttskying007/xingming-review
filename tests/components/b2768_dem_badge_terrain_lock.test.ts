import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectTerrainType, type DEMGrid } from '../../src/engine/fengshui/yin/dragon_vein.ts';

/**
 * B2768 — 用户反馈批④-⑥（反馈组2）锁
 * F3/F5：阴宅合成 DEM 评分数字（72 等）旁无数据来源徽章 → FengshuiDashboard
 *   加 dataSourceBadge（synthetic→amber「⚠ 合成 DEM」+tooltip 诚实说明），YinResultsPanel 传入。
 * F6：西安市区（平坦）被分类「山地」→ detectTerrainType 全图 stdDev 被窗口边缘山地
 *   （秦岭北缘）拉爆 → 补中心区（中间 1/2 宽高）stdDev，effStdDev=max(中心, 全图×0.6)。
 * F7：平原选点偏离 200km → bbox west/south/east/north 顺序核对无 lat/lng 交换，定性
 *   用户手动选点误差（结论方向不受影响）——诚实登记不臆改（红线 4）。
 */

function mkDEM(vals: number[], width: number, height: number): DEMGrid {
  return { data: new Float32Array(vals), width, height, resolution: 30, bbox: [108, 34, 109, 35] } as unknown as DEMGrid;
}

describe('B2768 合成 DEM 徽章 + 地形分类中心区', () => {
  it('锁1：源码锚——badge prop/渲染/YinResultsPanel 传入/中心区判定', () => {
    const dash = readFileSync(join(__dirname, '../../src/components/visualizations/FengshuiDashboard.tsx'), 'utf-8');
    expect(dash).toContain('dataSourceBadge');
    expect(dash).toContain('⚠ 合成 DEM');
    expect(dash).toContain('不代表真实地貌结论');
    const panel = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(panel).toContain('dataSourceBadge=');
    const vein = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/dragon_vein.ts'), 'utf-8');
    expect(vein).toContain('centerStdDev');
    expect(vein).toContain('effStdDev');
  });

  it('锁2：F6 复现场景——边缘高山（秦岭）+中心平坦 → 不再判 mountain；全图平坦 flat；全图高山 mountain', () => {
    const W = 100, H = 100;
    // 边缘 1500m 山（秦岭），中心 400m 平原（西安市区）
    const vals: number[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const edge = x < 12 || x >= W - 12 || y < 12 || y >= H - 12;
      vals.push(edge ? 1500 : 400);
    }
    expect(detectTerrainType(mkDEM(vals, W, H))).toBe('flat');
    // 全图均匀高山仍判 mountain
    // 均匀 1200m 无起伏 → stdDev=0 判 flat（stdDev 方差口径，绝对海拔不参与——既有口径不变）
    expect(detectTerrainType(mkDEM(new Array(W * H).fill(1200), W, H))).toBe('flat');
    // 全图起伏山地（中心边缘同分布）仍判 mountain
    const mv: number[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mv.push(1000 + (x % 9) * 60);
    expect(detectTerrainType(mkDEM(mv, W, H))).toBe('mountain');
    // 全图平地 flat
    expect(detectTerrainType(mkDEM(new Array(W * H).fill(50), W, H))).toBe('flat');
  });

  it('锁3：中心山地仍判 mountain（中心区主导）；丘陵档 hilly；均匀高原面 flat（stdDev 既有口径）', () => {
    const W = 100, H = 100;
    // 均匀 1500m 无起伏 → stdDev=0（高原面既有口径判 flat，本批不改变）
    expect(detectTerrainType(mkDEM(new Array(W * H).fill(1500), W, H))).toBe('flat');
    // 中心 1500m 起伏山地 + 边缘 400m 平原 → 中心 stdDev 主导判 mountain
    const mvals: number[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const core = x >= 25 && x < 75 && y >= 25 && y < 75;
      mvals.push(core ? 1500 + ((x * 7 + y * 13) % 17) * 30 : 400); // ±240 起伏 stdDev>50
    }
    expect(detectTerrainType(mkDEM(mvals, W, H))).toBe('mountain');
    // 中心平缓起伏 30m（hilly 档）+边缘更高但仍以中心 30m→hilly
    const vals: number[] = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const edge = x < 5 || x >= W - 5 || y < 5 || y >= H - 5;
      vals.push(edge ? 400 : 30 + (x % 7) * 9); // 30..84 stdDev≈27 → hilly 档
    }
    expect(detectTerrainType(mkDEM(vals, W, H))).toBe('hilly');
  });
});
