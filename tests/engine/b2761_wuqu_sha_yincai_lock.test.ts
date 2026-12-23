import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWuquShaTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2761 — 流年武曲会煞因财凶注锁（台账六百二十三）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣武曲段，维基文库卷三取证）：
 *   「武曲劫杀会擎羊，因财持刀」「武曲羊陀兼火宿，丧命因财」。
 * 触发口径：流年命宫主星武曲 + 正坐煞曜组合分级（擎羊+劫杀→因财持刀；
 *   羊/陀+火/铃→丧命因财；任意二煞→会煞泛句；单煞不注）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2761 流年武曲会煞因财凶注', () => {
  it('锁1：源码锚——触发器+语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianWuquShaTrigger');
    expect(src).toContain('武曲劫杀会擎羊，因财持刀');
    expect(src).toContain('武曲羊陀兼火宿，丧命因财');
    expect(src).toContain('keyYearTags.push(...detectLiunianWuquShaTrigger(zhi, chart)); // B2761');
  });

  it('锁2：真盘探针 1970-3-15 巳时（庚戌盘）——①卯宫武曲七杀擎羊地劫→因财持刀；②丑宫武曲贪狼陀罗铃星→丧命因财', () => {
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const c = buildChart(1970, 3, 15, '甲', '子', 4); // B2761 探针扫描锚盘（甲子干安星型：卯宫武曲七杀+擎羊+地劫）
    const mao = c.palaces.findIndex((p) => p.mainStars.includes('武曲') && p.shaStars.includes('擎羊') && (p.shaStars.includes('地劫') || p.miscStars.includes('地劫')));
    expect(mao).toBeGreaterThanOrEqual(0);
    const tagsA = detectLiunianWuquShaTrigger(ZHI[mao], c);
    expect(tagsA.length).toBe(1);
    expect(tagsA[0]).toContain('因财持刀');
    expect(tagsA[0]).toContain('武曲劫杀会擎羊'); // 语证原文
    const c2 = buildChart(1970, 3, 15, '甲', '子', 3); // 同扫描族 h3：丑宫武曲贪狼+陀罗+铃星
    const chou = c2.palaces.findIndex((p) => p.mainStars.includes('武曲') && (p.shaStars.includes('陀罗') || p.miscStars.includes('陀罗')));
    expect(chou).toBeGreaterThanOrEqual(0);
    const tagsB = detectLiunianWuquShaTrigger(ZHI[chou], c2);
    expect(tagsB.length).toBe(1);
    expect(tagsB[0]).toContain('丧命因财');
    expect(tagsB[0]).toContain('武曲羊陀兼火宿'); // 语证原文
  });

  it('锁3：门控——流年命宫非武曲 → 恒 0', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    for (let i = 0; i < 12; i++) {
      if (c.palaces[i].mainStars.includes('武曲')) continue;
      const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i];
      expect(detectLiunianWuquShaTrigger(zhi, c)).toHaveLength(0);
    }
  });

  it('锁4：无评分引用（纯注记 B2626 政策）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fn = src.slice(src.indexOf('detectLiunianWuquShaTrigger'), src.indexOf('B2681：天机入限二诀'));
    expect(fn).not.toMatch(/score|Score|评分系数/);
  });
});
