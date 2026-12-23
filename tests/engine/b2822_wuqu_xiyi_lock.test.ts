/**
 * B2822 — 流年武曲希夷曰补注锁（台账六百八十三）
 * 语证锚（《紫微斗数全书》卷三 L242 希夷先生曰）：
 *   「惡殺耗囚會於震宮，必見木壓雷震」「破軍貪狼會於坎宮，必主投河溺水」
 *   「七殺火星同宮，因財被劫」「遇羊陀則孤克」「廟樂桃花同宮，利己損人」。
 * 坎宫破贪会锚在 12 基础盘未现（安星可达但需特定结构）→mock 同构验证（B2789 同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWuquXiyiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2822 武曲希夷补注族', () => {
  it('锁1：源码锚——触发器+五句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianWuquXiyiTrigger');
    expect(src).toContain('木压雷震');
    expect(src).toContain('投河溺水');
    expect(src).toContain('因财被劫');
    expect(src).toContain('孤克');
    expect(src).toContain('利己损人');
    expect(src).toContain('keyYearTags.push(...detectLiunianWuquXiyiTrigger(zhi, chart)); // B2822');
  });

  it('锁2：木压雷震——1986 丙寅子时盘武曲七杀铃星@卯（震宫陷），丁卯年雷震注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianWuquXiyiTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('木压雷震'))).toBe(true);
  });

  it('锁3：因财被劫+孤克——1984 甲子丑时盘武曲七杀羊火星@卯，丁卯年劫注+羊陀孤克注并存', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 1);
    const tags = detectLiunianWuquXiyiTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('因财被劫'))).toBe(true);
    expect(tags.some((t) => t.includes('孤克'))).toBe(true);
  });

  it('锁4：庙乐桃花利己损人——1986 丙寅寅时盘武曲贪狼天喜@未，辛未年桃花注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianWuquXiyiTrigger('辛未', chart);
    expect(tags.some((t) => t.includes('利己损人'))).toBe(true);
  });

  it('锁5：坎宫投河 mock 同构锁——武曲@子三方破贪（安星可达真盘罕见），mock 注入投河溺水分支语义验证', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    // 子=idx0，三方=辰(4)/申(8)/对宫午(6)
    const palaces = base.palaces.map((p: any, i: number) => {
      if (i === 0) return { ...p, mainStars: ['武曲'] };
      if (i === 4) return { ...p, mainStars: ['贪狼'] };
      if (i === 8) return { ...p, mainStars: ['破军'] };
      return { ...p };
    });
    const mock = { ...base, palaces } as unknown as ZiweiChart;
    const tags = detectLiunianWuquXiyiTrigger('丙子', mock);
    expect(tags.some((t) => t.includes('投河溺水'))).toBe(true);
  });
});
