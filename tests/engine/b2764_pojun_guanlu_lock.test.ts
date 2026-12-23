import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianPojunGuanluTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2764 — 流年破军羊铃官禄乞求锁（台账六百二十六）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣破军段，维基文库卷三取证）：
 *   「破耗羊铃官禄位，到处乞求」。
 * 口径：流年官禄宫（流年命宫顺数第九宫）主星破军+擎羊/铃星 → 凶注；
 *   B2694 入限诀为命宫维度，本句补官禄宫维度。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2764 破军羊铃官禄乞求', () => {
  it('锁1：源码锚——触发器+语证原文+挂载链+官禄位公式', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianPojunGuanluTrigger');
    expect(src).toContain('破耗羊铃官禄位到处乞求');
    expect(src).toContain('(zhiIdx + 8) % 12'); // 官禄宫位公式
    expect(src).toContain('keyYearTags.push(...detectLiunianPojunGuanluTrigger(zhi, chart)); // B2764');
  });

  it('锁2：真盘探针 1970-7-20 未时（甲子盘）流年支申→辰宫官禄破军铃星触发', () => {
    const c = buildChart(1970, 7, 20, '甲', '子', 6);
    const tags = detectLiunianPojunGuanluTrigger('申', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('到处乞求');
    expect(tags[0]).toContain('流年官禄宫（辰宫）'); // 官禄位=申+8=辰
    expect(tags[0]).toContain('破耗羊铃官禄位到处乞求'); // 语证原文
  });

  it('锁3：门控——官禄宫非破军→0；破军无羊铃→0；官禄位公式全支核对', () => {
    const c = buildChart(1970, 7, 20, '甲', '子', 6);
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (let i = 0; i < 12; i++) {
      const gl = c.palaces[(i + 8) % 12];
      const tags = detectLiunianPojunGuanluTrigger(ZHI[i], c);
      if (!gl.mainStars.includes('破军')) {
        expect(tags).toHaveLength(0);
      } else {
        const all = [...gl.mainStars, ...gl.auxStars, ...gl.shaStars, ...gl.miscStars];
        if (!all.includes('擎羊') && !all.includes('铃星')) expect(tags).toHaveLength(0);
        else expect(tags.length).toBe(1);
      }
    }
  });

  it('锁4：无评分引用（纯注记 B2626 政策）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fn = src.slice(src.indexOf('detectLiunianPojunGuanluTrigger'), src.indexOf('B2681：天机入限二诀'));
    expect(fn).not.toMatch(/score|Score|评分系数/);
  });
});
