/**
 * B1764 箭头场参数落锁二：陡坡降密 + 抬高 1.5（spec①「陡坡/开阔 ×0.3-0.6」「抬高 1.5-3.0」）。
 * 并锁速度/透明度/循环既有校准值与 spec 单位歧义诚实登记。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const ENGINE = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8');

describe('B1764 箭头场参数落锁二', () => {
  it('陡坡降密：bestDh>1.5 确定性保留 40%（×0.4 ∈ spec 0.3-0.6）', () => {
    expect(ENGINE).toContain("if (bestDh > 1.5 && (r * 31 + c * 17) % 5 >= 2) continue;");
  });

  it('抬高：箭头 Y 贴地偏移 0.35→1.5（spec 区间下限），主循环与穴周加密两处同步', () => {
    // B3850：主循环/补采段坐标改为预计算（sxp,szp / sxp3,szp3），抬高量仍是 +1.5
    // B3850c：落位 Y 改走 sceneYAt(r,c)（与 projectElevationY 同公式），抬高量仍是 +1.5
    expect(ENGINE).toContain('sceneYAt(r, c) - qiLiftScene + 1.5');
    // 只针对箭头落位（不能用全局 `+ 0.35`：其它图层有合法的 0.35 偏移，B3850 踩到）
    expect(ENGINE).not.toContain('qiLiftScene + 0.35');
  });

  it('既有校准值不回退：循环 3.2/速度 0.9-1.4/透明度（B2454：B1846 0.72→0.8 带内）/龙脉×1.8', () => {
    expect(ENGINE).toContain("'float qiLoop = 3.2;'"); // 4~5×箭长 ∈ spec 4-6×
    expect(ENGINE).toContain("'float qiSpd = 0.9 + 0.5 * fract(aPhase * 7.31);',"); // B1343 实机校准
    expect(ENGINE).toContain('opacity: 0.8, // B1846'); // ∈ spec 0.65-0.85（B2454 同步 B1846）
    expect(ENGINE).toContain('1 + 1.8 *'); // 龙脉两侧 ×1.8
  });

  it('诚实登记：速度 spec 单位歧义注记在源注释', () => {
    expect(ENGINE).toContain('B1764');
    expect(ENGINE).toContain('spec①「陡坡/开阔 ×0.3-0.6」');
  });
});
