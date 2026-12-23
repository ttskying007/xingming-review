/**
 * B2967 天府第364篇贫富论四缺口句锁测试
 * 语证：《紫微斗数全书》第364篇 docs/gj/txt/ziwei_doushu_quanshu.txt L4112-4120（电子文本逐字核实）：
 *   L4114「腰金衣紫...」（①已覆盖=B2618 gusui 腰金）
 *   L4115「君臣庆会...」（⑤已覆盖=B2665 君臣庆会）
 *   L4116「府居午戌相来朝，甲人一品之贵」——②
 *   L4117「府相朝垣，千锺食禄，命寅申，府相在财帛、官禄宫朝者，上格，别宫次之」（注文 L4126：多指廉贞坐命在寅申宫，寅宫优于申宫）——③
 *   L4118「天府禄存昌曲，巨万之资」——④
 *   L4119「天府昌曲左右，高第恩荣」——⑤
 *   L4120「武曲居财宅，富奢翁」（⑦已覆盖=B2946⑤）
 * 与 B2825（希夷曰：逢禄存武曲必有巨万之富/与昌曲会必登首选）句面不同互补不重复；
 *   第364篇①⑤⑦已覆盖句在触发器头注防重声明登记。纯注记不改评分（B2626 政策）。
 * 探针锚例（_tmp_b2967_scan.json，1948-2012 偶数年×3月×3日时×12支×2干扫描）：
 *   ②甲人一品：1954-5-15 h10 yGan=甲 流年甲戌/庚戌（天府@戌+天相三合朝+出生年干甲）
 *   ③千锺食禄：1948-1-3 h2 yGan=戊 流年甲子/庚子（流年命宫三方四正府+相，本命命宫非寅申→别宫次之注）
 *   ④巨万之资：1950-1-3 h2 yGan=庚 流年甲子/庚子（天府+禄存+昌曲同宫三方俱会）
 *   ⑤高第恩荣：1948-1-3 h2 yGan=戊 流年甲辰/庚辰（天府+昌曲+左右两类俱会）
 * 穿透验证：1984-6-3 h2 盘 generateEnhancedDayunReports 120 流年中 10 个流年命中四句。
 * 锁写法循 B2947 模板。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianfuPinfuTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: '子', gender: 'male',
  });
}

describe('B2967 天府第364篇贫富论四缺口句', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链+防重声明', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianfuPinfuTrigger');
    expect(src).toContain('府居午戌相来朝，甲人一品之贵');
    expect(src).toContain('府相朝垣千锺食禄');
    expect(src).toContain('天府禄存昌曲巨万之资');
    expect(src).toContain('天府昌曲左右高第恩荣');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianfuPinfuTrigger(zhi, gan, chart)); // B2967');
    expect(src).toContain('②③④⑤为本批新装');
    expect(src).toContain('纯注记不改评分（B2626 同政策）');
  });

  it('锁2：②府居午戌相来朝甲人一品之贵——1954-5-15 h10 yGan=甲 流年甲戌/庚戌', () => {
    const chart = buildChart(1954, 5, 15, 10);
    expect(chart.yearGanzhi?.[0]).toBe('甲');
    for (const ln of ['甲戌', '庚戌']) {
      const tags = detectLiunianTianfuPinfuTrigger(ln, '甲', chart);
      expect(tags.some((t) => t.includes('一品之贵'))).toBe(true);
    }
    // 反例：非甲人（1950 庚年）同流年甲戌不出一品注
    const c2 = buildChart(1950, 1, 3, 2);
    expect(detectLiunianTianfuPinfuTrigger('甲戌', '甲', c2).some((t) => t.includes('一品之贵'))).toBe(false);
  });

  it('锁3：③府相朝垣千锺食禄（别宫次之注）——1948-1-3 h2 流年甲子/庚子', () => {
    const chart = buildChart(1948, 1, 3, 2);
    for (const ln of ['甲子', '庚子']) {
      const tags = detectLiunianTianfuPinfuTrigger(ln, '甲', chart);
      expect(tags.some((t) => t.includes('千锺食禄') && t.includes('别宫次之'))).toBe(true);
    }
  });

  it('锁4：④天府禄存昌曲巨万之资——1950-1-3 h2 流年甲子/庚子', () => {
    const chart = buildChart(1950, 1, 3, 2);
    for (const ln of ['甲子', '庚子']) {
      const tags = detectLiunianTianfuPinfuTrigger(ln, '甲', chart);
      expect(tags.some((t) => t.includes('巨万之资'))).toBe(true);
    }
  });

  it('锁5：⑤天府昌曲左右高第恩荣——1948-1-3 h2 流年甲辰/庚辰', () => {
    const chart = buildChart(1948, 1, 3, 2);
    for (const ln of ['甲辰', '庚辰']) {
      const tags = detectLiunianTianfuPinfuTrigger(ln, '甲', chart);
      expect(tags.some((t) => t.includes('高第恩荣'))).toBe(true);
    }
  });

  it('锁6：防重反例——流年命宫自身有府/相时③不出注；④⑤触发时流年命宫必坐天府', () => {
    const chart = buildChart(1950, 1, 3, 2);
    // 流年子：流年命宫坐天府（④触发），③须防重不出
    const tagsZi = detectLiunianTianfuPinfuTrigger('甲子', '甲', chart);
    expect(tagsZi.some((t) => t.includes('巨万之资'))).toBe(true);
    expect(tagsZi.some((t) => t.includes('千锺食禄'))).toBe(false);
  });
});
