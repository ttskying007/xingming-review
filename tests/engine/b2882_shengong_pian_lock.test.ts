/**
 * B2882 — 卷三身宫篇流年注记锁（台账七百四十一）
 * 语证锚（《紫微斗数全书》卷三 L640 身宫篇 4 句）：
 *   ①「三夹身凶六夹吉 夹忌劫空火铃羊陀凶 六夹贵逢吉甚妙」（流年岁限行至身宫（流年支=
 *     本命身宫地支），身宫±1 邻宫同族对星夹身；夹忌=身宫见化忌+邻宫化忌亦算）；
 *   ②「身命俱吉富贵双全」（身宫吉曜≥2 且流年命宫吉≥2 或身命同宫）；
 *   ③「身吉命凶亦为美论」（身吉≥1+命宫煞≥2 无吉——阈值考证：探测 144 盘身吉2+命煞2
 *     无吉 0 命中，放宽至身吉≥1 后 2 命中可达）；
 *   ④「命弱身强财源不聚」（身强命弱结构）。
 * 真锚：①1981 h=7 流甲子（三夹身）；①1981 h=11 流甲子（六夹身）；②1981 h=0 流甲子
 *   （身命同宫双全）；③1992 h=2 流壬子；④1981 h=2 流甲子。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianShengongPianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender,
  });
}

describe('B2882 卷三身宫篇', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianShengongPianTrigger');
    expect(src).toContain('三夹身凶夹忌劫空火铃羊陀凶');
    expect(src).toContain('六夹贵逢吉甚妙');
    expect(src).toContain('身命俱吉富贵双全');
    expect(src).toContain('身吉命凶亦为美论');
    expect(src).toContain('命弱身强财源不聚');
    expect(src).toContain('keyYearTags.push(...detectLiunianShengongPianTrigger(zhi, gan, chart)); // B2882');
  });

  it('锁2：三夹身+六夹身——1981 h=7 / h=11 流甲子 真锚', () => {
    const chart3 = buildChart(1981, 2, 8, 7);
    const t3 = detectLiunianShengongPianTrigger('甲子', '甲', chart3);
    expect(t3.some((t) => t.includes('三夹身凶'))).toBe(true);
    const chart6 = buildChart(1981, 2, 8, 11);
    const t6 = detectLiunianShengongPianTrigger('甲子', '甲', chart6);
    expect(t6.some((t) => t.includes('六夹贵逢吉甚妙'))).toBe(true);
  });

  it('锁3：身命俱吉双全——1981 h=0 流甲子（身命同宫）真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianShengongPianTrigger('甲子', '甲', chart);
    expect(tags.some((t) => t.includes('富贵双全'))).toBe(true);
  });

  it('锁4：身吉命凶美论+财源不聚——1992 h=2 流壬子 / 1981 h=2 流甲子 真锚', () => {
    const chart = buildChart(1992, 2, 8, 2);
    const t1 = detectLiunianShengongPianTrigger('壬子', '壬', chart);
    expect(t1.some((t) => t.includes('亦为美论'))).toBe(true);
    const chart2 = buildChart(1981, 2, 8, 2);
    const t2 = detectLiunianShengongPianTrigger('甲子', '甲', chart2);
    expect(t2.some((t) => t.includes('财源不聚'))).toBe(true);
  });
});
