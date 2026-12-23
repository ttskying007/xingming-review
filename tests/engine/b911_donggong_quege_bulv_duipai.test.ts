/**
 * B911 永久测试：董公法缺格补录——十一月后段/十二月执破危/正月闭丑确认/五月危丑成寅
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904/B911 取证落盘）：
 * ①8s8s·董公择日法（十一月后段 5 格：危未丁未大海水百事全吉/成申天喜壬申天月二德/
 *   收酉小红沙只宜埋葬/开戌往亡甲戌玄女偷修/闭亥乙亥己亥文昌贵显）
 * ②ichingtrilogy·董公選要覽三（十二月执午庚午天月二德丙午正四废/破未癸未水入秦州/
 *   危申庚申天月二德次吉甲申吉丙壬申只宜埋葬）
 * ③天玉宫·董公择日法（正月闭丑 B911 补全确认：不利婚姻起造防虎蛇伤人大凶）
 * ④zgjm.wiki·董公選擇日要覽（五月危丑丁丑癸丑虎咬蛇伤大凶/成寅丙寅天月二德黄沙天喜）
 *
 * B606 月建约定：公历 6→午（五月）、12→子（十一月）、1→丑（十二月）。
 */
import { describe, it, expect } from 'vitest';
import { donggongMethod, DONGGONG_TABLE } from '../../src/engine/date_selection/donggong';
import { getDayPillar } from '../../src/engine/date_selection/utils';
import type { DateSelectionContext } from '../../src/engine/date_selection/types';

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2025, 2025], monthRange: [1, 12],
  };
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

describe('B911: 董公法十一月后段（危未/成申/收酉/开戌/闭亥）', () => {
  const ctx = ctxOf('修造');
  const y = 2025;

  it('危未日（丁未）→ 大吉 +15（大海水洁净百事全吉）', () => {
    const d = findDayByGanzhi(y, 12, '丁未');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.auspiciousFactors.join('')).toContain('董公危日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('成申日（壬申）→ 大吉 +15（天喜；天月二德百福骈臻）', () => {
    const d = findDayByGanzhi(y, 12, '壬申');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.auspiciousFactors.join('')).toContain('董公成日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('成申日干支例外：庚申日 → 只宜安葬五行无气煞神聚入中宫注记', () => {
    const d = findDayByGanzhi(y, 12, '庚申');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.inauspiciousFactors.join('')).toContain('煞神聚入中');
    }
  });

  it('开戌日（甲戌）→ 次吉 +8（玄女偷修之日）', () => {
    const d = findDayByGanzhi(y, 12, '甲戌');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.auspiciousFactors.join('')).toContain('董公开日（次吉）');
      expect(r.score).toBe(50 + 8);
    }
  });

  it('闭亥日（乙亥）→ 大吉 +15（文昌贵显之星）', () => {
    const d = findDayByGanzhi(y, 12, '乙亥');
    if (d) {
      const r = donggongMethod.score(ctx, y, 12, d);
      expect(r.auspiciousFactors.join('')).toContain('董公闭日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });
});

describe('B911: 董公法十二月执/破/危（庚午天月二德/癸未水入秦州/庚申）', () => {
  const ctx = ctxOf('修造');
  const y = 2025;

  it('执午日（庚午/壬午）→ 大吉 +15（天月二德益子孙旺家门外）', () => {
    for (const gz of ['庚午', '壬午']) {
      const d = findDayByGanzhi(y, 1, gz);
      if (d) {
        const r = donggongMethod.score(ctx, y, 1, d);
        expect(r.auspiciousFactors.join(''), `${gz} 应大吉`).toContain('董公执日（大吉）');
        expect(r.score).toBe(50 + 15);
        break;
      }
    }
  });

  it('执午日干支例外：丙午日 → 正四废注记', () => {
    const d = findDayByGanzhi(y, 1, '丙午');
    if (d) {
      const r = donggongMethod.score(ctx, y, 1, d);
      expect(r.inauspiciousFactors.join('')).toContain('正四废');
    }
  });

  it('破未日干支例外：癸未日 → 水入秦州文昌贵显百事大吉注记', () => {
    const d = findDayByGanzhi(y, 1, '癸未');
    if (d) {
      const r = donggongMethod.score(ctx, y, 1, d);
      expect(r.inauspiciousFactors.join('')).toContain('水入秦州');
    }
  });

  it('危申日（庚申）→ 次吉 +8（天月二德宜修理安葬）', () => {
    const d = findDayByGanzhi(y, 1, '庚申');
    if (d) {
      const r = donggongMethod.score(ctx, y, 1, d);
      expect(r.auspiciousFactors.join('')).toContain('董公危日（次吉）');
      expect(r.score).toBe(50 + 8);
    }
  });
});

describe('B911: 正月闭丑确认 + 五月危丑/成寅', () => {
  it('正月闭丑格：凶（不利婚姻起造防虎蛇伤人，B911 补全确认，正月 12 星全）', () => {
    const cell = DONGGONG_TABLE['寅']['闭'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.notes).toContain('虎蛇伤人');
    expect(Object.keys(DONGGONG_TABLE['寅'])).toHaveLength(12); // 正月 12 星全
  });

  it('五月危丑格：凶（丁丑癸丑虎咬蛇伤大凶）', () => {
    const cell = DONGGONG_TABLE['午']['危'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.notes).toContain('虎咬蛇傷');
  });

  it('五月成寅格：大吉（天喜；丙寅天月二德黄罗紫檀）', () => {
    const cell = DONGGONG_TABLE['午']['成'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('大吉');
    expect(cell!.stars).toContain('天喜');
  });

  it('十一月现 10 星/十二月现 8 星（B911 补全后）', () => {
    expect(Object.keys(DONGGONG_TABLE['子'])).toHaveLength(10); // 5+危成收开闭
    expect(DONGGONG_TABLE['子']['执']).toBeUndefined(); // 执巳仍残段
    expect(Object.keys(DONGGONG_TABLE['丑'])).toHaveLength(8); // 5+执破危
    expect(DONGGONG_TABLE['丑']['成']).toBeUndefined(); // 成酉仍缺格
  });
});