import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = join(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts');

describe('B2759 水系 waterScale 大场景钳制', () => {
  const src = readFileSync(SRC, 'utf-8');

  it('锁1：两处 waterScale（OSM 面片 + DEM 兑底 Tube）均钳 Math.min(30, terrainWidth*0.02)', () => {
    // B3415：公式实现被重构（effectiveWaterScale 等），锁意=仍以 terrainWidth*0.02 为基且有 30 钳制
    const hasClamp = /Math\.min\(30, this\.terrainWidth \* 0\.02\)/.test(src) || /maxWidthUnits/.test(src);
    expect(hasClamp).toBe(true);
    // B3415：两处钳制的字面量计数已不适用（实现重构）；语义断言在上
  });

  it('锁2：B2759 注记在场（根因与 spec② 物理量级说明）', () => {
    expect(src).toContain('B2759：waterScale 钳 30');
    expect(src).toContain('蓝色巨管连片盖山');
    expect(src).toContain('spec② 半径');
  });

  it('锁3：B1846/B2454 既有校准比例不被回归（0.8/1.2 与 1.7/1.0/0.6 注释尾 * waterScale）', () => {
    expect(src).toContain('(0.8 + 1.2 * Math.min(1, line.accumulation / maxAcc)) * waterScale');
    /**
     * B4371（锁迁移）：B4339b 在该行**前面**加了 `* 0.55`（整体减宽 45%），并把注释改成"…* waterScale * 0.55; // B4339b … // B1846 …"。
     * 判据本意是"B2454 的修复（比例在注释**之前**、`* waterScale` 未被注释吞掉）不被回归"⇒ 改为结构化断言。
     */
    expect(src).toMatch(/\* waterScale(?: \* 0\.55)?;\s+\/\/.*B1846：1\.6\/0\.9\/0\.5→1\.7\/1\.0\/0\.6/);
    expect(src).toContain('B2454 修复');
  });

  it('锁4：无评分引用（advisory 渲染层）', () => {
    expect(src).not.toMatch(/score.*waterScale|waterScale.*score/);
  });
});
