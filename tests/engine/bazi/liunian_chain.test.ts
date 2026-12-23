/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 流年神煞计算链路接入测试（审计 MUST FIX 4）
 *
 * 覆盖：
 * - SHENSHA_CATEGORY_BY_NAME / SHENSHA_MEANING_BY_NAME：301 库名称分类映射（流年详批标注兜底）
 * - pickShenshaNames：名称去重 / 领域优先 / 截断
 * - analyzeDayunLiunianInteraction：shenshaActive 输出 301 库流年维度神煞
 * - generateAnnualReadings：AnnualReading.shenshaActive + reading 神煞段（301 库分类标注）
 */

import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../../src/engine/bazi/bazi_engine';
import { calculateBaziScoring } from '../../../src/engine/bazi/bazi_scoring';
import {
  SHENSHA_LIB,
  SHENSHA_NAMES,
  SHENSHA_CATEGORY_BY_NAME,
  SHENSHA_MEANING_BY_NAME,
} from '../../../src/engine/bazi/shensha_lib';
import { pickShenshaNames, type ShenshaResult } from '../../../src/engine/bazi/shensha_calc';
import { analyzeDayunLiunianInteraction, SHENSHA_DOMAIN } from '../../../src/engine/bazi/geju_dayun_interaction';
import { generateAnnualReadings } from '../../../src/engine/bazi/bazi_annual_reading';
import {
  buildYearCompositeCached,
  clearCompositeCache,
} from '../../../src/engine/bazi/bazi_year_composite';

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

// 命例 1990-06-15 12:00 男（庚午年），与 batch1_rapid_fixes 共用构造
const chart = calculateBazi('1990-06-15 12:00:00', BEIJING_LNG, BEIJING_LAT, TZ, '男', false);
const scoring = calculateBaziScoring(chart);
const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;

/** 构造一条神煞结果（pickShenshaNames 单元测试用） */
function hit(
  name: string,
  dim: ShenshaResult['dim'] = 'liunian',
  category: ShenshaResult['category'] = 'ji',
): ShenshaResult {
  return { id: 't001', name, category, scope: 'all', dim, trigger: [dim], score: 0 };
}

// ═══════════════════════════════ 301 库名称分类映射 ═══════════════════════════════

describe('301 库名称分类映射（SHENSHA_CATEGORY_BY_NAME / SHENSHA_MEANING_BY_NAME）', () => {
  it('全量交叉验证：每个名称的分类与含义与 SHENSHA_LIB 定义一致', () => {
    for (const d of SHENSHA_LIB) {
      expect(SHENSHA_CATEGORY_BY_NAME[d.name], d.name).toBe(d.category);
      expect(SHENSHA_MEANING_BY_NAME[d.name], d.name).toBe(d.meaning);
    }
  });

  it('关键名称分类抽查：文曲吉 / 桃花中性 / 太岁凶 / 红鸾星动婚恋', () => {
    expect(SHENSHA_CATEGORY_BY_NAME['文曲']).toBe('ji');
    expect(SHENSHA_CATEGORY_BY_NAME['桃花']).toBe('neutral');
    expect(SHENSHA_CATEGORY_BY_NAME['太岁']).toBe('xiong');
    expect(SHENSHA_CATEGORY_BY_NAME['冲太岁']).toBe('xiong');
    expect(SHENSHA_CATEGORY_BY_NAME['红鸾星动']).toBe('marriage');
    expect(SHENSHA_CATEGORY_BY_NAME['天喜临门']).toBe('marriage');
  });

  it('含义兜底：301 库全部名称均有释义文本', () => {
    for (const d of SHENSHA_LIB) {
      expect(SHENSHA_MEANING_BY_NAME[d.name].length, d.name).toBeGreaterThan(0);
    }
  });
});

// ═══════════════════════════════ pickShenshaNames ═══════════════════════════════

describe('pickShenshaNames 去重/领域优先/截断', () => {
  it('同名多维度结果去重为单一名称（保留首次出现顺序）', () => {
    const r = pickShenshaNames([hit('桃花', 'natal'), hit('桃花', 'liunian'), hit('红鸾星动', 'liunian')]);
    expect(r).toEqual(['桃花', '红鸾星动']);
  });

  it('domainOf 命中项优先于未映射项', () => {
    const r = pickShenshaNames(
      [hit('华盖', 'liunian'), hit('桃花', 'liunian')],
      (n) => ({ 桃花: '婚恋' })[n], // 仅桃花有领域映射
    );
    expect(r[0]).toBe('桃花'); // 婚恋域优先排前
    expect(r[1]).toBe('华盖');
  });

  it('max 截断：超过上限丢弃尾部', () => {
    const r = pickShenshaNames(
      ['太岁', '丧门', '吊客', '病符', '小耗'].map((n) => hit(n, 'liunian')),
      undefined,
      3,
    );
    expect(r).toEqual(['太岁', '丧门', '吊客']);
  });

  it('空输入返回空数组', () => {
    expect(pickShenshaNames([])).toEqual([]);
  });
});

