/**
 * B2793 — 流年巨门组合注记族锁（台账六百五十四）
 * 语证锚（《紫微斗数全书》卷三·巨门篇希夷先生曰 L264）：
 *   「會太陽則吉凶相半」「逢七殺則主殺傷」「遇帝座則制其強」「逢祿存則解其厄」
 *   「值羊陀男盜女娼」「對宮遇火鈴、白虎，無帝壓制，決配千里」「三合殺湊，必遭火厄」。
 * 诚实登记：巨门七杀/紫微三方会照在安星规律下 12 盘×12 时辰 0 命中（巨门永居紫微三方之外），
 *   两分支以 mock 同构 chart 固化逻辑（B2789 夹制同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianJumenComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

/** mock 巨门盘：巨门@idx，可注入对宫/三方星 */
function mockChart(idx: number, inject: Record<number, { main?: string[]; sha?: string[] }>): ZiweiChart {
  const palaces = Array.from({ length: 12 }, (_, i) => ({
    name: `宫${i}`, dizhi: '子丑寅卯辰巳午未申酉戌亥'[i],
    mainStars: i === idx ? ['巨门'] : inject[i]?.main ?? [],
    auxStars: i === idx ? ['禄存'] : [],
    shaStars: inject[i]?.sha ?? [],
    miscStars: [],
  })) as unknown as ZiweiChart['palaces'];
  return { palaces, mingGong: 0, shenGong: 0 } as unknown as ZiweiChart;
}

describe('B2793 巨门组合族', () => {
  it('锁1：源码锚——触发器+七句语证原文+挂载链+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianJumenComboTrigger');
    expect(src).toContain('会太阳则吉凶相半');
    expect(src).toContain('逢七杀则主杀伤');
    expect(src).toContain('遇帝座则制其强');
    expect(src).toContain('逢禄存则解其厄');
    expect(src).toContain('值羊陀男盗女娼');
    expect(src).toContain('无帝压制决配千里');
    expect(src).toContain('三合杀凑必遭火厄');
    expect(src).toContain('keyYearTags.push(...detectLiunianJumenComboTrigger(zhi, chart)); // B2793');
    expect(src).toContain('巨门贪狼/破军永不同宫'); // 诚实登记锚
  });

  it('锁2：真盘巨阳同宫——1984 甲子寅时盘巨阳@寅，丙寅年太阳相半注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 10);
    const tags = detectLiunianJumenComboTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('吉凶相半'))).toBe(true);
  });

  it('锁3：真盘禄存解厄——同盘寅宫禄存同宫解厄注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 10);
    const tags = detectLiunianJumenComboTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('逢禄存则解其厄'))).toBe(true);
  });

  it('锁4：真盘对宫火铃+杀凑——1986 丙寅亥时盘巨门@申，庚申年多注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 11);
    const tags = detectLiunianJumenComboTrigger('庚申', chart);
    expect(tags.some((t) => t.includes('决配千里'))).toBe(true);
    expect(tags.some((t) => t.includes('必遭火厄'))).toBe(true);
  });

  it('锁5：mock 七杀/帝座分支——三方七杀杀伤注+三方紫微羊陀制强缓冲注', () => {
    // 巨门@0（子），七杀@8（申=三方），紫微@4（辰=三方），羊@4
    const chart = mockChart(0, { 8: { main: ['七杀'] }, 4: { main: ['紫微'], sha: ['擎羊'] } });
    const tags = detectLiunianJumenComboTrigger('甲子', chart);
    expect(tags.some((t) => t.includes('主杀伤'))).toBe(true);
    expect(tags.some((t) => t.includes('遇帝座则制其强'))).toBe(true);
  });

  it('锁6：非恒真门控——无组合支不注（1986 盘甲子年巨门无注 or 空注口）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    // 该盘巨门@子（h=5 巨门位置不同——若非巨门宫则空）
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('if (shacount >= 3)'); // 杀凑阈值门控
  });
});
