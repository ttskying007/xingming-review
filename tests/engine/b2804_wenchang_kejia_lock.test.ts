/**
 * B2804 — 流年文昌科甲锁（台账六百六十五）
 * 语证锚（《紫微斗数全书》卷三·文昌篇答曰 L287）：
 *   「守身命主人幽閑儒雅……一舉成名，披緋衣紫，福壽雙全」「縱四殺沖破不為下賤」「加權祿厚重有師號」。
 * 口径：流年命宫文昌；无杀→一举成名吉注；四杀同宫→不为下贱缓冲注（分支互斥）；
 *   流年干丙/丁（文昌化科）→厚重有师号注。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWenchangKejiaTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2804 文昌科甲族', () => {
  it('锁1：源码锚——触发器+三句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianWenchangKejiaTrigger');
    expect(src).toContain('一举成名披绯衣紫');
    expect(src).toContain('纵四杀冲破不为下贱');
    expect(src).toContain('加权禄厚重有师号');
    expect(src).toContain('keyYearTags.push(...detectLiunianWenchangKejiaTrigger(zhi, chart, gan)); // B2804');
  });

  it('锁2：无杀一举成名——1986 丙寅子时盘文昌@戌，甲戌年吉注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianWenchangKejiaTrigger('甲戌', chart, '甲');
    expect(tags.some((t) => t.includes('一举成名'))).toBe(true);
  });

  it('锁3：四杀缓冲——1986 丙寅辰时盘文昌+擎羊@午，庚午年不为下贱注（且无一举成名——互斥）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianWenchangKejiaTrigger('庚午', chart, '庚');
    expect(tags.some((t) => t.includes('不为下贱'))).toBe(true);
    expect(tags.some((t) => t.includes('一举成名'))).toBe(false);
  });

  it('锁4：化科师号——1986 丙寅未时盘文昌@卯，丁卯年（丁干文昌化科）师号注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 7);
    const tags = detectLiunianWenchangKejiaTrigger('丁卯', chart, '丁');
    expect(tags.some((t) => t.includes('厚重有师号'))).toBe(true);
  });

  it('锁5：非丙丁干不触发师号——同盘甲戌年仅科甲注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianWenchangKejiaTrigger('甲戌', chart, '甲');
    expect(tags.some((t) => t.includes('师号'))).toBe(false);
  });

  it('锁6：非恒真门控——无文昌宫空注（1986 子时子宫无文昌）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianWenchangKejiaTrigger('甲子', chart, '甲')).toHaveLength(0);
  });
});
