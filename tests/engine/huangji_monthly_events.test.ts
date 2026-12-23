import { describe, it, expect } from 'vitest';
import { calculateMultiYearMonthly } from '../../src/engine/huangji/huangji_monthly';
import { buildHuangjiYearlySupport, huangjiCalendarToEventWindows, huangjiMultiYearToEventWindows, huangjiResultToEventWindows, huangjiYearlyScoresToEventWindows } from '../../src/engine/huangji/huangji_monthly_events';
import type { HuangjiResult } from '../../src/engine/huangji/huangji_engine';
import type { YearlyHexagramCalendar } from '../../src/engine/huangji/huangji_monthly';

const BIRTH = { year: 1982, month: 7, day: 15, hour: 20 };

/** 合成 6 值月卦（每卦管两月，节气对固定），interpretation 均含财旺关键词以命中事件域 */
function fakeSixMonthly(): HuangjiResult['sixMonthlyCalendar'] {
  const pairs = [
    { start: '冬至', end: '立春' },
    { start: '立春', end: '清明' },
    { start: '清明', end: '芒种' },
    { start: '芒种', end: '立秋' },
    { start: '立秋', end: '寒露' },
    { start: '寒露', end: '大雪' },
  ];
  const names = ['乾', '兑', '离', '震', '巽', '坎'];
  return {
    year: 2024,
    months: pairs.map((p, i) => ({
      monthPair: `${p.start}-${p.end}`,
      startSolarTerm: p.start,
      endSolarTerm: p.end,
      hexagram: names[i],
      hexagramNumber: i + 1,
      changingYao: i + 1,
      score: 60 + i,
      interpretation: `财运亨通，财源广进（${p.start}至${p.end}）`,
    })),
  } as NonNullable<HuangjiResult['sixMonthlyCalendar']>;
}

/** 合成 12 月历（单年，仅 monthlyCalendar） */
function fakeMonthlyCalendar(): YearlyHexagramCalendar {
  return {
    year: 2024,
    yearHexagram: '乾',
    months: Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      monthName: `${i + 1}月`,
      hexagram: '乾',
      hexagramNumber: 1,
      changingYao: 1,
      score: 50,
      interpretation: `财运亨通，财源广进（${i + 1}月）`,
      domains: { career: '', wealth: '财源广进', marriage: '', health: '' },
      tiyongRelation: '比和',
      tiyongScore: 60,
      hexagramData: {} as never,
    })),
    overallTrend: 'stable',
    bestMonths: [],
    worstMonths: [],
    averageScore: 50,
    trendAnalysis: '平',
  };
}

