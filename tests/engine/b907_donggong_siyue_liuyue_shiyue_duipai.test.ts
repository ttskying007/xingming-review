/**
 * B907 永久测试：董公法逐月推进——四月（建巳）/六月（建未）/十月（建亥）实装
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904/B907 取证落盘）：
 * ①8s8s/howzhan·董公择日法（四月 6 格+残段）；②8s8s/ichingtrilogy·董公選擇日要覽
 * （六月 6 格+残段）；③laiboyee·董公選擇日要覽（十月 7 格+残段）。
 *
 * B606 月建约定：公历 5→巳（四月）、7→未（六月）、11→亥（十月）。
 */
import { describe, it, expect } from 'vitest';
import { donggongMethod, DONGGONG_TABLE } from '../../src/engine/date_selection/donggong';
import { getDayPillar } from '../../src/engine/date_selection/utils';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2024, 2024], monthRange: [1, 12],
  };
}

function findDayByBranch(y: number, m: number, branch: string): number | null {
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() + 1 !== m || dt.getDate() !== d) continue;
    if (getDayPillar(y, m, d).branch === branch) return d;
  }
  return null;
}

function findDayByGanzhi(y: number, m: number, gz: string): number | null {
  for (let d = 1; d <= 31; d++) {
    const dt = new Date(y, m - 1, d);
    if (dt.getMonth() + 1 !== m || dt.getDate() !== d) continue;
    const p = getDayPillar(y, m, d);
    if (`${p.stem}${p.branch}` === gz) return d;
  }
  return null;
}

describe('B907: 董公法四月（建巳，公历 5 月）逐日判定', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建巳日 → 凶 -15（小红沙，受死之日）', () => {
    const d = findDayByBranch(y, 5, '巳');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 5, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('小红沙');
    expect(r.score).toBe(50 - 15);
  });

  it('除午日（甲午/壬午）→ 大吉 +15（黄罗紫檀天皇地皇）', () => {
    for (const gz of ['甲午', '壬午']) {
      const d = findDayByGanzhi(y, 5, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 5, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应大吉`).toContain('董公除日（大吉）');
        expect(r.score).toBe(50 + 15);
        break;
      }
    }
  });

  it('除午日干支例外：丙午/戊午日 → 天地转煞注记', () => {
    for (const gz of ['丙午', '戊午']) {
      const d = findDayByGanzhi(y, 5, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 5, d);
        expect(r.inauspiciousFactors.join(''), `${gz} 应含天地转煞例外`).toContain('天地转煞');
        break;
      }
    }
  });

  it('满未日 → 次吉 +8（白虎入中宫注记在案）', () => {
    const d = findDayByBranch(y, 5, '未');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 5, d!);
    expect(r.auspiciousFactors.join('')).toContain('董公满日（次吉）');
    expect(r.score).toBe(50 + 8);
    expect(DONGGONG_TABLE['巳']['满'].notes).toContain('白虎入中宫');
  });

  it('定酉日 → 凶（九土鬼，不宜动土安葬）', () => {
    const d = findDayByBranch(y, 5, '酉');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 5, d!);
    expect(r.inauspiciousFactors.join('')).toContain('九土鬼');
  });
});

describe('B907: 董公法六月（建未，公历 7 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建未日 → 凶（乙未煞入中宫，大凶）', () => {
    const d = findDayByBranch(y, 7, '未');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 7, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('煞入中宫');
  });

  it('除申日（甲申）→ 大吉 +15（天月二德黄罗紫檀）', () => {
    const d = findDayByGanzhi(y, 7, '甲申');
    if (d) {
      const r = donggongMethod.score(ctx, y, 7, d);
      expect(r.auspiciousFactors.join('')).toContain('董公除日（大吉）');
      expect(r.auspiciousFactors.join('')).toContain('天月二德');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('除申日干支例外：丙申日 → 五行无气不可用注记', () => {
    const d = findDayByGanzhi(y, 7, '丙申');
    if (d) {
      const r = donggongMethod.score(ctx, y, 7, d);
      expect(r.inauspiciousFactors.join('')).toContain('五行无气');
    }
  });

  it('平戌日干支例外：甲戌日 → 玄女偷修注记', () => {
    const d = findDayByGanzhi(y, 7, '甲戌');
    if (d) {
      const r = donggongMethod.score(ctx, y, 7, d);
      expect(r.inauspiciousFactors.join('')).toContain('玄女偷修');
    }
  });

  it('定亥日（丁亥/乙亥）→ 大吉 +15（黄罗紫檀/文昌值日）', () => {
    for (const gz of ['丁亥', '乙亥']) {
      const d = findDayByGanzhi(y, 7, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 7, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应大吉`).toContain('董公定日（大吉）');
        expect(r.score).toBe(50 + 15);
        break;
      }
    }
  });

  it('定亥日干支例外：癸亥日 → 六甲穷日注记', () => {
    const d = findDayByGanzhi(y, 7, '癸亥');
    if (d) {
      const r = donggongMethod.score(ctx, y, 7, d);
      expect(r.inauspiciousFactors.join('')).toContain('六甲穷日');
    }
  });
});

