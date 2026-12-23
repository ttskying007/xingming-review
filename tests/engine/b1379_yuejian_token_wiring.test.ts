/**
 * B1379 择日派月建 token 接通锁
 * - genYueJian yuejian_{month}_{fang}（GEN_YUEJIAN 144 条）此前幽灵死规则
 * - yuejian_tokens：勘察月节支（近似表）× 坐山/来水/去水双山地支方
 * - 诚实标注：节气月支用近似日期表（节边界 ±1 天），条文粒度整月可接受
 */
import { describe, it, expect } from 'vitest';
import { produceYuejianTokens, jieqiMonthBranchApprox } from '../../src/engine/fengshui/yin/yuejian_tokens';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';

describe('B1379 月建 token 接通', () => {
  it('节气月支近似表：立春(2/5)→寅2、大雪(12/10)→子0、小寒(1/10)→丑1、2/3(节前)→丑1', () => {
    expect(jieqiMonthBranchApprox(new Date(2026, 1, 5))).toBe(2);   // 立春后寅月
    expect(jieqiMonthBranchApprox(new Date(2026, 1, 3))).toBe(1);   // 立春前丑月
    expect(jieqiMonthBranchApprox(new Date(2026, 11, 10))).toBe(0); // 大雪后子月
    expect(jieqiMonthBranchApprox(new Date(2026, 0, 10))).toBe(1);  // 小寒后丑月
    expect(jieqiMonthBranchApprox(new Date(2026, 5, 10))).toBe(6);  // 芒种后午月
  });

  it('坐山子(壬子双山→子方0)于子月 → yuejian_0_0，条文 GEN_YUEJIAN_001 可触发', () => {
    // 2026-12-15：大雪后 → 子月
    const toks = produceYuejianTokens(new Date(2026, 11, 15), ['子']);
    expect(toks).toEqual(['yuejian_0_0']);
    const ev = executePassageRules({ type: 'yin', terrainFeatures: toks } as any);
    expect(ev.find(e => e.passageId === 'GEN_YUEJIAN_001')).toBeDefined();
  });

  it('来水庚酉双山→酉方9，去水甲卯→卯方3；寅月(2/15)产两 token', () => {
    const toks = produceYuejianTokens(new Date(2026, 1, 15), ['庚', '甲']);
    expect(toks).toEqual(['yuejian_2_9', 'yuejian_2_3']);
  });

  it('非 24 山 direction 不产（防误判）', () => {
    expect(produceYuejianTokens(new Date(2026, 11, 15), ['东北', undefined])).toEqual([]);
  });

  it('去重：多山同方只产一 token', () => {
    const toks = produceYuejianTokens(new Date(2026, 11, 15), ['壬', '子']);
    expect(toks).toEqual(['yuejian_0_0']);
  });

  it('token 直触发 yuejian_6_6 → GEN_YUEJIAN_079（午月午方，073-084 为午月子…亥方）', () => {
    const ev = executePassageRules({ type: 'yin', terrainFeatures: ['yuejian_6_6'] } as any);
    expect(ev.find(e => e.passageId === 'GEN_YUEJIAN_079')).toBeDefined();
  });
});
