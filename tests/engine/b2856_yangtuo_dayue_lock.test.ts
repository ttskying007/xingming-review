/**
 * B2856 — 流年擎羊陀罗希夷答曰族锁（台账七百十七）
 * 语证锚（《紫微斗数全书》卷一 L440 问擎羊星所主若何 / L444 问陀罗星所主若何·希夷先生答曰）：
 *   擎羊答曰：「守身命性粗行暴，孤单，视亲为疏，翻恩为怨。入庙性刚果决，机谋好勇，主权贵。
 *   居卯酉作祸兴殃，刑克极甚……加火忌劫空冲破，残疾离祖刑克六亲」。
 *   陀罗答曰：「守身命心行不正，暗泪长流，性刚威猛，作事进退。横成横破，飘荡不定。
 *   与贪狼同度因酒色以成痨，与火铃同处，疥疫不死……在庙财官论，文人不耐久，武人横发高迁」。
 * 真锚：1992 壬申盘子时（羊@子武府/陀@戌破军+铃星）→性粗暴+陀入庙财官+疥疫；
 *   1990 庚午盘子时（羊@酉机巨入庙+卯酉作祸/陀@未日月在庙）；1986 丙寅盘子时（羊@午/陀@辰
 *   双非庙）；1984 甲子盘子时（羊@卯紫贪+卯宫作祸/陀@丑入庙）。mock 锚：1984 擎羊+地空→
 *   残疾离祖、陀罗+贪狼→酒色成痨。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianYangtuoDayueTrigger, ZiweiChart } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2856 流年擎羊陀罗希夷答曰族', () => {
  it('锁1：源码锚——触发器+答曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianYangtuoDayueTrigger');
    expect(src).toContain('性粗行暴孤单视亲为疏翻恩为怨');
    expect(src).toContain('入庙性刚果决机谋好勇主权贵');
    expect(src).toContain('居卯酉作祸兴殃刑克极甚');
    expect(src).toContain('残疾离祖刑克六亲');
    expect(src).toContain('心行不正暗泪长流');
    expect(src).toContain('与贪狼同度因酒色以成痨');
    expect(src).toContain('与火铃同处疥疫不死');
    expect(src).toContain('文人不耐久武人横发高迁');
    expect(src).toContain('keyYearTags.push(...detectLiunianYangtuoDayueTrigger(zhi, chart)); // B2856');
  });

  it('锁2：擎羊非庙性粗暴+入庙刚果决——1986/1990/1992 真锚', () => {
    const c86 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianYangtuoDayueTrigger('午', c86).some((t) => t.includes('性粗行暴孤单视亲为疏翻恩为怨'))).toBe(true);
    const c90 = buildChart(1990, 5, 20, '庚', '午', 0);
    const t90 = detectLiunianYangtuoDayueTrigger('酉', c90);
    expect(t90.some((t) => t.includes('入庙性刚果决机谋好勇主权贵'))).toBe(true);
    expect(t90.some((t) => t.includes('作祸兴殃刑克极甚'))).toBe(true);
  });

  it('锁3：卯酉作祸+残疾离祖——1984 真锚+地空 mock', () => {
    const base = buildChart(1984, 12, 25, '甲', '子', 0);
    expect(detectLiunianYangtuoDayueTrigger('卯', base).some((t) => t.includes('作祸兴殃刑克极甚'))).toBe(true);
    const ps = (base.palaces as any[]).map((p, i) => (i === 3 ? { ...p, shaStars: [...p.shaStars, '地空'] } : p));
    expect(detectLiunianYangtuoDayueTrigger('卯', { ...base, palaces: ps } as ZiweiChart).some((t) => t.includes('残疾离祖刑克六亲'))).toBe(true);
  });

  it('锁4：陀罗入庙财官+酒色成痨+疥疫——1992/1984 真锚 mock', () => {
    const c92 = buildChart(1992, 3, 15, '壬', '申', 0);
    const t92 = detectLiunianYangtuoDayueTrigger('戌', c92);
    expect(t92.some((t) => t.includes('在庙财官论文人不耐久武人横发高迁'))).toBe(true);
    expect(t92.some((t) => t.includes('疥疫不死'))).toBe(true);
    const base = buildChart(1984, 12, 25, '甲', '子', 0);
    const ps = (base.palaces as any[]).map((p, i) => (i === 1 ? { ...p, mainStars: [...p.mainStars, '贪狼'] } : p));
    expect(detectLiunianYangtuoDayueTrigger('丑', { ...base, palaces: ps } as ZiweiChart).some((t) => t.includes('因酒色以成痨'))).toBe(true);
  });
});
