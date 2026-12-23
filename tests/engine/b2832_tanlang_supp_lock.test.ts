/**
 * B2832 — 流年贪狼答曰/希夷曰补注锁（台账六百九十三）
 * 语证锚（《紫微斗数全书》卷三 L259-260，B2788 同宫族未覆盖的三方会/流年飞曜句）：
 *   「會破軍迷花戀酒而喪命，同祿存可吉」「遇耗因以虛花」「見七殺或配以遭刑」
 *   「遇羊陀主痔疾」「逢刑忌有斑痕」「居廟旺遇火星武職權貴」「破殺相沖，飄蓬度日」
 *   「遇太陰則主淫佚」。
 * 诚实登记：飘蓬（破杀对照贪狼）/淫佚（太阴同宫贪狼）两支在真实安星组合下 20 盘×12 流年
 *   0 命中（贪狼对照宫安星固定），mock 同构验证；痔疾（羊陀三方会）等 6 支真锚。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2832 贪狼答曰/希夷补注族', () => {
  it('锁1：源码锚——触发器+八句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTanlangSuppTrigger');
    expect(src).toContain('迷花恋酒');
    expect(src).toContain('禄存可吉');
    expect(src).toContain('遇耗因以虚花');
    expect(src).toContain('配以遭刑');
    expect(src).toContain('主痔疾');
    expect(src).toContain('斑痕');
    expect(src).toContain('武职权贵');
    expect(src).toContain('飘蓬度日');
    expect(src).toContain('主淫佚');
    expect(src).toContain('keyYearTags.push(...detectLiunianTanlangSuppTrigger(zhi, chart)); // B2832');
  });

  it('锁2：迷花恋酒+虚花+遭刑三注并存——1986 丙寅子时盘，乙亥年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTanlangSuppTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('迷花恋酒而丧命'))).toBe(true);
    expect(tags.some((t) => t.includes('遇耗因以虚花'))).toBe(true);
    expect(tags.some((t) => t.includes('配以遭刑'))).toBe(true);
  });

  it('锁3：禄存缓冲——1975 乙卯子时盘（贪狼会破军+禄存同宫→可吉），丁卯年', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 0);
    const tags = detectLiunianTanlangSuppTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('禄存可吉'))).toBe(true);
    // 可吉 tag 内嵌原句「迷花恋酒而丧命同禄存可吉」，凶注句式为「迷花恋酒，酒色…」——以逗号句式区分
    expect(tags.some((t) => t.includes('迷花恋酒，酒色'))).toBe(false);
  });

  it('锁4：羊陀三方痔疾——1984 甲子辰时盘贪狼@未（流年辛未命宫贪狼），辛未年（四注并存：迷花+虚花+遭刑+痔疾）', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 4);
    const tags = detectLiunianTanlangSuppTrigger('辛未', chart);
    expect(tags.some((t) => t.includes('主痔疾'))).toBe(true);
    expect(tags.some((t) => t.includes('迷花恋酒而丧命'))).toBe(true);
    expect(tags.some((t) => t.includes('遇耗因以虚花'))).toBe(true);
    expect(tags.some((t) => t.includes('配以遭刑'))).toBe(true);
  });

  it('锁5：火贪庙旺武职权贵——1986 丙寅未时盘，辛未年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 6);
    const tags = detectLiunianTanlangSuppTrigger('辛未', chart);
    expect(tags.some((t) => t.includes('武职权贵'))).toBe(true);
  });

  it('锁6：刑忌斑痕——2003 癸未子时盘，癸酉年', () => {
    const chart = buildChart(2003, 3, 18, '癸', '未', 0);
    const tags = detectLiunianTanlangSuppTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('斑痕'))).toBe(true);
  });

  it('锁7：mock 同构——飘蓬（破杀对照）+淫佚（太阴同宫），安星组合不可达诚实登记', () => {
    const base = buildChart(1986, 2, 8, '丙', '寅', 0);
    const mock: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, idx) => {
        if (idx === 0) {
          return { ...p, mainStars: ['贪狼', '太阴'], auxStars: [], shaStars: [], miscStars: [] };
        }
        if (idx === 6) {
          return { ...p, mainStars: ['破军', '七杀'], auxStars: [], shaStars: [], miscStars: [] };
        }
        return p;
      }),
    };
    const tags = detectLiunianTanlangSuppTrigger('丙子', mock);
    expect(tags.some((t) => t.includes('飘蓬度日'))).toBe(true);
    expect(tags.some((t) => t.includes('主淫佚'))).toBe(true);
  });
});
