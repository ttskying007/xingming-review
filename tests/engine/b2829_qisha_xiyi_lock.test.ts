/**
 * B2829 — 流年七杀希夷曰补注锁（台账六百九十）
 * 语证锚（《紫微斗数全书》卷三 L280 希夷先生曰，B2810 歌曰族未覆盖）：
 *   「遇紫微則化權降福」「遇火鈴則長其殺威」「會昌曲於要地，情性頑囂」
 *   「左右昌曲入廟拱照，掌生殺之權，富貴出眾」「遇帝祿而可解」「四殺忌星沖破，巧藝平常之人」。
 * 6 支全部 12 基础盘真锚覆盖（1986 丙寅盘）。纯注记不改评分（B2626）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianQishaXiyiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2829 七杀希夷补注族', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianQishaXiyiTrigger');
    expect(src).toContain('化权降福');
    expect(src).toContain('长其杀威');
    expect(src).toContain('情性顽嚣');
    expect(src).toContain('掌生杀之权');
    expect(src).toContain('遇帝禄而可解');
    expect(src).toContain('巧艺平常');
    expect(src).toContain('keyYearTags.push(...detectLiunianQishaXiyiTrigger(zhi, chart)); // B2829');
  });

  it('锁2：紫微化权+帝禄可解双注——1986 丙寅寅时盘紫微七杀右弼天魁@亥，乙亥年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianQishaXiyiTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('化权降福'))).toBe(true);
    expect(tags.some((t) => t.includes('遇帝禄而可解'))).toBe(true);
  });

  it('锁3：左右昌曲拱照掌生杀权+顽嚣并存——1986 丙寅未时盘紫杀文曲右弼@亥，乙亥年（昌曲同宫→顽嚣+拱照吉注并存双面语证）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 7);
    const tags = detectLiunianQishaXiyiTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('情性顽嚣'))).toBe(true);
    expect(tags.some((t) => t.includes('掌生杀之权'))).toBe(true);
  });

  it('锁4：火铃长杀威——1986 丙寅子时盘武曲七杀铃星@卯，丁卯年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianQishaXiyiTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('长其杀威'))).toBe(true);
  });

  it('锁5：四杀忌冲破巧艺平常——1986 丙寅辰时盘七杀陀罗@辰，戊辰年（无吉会）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianQishaXiyiTrigger('戊辰', chart);
    expect(tags.some((t) => t.includes('巧艺平常'))).toBe(true);
  });
});
