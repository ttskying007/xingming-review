/**
 * B1556 永久锁：GEN_CHOUYAO 抽爻换象 48 条真幽灵 rule 撤除（删 rule 保留条文）。
 *
 * 幽灵判定（B1555 双源核对）：chouyao_{0,1}_{1-6} 全部 token 在 src/engine/ 与
 * src/components/ 中零产出（仅 rule 定义自身引用）——抽爻换象算法未实装，
 * rule 永不触发、形同虚设。撤除 = 删 rule 保留条文（C 档撤除纪律）。
 * 台账：docs/问题发现台账.md 一百一十一（GEN 大源评估三态）/一百一十二（本波）。
 * 待二期：抽爻换象变卦算法实装后按 B1385 模式重接。
 */
import { describe, it, expect } from 'vitest';
import { genChouYaoPassages } from '../../src/engine/fengshui/passages/generated/genChouYao';

describe('B1556 幽灵撤除波十（GEN_CHOUYAO 48 条 rule 撤除）', () => {
  it('撤除条目：48 条条文全保留、rule 已全删', () => {
    expect(genChouYaoPassages.length).toBe(48);
    for (const p of genChouYaoPassages) {
      expect(p.id).toMatch(/^GEN_CHOUYAO_\d{3}$/);
      expect(p.rule).toBeUndefined();
      expect(p.text.length).toBeGreaterThan(6);
      expect(p.sourceVerification).toBe('verified_original');
    }
  });

  it('幽灵 token 不回流：chouyao_ 前缀不得出现在条文文件', () => {
    const t = JSON.stringify(genChouYaoPassages);
    expect(t.includes('chouyao_')).toBe(false);
    expect(t.includes('feature_match')).toBe(false);
  });

  it('天玉经出处诚实标注维持', () => {
    for (const p of genChouYaoPassages) {
      expect(p.source).toBe('天玉经');
      expect(p.chapter).toBe('抽爻换象');
    }
  });
});
