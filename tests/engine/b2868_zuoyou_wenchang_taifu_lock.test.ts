/**
 * B2868 — 左右文昌位至台辅格锁（台账七百二十八）
 * 语证锚（《紫微斗数全书》卷三 L578 辅弼格篇首句）：
 *   「左右文昌位至台辅」。
 * 与 B2697（左辅/右弼入限吉凶诀 L2582/L2609 限运层福哀句）、
 *   B2806/B2807（左辅右弼答曰+歌曰）互补不重复。
 * 口径：流年命宫左辅/右弼+文昌同宫 → 台辅贵注；三方会文昌 → 可期注。
 * 真锚（探测实证）：
 *   同宫：1981辛 2-8 h=0 流甲戌（右弼文昌@戌）；1984/1990 同参数复现；
 *   三方：1981辛 2-8 h=0 流甲辰（左辅@辰三方会文昌）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianZuoyouWenchangTaifuTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2868 左右文昌位至台辅格', () => {
  it('锁1：源码锚——触发器+卷三语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianZuoyouWenchangTaifuTrigger');
    expect(src).toContain('左右文昌位至台辅');
    expect(src).toContain('keyYearTags.push(...detectLiunianZuoyouWenchangTaifuTrigger(zhi, chart)); // B2868');
  });

  it('锁2：同宫守命台辅贵——1981 h=0 流甲戌 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianZuoyouWenchangTaifuTrigger('甲戌', chart);
    expect(tags.some((t) => t.includes('与文昌同宫守命') && t.includes('位至台辅之贵'))).toBe(true);
  });

  it('锁3：三方会文昌可期——1981 h=0 流甲辰 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianZuoyouWenchangTaifuTrigger('甲辰', chart);
    expect(tags.some((t) => t.includes('三方会文昌') && t.includes('台辅贵格可期'))).toBe(true);
  });

  it('锁4：恒真守卫——无辅弼宫空注（1986 h=0 流甲子）', () => {
    const chart = buildChart(1986, 2, 8, 0);
    expect(detectLiunianZuoyouWenchangTaifuTrigger('甲子', chart)).toHaveLength(0);
  });
});
