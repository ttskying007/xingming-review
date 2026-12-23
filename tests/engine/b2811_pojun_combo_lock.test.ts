/**
 * B2811 — 流年破军组合锁（台账六百七十二）
 * 语证锚（《紫微斗数全书》卷三 L285 破军答曰）：
 *   「與巨門同度則口舌爭鬥」「與廉貞火鈴同度則決起官非」
 *   「惟天梁可制其惡，天祿可解其狂」「凡坐人身命居子午，貪狼七殺相拱則威震華夷」。
 * 诚实登记：破军巨门同宫安星不发生（破军组合系紫破/廉破/武破/独坐）——源码分支保留，
 *   语义经 mock 同构盘验证（B2789/B2793 同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianPojunComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

/** mock 同构盘：仅注入 mainStars（B2789 同模式） */
function mockChart(zhiIdx: number, mainStars: string[], aux: string[] = []): ZiweiChart {
  const base = buildChart(1986, 2, 8, '丙', '寅', 0);
  const palaces = base.palaces.map((p: any, i: number) =>
    i === zhiIdx ? { ...p, mainStars, auxStars: aux } : { ...p });
  return { ...base, palaces } as unknown as ZiweiChart;
}

describe('B2811 破军组合族', () => {
  it('锁1：源码锚——触发器+四句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianPojunComboTrigger');
    expect(src).toContain('口舌争斗');
    expect(src).toContain('决起官非');
    expect(src).toContain('天梁可制其恶天禄可解其狂');
    expect(src).toContain('威震华夷');
    expect(src).toContain('keyYearTags.push(...detectLiunianPojunComboTrigger(zhi, chart)); // B2811');
  });

  it('锁2：官非——1986 丙寅寅时盘廉破火星@卯，丁卯年决起官非注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianPojunComboTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('决起官非'))).toBe(true);
  });

  it('锁3：梁禄制解——1984 甲子申时盘破军@申（三方梁/禄），壬申年缓冲注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 8);
    const tags = detectLiunianPojunComboTrigger('壬申', chart);
    expect(tags.some((t) => t.includes('解其狂'))).toBe(true);
  });

  it('锁4：威震华夷——1975 乙卯巳时盘破军@子三方贪杀拱，甲子年庙注', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 5);
    const tags = detectLiunianPojunComboTrigger('甲子', chart);
    expect(tags.some((t) => t.includes('威震华夷'))).toBe(true);
  });

  it('锁5：巨门同度 mock 同构锁——真盘破军巨门永不同宫（诚实登记），mock 注入口舌争斗分支语义验证', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('mainStars.includes("巨门")'); // 分支保留源码
    const mock = mockChart(DIZHI_MOCK_IDX, ['破军', '巨门']);
    const tags = detectLiunianPojunComboTrigger('丙寅', mock);
    expect(tags.some((t) => t.includes('口舌争斗'))).toBe(true);
  });
});

const DIZHI_MOCK_IDX = 2; // 寅
