/**
 * B2836 — 流年巨门希夷曰剩句族锁（台账六百九十七）
 * 语证锚（《紫微斗数全书》卷三 L263 希夷先生曰，B2793 已做 7 支后的剩句）：
 *   「至亥寅巳申，雖富貴亦不耐久」「貪耗同行，因好徒配」
 *   「除為僧道九流，方免勞神偃蹇」。
 * 诚实登记：贪狼+大耗+巨门同宫在真实安星规律下不可达（巨门与贪狼永不同宫——
 *   巨门系安星仅与太阳/天机/天同/紫微组合）——mock 同构验证。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianJumenSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2836 巨门希夷曰剩句族', () => {
  it('锁1：源码锚——触发器+三句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianJumenSuppTrigger');
    expect(src).toContain('不耐久');
    expect(src).toContain('因好徒配');
    expect(src).toContain('僧道九流');
    expect(src).toContain('keyYearTags.push(...detectLiunianJumenSuppTrigger(zhi, chart)); // B2836');
  });

  it('锁2：亥寅巳申不耐久——1986 丙寅申时盘巨门@申，壬申年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianJumenSuppTrigger('壬申', chart);
    expect(tags.some((t) => t.includes('不耐久'))).toBe(true);
  });

  it('锁3：僧道九流（无吉会照）——1986 丙寅子时盘巨门@子 aux 空，甲子年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianJumenSuppTrigger('甲子', chart);
    expect(tags.some((t) => t.includes('僧道九流'))).toBe(true);
  });

  it('锁4：mock 同构——贪狼+大耗同宫巨门→因好徒配（安星规律不可达，诚实登记）', () => {
    const base = buildChart(1986, 2, 8, '丙', '寅', 0);
    const mock: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, idx) =>
        idx === 0
          ? { ...p, mainStars: ['巨门', '贪狼'], auxStars: [], shaStars: [], miscStars: ['大耗'] }
          : p,
      ),
    };
    const tags = detectLiunianJumenSuppTrigger('甲子', mock);
    expect(tags.some((t) => t.includes('因好徒配'))).toBe(true);
  });
});
