/**
 * B2847 — 流年化科化忌答曰族锁（台账七百八）
 * 语证锚（《紫微斗数全书》卷三 L332-334）：化科「如逢恶曜亦为文章秀士，可作群英师范」
 *   「女命吉拱主贵封赠。虽四杀冲破亦为富贵」；化忌「小限逢之一年不足」「文人不耐久，
 *   武人纵有官灾口舌不妨」「虽商贾技艺人皆不宜利」。B2703 已做科遇文昌名香/忌庙反佳/
 *   忌陷闲宫祸凶，本批补答曰剩句。
 * 全真锚：6/6 支均真实盘命中（1986 丙寅盘文昌化科@戌流年命宫→秀士+封赠(女)、廉贞化忌@亥→
 *   一年不足、廉贞忌@戌武相同宫→不宜利；2000 己卯盘文曲化忌@辰→文人不耐久；1992 壬申盘
 *   武曲化忌@寅→官灾口舌不妨）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuakejiDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender = 'male') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B2847 化科化忌答曰族', () => {
  it('锁1：源码锚——触发器+五句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianHuakejiDayueTrigger');
    expect(src).toContain('文章秀士');
    expect(src).toContain('主贵封赠');
    expect(src).toContain('一年不足');
    expect(src).toContain('文人不耐久');
    expect(src).toContain('皆不宜利');
    expect(src).toContain('keyYearTags.push(...detectLiunianHuakejiDayueTrigger(zhi, chart)); // B2847');
  });

  it('锁2：文章秀士+女命封赠——1986 丙寅盘文昌化科@戌命宫恶曜逢', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianHuakejiDayueTrigger('戌', chart).some((t) => t.includes('文章秀士'))).toBe(true);
    const f = buildChart(1986, 2, 8, '丙', '寅', 0, 'female');
    expect(detectLiunianHuakejiDayueTrigger('戌', f).some((t) => t.includes('主贵封赠'))).toBe(true);
  });

  it('锁3：一年不足+文人不耐久——1986 廉贞忌@亥/2000 文曲忌@辰', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianHuakejiDayueTrigger('亥', c1).some((t) => t.includes('一年不足'))).toBe(true);
    const c2 = buildChart(2000, 1, 1, '己', '卯', 0);
    expect(detectLiunianHuakejiDayueTrigger('辰', c2).some((t) => t.includes('文人不耐久'))).toBe(true);
  });

  it('锁4：武人口舌不妨+商贾不宜利——1992 武曲忌@寅/1986 廉贞忌@戌武相', () => {
    const c1 = buildChart(1992, 9, 9, '壬', '申', 0);
    expect(detectLiunianHuakejiDayueTrigger('寅', c1).some((t) => t.includes('官灾口舌不妨'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 4);
    expect(detectLiunianHuakejiDayueTrigger('戌', c2).some((t) => t.includes('不宜利'))).toBe(true);
  });
});
