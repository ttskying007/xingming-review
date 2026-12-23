/**
 * B1555 永久锁：GEN 动态 token 族接通审计——CHANGSHENG(cs_)/YUEJIAN(yuejian_) 非幽灵实锤。
 *
 * 背景：b1520 快照曾将 cs_/yuejian_ 计入幽灵（运行时场景未覆盖条件性产出）。审计结论：
 * - GEN_CHANGSHENG 96 条：B1385 于 feature_registry.ts 派生别名 income_{j}_{s}→cs_{j}_{s}_in / mouth_{j}_{s}→cs_{j}_{s}_out，接通 ✓
 * - GEN_YUEJIAN 144 条：B1379 于 yin/index.ts 经 produceYuejianTokens 产 yuejian_{月支}_{双山支方}，接通 ✓
 * 本锁端到端验证两族真实触发评分链，并全量校验 token 域与引擎产出域一致。
 * b1520 DYNAMIC_PREFIXES 同步增补 'cs_'/'yuejian_'（快照兼容演化，头注释登记）。
 */
import { describe, it, expect } from 'vitest';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { produceYuejianTokens } from '../../src/engine/fengshui/yin/yuejian_tokens';

describe('B1555 GEN 动态 token 族接通审计', () => {
  it('端到端：yuejian_0_1 + cs_0_0_in 触发 GEN_YUEJIAN_002 与 GEN_CHANGSHENG_001', () => {
    const res = executePassageRules({ terrainFeatures: ['yuejian_0_1', 'cs_0_0_in'], type: 'yin' });
    const ids = res.map((r) => r.passageId);
    expect(ids).toContain('GEN_YUEJIAN_002');
    expect(ids).toContain('GEN_CHANGSHENG_001');
  });

  it('GEN_CHANGSHENG 全 96 条 token 落在引擎派生域 cs_{0-3}_{0-11}_in|out', () => {
    const list = getAllPassages().filter((p) => p.id.startsWith('GEN_CHANGSHENG_') && p.rule?.condition.type === 'feature_match');
    expect(list.length).toBe(96);
    for (const p of list) {
      for (const t of p.rule!.condition.features) {
        expect(t, p.id).toMatch(/^cs_[0-3]_[0-9]+_(in|out)$/);
      }
    }
  });

  it('GEN_YUEJIAN 全 144 条 token 落在 produceYuejianTokens 产出域 yuejian_{0-11}_{0-11}', () => {
    const list = getAllPassages().filter((p) => p.id.startsWith('GEN_YUEJIAN_') && p.rule?.condition.type === 'feature_match');
    expect(list.length).toBe(144);
    for (const p of list) {
      for (const t of p.rule!.condition.features) {
        expect(t, p.id).toMatch(/^yuejian_(0|[1-9]|1[01])_(0|[1-9]|1[01])$/);
      }
    }
  });

  it('produceYuejianTokens 实际产出与规则域同构（子月子方抽样）', () => {
    // 2024-01（子月近似）+ 子山 → yuejian_0_0 域内；这里用固定日验证格式与域
    const toks = produceYuejianTokens(new Date('2024-12-15T12:00:00+08:00'), ['子', '癸', undefined as any]);
    expect(toks.length).toBeGreaterThanOrEqual(1);
    for (const t of toks) expect(t).toMatch(/^yuejian_(0|[1-9]|1[01])_(0|[1-9]|1[01])$/);
  });

  it('GEN 红线维持：CHANGSHENG/YUEJIAN 全部 |Δ|≤4 且 c≤0.75', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('GEN_CHANGSHENG_') && !p.id.startsWith('GEN_YUEJIAN_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      expect(Math.abs(p.rule.effect.scoreDelta), p.id).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence, p.id).toBeLessThanOrEqual(0.75);
    }
  });
});
