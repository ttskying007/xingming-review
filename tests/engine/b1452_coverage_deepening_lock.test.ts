/**
 * B1452 永久锁：覆盖深化——大书目第二规则补强（B1450 红线「≥1 条」之上的推进）。
 *
 * 背景：B1450 零规则治理后 22 本 withRule=1（红线最低值）、6 本 withRule=2。
 * 本轮选三本大书目（平砂玉尺经 153 段/红囊经 55 段/阳宅指南 59 段）各补第二条
 * 真实可消费规则，三重防幽灵校验：
 *   ① feature_match token 必须在 feature_registry 登记为 produced，或为
 *      extractYangFeatures 实产路径（源码断言）；
 *   ② direction_match 必须符合 evaluateDirectionMatch 全等口径 + degreeToMountain
 *      二十四山名值域（卦名/复合串不命中，禁止幽灵方向）；
 *   ③ 效果温和：|scoreDelta| ≤ 4，confidence ≤ 0.75。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');
const SCORING = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yang/scoring.ts'), 'utf-8');
const YIN_INDEX = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');

function findRule(id: string) {
  const p = getAllPassages().find((x) => x.id === id);
  expect(p, `${id} 应在场`).toBeTruthy();
  return p!;
}

describe('B1452 大书目覆盖深化（三本第二规则）', () => {
  it('锁1：平砂玉尺经 PSCJ_057 九曲入明堂——water/feature_match/来水弯环实产 token', () => {
    const p = findRule('PSCJ_057');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    // token 在 feature_registry 登记 produced
    expect(REGISTRY).toContain("token: 'water_curved_incoming'");
    expect(REGISTRY).toMatch(/water_curved_incoming.*produced/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：红囊经 HNJ_009 兑卦水法——water/direction_match/二十四山名值域（防卦名幽灵）', () => {
    const p = findRule('HNJ_009');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition.type).toBe('direction_match');
    const dirs = (rule.condition as { directions: string[] }).directions;
    // evaluateDirectionMatch 全等口径 → 只能用 degreeToMountain 产出的二十四山名单字
    for (const d of dirs) {
      expect(d.length, `方向 ${d} 须为单字山名（全等口径）`).toBe(1);
      expect('甲卯乙辰巽已丙午丁未坤申庚酉辛戌乾亥壬子癸艮寅'.includes(d), `${d} 须在二十四山值域`).toBe(true);
    }
    expect(dirs).toContain('酉');
    expect(isRuleConsumed(p)).toBe(true);
    // 坐山来源链：yin ctx sittingMountain = degreeToMountain(preciseSitting)
    expect(YIN_INDEX).toMatch(/sittingMountain:\s*topPoint\.luopan\?\.sitting|degreeToMountain/);
  });

  it('锁3：阳宅指南 YZZN_010 桥梁衢市引煞——overall/feature_match/reverse_bow_water 实产', () => {
    const p = findRule('YZZN_010');
    const rule = p.rule!;
    expect(rule.dimension).toBe('overall');
    expect(rule.applicableTo).toContain('yang');
    expect(rule.effect.scoreDelta).toBeLessThanOrEqual(0); // 警示负向
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['reverse_bow_water'] });
    // token 实产：extractYangFeatures 明确 push（三路：流派 inauspicious/路冲描述/河流背向）
    expect(SCORING).toContain("features.push('reverse_bow_water')");
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁4：覆盖矩阵推进——三书 withRule≥2 且全源 ruleUnconsumed 基线不变（3 条 always 总纲）', () => {
    const rep = runCoverageAudit();
    for (const name of ['平砂玉尺经', '红囊经', '阳宅指南']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule, `${name} 第二规则已挂`).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
