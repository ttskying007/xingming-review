import { describe, it, expect } from 'vitest';
import { getHuangDaoByDayBranch, getDayHuangDao, getHourHuangDao, HUANGDAO_12, huangdaoMethod } from '../../../src/engine/date_selection/huangdao';
import { getJianChuGod, JIAN_CHU_12, jianchuMethod } from '../../../src/engine/date_selection/jianchu';
import { getZodiacConflict, zodiacMethod } from '../../../src/engine/date_selection/wuxing_zodiac';
import { isTianDeV2, isYueDeV2 } from '../../../src/engine/date_selection/utils';
import { getGanzhiDayIndex } from '../../../src/engine/bazi/bazi_engine';
import { ALL_METHODS } from '../../../src/engine/date_selection/index';

describe('黄道黑道 12 值日神', () => {
  it('十二神总数 12，六黄六黑', () => {
    expect(HUANGDAO_12).toHaveLength(12);
    const yellow = HUANGDAO_12.filter(h => h.isYellow);
    const black = HUANGDAO_12.filter(h => !h.isYellow);
    expect(yellow).toHaveLength(6);
    expect(black).toHaveLength(6);
  });

  it('黄道六神：青龙/明堂/金匮/天德/玉堂/司命', () => {
    const yellowNames = HUANGDAO_12.filter(h => h.isYellow).map(h => h.name);
    expect(yellowNames).toEqual(['青龙', '明堂', '金匮', '天德', '玉堂', '司命']);
  });

  it('黑道六神：天刑/朱雀/白虎/天牢/玄武/勾陈', () => {
    const blackNames = HUANGDAO_12.filter(h => !h.isYellow).map(h => h.name);
    expect(blackNames).toEqual(['天刑', '朱雀', '白虎', '天牢', '玄武', '勾陈']);
  });

  it('月支起青龙：11月亥月午日值青龙', () => {
    // 11月（公历）亥月，青龙起午（巳/亥月起午）：午日 → 偏移0 → 青龙
    const god = getDayHuangDao(11, '午');
    expect(god.name).toBe('青龙');
    expect(god.isYellow).toBe(true);
  });

  it('寅月起子：2月寅月子日值青龙', () => {
    // 2月寅月，青龙起子（寅/申月起子）：子日 → 偏移0 → 青龙
    const god = getDayHuangDao(2, '子');
    expect(god.name).toBe('青龙');
  });

  it('时辰黄道：卯日子时 → 司命（日上起青龙，子时距青龙位偏移正确）', () => {
    const hours = getHourHuangDao('卯');
    expect(hours).toHaveLength(12);
    expect(hours[0].hour).toBe('子');
    // 卯日青龙起寅时，子时（相对寅时偏移 -2 → 第十位）→ 司命
    expect(hours[0].name).toBe('司命');
  });

  it('黄道吉日评分 > 黑道凶日（真实黄黑对）', () => {
    const ctx = {
      ownerBazi: { year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } },
      sitting: '子' as any, facing: '午' as any, eventType: '开业' as any,
      yearRange: [2026, 2026] as [number, number], monthRange: [1, 12] as [number, number],
    };
    // 2026-11（亥月，青龙起午）：
    // 黄道日 2026-11-14 = 壬辰日 → 司命（黄道，84 分）
    // 黑道日 2026-11-18 = 丙申日 → 天刑（黑道，34 分）
    const yellowDay = huangdaoMethod.score(ctx, 2026, 11, 14);
    const blackDay = huangdaoMethod.score(ctx, 2026, 11, 18);
    // 断言具体值神名（黄道司命 / 黑道天刑）
    expect(getDayHuangDao(11, '辰').name).toBe('司命');
    expect(getDayHuangDao(11, '辰').isYellow).toBe(true);
    expect(getDayHuangDao(11, '申').name).toBe('天刑');
    expect(getDayHuangDao(11, '申').isYellow).toBe(false);
    // 黄道日加分（score 含 +18）显著高于黑道日（score 含 -16）
    expect(yellowDay.score).toBeGreaterThan(blackDay.score);
    expect(yellowDay.score).toBeGreaterThanOrEqual(60);
    expect(blackDay.score).toBeLessThanOrEqual(45);
  });
});

describe('建除十二神', () => {
  it('十二月建（校正）：正月丑月起建', () => {
    // 公历 1 月（立春前）为丑月，丑日 → 建
    const god = getJianChuGod(1, '丑');
    expect(god.name).toBe('建');
    expect(god.grade).toBe('黑');
  });

  it('丑月寅日 → 除（黄道）', () => {
    const god = getJianChuGod(1, '寅');
    expect(god.name).toBe('除');
    expect(god.grade).toBe('黄');
  });

  it('寅月（2月）寅日 → 建（黑）', () => {
    const god = getJianChuGod(2, '寅');
    expect(god.name).toBe('建');
    expect(god.grade).toBe('黑');
  });

  it('十二直歌诀：建满平收黑，除危定执黄；成开皆可用，闭破不相当', () => {
    const gradeOf = (name: string) => JIAN_CHU_12.find(j => j.name === name)!.grade;
    expect(gradeOf('建')).toBe('黑');
    expect(gradeOf('满')).toBe('黑');
    expect(gradeOf('平')).toBe('平');
    expect(gradeOf('收')).toBe('黑');
    expect(gradeOf('除')).toBe('黄');
    expect(gradeOf('危')).toBe('黄');
    expect(gradeOf('定')).toBe('黄');
    expect(gradeOf('执')).toBe('黄');
    expect(gradeOf('成')).toBe('黄');
    expect(gradeOf('开')).toBe('黄');
    expect(gradeOf('闭')).toBe('黑');
    expect(gradeOf('破')).toBe('黑');
  });
});

