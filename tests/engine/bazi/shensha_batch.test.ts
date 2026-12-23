/**
 * shensha_batch 神煞群批引擎测试
 *
 * 覆盖：分组正确性 / 组内 |score| 降序优先级排序 / 净得分判定分级 /
 *       空输入 / calcDynamicShensha 动态维度过滤（排除命盘静态四柱）
 */

import { describe, it, expect } from 'vitest';
import type { BaziChart } from '../../../src/engine/bazi/bazi_engine';
import type { ShenshaResult } from '../../../src/engine/bazi/shensha_calc';
import {
  buildShenshaBatch,
  calcDynamicShensha,
  SHENSHA_GROUP_ORDER,
  SHENSHA_GROUP_LABEL,
} from '../../../src/engine/bazi/shensha_batch';

// ═══════════════════════════════ 工具 ═══════════════════════════════

/** 快速构造神煞命中（category/score 为关键字段） */
function hit(id: string, category: ShenshaResult['category'], score: number): ShenshaResult {
  return {
    id,
    name: `测试${id}`,
    category,
    scope: 'all',
    dim: 'dayun',
    trigger: ['大运'],
    score,
  };
}

/** 最小合法命盘（甲子年/丙寅月/甲午日/甲子时） */
function makeChart(): BaziChart {
  const p = (gan: string, zhi: string, nayin: string) => ({
    gan, zhi, ganzhi: gan + zhi,
    elementGan: gan, elementZhi: zhi, nayin,
  });
  return {
    year: p('甲', '子', '海中金'),
    month: p('丙', '寅', '炉中火'),
    day: p('甲', '午', '沙中金'),
    hour: p('甲', '子', '海中金'),
    luckDirection: '顺',
    luckStartAge: 6,
    majorLucks: [],
  };
}

// ═══════════════════════════════ 分组与排序 ═══════════════════════════════

describe('buildShenshaBatch 分组与排序', () => {
  it('空输入 → total=0、无分组、净得分 0、判定为平', () => {
    const b = buildShenshaBatch([]);
    expect(b.total).toBe(0);
    expect(b.groups).toEqual({});
    expect(b.netScore).toBe(0);
    expect(b.verdict.level).toBe('平');
  });

  it('五类命中各自归组，组名与库标签一致', () => {
    const b = buildShenshaBatch([
      hit('x001', 'xiong', -5),
      hit('j001', 'ji', 5),
      hit('m001', 'marriage', 3),
      hit('c001', 'children', 2),
      hit('n001', 'neutral', 1),
    ]);
    expect(b.total).toBe(5);
    expect(b.groups.ji?.map((s) => s.id)).toEqual(['j001']);
    expect(b.groups.xiong?.map((s) => s.id)).toEqual(['x001']);
    expect(b.groups.marriage?.map((s) => s.id)).toEqual(['m001']);
    expect(b.groups.children?.map((s) => s.id)).toEqual(['c001']);
    expect(b.groups.neutral?.map((s) => s.id)).toEqual(['n001']);
    // 仅命中类别进入 groups，且标签映射完整
    expect(Object.keys(b.groups).length).toBe(5);
    for (const key of Object.keys(b.groups) as (keyof typeof b.groups)[]) {
      expect(SHENSHA_GROUP_LABEL[key]).toBeTruthy();
    }
  });

  it('组内按 |score| 降序（优先级排序），分数高者排前', () => {
    const b = buildShenshaBatch([
      hit('j001', 'ji', 2),
      hit('j002', 'ji', 10),
      hit('j003', 'ji', 5),
      hit('j004', 'ji', -3), // 负分吉神：绝对值 3，应排在 2 之前
    ]);
    expect(b.groups.ji?.map((s) => s.id)).toEqual(['j002', 'j003', 'j004', 'j001']);
  });

  it('分组固定顺序：ji→xiong→marriage→children→neutral', () => {
    expect(SHENSHA_GROUP_ORDER).toEqual(['ji', 'xiong', 'marriage', 'children', 'neutral']);
  });
});

// ═══════════════════════════════ 净得分判定 ═══════════════════════════════

