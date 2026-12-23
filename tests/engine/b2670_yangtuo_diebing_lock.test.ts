import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianYangtuoDiebingTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { findStarPalace } from '../../src/engine/ziwei/ziwei_chart_query.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2670 — 流年羊陀迭并/七杀重逢引动锁（台账 535）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L3844-3850 羊陀篇 + L5031）：
 *   「流年又遇流羊流陀，谓之羊陀迭并」「命中三合原有七杀守照，而流年又遇流羊流陀冲照，
 *    谓之七杀重逢，二者为祸最毒，入庙灾晦减轻…逢紫微、天相、禄存三合拱照可解」
 * 双锚：①1990-07-14 庚午盘（本命羊@酉陀@未）+庚干流年→迭并；②1984-11-10 甲子盘丑时
 *   流年乙→七杀重逢可解句 / 亥时→无解凶句。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2670 羊陀迭并/七杀重逢', () => {
  it('锁1：庚生人+庚干流年→羊陀迭并基础句（1990-07-14 盘 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6);
    expect(findStarPalace(c, '擎羊')).toBe(9); // 酉
    expect(findStarPalace(c, '陀罗')).toBe(7); // 未
    const tags = detectLiunianYangtuoDiebingTrigger('庚', c);
    expect(tags.some(t => t.includes('羊陀迭并'))).toBe(true);
    expect(tags[0]).toContain('60 年一逢');
  });

  it('锁2：七杀重逢可解句（1984-11-10 丑时盘 流年乙 探针实测）', () => {
    const c = buildChart(1984, 11, 10, '甲', '子', 1);
    const tags = detectLiunianYangtuoDiebingTrigger('乙', c);
    const sha = tags.find(t => t.includes('七杀重逢'));
    expect(sha).toBeDefined();
    expect(sha).toContain('拱照可解');
    expect(sha).toContain('紫微');
  });

  it('锁3：七杀重逢无解凶句（1984-11-10 亥时盘 流年乙 探针实测）', () => {
    const c = buildChart(1984, 11, 10, '甲', '子', 11);
    const tags = detectLiunianYangtuoDiebingTrigger('乙', c);
    const sha = tags.find(t => t.includes('七杀重逢'));
    expect(sha).toBeDefined();
    expect(sha).toContain('二者为祸最毒');
    expect(sha).not.toContain('拱照可解');
  });

  it('锁4：源码锚——三句逐字+calcLiuLiuYangTuo 复用+接线', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2670：流年羊陀迭并/七杀重逢引动注记');
    expect(src).toContain('羊陀迭并，须防灾晦破耗');
    expect(src).toContain('七杀重逢二者为祸最毒');
    expect(src).toContain('逢紫微天相禄存三合拱照可解');
    expect(src).toContain('detectLiunianYangtuoDiebingTrigger(gan, chart)'); // 接线
    expect(src).toMatch(/import \{ calcLiuLiuYangTuo[,}]/); // B3254 宽化：B3194 同行续加 liunianGanOfYear
  });
});
