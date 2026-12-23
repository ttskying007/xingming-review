/**
 * B1558 永久锁：八宅明镜大源（400 条 / 380 rule）幽灵评估收官——unconsumed=0 红线。
 *
 * 评估结论（B1555 起 GEN 大源三态评估的最后一环）：
 * - GEN_BED 64 / GEN_EIGHT64 64 / GEN_MINGDIR 96 / GEN_MINGZHAI 64 / GEN_STOVE 64：
 *   均 B1385-B1400 波接通（命卦/床/灶/门向 token 家族），isRuleConsumed 全真。
 * - GEN_BAZHAIMETHOD 11 + BMJ 5：游年翻卦/八宅方法族，全部有产出链。
 * - 撤除裁定：无需撤除（无幽灵）；但接通规则须守住「consumed」语义——任何后续
 *   波若改动 yang 链 token 产出（residential_layout_engine/shop_layout_engine/scoring），
 *   必须同步演化本锁与 b1370-b1402 接线锁族。
 * 台账：docs/问题发现台账.md 一百一十四。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { runCoverageAudit, isRuleConsumed } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1558 八宅明镜大源幽灵评估收官', () => {
  it('规模红线：400 条 / 380 rule 不缩水', () => {
    const z = getAllPassages().filter((p) => p.source === '八宅明镜');
    expect(z.length).toBe(400);
    expect(z.filter((p) => p.rule).length).toBe(380);
  });

  it('幽灵红线：unconsumed=0（全部 rule 有真实产出链）', () => {
    const z = getAllPassages().filter((p) => p.source === '八宅明镜' && p.rule);
    const bad = z.filter((p) => !isRuleConsumed(p));
    expect(bad.map((p) => p.id)).toEqual([]);
  });

  it('coverage 口径一致：bySources 八宅明镜 withRule=380 / ruleUnconsumed=0', () => {
    const s = runCoverageAudit().bySources.find((x) => x.source === '八宅明镜');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBe(380);
    expect(s!.ruleUnconsumed).toBe(0);
  });

  it('六大家族规模锁定（BED/EIGHT64/MINGDIR/MINGZHAI/STOVE 各 64/64/96/64/64）', () => {
    const cnt = (pre: string) =>
      getAllPassages().filter((p) => p.id.startsWith(pre) && p.rule).length;
    expect(cnt('GEN_BED_')).toBe(64);
    expect(cnt('GEN_EIGHT64_')).toBe(64);
    expect(cnt('GEN_MINGDIR_')).toBe(96);
    expect(cnt('GEN_MINGZHAI_')).toBe(64);
    expect(cnt('GEN_STOVE_')).toBe(64);
  });
});
