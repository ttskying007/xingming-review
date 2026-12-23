/**
 * B2830 — 流年天相希夷曰补注锁（台账六百九十一）
 * 语证锚（《紫微斗数全书》卷三 L267 希夷先生曰，B2814 答曰族未覆盖）：
 *   「昌曲左右相會，位至公卿」「陷地貪廉武破羊陀殺湊，巧藝安身」「火鈴沖破殘疾」
 *   「三方吉拱封贈論」「若昌曲沖破侍妾」。
 * 5 支全部 12 基础盘真锚覆盖。纯注记不改评分（B2626）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianxiangXiyiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2830 天相希夷补注族', () => {
  it('锁1：源码锚——触发器+五句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianxiangXiyiTrigger');
    expect(src).toContain('位至公卿');
    expect(src).toContain('巧艺安身');
    expect(src).toContain('火铃冲破残疾');
    expect(src).toContain('封赠之论');
    expect(src).toContain('侍妾之论');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianxiangXiyiTrigger(zhi, chart)); // B2830');
  });

  it('锁2：公卿+封赠多注——1994 甲戌子时盘紫微天相文曲右弼@辰，戊辰年', () => {
    const chart = buildChart(1994, 8, 8, '甲', '戌', 0);
    const tags = detectLiunianTianxiangXiyiTrigger('戊辰', chart);
    expect(tags.some((t) => t.includes('位至公卿'))).toBe(true);
  });

  it('锁3：陷地巧艺+火铃冲破残疾双注——1986 丙寅寅时盘天相天钺地空火星@酉（对照火星同注宫），癸酉年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTianxiangXiyiTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('巧艺安身'))).toBe(true);
    expect(tags.some((t) => t.includes('残疾暗耗'))).toBe(true);
  });

  it('锁4：昌曲对照侍妾注——1986 丙寅辰时盘武曲天相@寅（对照文昌文曲），丙寅年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianTianxiangXiyiTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('侍妾之论'))).toBe(true);
  });

  it('锁5：三方吉拱封赠——1986 丙寅子时盘天相红鸾火星@丑（三方魁钺拱），乙丑年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianxiangXiyiTrigger('乙丑', chart);
    expect(tags.some((t) => t.includes('封赠之论'))).toBe(true);
  });
});
