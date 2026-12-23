/**
 * B2851 — 流年天姚希夷答曰族锁（台账七百十二）
 * 语证锚（《紫微斗数全书》卷一 L517 问天姚星所主若何·希夷先生答曰）：「天姚守身命，心性阴毒，多疑恐、
 *   善颜色、风流多婢、主淫。入庙旺主富贵多奴，居亥有学识。会恶星破家败产，因色犯刑。
 *   六合重逢，少年夭折。若临限不用媒妁，招手成婚。或紫微吉星加，刚柔相济，主风骚，
 *   加红鸾愈淫，加刑刃主夭」。
 * 真锚：1984 农历十一月初四（公历 12-25）甲子盘子时（天姚@亥，守流年命）→ 居亥有学识 +
 *   守命双面注 + 三方会恶星破家败产注 + 临限不用媒妁招手成婚注；1986 丙寅盘子时
 *   → 庙旺富贵多奴 + 招手成婚。mock 锚：同宫加红鸾→愈淫 / 天刑→刑刃主夭 / 紫微→刚柔相济。
 * 六合重逢支（甲己合宫位无安星对应）诚实不实装。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianyaoDayueTrigger, ZiweiChart } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2851 流年天姚希夷答曰族', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianyaoDayueTrigger');
    expect(src).toContain('心性阴毒多疑善颜色主风流，然入庙旺主富贵多奴');
    expect(src).toContain('居亥有学识');
    expect(src).toContain('破家败产因色犯刑');
    expect(src).toContain('临限不用媒妁招手成婚');
    expect(src).toContain('加红鸾愈淫');
    expect(src).toContain('加刑刃主夭');
    expect(src).toContain('刚柔相济主风骚');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianyaoDayueTrigger(zhi, chart)); // B2851');
  });

  it('锁2：居亥有学识——1984 农历十一月初四真锚（天姚@亥）', () => {
    const chart = buildChart(1984, 12, 25, '甲', '子', 0);
    const tags = detectLiunianTianyaoDayueTrigger('亥', chart);
    expect(tags.some((t) => t.includes('居亥宫守流年命，有学识'))).toBe(true);
  });

  it('锁2b：庙旺富贵多奴+临限招手成婚——1986 丙寅盘真锚（天姚@子守流年命）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianyaoDayueTrigger('子', chart);
    expect(tags.some((t) => t.includes('富贵多奴'))).toBe(true);
    expect(tags.some((t) => t.includes('招手成婚'))).toBe(true);
  });

  it('锁3：会恶星破家败产——1984 真锚三方会擎羊', () => {
    const chart = buildChart(1984, 12, 25, '甲', '子', 0);
    const tags = detectLiunianTianyaoDayueTrigger('亥', chart);
    expect(tags.some((t) => t.includes('三方会擎羊') && t.includes('破家败产因色犯刑'))).toBe(true);
  });

  it('锁4：红鸾愈淫/刑刃主夭/紫微刚柔——mock 锚（1986 丙寅盘天姚@子守命）', () => {
    const base = buildChart(1986, 2, 8, '丙', '寅', 0);
    const mk = (adds: string[]): ZiweiChart => {
      const ps = (base.palaces as any[]).map((p, i) =>
        i === 0 ? { ...p, miscStars: [...((p.miscStars ?? []) as string[]), ...adds] } : p,
      );
      return { ...base, palaces: ps } as ZiweiChart;
    };
    expect(detectLiunianTianyaoDayueTrigger('子', mk(['红鸾'])).some((t) => t.includes('加红鸾愈淫'))).toBe(true);
    expect(detectLiunianTianyaoDayueTrigger('子', mk(['天刑'])).some((t) => t.includes('加刑刃主夭'))).toBe(true);
    expect(detectLiunianTianyaoDayueTrigger('子', mk(['紫微'])).some((t) => t.includes('刚柔相济主风骚'))).toBe(true);
  });
});
