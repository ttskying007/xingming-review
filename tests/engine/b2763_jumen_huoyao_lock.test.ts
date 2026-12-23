import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianJumenHuoyaoTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2763 — 流年巨门火羊陀恶曜凶注锁（台账六百二十五）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣巨门段，维基文库卷三取证）：
 *   「巨火擎羊陀逢恶曜，防缢死投河」「巨火铃星逢恶限，死于外道」。
 * 口径：流年命宫巨门+火/铃与羊/陀组合分级（同会→投河句；火铃无羊陀→外道句；
 *   无火铃不注）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2763 巨门火羊陀恶曜凶注', () => {
  it('锁1：源码锚——触发器+两条语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianJumenHuoyaoTrigger');
    expect(src).toContain('巨火擎羊陀逢恶曜，防缢死投河');
    expect(src).toContain('巨火铃星逢恶限，死于外道');
    expect(src).toContain('keyYearTags.push(...detectLiunianJumenHuoyaoTrigger(zhi, chart)); // B2763');
  });

  it('锁2：真盘探针 1970-7-20（甲子盘）——h5 卯宫天机巨门擎羊铃星→投河句；h2 子宫巨门铃星→外道句', () => {
    const c5 = buildChart(1970, 7, 20, '甲', '子', 5);
    const mao = c5.palaces.findIndex((p) => p.mainStars.includes('巨门') && p.shaStars.includes('铃星') && p.shaStars.includes('擎羊'));
    expect(mao).toBeGreaterThanOrEqual(0);
    const tagsA = detectLiunianJumenHuoyaoTrigger(['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][mao], c5);
    expect(tagsA.length).toBe(1);
    expect(tagsA[0]).toContain('防缢死投河');
    expect(tagsA[0]).toContain('巨火擎羊陀逢恶曜'); // 语证原文
    const c2 = buildChart(1970, 7, 20, '甲', '子', 2);
    const zi = c2.palaces.findIndex((p) => p.mainStars.includes('巨门') && p.shaStars.includes('铃星') && !p.shaStars.includes('擎羊') && !p.shaStars.includes('陀罗'));
    expect(zi).toBeGreaterThanOrEqual(0);
    const tagsB = detectLiunianJumenHuoyaoTrigger(['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'][zi], c2);
    expect(tagsB.length).toBe(1);
    expect(tagsB[0]).toContain('死于外道');
    expect(tagsB[0]).toContain('巨火铃星逢恶限'); // 语证原文
  });

  it('锁3：门控——非巨门宫→0；巨门无火铃→0', () => {
    const c = buildChart(1970, 7, 20, '甲', '子', 2);
    for (let i = 0; i < 12; i++) {
      const p = c.palaces[i];
      if (p.mainStars.includes('巨门')) continue;
      const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i];
      expect(detectLiunianJumenHuoyaoTrigger(zhi, c)).toHaveLength(0);
    }
    // 巨门无火铃宫（丑未巨门无煞盘型若存在）恒 0——扫描探针锚盘子宫有铃星，另验无煞巨门宫：
    for (let i = 0; i < 12; i++) {
      const p = c.palaces[i];
      if (!p.mainStars.includes('巨门')) continue;
      const all = [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars];
      if (all.includes('火星') || all.includes('铃星')) continue;
      const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i];
      expect(detectLiunianJumenHuoyaoTrigger(zhi, c)).toHaveLength(0);
    }
  });

  it('锁4：无评分引用（纯注记 B2626 政策）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fn = src.slice(src.indexOf('detectLiunianJumenHuoyaoTrigger'), src.indexOf('B2681：天机入限二诀'));
    expect(fn).not.toMatch(/score|Score|评分系数/);
  });
});
