/**
 * B1046 永久测试：三系**流年边界（立春）**一致性
 *
 * 审计背景：八字年柱以**立春**换年（B421/B993 已锁）；紫微若按「农历年/公历年」整年取干支，
 * 则每年**立春至正月初一之间**（或反之）会出现**跨系差一年**的窗口。经查
 * `resolveLiunianGanZhi(year, refMonth, refDay, refYear)` **已实现立春调整**：
 * 以太阳**视黄经**判据（∈[270°,315°) 且 refMonth ≤ 2 ⇒ 年份减一），与八字节气口径同源。
 *
 * 本测试锁定：
 *   · 立春前后同一公历年 → 干支年不同（判据生效）；
 *   · 有 refMonth/refDay 时，年中参照点结果 = `ganzhiOfYear(year)`；
 *   · 与**八字年柱**在同一天逐例一致（跨系强校验）；
 *   · 无 refMonth 时**不做调整**（回退整年口径，行为显式可预期）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolveLiunianGanZhi } from '../../src/engine/ziwei/ziwei_yearly_strength.ts';
import { ganzhiOfYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1046 三系流年边界（立春）', () => {
  it('紫微：立春前后（同公历年）干支年不同 —— 判据生效且 adjusted 标记正确', () => {
    // 2024 立春 ≈ 02-04
    const before = resolveLiunianGanZhi(2024, 1, 15, 2024);
    const after = resolveLiunianGanZhi(2024, 2, 15, 2024);
    expect(before.adjusted, '立春前应标记 adjusted').toBe(true);
    expect(after.adjusted, '立春后不应标记 adjusted').toBe(false);
    expect(before.ganZhi).not.toBe(after.ganZhi);
    expect(before.ganZhi).toBe(ganzhiOfYear(2023)); // 癸卯
    expect(after.ganZhi).toBe(ganzhiOfYear(2024)); // 甲辰
  });

  it('紫微：年中参照点结果 = ganzhiOfYear（无调整）', () => {
    for (const y of [1984, 1990, 2000, 2010, 2024, 2030]) {
      const r = resolveLiunianGanZhi(y, 6, 15, y);
      expect(r.adjusted, `year=${y} 年中不应调整`).toBe(false);
      expect(r.ganZhi, `year=${y}`).toBe(ganzhiOfYear(y));
    }
  });

  it('紫微 ↔ 八字：同日**年柱干支一致**（立春前后各取数例，跨系强校验）', () => {
    const cases: Array<[number, number, number]> = [
      [2024, 1, 15], [2024, 2, 15],
      [2023, 1, 20], [2023, 2, 20],
      [1990, 1, 25], [1990, 2, 25],
      [1984, 2, 1], [1984, 2, 10],
    ];
    for (const [y, m, d] of cases) {
      const zw = resolveLiunianGanZhi(y, m, d, y);
      const bz = calculateBazi(
        `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} 12:00:00`,
        116.4, 39.9, 'Asia/Shanghai', '男', false,
      );
      const baziYear = bz.year.gan + bz.year.zhi;
      expect(zw.ganZhi, `${y}-${m}-${d} 紫微↔八字`).toBe(baziYear);
    }
  });

  it('回退口径显式：无 refMonth 时不做调整（整年口径，可预期）', () => {
    for (const y of [2023, 2024]) {
      const r = resolveLiunianGanZhi(y);
      expect(r.adjusted).toBe(false);
      expect(r.ganZhi).toBe(ganzhiOfYear(y));
    }
    // 源码须保留该分支（refMonth != null 才调整；B3254 对齐：逻辑已重构至 ziwei_liunian_ganzhi.ts，yearly_strength 仅转发）
    const src = read('src/engine/ziwei/ziwei_liunian_ganzhi.ts');
    expect(src).toContain('if (refMonth != null) {');
    expect(src).toContain('sunLong < 315 && sunLong >= 270');
  });

  it('判据与八字节气同源：均以太阳视黄经（立春 315°）为界', () => {
    const src = read('src/engine/ziwei/ziwei_liunian_ganzhi.ts'); // B3254 对齐：判定逻辑重构至此模块
    expect(src).toContain('sunApparentLongitudeDeg');
    // 八字侧节气表亦以 315° 起寅月（立春）
    const bazi = read('src/engine/bazi/bazi_engine.ts');
    expect(bazi).toMatch(/315|立春/);
  });
});
