/**
 * B1483 永久锁：覆盖深化第二十五波——地理辨惑平阳水法两则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1483 覆盖深化第二十五波（地理辨惑）', () => {
  it('锁1：DBH_032 平阳湾曲——water/water_curved_incoming 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DBH_032');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_curved_incoming'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：DBH_033 三叉内水口——water/two_waters_embrace 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DBH_033');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['two_waters_embrace'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'two_waters_embrace'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——地理辨惑 withRule≥5 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '地理辨惑');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(5);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });

  it('锁4：飞星赋/天玉经外传理气语诚实维持', () => {
    // FXF 飞星卦象语、TYWZ 四十八局盘理语无地形 token 可贴——维持现状（B1483 复核）
    const fx = getAllPassages().filter((p) => p.source === '飞星赋' && p.rule);
    expect(fx.length).toBe(3);
  });
});
