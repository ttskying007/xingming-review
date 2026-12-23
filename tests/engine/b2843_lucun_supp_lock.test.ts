/**
 * B2843 — 流年禄存答曰歌曰又曰族锁（台账七百四）
 * 语证锚（《紫微斗数全书》卷三 L316-321 禄存篇，B2698 已做入限吉凶诀后的剩句）：
 *   ①「帝相扶之施权，日月得之增辉」②「天府武曲为厥职，天梁天同共其祥」
 *   ③「若独守命而无吉化，乃看财奴耳」④「更凑火铃空劫，巧艺安身」
 *   ⑤「紫府廉同会合，作禄存上局」⑥歌曰「官吏若逢之，断然食天禄」
 *   ⑦又曰「禄存对向守迁移，三合逢之利禄宜…的然白手起家基」。
 * 全真锚：8/8 支均真实盘命中（1984 甲子盘甲禄在寅→施权/增辉/食天禄；
 *   1986 丙寅盘巳宫禄存→厥职/巧艺/共祥/看财奴/上局、亥宫迁移对向→白手起家）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLucunSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2843 禄存答曰歌曰又曰族', () => {
  it('锁1：源码锚——触发器+八句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianLucunSuppTrigger');
    expect(src).toContain('帝相扶之施权');
    expect(src).toContain('日月得之增辉');
    expect(src).toContain('厥职');
    expect(src).toContain('看财奴');
    expect(src).toContain('巧艺安身');
    expect(src).toContain('禄存上局');
    expect(src).toContain('食天禄');
    expect(src).toContain('白手起家');
    expect(src).toContain('keyYearTags.push(...detectLiunianLucunSuppTrigger(zhi, chart)); // B2843');
  });

  it('锁2：施权+增辉+食天禄——1984 甲子盘甲禄在寅（武曲天相@寅/太阳巨门@寅旺）', () => {
    const c1 = buildChart(1984, 5, 20, '甲', '子', 8);
    expect(detectLiunianLucunSuppTrigger('寅', c1).some((t) => t.includes('施权'))).toBe(true);
    const c2 = buildChart(1984, 5, 20, '甲', '子', 10);
    expect(detectLiunianLucunSuppTrigger('寅', c2).some((t) => t.includes('增辉'))).toBe(true);
    expect(detectLiunianLucunSuppTrigger('寅', c2).some((t) => t.includes('食天禄'))).toBe(true);
  });

  it('锁3：厥职+巧艺+共祥+看财奴+上局——1986 丙寅盘禄存@巳', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 2);
    expect(detectLiunianLucunSuppTrigger('巳', c1).some((t) => t.includes('厥职'))).toBe(true);
    expect(detectLiunianLucunSuppTrigger('巳', c1).some((t) => t.includes('巧艺安身'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 8);
    expect(detectLiunianLucunSuppTrigger('巳', c2).some((t) => t.includes('共其祥'))).toBe(true);
    const c3 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianLucunSuppTrigger('巳', c3).some((t) => t.includes('看财奴'))).toBe(true);
    expect(detectLiunianLucunSuppTrigger('巳', c3).some((t) => t.includes('禄存上局'))).toBe(true);
  });

  it('锁4：白手起家——1986 禄存@巳流年迁移亥对向', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianLucunSuppTrigger('亥', chart).some((t) => t.includes('白手起家'))).toBe(true);
  });
});
