/**
 * B2852 — 流年天刑希夷答曰+歌曰族锁（台账七百十三）
 * 语证锚（《紫微斗数全书》卷一 L507 问天刑星所主若何·希夷先生答曰）：「天刑守命身，不为僧道定主孤刑，
 *   不夭则贫。父母兄弟不得全，二限逢之主出家，官事牢狱失财，入庙则吉」；L509-511 歌曰：
 *   「天刑未必是凶星，入庙名为天喜神，昌曲吉星来凑合，定然献策到王庭」「刑居寅上并酉戌，
 *   更临卯位自光明，必遇文星成大业，掌握边疆百万兵」「三不子兮号天刑，为僧为道是孤身，
 *   天哭二星皆同到，终是难逃有疾人」。
 * 真锚：1992 壬申盘子时（天刑@戌入庙+天哭同宫）→天喜神+献策王庭+文星掌兵+疾人四支；
 *   1990 庚午盘子时（天刑@子非庙+天哭同宫）→孤刑贫+二限官牢失财+疾人；1986 丙寅盘子时
 *   （天刑@申非庙）→孤刑贫+二限。无 mock 需求。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianxingDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2852 流年天刑希夷答曰+歌曰族', () => {
  it('锁1：源码锚——触发器+答曰歌曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianxingDayueTrigger');
    expect(src).toContain('入庙名为天喜神');
    expect(src).toContain('定然献策到王庭');
    expect(src).toContain('不为僧道定主孤刑不夭则贫');
    expect(src).toContain('二限逢之主出家官事牢狱失财');
    expect(src).toContain('必遇文星成大业');
    expect(src).toContain('终是难逃有疾人');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianxingDayueTrigger(zhi, chart)); // B2852');
  });

  it('锁2：入庙天喜神+献策王庭——1992 壬申盘真锚（天刑@戌入庙守流年命）', () => {
    const chart = buildChart(1992, 3, 15, '壬', '申', 0);
    const tags = detectLiunianTianxingDayueTrigger('戌', chart);
    expect(tags.some((t) => t.includes('入庙名为天喜神'))).toBe(true);
    expect(tags.some((t) => t.includes('献策到王庭'))).toBe(true);
    expect(tags.some((t) => t.includes('必遇文星成大业'))).toBe(true);
  });

  it('锁3：天哭同到难逃有疾人——1992 真锚（天刑@戌天哭同宫）', () => {
    const chart = buildChart(1992, 3, 15, '壬', '申', 0);
    expect(detectLiunianTianxingDayueTrigger('戌', chart).some((t) => t.includes('终是难逃有疾人'))).toBe(true);
  });

  it('锁4：非庙孤刑贫+二限官牢失财——1986/1990 真锚', () => {
    const c86 = buildChart(1986, 2, 8, '丙', '寅', 0);
    const t86 = detectLiunianTianxingDayueTrigger('申', c86);
    expect(t86.some((t) => t.includes('孤刑不夭则贫'))).toBe(true);
    expect(t86.some((t) => t.includes('二限逢之主出家官事牢狱失财'))).toBe(true);
    const c90 = buildChart(1990, 5, 20, '庚', '午', 0);
    expect(detectLiunianTianxingDayueTrigger('子', c90).some((t) => t.includes('难逃有疾人'))).toBe(true);
  });
});
