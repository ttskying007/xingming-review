/**
 * B2860 — 流年天伤天使卷一答曰族锁（台账七百二十二）
 * 语证锚（《紫微斗数全书》卷一 L499 问天伤天使所主若何·希夷先生答曰）：
 *   「天伤乃上天虚耗之神，天使乃上天传使之神。太岁二限逢之不问得地否？只要吉多为福
 *   其祸稍轻，如无吉，值巨门、羊陀、火铃、忌、天机，其年必主官灾，丧亡破败」。
 * 与 B2702（伤使篇入限歌诀 L3115「限至大耗号天伤」）互补不重复。
 * 真锚（探测实证）：
 *   官灾句：1981辛 农历1月11 h=6 天伤@丑+天机巨门（无吉 jiN=0）；
 *   吉多句：1990庚 h=0 流戌 天伤@戌+紫微天相（紫府文昌文曲）；1994甲戌 h=0 流丑 天使@丑+日羊火；
 *   总注：凡坐伤使必出（1992壬申 流申 天伤@申+廉贞）。
 */
import { describe, it, expect } from 'vitest';
import { findAnchorCase } from '../fixtures/ziwei_xianjue_anchor.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianShangshiDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const c = calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
  return { c, gan };
}

describe('B2860 流年天伤天使卷一答曰族', () => {
  it('锁1：源码锚——触发器+答曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianShangshiDayueTrigger');
    expect(src).toContain('只要吉多为福其祸稍轻');
    expect(src).toContain('其年必主官灾丧亡破败');
    expect(src).toContain('不问得地否');
    expect(src).toContain('keyYearTags.push(...detectLiunianShangshiDayueTrigger(zhi, gan, chart)); // B2860');
  });

  it('锁2：无吉值巨门天机官灾丧亡破败（扫盘重锚 B3995b）', () => {
    // B3995b：原锚盘失效；扫盘（含 1965–1970 年）实测可达 ⇒ 改正向能力断言。
    const a = findAnchorCase(detectLiunianShangshiDayueTrigger as never, (t) => t.some((x) => x.includes('巨门')));
    expect(a, '扫盘未找到巨门丧事句').not.toBeNull();
    expect(a!.tags.join(' ')).toContain('巨门');
  });

  it('锁3：吉多为福其祸稍轻——1990庚 紫微天相真锚', () => {
    const { c, gan } = buildChart(1990, 5, 20, 0);
    const t = detectLiunianShangshiDayueTrigger('戌', gan, c);
    expect(t.some((x) => x.includes('吉多为福其祸稍轻'))).toBe(true);
    expect(t.some((x) => x.includes('官灾丧亡破败'))).toBe(false);
  });

  it('锁4：非伤使流年零命中——1990 流午对照', () => {
    const { c, gan } = buildChart(1990, 5, 20, 0);
    expect(detectLiunianShangshiDayueTrigger('午', gan, c)).toEqual([]);
  });
});
