import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import {
  buildYearComposite,
  buildYearCompositeCached,
  clearCompositeCache,
  type YearComposite,
} from '../../src/engine/bazi/bazi_year_composite';
import { analyzeGejuDayunImpact, analyzeDayunLiunianInteraction } from '../../src/engine/bazi/geju_dayun_interaction';

// ═══════════════════════════════════════════
// 问题2：流年三层合成引擎（命盘格局 → 大运格局 → 流年格局）
// 四条用例：成格年 / 破格年 / 引动年 / 无涉年
// 命例 1972-08-08 08:00 女（中和格，喜水土木，忌金土）
//   大运分布：丁未0-9引动 / 丙午10-19无涉 / 乙巳20-29引动 /
//             甲辰30-39引动 / 癸卯40-49成格 / 壬寅50-59成格 /
//             辛丑60-69引动 / 庚子70-79破格
// ═══════════════════════════════════════════

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

const chart = calculateBazi('1972-08-08 08:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '女', false);
const scoring = calculateBaziScoring(chart);
const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;
const impacts = analyzeGejuDayunImpact(chart, scoring);

/** 取某 gejuAction 大运的中间年龄所对应公历年 */
function midYearFor(action: string): number {
  const im = impacts.find((i) => i.gejuAction === action);
  expect(im, `命例大运缺少 ${action}`).toBeDefined();
  return birthYear + Math.floor((im!.startAge + im!.endAge) / 2);
}

/** 断言单年三层合成结构完整（四条用例共用） */
function assertCompositeStructure(c: YearComposite, action: string) {
  // 大运格局层：gejuAction 与独立引擎判定一致
  expect(c.dayunGejuLayer.gejuAction).toBe(action);
  expect(c.dayunGejuLayer.gejuActionDesc.length).toBeGreaterThan(0);
  expect(c.dayunGejuLayer.dayunGanZhi.length).toBe(2);
  // 命盘格局层：格局名非空且进入 verdict 文本
  expect(c.mingjuLayer.patternName.length).toBeGreaterThan(0);
  expect(c.verdict).toContain(c.mingjuLayer.patternName);
  // 十神传导链：体 → 用 → 应事 至少三步
  expect(c.shishenConduction.chain.length).toBeGreaterThanOrEqual(3);
  expect(c.shishenConduction.chain[0]).toContain(c.mingjuLayer.patternName);
  // 应事域：非空
  expect(c.yingshiMap.length).toBeGreaterThan(0);
  expect(c.shishenConduction.domain.length).toBeGreaterThan(0);
  // 综合评断 300-500 字规格
  expect(c.verdict.length).toBeGreaterThanOrEqual(200);
  expect(c.verdict.length).toBeLessThanOrEqual(800);
  // 五行矩阵：五行齐全
  expect(Object.keys(c.wuxingMatrix.elements).length).toBe(5);
}

describe('八字流年三层合成（bazi_year_composite）', () => {
  it('成格年：大运携格局核心五行到位，三层联动文本完整', () => {
    const c = buildYearComposite(chart, scoring, midYearFor('成格'))!;
    assertCompositeStructure(c, '成格');
    expect(c.verdict).toContain('成格');
    expect(c.dayunGejuLayer.level).toMatch(/^(吉|凶|平)$/);
  });

  it('破格年：大运为忌神直冲格局核心，文本点明格局受制', () => {
    const c = buildYearComposite(chart, scoring, midYearFor('破格'))!;
    assertCompositeStructure(c, '破格');
    expect(c.verdict).toContain('破格');
  });

  it('引动年：吉凶神逢喜忌被引动，应事域随十神领域变化', () => {
    const c = buildYearComposite(chart, scoring, midYearFor('引动'))!;
    assertCompositeStructure(c, '引动');
    expect(c.verdict).toContain('引动');
  });

  it('无涉年：大运与格局无直接生克交集，格局照常运行', () => {
    const c = buildYearComposite(chart, scoring, midYearFor('无涉'))!;
    assertCompositeStructure(c, '无涉');
    expect(c.verdict).toContain('无涉');
  });

  it('流年干支=公历年干支（回归：2026 应为丙午，修复前 composite 差一年给乙巳）', () => {
    // 立春后出生命例
    const c = buildYearComposite(chart, scoring, 2026)!;
    expect(c.liunianGejuLayer.liunianGanZhi).toBe('丙午');
    // 立春前出生（年柱取上年干支）：流年仍按公历年推进
    const preLichun = calculateBazi('1990-01-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const preScore = calculateBaziScoring(preLichun);
    const c2 = buildYearComposite(preLichun, preScore, 2026)!;
    expect(c2.liunianGejuLayer.liunianGanZhi).toBe('丙午');
    // 立春后出生的 1990-08-20（测试基线命例）
    const post = calculateBazi('1990-08-20 12:00:00', 120.15, 30.28, 'Asia/Shanghai', '女', false);
    const postScore = calculateBaziScoring(post);
    const c3 = buildYearComposite(post, postScore, 2026)!;
    expect(c3.liunianGejuLayer.liunianGanZhi).toBe('丙午');
  });

  it('大运×流年交互链流年干支=公历年干支（立春前后出生一致）', () => {
    const pre = calculateBazi('1990-01-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
    const preScore = calculateBaziScoring(pre);
    const rPre = analyzeDayunLiunianInteraction(pre, preScore, 2026);
    expect(rPre?.liunianGanZhi).toBe('丙午');
    const rPost = analyzeDayunLiunianInteraction(chart, scoring, 2026);
    expect(rPost?.liunianGanZhi).toBe('丙午');
  });

  it('年份越界返回 null（出生前 / 超 120 岁）', () => {
    expect(buildYearComposite(chart, scoring, birthYear - 1)).toBeNull();
    expect(buildYearComposite(chart, scoring, birthYear + 121)).toBeNull();
  });

  it('buildYearCompositeCached 缓存命中：同一年返回同一引用，清缓存后重算', () => {
    clearCompositeCache();
    const y = midYearFor('成格');
    const a = buildYearCompositeCached(chart, scoring, y);
    const b = buildYearCompositeCached(chart, scoring, y);
    expect(a).not.toBeNull();
    expect(b).toBe(a);
    clearCompositeCache();
    const c = buildYearCompositeCached(chart, scoring, y);
    expect(c).not.toBe(a);
  });
});
