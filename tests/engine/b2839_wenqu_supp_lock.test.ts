/**
 * B2839 — 流年文曲答曰剩句族锁（台账七百）
 * 语证锚（《紫微斗数全书》卷三 L292 文曲答曰，B2805 已做太阳荫福集后的剩句）：
 *   「與廉貞共處必作公吏官」「身與太陰同行，定系九流术士」「怕逢破军恐临水以生灾」
 *   「嫌遇贪狼莅政事而颠倒」「逢巨门共其度，和而丧志」「若祿存、化祿來缠，不可以为凶论」。
 * 全真锚：6/6 支均真实盘命中（1986 丙寅盘四支 + 1984 甲子盘一支 + 禄存缓冲支）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWenquSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2839 文曲答曰剩句族', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianWenquSuppTrigger');
    expect(src).toContain('公吏官');
    expect(src).toContain('九流术士');
    expect(src).toContain('恐临水以生灾');
    expect(src).toContain('莅政事而颠倒');
    expect(src).toContain('和而丧志');
    expect(src).toContain('不可以为凶论');
    expect(src).toContain('keyYearTags.push(...detectLiunianWenquSuppTrigger(zhi, chart)); // B2839');
  });

  it('锁2：公吏官+九流术士+破军水灾——1986 丙寅盘真锚', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 11);
    expect(detectLiunianWenquSuppTrigger('卯', c1).some((t) => t.includes('公吏官'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 2);
    expect(detectLiunianWenquSuppTrigger('午', c2).some((t) => t.includes('九流术士'))).toBe(true);
    const c3 = buildChart(1986, 2, 8, '丙', '寅', 4);
    expect(detectLiunianWenquSuppTrigger('申', c3).some((t) => t.includes('恐临水以生灾'))).toBe(true);
  });

  it('锁3：贪狼颠倒+巨门丧志——1986 未时/1984 申时真锚', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 3);
    expect(detectLiunianWenquSuppTrigger('未', c1).some((t) => t.includes('莅政事而颠倒'))).toBe(true);
    const c2 = buildChart(1984, 5, 20, '甲', '子', 4);
    expect(detectLiunianWenquSuppTrigger('申', c2).some((t) => t.includes('和而丧志'))).toBe(true);
  });

  it('锁4：禄存同宫缓冲——1986 巳时文曲@巳禄存→不可以为凶论', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 1);
    const tags = detectLiunianWenquSuppTrigger('巳', chart);
    expect(tags.some((t) => t.includes('不可以为凶论'))).toBe(true);
  });
});
