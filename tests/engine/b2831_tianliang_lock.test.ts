/**
 * B2831 — 流年天梁答曰注记锁（台账六百九十二）
 * 语证锚（《紫微斗数全书》卷三 L272 天梁答曰）：
 *   「遇昌曲於財宮，逢太陽於福德三合，乃萬全聲名」「若逢耗曜，更逢天機及殺，宜僧道」
 *   「逢貪巨同度而亂禮亂家」「見廉貞刑忌，必無災厄克激之虞」「遇火鈴刑暗，亦無征戰之撓」
 *   「白虎臨而無殃」「命或對宮有天梁主有壽」。
 * 诚实登记：①「太岁冲而为福」在流年命宫天梁前提下永不可达（流年命宫=年支=太岁宫，同宫
 *   不构成冲），删除伪分支；②贪狼/巨门/廉贞与天梁安星永不同宫（天梁组合仅同梁/阳梁/紫梁/
 *   机梁），乱礼乱家/无灾厄两支 mock 同构验证；③白虎/大耗等岁前飞曜安在 miscStars（探锚
 *   修正：初版只查 aux/sha 层漏检）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianliangTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2831 天梁答曰注记族', () => {
  it('锁1：源码锚——触发器+语证+挂载链+太岁冲伪分支删除', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianliangTrigger');
    expect(src).toContain('万全声名');
    expect(src).toContain('宜僧道');
    expect(src).toContain('乱礼乱家');
    expect(src).toContain('无灾厄克激');
    expect(src).toContain('无征战之挠');
    expect(src).toContain('白虎临而无殃');
    expect(src).toContain('主有寿');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianliangTrigger(zhi, chart)); // B2831');
    const fnBody = src.slice(src.indexOf('export function detectLiunianTianliangTrigger'), src.indexOf('export function detectLiunianTianliangTrigger') + 4000);
    expect(fnBody).not.toContain('太岁冲而为福'); // 伪分支已删（函数段内）
  });

  it('锁2：万全声名——1984 甲子午时盘天梁@子（流年甲子命宫天梁+财帛宫昌曲+三方太阳）', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 6);
    const tags = detectLiunianTianliangTrigger('甲子', chart);
    expect(tags.some((t) => t.includes('万全声名'))).toBe(true);
    expect(tags.some((t) => t.includes('命宫天梁主有寿'))).toBe(true);
  });

  it('锁3：宜僧道——1986 丙寅亥时盘天机天梁地劫@戌，甲戌年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 11);
    const tags = detectLiunianTianliangTrigger('甲戌', chart);
    expect(tags.some((t) => t.includes('宜僧道'))).toBe(true);
  });

  it('锁4：火铃无征战之挠——1986 丙寅丑时盘天同天梁火星@寅，丙寅年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 1);
    const tags = detectLiunianTianliangTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('无征战之挠'))).toBe(true);
  });

  it('锁5：白虎临无殃（miscStars 层）——1986 丙寅寅时盘天梁宫白虎（岁前飞曜），甲戌年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTianliangTrigger('甲戌', chart);
    expect(tags.some((t) => t.includes('白虎临而无殃'))).toBe(true);
  });

  it('锁6：主有寿双前提——迁移宫天梁对照（1986 丙寅子时盘天梁@寅，流年壬申命宫@申对照）+命宫天梁', () => {
    const chartA = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tagsA = detectLiunianTianliangTrigger('壬申', chartA);
    expect(tagsA.some((t) => t.includes('迁移宫天梁主有寿'))).toBe(true);
    const chartB = buildChart(1984, 5, 20, '甲', '子', 6);
    const tagsB = detectLiunianTianliangTrigger('甲子', chartB);
    expect(tagsB.some((t) => t.includes('命宫天梁主有寿'))).toBe(true);
  });

  it('锁7：mock 同构——贪巨同宫天梁乱礼乱家+廉贞同宫无灾厄（安星永不可达组合，诚实登记 mock 验证）', () => {
    const base = buildChart(1986, 2, 8, '丙', '寅', 0);
    const mock: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, idx) => {
        if (idx === 0) {
          return {
            ...p,
            mainStars: ['天梁', '贪狼', '巨门', '廉贞'],
            auxStars: [], shaStars: [], miscStars: [],
          };
        }
        return p;
      }),
    };
    const tags = detectLiunianTianliangTrigger('丙子', mock);
    expect(tags.some((t) => t.includes('乱礼乱家'))).toBe(true);
    expect(tags.some((t) => t.includes('无灾厄克激'))).toBe(true);
  });
});
