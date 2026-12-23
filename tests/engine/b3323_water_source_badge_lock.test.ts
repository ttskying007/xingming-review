import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3323 — 3D 水系来源徽标（spec⑥ 数据来源诚实化）
 *
 * 背景：B3304 实机发现该点位 `osmWaterBodies=0`，3D 里的「水系」实为 DEM 汇水推演；
 * 但 3D 图层开关与图例只写「水系」，用户无从分辨实测/推演（水法判据置信不同）。
 * 本轮在 3D 场景右上角常驻来源徽标：
 *  - OSM 有数据 → 蓝色「水系：OSM 实测（N）」；
 *  - OSM 无数据 → 琥珀「水系：DEM 推演（非实测）」+ tooltip 说明置信降级与人工校核建议。
 */

describe('B3323 3D 水系来源徽标', () => {
  const src = readFileSync(join(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');

  it('锁1：双态文案与配色锚', () => {
    expect(src).toContain('水系：');
    expect(src).toContain('OSM 实测（${osmWaterBodies!.length}）');
    expect(src).toContain("'DEM 推演（非实测）'");
    expect(src).toContain("border-sky-500/40 bg-sky-950/50 text-sky-200");
    expect(src).toContain("border-amber-500/40 bg-amber-950/50 text-amber-200");
  });

  it('锁2：tooltip 含置信降级说明（不是只有标签）', () => {
    expect(src).toContain('DEM 汇水推演（该范围 OSM 无水系数据或未抓取）');
    expect(src).toContain('水法形态判据置信降级，建议人工校核');
  });

  it('锁3：徽标不拦截场景交互（pointer-events 不吞点击）', () => {
    // 徽标仅为信息展示，不应影响 canvas 点击拾取——无 onClick/role=button
    const seg = src.slice(src.indexOf('B3323：水系来源徽标'), src.indexOf('B3323：水系来源徽标') + 1200);
    expect(seg).not.toContain('onClick');
    expect(seg).not.toContain('cursor-pointer');
  });
});
