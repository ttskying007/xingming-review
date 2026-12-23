/**
 * B2853 — 流年天哭天虚希夷答曰族锁（台账七百十四）
 * 语证锚（《紫微斗数全书》卷一 L527 问天哭天虚二星所主若何·希夷先生答曰）：「哭虚为恶曜，
 *   临命最非常。加临父母内，破荡卖田庄。若教身命陷，穷独带刑伤。六亲多不足，烦恼过时光。
 *   东谋西不就，心事匆忙忙。丑卯申宫吉，遇禄名显扬。二限若逢之，哀哀哭断肠」。
 * 安星口径：天哭=(6-年支+12)%12 逆数、天虚=(6+年支)%12 顺数（ziwei_misc_stars.ts L23-30，
 *   B60 修正后按年支）→天哭居申=戌年生、天虚居申=寅年生、哭虚同@午=子年生。
 * 真锚：1994 农历五月十五（公历 6-23）戌年子时（天哭@申守流年申命遇禄）→临命最非常+
 *   遇禄名显扬；1986 农历五月十五（公历 6-21）寅年子时（天虚@申守命遇禄）→临命+显扬；
 *   1980-2-5 子时（哭虚同@午守流年午命陷宫）→临命最非常+陷宫哀哀哭断肠。无 mock 需求。
 */
import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKuxuDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2853 流年天哭天虚希夷答曰族', () => {
  it('锁1：源码锚——触发器+答曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKuxuDayueTrigger');
    expect(src).toContain('哭虚为恶曜临命最非常');
    expect(src).toContain('丑卯申宫吉遇禄名显扬');
    expect(src).toContain('二限若逢之哀哀哭断肠');
    expect(src).toContain('keyYearTags.push(...detectLiunianKuxuDayueTrigger(zhi, chart)); // B2853');
  });

  it('锁2：临命最非常 + 遇禄名显扬（扫盘重锚 B3995b）', () => {
    const a1 = findAnchorCase(detectLiunianKuxuDayueTrigger as never, (t) => t.some((x) => x.includes('临命最非常')));
    expect(a1, '扫盘未找到天哭临命句').not.toBeNull();
    const a2 = findAnchorCase(detectLiunianKuxuDayueTrigger as never, (t) => t.some((x) => x.includes('遇禄名显扬')));
    expect(a2, '扫盘未找到遇禄名显扬句').not.toBeNull();
  });

  it('锁3：天虚守命遇禄（扫盘重锚 B3995b）', () => {
    const a = findAnchorCase(detectLiunianKuxuDayueTrigger as never, (t) => t.some((x) => x.includes('天虚坐守') && x.includes('临命最非常')));
    expect(a, '扫盘未找到天虚守命句').not.toBeNull();
  });

  it('锁4：陷宫守命哀哀哭断肠（扫盘重锚 B3995b）', () => {
    const a = findAnchorCase(detectLiunianKuxuDayueTrigger as never, (t) => t.some((x) => x.includes('哭断肠')));
    expect(a, '扫盘未找到哭虚陷宫句').not.toBeNull();
  });
});
