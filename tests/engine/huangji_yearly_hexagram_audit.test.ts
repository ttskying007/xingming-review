/**
 * 皇极值年卦体系考证测试（A2-1/A4-1 闭环）
 *
 * 背景：huangji_engine 值年卦原存在双体系不一致 TODO——
 *   ① FANGYUAN_60 方圆图查表法（当前主源）
 *   ② deriveYearHexagramByOriginalMethod 元会运世逐级变爻推演（已弃用，仅作参考）
 *
 * 考证结论（2026-08）：
 *   查表法即邵雍先天方圆图 60 值年卦表（1984 甲子年鼎卦起、60 年一循环、去乾坤坎离四正卦），
 *   与《皇极经世》通行值年卦表一致（2024 丰、2025 革、2026 同人 等业界权威年卦均吻合）；
 *   原法依赖项目内自定义元会运世定位链且与 huangji_cycles.ts 推导存在函数级差异，未考证，仅作参考。
 *   故确定：查表法为唯一主源，原法保留为参考字段，不作评分源。
 * 本测试固化该考证：表值权威性 / 周期正确性 / 引擎输出一致性 / 与原法差异客观存在。
 */

import { describe, it, expect } from 'vitest';

/** 权威年卦对照表（《皇极经世》通行值年卦，含近十年已知年卦） */
const AUTHORITATIVE_YEARLY: [number, string][] = [
  [1984, '鼎'], [1985, '恒'], [1986, '巽'], [1987, '井'], [1988, '蛊'], [1989, '升'],
  [1990, '讼'], [1991, '困'], [1992, '未济'], [1993, '解'], [1994, '涣'], [1995, '蒙'],
  [1996, '师'], [1997, '遁'], [1998, '咸'], [1999, '旅'], [2000, '小过'], [2001, '渐'],
  [2002, '蹇'], [2003, '艮'], [2004, '谦'], [2005, '否'], [2006, '萃'], [2007, '晋'],
  [2008, '豫'], [2009, '观'], [2010, '比'], [2011, '剥'], [2012, '复'], [2013, '颐'],
  [2014, '屯'], [2015, '益'], [2016, '震'], [2017, '噬嗑'], [2018, '随'], [2019, '无妄'],
  [2020, '明夷'], [2021, '贲'], [2022, '既济'], [2023, '家人'], [2024, '丰'], [2025, '革'],
  [2026, '同人'], [2027, '临'], [2028, '损'], [2029, '节'], [2030, '中孚'], [2031, '归妹'],
  [2032, '睽'], [2033, '兑'], [2034, '履'], [2035, '泰'], [2036, '大畜'], [2037, '需'],
  [2038, '小畜'], [2039, '大壮'], [2040, '大有'], [2041, '夬'], [2042, '姤'], [2043, '大过'],
];

const FOUR_ZHENG = new Set(['乾', '坤', '坎', '离']);

describe('皇极值年卦体系考证（A2-1/A4-1）', () => {
  it('FANGYUAN_60 表长 60 且无重复', async () => {
    const { FANGYUAN_60 } = await import('../../src/engine/huangji/huangji_engine');
    expect(FANGYUAN_60.length).toBe(60);
    expect(new Set(FANGYUAN_60).size).toBe(60);
  });

  it('FANGYUAN_60 不含乾坤坎离四正卦（四正卦不主年）', async () => {
    const { FANGYUAN_60 } = await import('../../src/engine/huangji/huangji_engine');
    for (const g of FANGYUAN_60) {
      expect(FOUR_ZHENG.has(g)).toBe(false);
    }
  });

  it('查表法与《皇极经世》权威值年卦表逐项一致（1984-2043）', async () => {
    const { FANGYUAN_60 } = await import('../../src/engine/huangji/huangji_engine');
    for (const [year, gua] of AUTHORITATIVE_YEARLY) {
      const idx = ((year - 1984) % 60 + 60) % 60;
      expect(FANGYUAN_60[idx], `${year}年应为${gua}`).toBe(gua);
    }
  });

  it('60 年周期正确：2044 年回到鼎卦（1984+60）', async () => {
    const { FANGYUAN_60 } = await import('../../src/engine/huangji/huangji_engine');
    const idx = ((2044 - 1984) % 60 + 60) % 60;
    expect(FANGYUAN_60[idx]).toBe('鼎');
  });

  it('引擎输出与查表法一致：calculateHuangji 值年卦 = FANGYUAN_60 表值', async () => {
    const { calculateHuangji, FANGYUAN_60 } = await import('../../src/engine/huangji/huangji_engine');
    const result = calculateHuangji({ year: 1990, month: 6, day: 15, hour: 12 }, 2025);
    const idx = ((2025 - 1984) % 60 + 60) % 60;
    expect(result.annualGua).toBe(FANGYUAN_60[idx]);
    expect(result.annualGua).toBe('革'); // 2025 乙巳年卦革（权威对照）
    // 逐年循环同样走查表法
    const ys2024 = result.yearlyScores.find(y => y.year === 2024);
    expect(ys2024?.gua).toBe('丰'); // 2024 甲辰年卦丰（权威对照）
  });

  it('原法推导链字段存在且与查表法并非恒等（差异客观存在，原法仅参考）', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');
    const result = calculateHuangji({ year: 1990, month: 6, day: 15, hour: 12 }, 2025);
    expect(result.yearDerivation).toBeDefined();
    expect(result.yearDerivation!.method).toBe('original');
    expect(typeof result.yearDerivation!.nianGua).toBe('string');
    // 文档性断言：两种推导在 2025 年的结果不同，证明双体系差异真实存在（主源取查表法）
    expect(result.yearDerivation!.nianGua).not.toBe(result.annualGua);
  });
});
