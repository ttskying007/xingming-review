/**
 * B2794 — 流年武曲组合注记族锁（台账六百五十五）
 * 语证锚（《紫微斗数全书》卷三·武曲篇答曰 L241）：
 *   「與天府同宮有壽」「與祿馬交馳，發財於遠郡」「若貪狼同度，慳吝之人」
 *   「破軍同財鄉，財到手而成空」。
 * 口径：流年命宫武曲；天府同宫有寿吉注；禄存+天马同宫或三方交驰发财注；
 *   破军同宫财空凶注；贪狼同宫悭吝注（与 B2788 贪狼段谄佞注同组合双面语证并存）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWuquComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2794 武曲组合族', () => {
  it('锁1：源码锚——触发器+四句语证原文+挂载链+双面语证登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianWuquComboTrigger');
    expect(src).toContain('与天府同宫有寿');
    expect(src).toContain('与禄马交驰发财于远郡');
    expect(src).toContain('若贪狼同度悭吝之人');
    expect(src).toContain('破军同财乡财到手而成空');
    expect(src).toContain('keyYearTags.push(...detectLiunianWuquComboTrigger(zhi, chart)); // B2794');
    expect(src).toContain('B2788 贪狼段'); // 双面语证登记锚
  });

  it('锁2：天府有寿——1986 丙寅辰时盘武府@子，甲子年有寿注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8);
    const tags = detectLiunianWuquComboTrigger('甲子', chart);
    expect(tags.some((t) => t.includes('与天府同宫有寿'))).toBe(true);
  });

  it('锁3：禄马交驰——1984 甲子辰时盘武曲@寅（禄存天马三方），甲寅年交驰注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 8);
    const tags = detectLiunianWuquComboTrigger('甲寅', chart);
    expect(tags.some((t) => t.includes('禄马交驰'))).toBe(true);
  });

  it('锁4：破军财空——1984 甲子寅时盘武破@巳，乙巳年财空注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 2);
    const tags = detectLiunianWuquComboTrigger('乙巳', chart);
    expect(tags.some((t) => t.includes('财到手而成空'))).toBe(true);
  });

  it('锁5：贪狼悭吝——1986 丙寅寅时盘武贪@未，乙未年悭吝注（与 B2788 谄佞并存）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianWuquComboTrigger('乙未', chart);
    expect(tags.some((t) => t.includes('悭吝之人'))).toBe(true);
  });

  it('锁6：非恒真门控——武曲天相无四组合支不注（1984 盘甲寅年武相@寅仅禄马/悭吝不触发）', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 8);
    const tags = detectLiunianWuquComboTrigger('甲寅', chart);
    expect(tags.some((t) => t.includes('财到手而成空'))).toBe(false);
    expect(tags.some((t) => t.includes('悭吝'))).toBe(false);
    expect(tags.some((t) => t.includes('有寿'))).toBe(false);
  });
});