describe('生肖神煞', () => {
  it('子午六冲', () => {
    const r = getZodiacConflict('子', '午');
    expect(r.some(x => x.includes('六冲'))).toBe(true);
  });

  it('申子辰三合', () => {
    const r = getZodiacConflict('子', '申');
    expect(r.some(x => x.includes('三合'))).toBe(true);
  });

  it('无冲无合（子巳）', () => {
    const r = getZodiacConflict('子', '巳');
    expect(r).toEqual([]);
  });
});

describe('新流派注册', () => {
  it('ALL_METHODS 增至 15（B654 鸣吠法接入，葬事专用面）', () => {
    expect(ALL_METHODS).toHaveLength(16); // B905 合法扩容：董公法（第 16 法，逐月逐日）
    expect(ALL_METHODS.map((m) => m.id)).toContain('mingfei');
  });

  it('含黄道/建除/生肖', () => {
    const ids = ALL_METHODS.map(m => m.id);
    expect(ids).toContain('huangdao');
    expect(ids).toContain('jianchu');
    expect(ids).toContain('zodiac');
  });

  it('三个新流派均可正常评分', () => {
    const ctx = {
      ownerBazi: { year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } },
      sitting: '子' as any, facing: '午' as any, eventType: '开业' as any,
      yearRange: [2026, 2026] as [number, number], monthRange: [1, 12] as [number, number],
    };
    for (const id of ['huangdao', 'jianchu', 'zodiac']) {
      const m = ALL_METHODS.find(x => x.id === id)!;
      const cand = m.score(ctx, 2026, 6, 15);
      expect(cand.date).toBe('2026-06-15');
      expect(cand.score).toBeGreaterThanOrEqual(0);
      expect(cand.score).toBeLessThanOrEqual(100);
    }
  });
});

describe('jianchuMethod/zodiacMethod 评分', () => {
  it('评分在 0-100 区间', () => {
    const ctx = {
      ownerBazi: { year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' }, day: { stem: '甲', branch: '子' }, hour: { stem: '甲', branch: '子' } },
      sitting: '子' as any, facing: '午' as any, eventType: '嫁娶' as any,
      yearRange: [2026, 2026] as [number, number], monthRange: [1, 12] as [number, number],
    };
    for (const m of [jianchuMethod, zodiacMethod]) {
      const cand = m.score(ctx, 2026, 8, 20);
      expect(cand.score).toBeGreaterThanOrEqual(0);
      expect(cand.score).toBeLessThanOrEqual(100);
    }
  });
});

describe('天德/月德修正版（V2，节气月建约定）', () => {
  it('天德：1月丑月（腊月）庚日 true，非庚日 false', () => {
    expect(isTianDeV2('庚', '午', 1)).toBe(true);
    expect(isTianDeV2('甲', '午', 1)).toBe(false);
  });

  it('天德：2月寅月（正月）丁日 true', () => {
    expect(isTianDeV2('丁', '午', 2)).toBe(true);
    expect(isTianDeV2('甲', '午', 2)).toBe(false);
  });

  it('天德：3月卯月（二月）坤 → 未/申日', () => {
    expect(isTianDeV2('甲', '未', 3)).toBe(true);
    expect(isTianDeV2('甲', '申', 3)).toBe(true);
    expect(isTianDeV2('甲', '子', 3)).toBe(false);
  });

  it('月德：2月寅月丙日 true，1月丑月庚日 true', () => {
    expect(isYueDeV2('丙', '子', 2)).toBe(true);
    expect(isYueDeV2('甲', '子', 2)).toBe(false);
    expect(isYueDeV2('庚', '子', 1)).toBe(true);
  });
});

describe('择日日干支基准锚点（正确性回归）', () => {
  it('2024-01-01 = 甲子日（getGanzhiDayIndex）', () => {
    const seq = getGanzhiDayIndex(2024, 1, 1, 12);
    const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    expect(stems[seq % 10] + branches[seq % 12]).toBe('甲子');
  });

  it('2024-02-10 = 甲辰日（getGanzhiDayIndex）', () => {
    const seq = getGanzhiDayIndex(2024, 2, 10, 12);
    const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
    const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    expect(stems[seq % 10] + branches[seq % 12]).toBe('甲辰');
  });

  it('2024-01-01（甲子日，丑月）建除 → 闭（黑）', () => {
    const seq = getGanzhiDayIndexWrapper(2024, 1, 1);
    const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const jc = getJianChuGod(1, branches[seq % 12]);
    expect(jc.name).toBe('闭');
    expect(jc.grade).toBe('黑');
  });

  it('2024-01-01（丑月）黄道值神 → 天刑（黑道）', () => {
    const seq = getGanzhiDayIndexWrapper(2024, 1, 1);
    const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const god = getDayHuangDao(1, branches[seq % 12]);
    expect(god.name).toBe('天刑');
    expect(god.isYellow).toBe(false);
  });
});

/** 锚点测试辅助 */
function getGanzhiDayIndexWrapper(year: number, month: number, day: number): number {
  return getGanzhiDayIndex(year, month, day, 12);
}
