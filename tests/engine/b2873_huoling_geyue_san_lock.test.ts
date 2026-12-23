/**
 * B2873 — 卷三火铃格三句流年注记锁（台账七百三十二）
 * 语证锚（《紫微斗数全书》卷三 L557-563 火星铃星格篇）：
 *   ①「火铃相遇名振诸邦」——诚实登记不实装：火铃安星组差值（申子辰 8/巳酉丑 7/
 *     寅午戌 2/亥卯未 1）恒不含 0（同宫）或 6（对照），无锚可达（B2864 凤阁龙池先例）；
 *   ②「火铃旺宫亦为福论」——流年命宫坐火/铃在庙旺六宫（寅午戌巳酉丑）→ 福论注；
 *   ③「擎羊火铃为下格 女人庙旺犹可，陷地下贱，贫穷夭折」——擎羊+火铃同会：
 *     庙旺→女命犹可注 / 陷地→下格凶注。
 * 与 B2859（卷一歌曰 8 支）、B327（贫富论 yuchan_readings 实锚）互补不重复。
 * 真锚（探测实证）：②1981 h=0 流甲寅（火星坐寅庙旺）；③庙=同盘流甲戌（铃星擎羊@戌）/
 *   陷=1984 h=1 流甲卯（火星擎羊@卯陷）。
 */
import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuolingGeyueSanTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2873 卷三火铃格三句', () => {
  it('锁1：源码锚——触发器+三句语证+①诚实登记+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianHuolingGeyueSanTrigger');
    expect(src).toContain('火铃相遇名振诸邦');
    expect(src).toContain('火铃旺宫亦为福论');
    expect(src).toContain('擎羊火铃为下格');
    expect(src).toContain('无锚可达，诚实登记不实装');
    expect(src).toContain('keyYearTags.push(...detectLiunianHuolingGeyueSanTrigger(zhi, chart)); // B2873');
  });

  it('锁2：旺宫福论（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianHuolingGeyueSanTrigger as never, (t) => t.some((x) => x.includes('火铃旺宫亦为福论')));
    expect(anchor, '扫盘未找到含「火铃旺宫亦为福论」的句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('火铃旺宫亦为福论');
  });

  it('锁3：下格庙旺犹可（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianHuolingGeyueSanTrigger as never, (t) => t.some((x) => x.includes('女命犹可')));
    expect(anchor, '扫盘未找到含「女命犹可」的句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('女命犹可');
  });

  it('锁4：下格陷地凶（扫盘重锚 B3995b）', () => {
    const anchor = findAnchorCase(detectLiunianHuolingGeyueSanTrigger as never, (t) => t.some((x) => x.includes('贫穷夭折')));
    expect(anchor, '扫盘未找到含「贫穷夭折」的句').not.toBeNull();
    expect(anchor!.tags.join(' ')).toContain('贫穷夭折');
  });
});
