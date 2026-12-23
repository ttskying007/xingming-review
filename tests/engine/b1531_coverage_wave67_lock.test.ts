/**
 * B1531 永久锁：覆盖第六十七波——雪心赋主篇 XXF 幽灵 rule 撤除 5 条 + 改挂 2 条。
 *
 * 撤除（5 条）：XXF_003 lush_vegetation、XXF_005 dragon_converging、XXF_012 off_center_xue、
 *              XXF_051 near_temple、XXF_052 lush_vegetation——registry/引擎均不可达，条文保留。
 * 改挂（2 条）：XXF_006 sand_embracing→enclosed_feeling（produced L92，本文件未占用，Δ6→+2/0.7）；
 *              XXF_042 river_back_bow→reverse_bow_water（produced L71，-5→-2/0.7）。
 * 总条文数 8046 不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1531 覆盖第六十七波（雪心赋 XXF 撤除与改挂）', () => {
  it('改挂与撤除断言精确匹配', () => {
    const all = getAllPassages();
    const a6 = all.find((x) => x.id === 'XXF_006')!;
    expect(a6.rule!.condition.features).toEqual(['enclosed_feeling']);
    expect(a6.rule!.effect.scoreDelta).toBe(2);
    expect(a6.rule!.effect.confidence).toBe(0.7);
    const a42 = all.find((x) => x.id === 'XXF_042')!;
    expect(a42.rule!.condition.features).toEqual(['reverse_bow_water']);
    expect(a42.rule!.effect.scoreDelta).toBe(-2);
    expect(a42.rule!.effect.confidence).toBe(0.7);
    for (const id of ['XXF_003', 'XXF_005', 'XXF_012', 'XXF_051', 'XXF_052']) {
      const p = all.find((x) => x.id === id)!;
      expect(p).toBeDefined();
      expect(p.rule).toBeUndefined();
      expect(p.text.length).toBeGreaterThan(6);
    }
  });

  it('雪心赋内本波幽灵 token 不回潮', () => {
    const gone = ['lush_vegetation', 'dragon_converging', 'off_center_xue', 'near_temple',
      'sand_embracing', 'river_back_bow'];
    for (const p of getAllPassages()) {
      if (p.id !== 'XXF_' + p.id.slice(4) || !p.id.startsWith('XXF_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      const feats = p.rule.condition.features as string[];
      for (const g of gone) expect(feats).not.toContain(g);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });

  it('源文件行级锁：撤除条目 rule 行确已删除', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/passages/xuexin_fu.ts'), 'utf8');
    for (const t of ["features: ['lush_vegetation']", "features: ['dragon_converging']",
      "features: ['off_center_xue']", "features: ['near_temple']"]) {
      expect(src.includes(t)).toBe(false);
    }
    expect(src.includes("features: ['reverse_bow_water']")).toBe(true);
  });
});
