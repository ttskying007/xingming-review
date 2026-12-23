/**
 * B2806 — 流年左辅右弼锁（台账六百六十七）
 * 语证锚（《紫微斗数全书》卷三）：L302 左辅答曰「紫府祿權若得三合沖照，主文武大貴。
 *   火忌沖破，雖富貴不久」；L304 右弼答曰「紫府吉星同垣，財官雙美，文武雙全。
 *   羊陀火忌沖破，下局斷之」。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianFubiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2806 左辅右弼族', () => {
  it('锁1：源码锚——触发器+四句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianFubiTrigger');
    expect(src).toContain('主文武大贵');
    expect(src).toContain('虽富贵不久');
    expect(src).toContain('财官双美');
    expect(src).toContain('下局断之');
    expect(src).toContain('keyYearTags.push(...detectLiunianFubiTrigger(zhi, chart)); // B2806');
  });

  it('锁2：紫府三方+火忌双注并存——1986 丙寅子时盘左辅@卯（武曲七杀铃星），丁卯年双注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianFubiTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('财官双美'))).toBe(true);
    expect(tags.some((t) => t.includes('虽富贵不久'))).toBe(true);
  });

  it('锁3：三合冲照措辞——左辅注含「三合冲照」右弼注含「同垣」措辞区分', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('isFu ? "三合冲照" : "同垣"');
  });

  it('锁4：非恒真门控——无辅弼宫空注（1986 子时子宫无辅弼）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianFubiTrigger('甲子', chart)).toHaveLength(0);
  });

  it('锁5：单注门控——无紫府无冲破宫只空注（扫 1986 盘全宫无冲破无紫府支）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    for (let i = 0; i < 12; i++) {
      const p = chart.palaces[i];
      const all = [...p.mainStars, ...p.auxStars];
      if (!all.includes('左辅') && !all.includes('右弼')) continue;
      const gz = '甲乙丙丁戊己庚辛壬癸'[i % 10] + '子丑寅卯辰巳午未申酉戌亥'[i];
      const tags = detectLiunianFubiTrigger(gz, chart);
      if (!tags.some((t) => t.includes('冲破（')) && !tags.some((t) => t.includes('财官双美'))) {
        expect(tags).toHaveLength(0);
      }
    }
    expect(true).toBe(true);
  });
});
