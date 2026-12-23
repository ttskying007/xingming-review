/**
 * B2840 — 流年左辅右弼歌曰剩句族锁（台账七百一）
 * 语证锚（《紫微斗数全书》卷三 L305 左辅右弼歌曰，B2806 已做 2 支后的剩句）：
 *   「失君为无用，三合宜见君」「若在夫妻位，主人定二婚」（右弼句「妻宫遇此宿决定两妻成」
 *   同义合并）「若与廉贞并，恶贱遭钳髡」「喜居日月侧，文人遇禹门」。
 * 全真锚：5/5 支均真实盘命中（1986 丙寅盘：卯时左辅@卯三合见君+日月侧双注/亥时右弼廉贞贪狼→钳髡/
 *   卯时左辅太阳天梁→失君；1975 乙卯盘：午时右弼天喜@午流年夫妻宫→二婚）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianFubiGeSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2840 左辅右弼歌曰剩句族', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianFubiGeSuppTrigger');
    expect(src).toContain('失君为无用');
    expect(src).toContain('三合宜见君');
    expect(src).toContain('定二婚');
    expect(src).toContain('恶贱遭钳髡');
    expect(src).toContain('喜居日月侧');
    expect(src).toContain('keyYearTags.push(...detectLiunianFubiGeSuppTrigger(zhi, chart)); // B2840');
  });

  it('锁2：三合宜见君+喜居日月侧双注——1986 丙寅子时盘左辅@卯，卯流年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianFubiGeSuppTrigger('卯', chart);
    expect(tags.some((t) => t.includes('三合宜见君'))).toBe(true);
    expect(tags.some((t) => t.includes('喜居日月侧'))).toBe(true);
  });

  it('锁3：失君为无用——同盘左辅@卯（三方无紫微）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianFubiGeSuppTrigger('卯', chart);
    expect(tags.some((t) => t.includes('失君为无用'))).toBe(true);
  });

  it('锁4：恶贱遭钳髡+夫妻二婚——1986 亥时右弼廉贞并/1975 子时午夫妻宫右弼', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianFubiGeSuppTrigger('亥', c1).some((t) => t.includes('恶贱遭钳髡'))).toBe(true);
    const c2 = buildChart(1975, 6, 15, '乙', '卯', 0);
    expect(detectLiunianFubiGeSuppTrigger('午', c2).some((t) => t.includes('定二婚'))).toBe(true);
  });
});