describe('buildShenshaBatch 净得分判定', () => {
  it('纯吉高净分 → 大吉', () => {
    const b = buildShenshaBatch([hit('j001', 'ji', 6), hit('j002', 'ji', 4)]);
    expect(b.jiScore).toBe(10);
    expect(b.xiongScore).toBe(0);
    expect(b.netScore).toBe(10);
    expect(b.verdict.level).toBe('大吉');
  });

  it('吉凶相抵净分低 → 小吉 / 平 / 小凶', () => {
    expect(buildShenshaBatch([hit('j001', 'ji', 5), hit('x001', 'xiong', -4)]).verdict.level).toBe('小吉');
    expect(buildShenshaBatch([hit('j001', 'ji', 3), hit('x001', 'xiong', -3)]).verdict.level).toBe('平');
    expect(buildShenshaBatch([hit('j001', 'ji', 2), hit('x001', 'xiong', -4)]).verdict.level).toBe('小凶');
  });

  it('纯凶高净负分 → 大凶', () => {
    const b = buildShenshaBatch([hit('x001', 'xiong', -5), hit('x002', 'xiong', -8)]);
    expect(b.xiongScore).toBe(13);
    expect(b.netScore).toBe(-13);
    expect(b.verdict.level).toBe('大凶');
  });

  it('吉凶平分秋色 → 凶 / 吉（边界值）', () => {
    expect(buildShenshaBatch([hit('x001', 'xiong', -4)]).verdict.level).toBe('凶');
    expect(buildShenshaBatch([hit('j001', 'ji', 4)]).verdict.level).toBe('吉');
    expect(buildShenshaBatch([hit('x001', 'xiong', -8)]).verdict.level).toBe('大凶');
    expect(buildShenshaBatch([hit('j001', 'ji', 8)]).verdict.level).toBe('大吉');
  });

  it('婚恋/子息/中性不计入净得分，仅参与分组', () => {
    const b = buildShenshaBatch([
      hit('m001', 'marriage', 5),
      hit('c001', 'children', 5),
      hit('n001', 'neutral', 5),
    ]);
    expect(b.netScore).toBe(0);
    expect(b.verdict.level).toBe('平');
    expect(b.total).toBe(3);
  });

  it('判定包含一句话应事描述', () => {
    const b = buildShenshaBatch([hit('j001', 'ji', 6), hit('x001', 'xiong', -2)]);
    expect(b.verdict.desc.length).toBeGreaterThan(4);
  });

  it('判定强化：附知识层（强度/领域/五行六亲/化解/转化）', () => {
    // 太岁 + 羊刃：无文曲/将星/青龙在场，天德在场 → 天德制化羊刃，太岁仅天德部分缓解
    const b = buildShenshaBatch([
      hit('x001', 'xiong', -6),   // 太岁
      hit('x019', 'xiong', -5),   // 羊刃
      hit('j003', 'ji', 4),       // 天德
      hit('j009', 'ji', 2),       // 文曲（不制羊刃）
      hit('j014', 'ji', 1),       // 将星（不制羊刃）
    ]);
    const v = b.verdict;
    // 关键吉凶识别
    expect(v.keyXiong?.map((s) => s.id)).toEqual(['x001', 'x019']);
    expect(v.keyJi?.map((s) => s.id)).toEqual(['j003', 'j009', 'j014']);
    // 知识层附着：羊刃知识含 strength/domains
    const yg = b.groups.xiong?.find((s) => s.id === 'x019');
    expect(yg?.knowledge?.strength).toBe('强');
    expect(yg?.knowledge?.domains?.length).toBeGreaterThan(0);
    // 化解分析：羊刃得天德制化 → 描述含制化吉神名；太岁列在首位，天德可部分缓解
    expect(v.resolveText).toContain('天德');
    expect(v.resolveText).toContain('羊刃');
    // 领域汇总非空
    expect(v.domains?.length).toBeGreaterThan(0);
    // 转化说明：太岁+羊刃同现的转化备注
    expect(v.transformText?.some((t) => t.includes('羊刃'))).toBe(true);
  });

  it('判定强化：空亡在场时补通用转化规则；凶煞制化神未现时明示凶性难制', () => {
    const b = buildShenshaBatch([hit('x033', 'xiong', -3)]);
    const v = b.verdict;
    expect(v.transformText?.some((t) => t.includes('空亡'))).toBe(true);
    expect(v.resolveText).toContain('凶性难制');
  });
});

// ═══════════════════════════════ 动态神煞便捷入口 ═══════════════════════════════

describe('calcDynamicShensha 动态维度过滤', () => {
  it('只返回大运/流年维度命中，排除命盘静态四柱', () => {
    const chart = makeChart();
    const r = calcDynamicShensha(chart, {
      dayun: { gan: '庚', zhi: '子' },
      liunian: { gan: '丙', zhi: '午' },
    });
    expect(r.length).toBeGreaterThan(0);
    for (const s of r) {
      expect(s.dim).not.toBe('natal');
    }
    expect(r.some((s) => s.dim === 'dayun')).toBe(true);
    expect(r.some((s) => s.dim === 'liunian')).toBe(true);
  });

  it('不带动态柱时返回空（无动态命中可算）', () => {
    const r = calcDynamicShensha(makeChart());
    expect(r).toEqual([]);
  });

  it('结果可被 buildShenshaBatch 直接消费', () => {
    const chart = makeChart();
    const r = calcDynamicShensha(chart, { liunian: { gan: '丙', zhi: '午' } });
    const b = buildShenshaBatch(r);
    expect(b.total).toBe(r.length);
    for (const key of SHENSHA_GROUP_ORDER) {
      if (b.groups[key]) expect(b.groups[key]!.length).toBeGreaterThan(0);
    }
  });
});
