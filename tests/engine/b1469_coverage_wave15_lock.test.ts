/**
 * B1469 永久锁：覆盖深化第十五波——红囊经破局冲水（负向）+ 阳宅通道幽灵拒绝。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

// yang 通道实产/可达 token（xingjia_environs + extractYangFeatures，B1457/B1468 取证）
const YANG_REACHABLE_WATER = new Set([
  'reverse_bow_water', 'sharp_corner_sha', 'road_rush', 'sha_road_rush',
  'sky_cutting_sha', 'enclosed_feeling', 'house_back_mountain', 'sha_back_empty',
  'tiger_sand_raised', 'tiger_aggressive', 'tiger_longer_dragon',
]);

describe('B1469 覆盖深化第十五波（红囊经）', () => {
  it('锁1：HNJ_010 巽巳水冲破——water/water_straight_incoming 负向', () => {
    const p = getAllPassages().find((x) => x.id === 'HNJ_010');
    expect(p, 'HNJ_010 应在场').toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_straight_incoming'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_straight_incoming'/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：water+yang 意图域口径锁（B1470 统一口径）', () => {
    // B1470 裁定：water+yang 挂载为「意图域」标注（全库 552 条同口径），token 暂不可达时 yang 场景不触发、无副作用；
    // 未来 yang 通道扩展 water 实产后自动生效。禁止局部收窄（B1469 曾收窄 3 条，本锁固化全库一致口径）。
    for (const id of ['ZS_010', 'DLWJ_018', 'DLWJ_019']) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeTruthy();
      expect(p!.rule!.applicableTo, `${id} 含 yang 意图域`).toContain('yang');
    }
  });

  it('锁3：覆盖矩阵推进——红囊经 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '红囊经');
    expect(s, '红囊经 在台账').toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(3);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
