/**
 * B906 永久测试：董公法逐月推进——二月（建卯）/三月（建辰）实装 + 正月危酉补全
 *
 * 权威锚（docs/gj/txt/donggong_zeji.txt，B904/B906 取证落盘）：
 * ①天玉宫·董公择日法（二月逐日 7 格 B906 补录；正月危酉日全格补全：丁酉天德例外）
 * ②jinhaw.cn·董公择日法（三月逐日 5 格 B906 补录：除巳丁巳大吉/满午干支例外/定申干支例外）
 *
 * B606 月建约定：公历 1→丑、2→寅、3→卯、4→辰——二月（卯月）=公历 3 月、三月（辰月）=公历 4 月。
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

describe('B906: 董公法二月（建卯，公历 3 月）逐日判定（天玉宫版）', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建卯日 → 凶 -15（天地转煞）', () => {
    const d = findDayByBranch(y, 3, '卯');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 3, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
    expect(r.inauspiciousFactors.join('')).toContain('天地转煞');
    expect(r.score).toBe(50 - 15);
  });

  it('满巳日 → 大吉 +15（修造百事俱吉；黄罗紫檀）', () => {
    const d = findDayByBranch(y, 3, '巳');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 3, d!);
    expect(r.auspiciousFactors.join('')).toContain('董公满日（大吉）');
    expect(r.score).toBe(50 + 15);
  });

  it('定未日 → 凶 -15（乙未白虎入中宫例外注记）', () => {
    const d = findDayByBranch(y, 3, '未');
    expect(d).not.toBeNull();
    const r = donggongMethod.score(ctx, y, 3, d!);
    expect(r.inauspiciousFactors.join('')).toContain('董公定日（凶）');
    expect(r.score).toBe(50 - 15);
  });

  it('定未日干支例外：癸未日 → 水入秦州大吉注记', () => {
    const d = findDayByGanzhi(y, 3, '癸未');
    if (d) {
      const r = donggongMethod.score(ctx, y, 3, d);
      expect(r.inauspiciousFactors.join('')).toContain('水入秦州');
    }
  });

  it('执申日 → 大吉 +15（天月二德）', () => {
    const d = findDayByBranch(y, 3, '申');
    expect(d).not.toBeNull();
    const p = getDayPillar(y, 3, d!);
    if (`${p.stem}${p.branch}` !== '庚申') { // 庚申正四废例外
      const r = donggongMethod.score(ctx, y, 3, d!);
      expect(r.auspiciousFactors.join('')).toContain('董公执日（大吉）');
      expect(r.auspiciousFactors.join('')).toContain('天月二德');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('破酉日干支例外：辛酉日 → 正四废更凶注记', () => {
    const d = findDayByGanzhi(y, 3, '辛酉');
    if (d) {
      const r = donggongMethod.score(ctx, y, 3, d);
      expect(r.inauspiciousFactors.join('')).toContain('正四废');
    }
  });
});

describe('B906: 董公法三月（建辰，公历 4 月）逐日判定+干支例外（jinhaw 版）', () => {
  const ctx = ctxOf('修造');
  const y = 2024;

  it('建辰日 → 凶 -15（地网勾绞；甲辰/戊辰煞入中宫例外）', () => {
    const d = findDayByBranch(y, 4, '辰');
    expect(d).not.toBeNull();
    const p = getDayPillar(y, 4, d!);
    if (['甲辰', '戊辰'].includes(`${p.stem}${p.branch}`)) {
      const r = donggongMethod.score(ctx, y, 4, d!);
      expect(r.inauspiciousFactors.join('')).toContain('煞入中宫');
    } else {
      const r = donggongMethod.score(ctx, y, 4, d!);
      expect(r.inauspiciousFactors.join('')).toContain('董公建日（凶）');
      expect(r.score).toBe(50 - 15);
    }
  });

  it('除巳日 → 大吉 +15（丁巳大吉例外；乙巳十恶凶/辛巳/癸巳例外）', () => {
    const d = findDayByBranch(y, 4, '巳');
    expect(d).not.toBeNull();
    const p = getDayPillar(y, 4, d!);
    if (['丁巳', '己巳'].includes(`${p.stem}${p.branch}`)) {
      const r = donggongMethod.score(ctx, y, 4, d!);
      expect(r.auspiciousFactors.join('')).toContain('董公除日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('除巳日干支例外：乙巳日 → 十恶凶注记', () => {
    const d = findDayByGanzhi(y, 4, '乙巳');
    if (d) {
      const r = donggongMethod.score(ctx, y, 4, d);
      expect(r.inauspiciousFactors.join('')).toContain('十恶');
    }
  });

  it('满午日干支例外：壬午日 → 天月二德次吉注记', () => {
    const d = findDayByGanzhi(y, 4, '壬午');
    if (d) {
      const r = donggongMethod.score(ctx, y, 4, d);
      expect(r.inauspiciousFactors.join('')).toContain('天月二德');
    }
  });

  it('定申日 → 大吉 +15（甲丙申大吉）', () => {
    const d = findDayByBranch(y, 4, '申');
    expect(d).not.toBeNull();
    const p = getDayPillar(y, 4, d!);
    if (['甲申', '丙申'].includes(`${p.stem}${p.branch}`)) {
      const r = donggongMethod.score(ctx, y, 4, d!);
      expect(r.auspiciousFactors.join('')).toContain('董公定日（大吉）');
      expect(r.score).toBe(50 + 15);
    }
  });

  it('定申日干支例外：戊申日 → 天罡空亡猖鬼败亡煞临注记', () => {
    const d = findDayByGanzhi(y, 4, '戊申');
    if (d) {
      const r = donggongMethod.score(ctx, y, 4, d);
      expect(r.inauspiciousFactors.join('')).toContain('猖鬼');
    }
  });
});

describe('B906: 正月危酉日补全（丁酉天德例外）', () => {
  it('正月危酉格：verdict 凶 + notes 含丁酉天德例外（B906 补全）', () => {
    const cell = DONGGONG_TABLE['寅']['危'];
    expect(cell).toBeDefined();
    expect(cell!.verdict).toBe('凶');
    expect(cell!.notes).toContain('丁酉天德');
    expect(cell!.ganzhiExceptions?.['辛酉']).toContain('正四废');
  });

  it('正月辛酉日 → 正四废例外注记', () => {
    const ctx = ctxOf('修造');
    const d = findDayByGanzhi(2024, 2, '辛酉');
    if (d) {
      const r = donggongMethod.score(ctx, 2024, 2, d);
      expect(r.inauspiciousFactors.join('')).toContain('正四废');
    }
  });
});

describe('B906: DONGGONG_TABLE 结构扩展', () => {
  it('二月（卯月）7 星/三月（辰月）5 星在案；缺格仍不臆造', () => {
    expect(Object.keys(DONGGONG_TABLE['卯'])).toHaveLength(9); // B910 补全开丑/闭寅
    expect(DONGGONG_TABLE['卯']['危']).toBeUndefined();
    expect(DONGGONG_TABLE['卯']['成']).toBeUndefined();
    expect(Object.keys(DONGGONG_TABLE['辰'])).toHaveLength(5);
    expect(DONGGONG_TABLE['辰']['危']).toBeUndefined();
    expect(DONGGONG_TABLE['辰']['执']).toBeUndefined();
    // 全表月份：寅/卯/辰/午 四月（B907 扩至 7 月：+巳/未/亥，B908 扩至 9 月：+申/酉，合法扩容）
    expect(Object.keys(DONGGONG_TABLE).sort()).toEqual(
      ['卯', '辰', '巳', '寅', '未', '午', '亥', '申', '酉', '戌', '子', '丑'].sort(),
    );
  });
});