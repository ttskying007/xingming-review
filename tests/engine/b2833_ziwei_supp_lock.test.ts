/**
 * B2833 — 流年紫微答曰补注锁（台账六百九十四）
 * 语证锚（《紫微斗数全书》卷三 L194-199 紫微答曰，B2801 玉蟾百官朝拱族未覆盖）：
 *   「須看三臺，蓋紫微守命是中臺，前一位是上臺，後一位是下臺…如廟旺化吉甚妙，陷又化凶甚凶」
 *   「人之身命若值祿存同宮，日月三合相照，貴不可言」「無輔弼同行則為孤君，雖美玉不足」
 *   「更與諸殺同宮，或諸吉合照，君子在野，小人在位」。
 * 诚实登记：禄存同宫紫微+日月分居三方在真实安星规律下 36 年盘 0 命中（紫微系与日月
 *   安星规律冲突）——mock 同构验证。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianZiweiSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2833 紫微答曰补注族', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianZiweiSuppTrigger');
    expect(src).toContain('三台拱卫');
    expect(src).toContain('三台失势');
    expect(src).toContain('贵不可言');
    expect(src).toContain('孤君');
    expect(src).toContain('君子在野');
    expect(src).toContain('keyYearTags.push(...detectLiunianZiweiSuppTrigger(zhi, chart)); // B2833');
  });

  it('锁2：三台拱卫+孤君+君子在野三注并存——1986 丙寅辰时盘紫微@午庙化科，庚午年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianZiweiSuppTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('三台拱卫'))).toBe(true);
    expect(tags.some((t) => t.includes('孤君'))).toBe(true);
    expect(tags.some((t) => t.includes('君子在野'))).toBe(true);
  });

  it('锁3：三台失势——2000 己卯申时盘紫微@子平化忌，甲子年', () => {
    const chart = buildChart(2000, 1, 1, '己', '卯', 8);
    const tags = detectLiunianZiweiSuppTrigger('甲子', chart);
    expect(tags.some((t) => t.includes('三台失势'))).toBe(true);
  });

  it('锁4：mock 同构——禄存同宫+日月三合照紫微→贵不可言（安星规律不可达，诚实登记）', () => {
    const base = buildChart(1986, 2, 8, '丙', '寅', 4);
    const mock: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, idx) => {
        if (idx === 0) {
          return { ...p, mainStars: ['紫微'], auxStars: ['禄存'], shaStars: [], miscStars: [] };
        }
        if (idx === 4) {
          return { ...p, mainStars: ['太阳'], auxStars: [], shaStars: [], miscStars: [] };
        }
        if (idx === 8) {
          return { ...p, mainStars: ['太阴'], auxStars: [], shaStars: [], miscStars: [] };
        }
        return p;
      }),
    };
    const tags = detectLiunianZiweiSuppTrigger('丙子', mock);
    expect(tags.some((t) => t.includes('贵不可言'))).toBe(true);
  });
});