// ═══════════════════════════════ analyzeDayunLiunianInteraction ═══════════════════════════════

describe('analyzeDayunLiunianInteraction 流年神煞激活（301 库）', () => {
  it('shenshaActive 结构合法：名称去重、≤10、全部为 301 库名称', () => {
    const r = analyzeDayunLiunianInteraction(chart, scoring, birthYear + 30)!;
    expect(r).not.toBeNull();
    const names = r.shenshaActive;
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBeLessThanOrEqual(10);
    for (const n of names) expect(SHENSHA_NAMES.has(n), n).toBe(true);
  });

  it('流年酉（庚午年生红鸾落酉，2005 乙酉年）→ 红鸾星动激活、事件含婚恋、关系链含神煞步', () => {
    // 红鸾算法：DIZHI[(15 - yearZhiIdx) % 12]，午(6) → 酉(9)；流年 index = 庚午 + 15 → 乙酉（2005 年）
    const r = analyzeDayunLiunianInteraction(chart, scoring, birthYear + 15)!;
    expect(r).not.toBeNull();
    expect(r.liunianGanZhi[1]).toBe('酉');
    expect(r.shenshaActive).toContain('红鸾星动');
    expect(r.eventTypes).toContain('婚恋');
    expect(r.relChain.some((s) => s.includes('流年神煞激活'))).toBe(true);
  });

  it('太岁恒激活 → SHENSHA_DOMAIN 映射到变动域（事件推断依据）', () => {
    const r = analyzeDayunLiunianInteraction(chart, scoring, birthYear + 30)!;
    expect(r.shenshaActive).toContain('太岁');
    // eventTypes 为权重 top-3 截断（不稳定），此处验证映射本身 + 激活事实
    expect(SHENSHA_DOMAIN['太岁']).toBe('变动');
  });
});

// ═══════════════════════════════ generateAnnualReadings ═══════════════════════════════

describe('generateAnnualReadings 流年神煞段（301 库分类标注）', () => {
  it('无 scoring：每年 shenshaActive 非空（流年太岁恒命中）且 reading 含神煞段', () => {
    const results = generateAnnualReadings(chart);
    expect(results.length).toBeGreaterThan(0);
    for (const seg of results) {
      for (const ar of seg.annualReadings) {
        expect(Array.isArray(ar.shenshaActive), `${ar.year}年 shenshaActive 应为数组`).toBe(true);
        expect(ar.shenshaActive!.length).toBeGreaterThan(0);
        expect(ar.reading).toContain('流年神煞：');
      }
    }
  });

  it('神煞标注携带吉凶分类：太岁（凶）', () => {
    const results = generateAnnualReadings(chart);
    const first = results[0].annualReadings[0];
    expect(first.reading).toContain('太岁（凶）');
  });

  it('红鸾星动年份：reading 标注（婚恋）', () => {
    const results = generateAnnualReadings(chart);
    const ar = results
      .flatMap((s) => s.annualReadings)
      .find((a) => a.shenshaActive!.includes('红鸾星动'));
    expect(ar, '应有红鸾星动年份（庚午年生红鸾落酉）').toBeDefined();
    expect(ar!.reading).toContain('红鸾星动（婚恋）');
  });

  it('有 scoring：shenshaActive 与三层合成 liunianGejuLayer 一致（composite 优先复用）', () => {
    clearCompositeCache();
    const results = generateAnnualReadings(chart, scoring);
    // B305：首段可为「起运前」（无大运，composite 为 null 走独立神煞路径）；
    // 本测验证 composite 复用，故取大运段内年份
    const dayunSeg = results.find((s) => s.dayunGanzhi !== '起运前')!;
    const ar = dayunSeg.annualReadings[0];
    const composite = buildYearCompositeCached(chart, scoring, ar.year);
    expect(composite).not.toBeNull();
    expect(ar.shenshaActive).toEqual(composite!.liunianGejuLayer.shenshaActive);
  });
});