describe('B907: 董公法十月（建亥，公历 11 月）逐日判定+干支例外', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建亥日 → 凶 -15（十月建亥不利）', () => {
    const d = findDayByBranch(y, 11, '亥');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 11, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    expect(r.score).toBe(50 - 15);
  });

  it('除子日干支例外：甲子日 → 天赦不是转煞注记', () => {
    const d = findDayByGanzhi(y, 11, '甲子');
    if (d) {
      const r = donggongMethod.score(ctx, y, 11, d);
      expect(r.inauspiciousFactors.join('')).toContain('天赦');
    }
  });

  it('满丑日干支例外：丁丑/癸丑日 → 煞入中宫注记', () => {
    for (const gz of ['丁丑', '癸丑']) {
      const d = findDayByGanzhi(y, 11, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 11, d);
        expect(r.inauspiciousFactors.join(''), `${gz} 应含煞入中宫`).toContain('煞入中宫');
        break;
      }
    }
  });

  it('平寅日干支例外：甲寅日 → 上吉注记', () => {
    const d = findDayByGanzhi(y, 11, '甲寅');
    if (d) {
      const r = donggongMethod.score(ctx, y, 11, d);
      expect(r.inauspiciousFactors.join('')).toContain('上吉');
    }
  });

  it('定卯日 → 大吉 +15（乙卯天德）', () => {
    const d = findDayByGanzhi(y, 11, '乙卯');
    if (d) {
      const r = donggongMethod.score(ctx, y, 11, d);
      expect(r.auspiciousFactors.join('')).toContain('董公定日（大吉）');
      expect(r.auspiciousFactors.join('')).toContain('天德');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('执辰日干支例外：戊辰日 → 煞入中宫大凶注记', () => {
    const d = findDayByGanzhi(y, 11, '戊辰');
    if (d) {
      const r = donggongMethod.score(ctx, y, 11, d);
      expect(r.inauspiciousFactors.join('')).toContain('煞入中宫');
    }
  });

  it('破巳日干支例外：乙巳日 → 天德次吉注记', () => {
    const d = findDayByGanzhi(y, 11, '乙巳');
    if (d) {
      const r = donggongMethod.score(ctx, y, 11, d);
      expect(r.inauspiciousFactors.join('')).toContain('天德');
    }
  });
});

describe('B907: DONGGONG_TABLE 结构扩展（7 个月在案）', () => {
  it('四月（巳月）6 星/六月（未月）6 星/十月（亥月）7 星；缺格仍不臆造', () => {
    expect(Object.keys(DONGGONG_TABLE['巳'])).toHaveLength(6);
    expect(DONGGONG_TABLE['巳']['破']).toBeUndefined();
    expect(Object.keys(DONGGONG_TABLE['未'])).toHaveLength(6);
    expect(DONGGONG_TABLE['未']['破']).toBeUndefined();
    expect(Object.keys(DONGGONG_TABLE['亥'])).toHaveLength(7);
    expect(DONGGONG_TABLE['亥']['成']).toBeUndefined();
    // 全表月份：寅/卯/辰/巳/午/未/亥 七月（B908 扩至 9 月：+申/酉，合法扩容）
    expect(Object.keys(DONGGONG_TABLE).sort()).toEqual(
      ['卯', '辰', '巳', '寅', '未', '午', '亥', '申', '酉', '戌', '子', '丑'].sort(),
    );
  });
});