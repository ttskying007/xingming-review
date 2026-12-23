/**
 * B1525 永久锁：覆盖第六十一波——撼龙经/雪心赋幽灵清理（1 改挂 + 1 混挂收敛）。
 *
 * - XXF_008 过峡束气: waist_narrowing(幽灵) → wasp_waist_pass(registry L266 derived，
 *   底层 gorge_waist/guoxia_tight 有产出)，Δ7→+2/0.7
 * - HLJ_023 巨门辅弼: 混挂收敛 ['giant_gate_peak','auxiliary_support'] → ['giant_gate_peak']
 *   （移除幽灵 auxiliary_support），Δ7→+2/0.7
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1525 覆盖第六十一波（撼龙经/雪心赋幽灵清理）', () => {
  it('XXF_008 改挂 wasp_waist_pass', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_008');
    expect((p!.rule!.condition as { features: string[] }).features).toEqual(['wasp_waist_pass']);
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(p!.rule!.effect.confidence).toBe(0.7);
  });

  it('HLJ_023 混挂收敛为 giant_gate_peak', () => {
    const p = getAllPassages().find((x) => x.id === 'HLJ_023');
    expect((p!.rule!.condition as { features: string[] }).features).toEqual(['giant_gate_peak']);
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(p!.rule!.effect.confidence).toBe(0.7);
  });

  it('旧幽灵 token 不回潮（本波两条）', () => {
    expect(read('src/engine/fengshui/passages/xuexin_fu.ts').includes("'waist_narrowing'")).toBe(false);
    expect(read('src/engine/fengshui/passages/hanlongjing.ts').includes("'auxiliary_support'")).toBe(false);
  });
});
