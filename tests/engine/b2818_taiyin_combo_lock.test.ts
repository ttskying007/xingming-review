/**
 * B2818 — 流年太阴组合锁（台账六百七十九）
 * 语证锚（《紫微斗数全书》卷三 L257 太阴答曰）：
 *   「日在卯，月在酉，俱為旺地，為富貴之基」「命坐銀輝之宮，諸吉咸集，為享福之論」
 *   「身命若見惡殺交沖，必作傷殘之論。除非僧道，反獲禎祥」「與文曲同居身命，定是九流術士」。
 * 诚实登记：卯酉对照/文曲同宫锚在 22 基础盘未现（安星可达但需特定结构），
 *   语义经 mock 同构盘验证（B2789/B2793/B2811 同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyinComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2818 太阴组合族', () => {
  it('锁1：源码锚——触发器+四句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTaiyinComboTrigger');
    expect(src).toContain('俱为旺地为富贵之基');
    expect(src).toContain('诸吉咸集');
    expect(src).toContain('恶杀交冲');
    expect(src).toContain('九流术士');
    expect(src).toContain('keyYearTags.push(...detectLiunianTaiyinComboTrigger(zhi, chart)); // B2818');
  });

  it('锁2：诸吉咸集享福——1986 丙寅辰时盘太阴右弼天魁@亥，乙亥年享福注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianTaiyinComboTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('享福之论'))).toBe(true);
  });

  it('锁3：恶杀交冲——1986 丙寅卯时盘同阴羊铃@午，庚午年伤残注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 3);
    const tags = detectLiunianTaiyinComboTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('恶杀交冲'))).toBe(true);
    expect(tags.some((t) => t.includes('僧道反获祯祥'))).toBe(true);
  });

  it('锁4：卯酉旺地+九流术士 mock 同构锁——太阴文曲@酉太阳@卯（安星可达真盘罕见），双注齐出', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const palaces = base.palaces.map((p: any, i: number) => {
      if (i === 9) return { ...p, mainStars: ['太阴', '文曲'], auxStars: [] };
      if (i === 3) return { ...p, mainStars: ['太阳'], auxStars: [] };
      return { ...p };
    });
    const mock = { ...base, palaces } as unknown as ZiweiChart;
    const tags = detectLiunianTaiyinComboTrigger('辛酉', mock);
    expect(tags.some((t) => t.includes('富贵之基'))).toBe(true);
    expect(tags.some((t) => t.includes('九流术士'))).toBe(true);
  });

  it('锁5：非恒真门控——无太阴宫空注（1986 子时子宫无太阴）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianTaiyinComboTrigger('甲子', chart)).toHaveLength(0);
  });
});