describe('皇极值月卦事件引擎', () => {
  const cals = calculateMultiYearMonthly(2024, 2025, BIRTH);
  const windows = huangjiMultiYearToEventWindows(cals);

  it('多年月卦历产出月级事件窗，结构合法', () => {
    expect(cals.length).toBe(2);
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) {
      expect([2024, 2025]).toContain(w.year);
      expect(w.month).toBeGreaterThanOrEqual(1);
      expect(w.month).toBeLessThanOrEqual(12);
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(0.95);
      expect(w.sourceSystems).toContain('huangji');
      // 证据含值月卦名
      expect(w.evidence[0]).toContain('值月卦');
    }
  });

  it('凶向事件在低卦气月概率不高于高卦气月的吉向解释（方向一致性）', () => {
    for (const w of windows) {
      const isNegative = ['WEALTH_LOSS', 'CAREER_BLOCK', 'MARRIAGE_CONFLICT', 'HEALTH_EVENT', 'LEGAL_CONFLICT'].includes(w.eventType);
      const m = /卦气 (\d+)/.exec(w.condition)?.[1];
      if (!m) continue;
      const qi = Number(m);
      if (isNegative && qi >= 80) {
        // 高卦气下凶向概率应被压低（不超过基础权重上限）
        expect(w.probability).toBeLessThanOrEqual(0.48);
      }
      if (!isNegative && qi >= 90) {
        // 高卦气下吉向事件概率应≥基础权重
        expect(w.probability).toBeGreaterThanOrEqual(0.26);
      }
    }
  });

  it('单年接口与批量接口一致', () => {
    const single = huangjiCalendarToEventWindows(cals[0]);
    const batchFirst = huangjiMultiYearToEventWindows(cals).filter(w => w.year === cals[0].year);
    expect(single.map(w => [w.eventType, w.month])).toEqual(batchFirst.map(w => [w.eventType, w.month]));
  });

  it('确定性：同输入两次一致', () => {
    const again = huangjiMultiYearToEventWindows(calculateMultiYearMonthly(2024, 2025, BIRTH));
    // 全字段比对（含概率/条件/证据链），确保确定性不局限关键字段
    expect(windows).toEqual(again);
  });

  it('result 直通（6 值月卦）：每卦两月，(12,1)(2,3)(4,5)(6,7)(8,9)(10,11) 覆盖全年 12 月各一次', () => {
    const fake = { sixMonthlyCalendar: fakeSixMonthly(), birthYear: 1982 } as unknown as HuangjiResult;
    const w = huangjiResultToEventWindows(fake);
    // 每卦 interpretation 含财旺 → 每卦至少 1 窗口
    expect(w.length).toBeGreaterThanOrEqual(6);
    const months = w.map(x => x.month).sort((a, b) => a - b);
    // 12 个月各出现一次（无重复无缺口）
    expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    // 每窗口概率在界内
    for (const x of w) {
      expect(x.probability).toBeGreaterThan(0);
      expect(x.probability).toBeLessThanOrEqual(0.95);
      expect(x.sourceSystems).toContain('huangji');
    }
  });

  it('result 直通（仅 12 月历）：走 huangjiCalendarToEventWindows 回退分支，产出月级窗口', () => {
    const fake = { monthlyCalendar: fakeMonthlyCalendar(), birthYear: 1982 } as unknown as HuangjiResult;
    const w = huangjiResultToEventWindows(fake);
    expect(w.length).toBeGreaterThan(0);
    for (const x of w) {
      expect(x.year).toBe(2024);
      expect(x.month).toBeGreaterThanOrEqual(1);
      expect(x.month).toBeLessThanOrEqual(12);
      expect(x.sourceSystems).toContain('huangji');
    }
  });

  it('B163：学业/宅产/名誉域族补全 + 年层域族优先（原 8 域缺漏收口）', () => {
    // 1) 支撑索引三新族
    const sup = buildHuangjiYearlySupport([
      { year: 2024, domain: '学业' }, { year: 2025, domain: '宅产' }, { year: 2026, domain: '名誉' },
    ]);
    expect([...sup.get(2024)!]).toEqual(['EXAM_CERTIFICATION']);
    expect([...sup.get(2025)!]).toEqual(['PROPERTY_EVENT']);
    expect([...sup.get(2026)!]).toEqual(['REPUTATION_EVENT']);
    // 2) 月层行为：学业月窗（考运亨通）被 学业 支撑保留、被 财运 支撑剪除
    const calExam: YearlyHexagramCalendar = {
      ...fakeMonthlyCalendar(),
      months: fakeMonthlyCalendar().months.map(m => ({ ...m, interpretation: '学有所成，考运亨通', domains: { career: '', wealth: '', marriage: '', health: '' } })),
    };
    const kept = huangjiCalendarToEventWindows(calExam, 1982, buildHuangjiYearlySupport([{ year: 2024, domain: '学业' }]));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.every(w => w.eventType === 'EXAM_CERTIFICATION')).toBe(true);
    const pruned = huangjiCalendarToEventWindows(calExam, 1982, buildHuangjiYearlySupport([{ year: 2024, domain: '财运' }]));
    expect(pruned).toEqual([]);
    // 3) 年层：名誉域高分年 → REPUTATION_EVENT 域族映射（原版 family undefined 回退关键词，三域年窗永不产出）
    const ys = [{ year: 2024, gua: '乾', energy: 80, bianYao: 1, finalScore: 66, domain: '名誉', phrase: '名扬四海' }];
    const yw = huangjiYearlyScoresToEventWindows(ys as never, 1982);
    expect(yw.map(w => w.eventType)).toContain('REPUTATION_EVENT');
    expect(yw[0].condition).toContain('域族映射');
  });

  it('多层同向口径：yearlyScores 流年域支撑过滤——有支撑域保留、无支撑域剪除、未知域年不剪枝', () => {
    const cal = fakeMonthlyCalendar();
    // 支撑索引：2024 年支持「财运」域族（WEALTH_GAIN/WEALTH_LOSS）
    const support = buildHuangjiYearlySupport([{ year: 2024, domain: '财运' }]);
    const filtered = huangjiCalendarToEventWindows(cal, 1982, support);
    expect(filtered.length).toBeGreaterThan(0);
    // fakeMonthlyCalendar 文本仅命中财运域 → 全部保留
    for (const w of filtered) {
      expect(['WEALTH_GAIN', 'WEALTH_LOSS']).toContain(w.eventType);
    }
    // 流年层为「健康」域 → 财运月窗全剪除（同年同域无支撑不产出）
    const supportHealth = buildHuangjiYearlySupport([{ year: 2024, domain: '健康' }]);
    expect(huangjiCalendarToEventWindows(cal, 1982, supportHealth)).toEqual([]);
    // 「综合」域（B163 严口径 2026-09-03）：年层有记录但无族映射 → 空支撑集 → 全剪
    // （年层无方向证据，月窗放行即假阳性——台账「最坏形同虚设」收口）
    const supportZonghe = buildHuangjiYearlySupport([{ year: 2024, domain: '综合' }]);
    expect(huangjiCalendarToEventWindows(cal, 1982, supportZonghe)).toEqual([]);
    // 年层无该年记录（值年卦域数据缺失）→ 不剪枝，维持全量（数据缺失保护，向后兼容）
    const legacy = huangjiCalendarToEventWindows(cal, 1982);
    const supportOtherYear = buildHuangjiYearlySupport([{ year: 2025, domain: '健康' }]);
    expect(huangjiCalendarToEventWindows(cal, 1982, supportOtherYear)).toEqual(legacy);
    // result 直通入口：yearlyScores 随 result 传入自动生效
    const result = { monthlyCalendar: cal, birthYear: 1982, yearlyScores: [{ year: 2024, domain: '健康' }] } as never;
    expect(huangjiResultToEventWindows(result)).toEqual([]);
  });
});