import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { evaluateDayunPatterns } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { calcDaxianFlyingStar } from '../../src/engine/ziwei/ziwei_flying_star.ts';
import { findStarPalace } from '../../src/engine/ziwei/ziwei_chart_query.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2665 — 大限天府司禄格锁（台账 530）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L833-840 天府入限吉凶诀）：
 *   「限临天府能司禄，士庶逢之多发福，添财进喜永无灾，且也润身并润屋。
 *     南斗尊星入限来，所为谋事称心怀，若还又化科权禄，指日欣然展大材。」
 * 双分支：天府单见大限命宫→司禄发福基础句；+大限化禄/权/科入大限命宫→南斗展大材加强句。
 * 防重复：紫府同宫已另格（紫府同宫格）不触发；天府自化（命中星=天府自身）不升级。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'female',
  });
}

describe('B2665 大限天府司禄格', () => {
  it('锁1：天府单见大限命宫→基础句（1990-07-14 巳时盘 天府@戌 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6);
    const tfIdx = findStarPalace(c, '天府');
    expect(tfIdx).toBeGreaterThanOrEqual(0);
    const siLu = evaluateDayunPatterns(c, tfIdx).find(p => p.name === '天府司禄格');
    expect(siLu).toBeDefined();
    expect(siLu!.stars).toEqual(['天府']); // 无加强
    expect(siLu!.evaluation).toContain('限临天府能司禄');
    expect(siLu!.evaluation).toContain('添财进喜永无灾');
    expect(siLu!.auspicious).toBe('auspicious');
  });

  it('锁2：大限化科武曲入天府宫→南斗展大材加强句（1988-02-22 辰时盘 大限3 探针实测）', () => {
    const c = buildChart(1988, 2, 22, '戊', '辰', 3);
    const tfIdx = findStarPalace(c, '天府');
    const fl = calcDaxianFlyingStar(c, 3);
    expect(fl).toBeDefined();
    const p = c.palaces[tfIdx];
    const all = [...p.mainStars, ...p.auxStars, ...p.miscStars, ...p.shaStars];
    const hits = [fl!.sihua.lu, fl!.sihua.quan, fl!.sihua.ke].filter(s => all.includes(s) && s !== '天府');
    expect(hits).toContain('武曲');
    const siLu = evaluateDayunPatterns(c, tfIdx, fl!.sihua).find(pp => pp.name === '天府司禄格');
    expect(siLu).toBeDefined();
    expect(siLu!.stars).toContain('武曲');
    expect(siLu!.evaluation).toContain('南斗尊星天府入限');
    expect(siLu!.evaluation).toContain('指日欣然展大材');
  });

  it('锁3：紫府同宫盘→天府司禄格不触发（防重复，1991-04-18 巳时盘 紫府同宫@寅）', () => {
    const c = buildChart(1991, 3, 18, '辛', '未', 10);
    const zwIdx = findStarPalace(c, '紫微');
    const tfIdx = findStarPalace(c, '天府');
    expect(zwIdx).toBe(tfIdx); // 同宫确认
    const names = evaluateDayunPatterns(c, zwIdx).map(p => p.name);
    expect(names).toContain('紫府同宫格');
    expect(names).not.toContain('天府司禄格');
  });

  it('锁4：源码锚——四句逐字+防重复+自化去重', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('限临天府能司禄，士庶逢之多发福');
    expect(src).toContain('南斗尊星天府入限');
    expect(src).toContain('指日欣然展大材');
    expect(src).toContain('B2665：语证《全书》L833-836 天府入限吉凶诀');
    expect(src).toContain("s !== \"天府\""); // 自化去重
    expect(src).toContain('hasTianfu && !hasZiwei'); // 紫府同宫防重复
  });
});
