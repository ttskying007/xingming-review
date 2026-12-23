/**
 * B2827 — 流年破军答曰补注锁（台账六百八十八）
 * 语证锚（《紫微斗数全书》卷三 L285 破军答曰剩句，B2811 未覆盖部分）：
 *   「與武曲入財位則東傾西敗」「與文星守命一生貧士」「與文曲入於水域，殘疾、離鄉」
 *   「遇文昌於震宮，遇吉可貴」「此星居紫微則失威權；逢天府則作奸偽；會紫貪則鼠竊狗盜」
 *   「六癸六甲生人合格主富貴」。
 * 安星组合限制：破军同宫组合仅紫破/武破/廉破/独坐巳亥——昌曲/天府/紫贪同宫锚
 *   12 基础盘未现→mock 同构验证（B2811 同模式）。纯注记不改评分（B2626）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianPojunSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

function mockAt(base: ZiweiChart, edits: Record<number, { mainStars?: string[]; auxStars?: string[]; shaStars?: string[] }>): ZiweiChart {
  const palaces = base.palaces.map((p: any, i: number) => edits[i] ? { ...p, ...edits[i] } : { ...p });
  return { ...base, palaces } as unknown as ZiweiChart;
}

describe('B2827 破军答曰补注族', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianPojunSuppTrigger');
    expect(src).toContain('东倾西败');
    expect(src).toContain('一生贫士');
    expect(src).toContain('残疾离乡');
    expect(src).toContain('遇吉可贵');
    expect(src).toContain('失威权');
    expect(src).toContain('作奸伪');
    expect(src).toContain('鼠窃狗盗');
    expect(src).toContain('六癸六甲生人合格主富贵');
    expect(src).toContain('keyYearTags.push(...detectLiunianPojunSuppTrigger(zhi, gan, chart)); // B2827');
  });

  it('锁2：武曲财位东倾西败+紫微失威权双注——1986 丙寅子时盘紫微破军@未（三方会武曲），辛未年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianPojunSuppTrigger('辛未', '辛', chart);
    expect(tags.some((t) => t.includes('东倾西败'))).toBe(true);
    expect(tags.some((t) => t.includes('失威权'))).toBe(true);
  });

  it('锁3：六甲格真锚——1986 丙寅戌时盘破军独坐@戌，甲戌年六甲格富贵注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8);
    const tags = detectLiunianPojunSuppTrigger('甲戌', '甲', chart);
    expect(tags.some((t) => t.includes('六甲生人合格主富贵'))).toBe(true);
  });

  it('锁4：文曲水域+文昌震宫 mock——破军@子文曲（水域）与破军@卯文昌（震宫）', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const m1 = mockAt(base, { 0: { mainStars: ['破军'], auxStars: ['文曲'] } });
    const t1 = detectLiunianPojunSuppTrigger('丙子', '丙', m1);
    expect(t1.some((t) => t.includes('一生贫士'))).toBe(true);
    expect(t1.some((t) => t.includes('残疾离乡'))).toBe(true);
    const m2 = mockAt(base, { 3: { mainStars: ['破军'], auxStars: ['文昌'] } });
    const t2 = detectLiunianPojunSuppTrigger('丁卯', '丁', m2);
    expect(t2.some((t) => t.includes('遇吉可贵'))).toBe(true);
  });

  it('锁5：天府奸伪+紫贪鼠窃 mock——破军天府@丑与破军紫微贪狼@子', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const m1 = mockAt(base, { 1: { mainStars: ['破军', '天府'] } });
    const t1 = detectLiunianPojunSuppTrigger('乙丑', '乙', m1);
    expect(t1.some((t) => t.includes('作奸伪'))).toBe(true);
    const m2 = mockAt(base, { 0: { mainStars: ['破军', '紫微', '贪狼'] } });
    const t2 = detectLiunianPojunSuppTrigger('丙子', '丙', m2);
    expect(t2.some((t) => t.includes('鼠窃狗盗'))).toBe(true);
  });
});
