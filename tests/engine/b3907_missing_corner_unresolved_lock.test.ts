/**
 * B3907 — 缺角分析：角度非法 ⇒ 空串；卦查不到 ⇒ "建议待考"（不套通用化解话术）
 *
 * ①`degreeToDirection(NaN)` 旧写法 `DEGREE_TO_DIRECTION[NaN]` ⇒ `undefined`
 *   ⇒ 文案里出现「缺undefined（…宫）」或在下游被当成某方位继续推理。
 * ②`GUA_REMEDY[m.gua] ?? '宜方正布局补角'` ⇒ 未解析的宫位也拿到一句"补角建议"，
 *   读起来像"针对这个方位的化解法"，实际只是"我们没查到这一宫"。
 * ③`m.family ?? ''` ⇒ 文案出现「类象关联「」」（空引号），看起来像"什么都不关联"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { degreeToDirection, remedyForGua } from '../../src/engine/fengshui/yang/missing_corner.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yang/missing_corner.ts', 'utf8');

describe('B3907 缺角未解析不产出具体建议', () => {
  it('锁1：角度非法 ⇒ 空串（不是 undefined）；合法角度仍正确映射', () => {
    expect(degreeToDirection(Number.NaN)).toBe('');
    expect(degreeToDirection(Number.POSITIVE_INFINITY)).toBe('');
    expect(degreeToDirection(0)).toBe('北');
    expect(degreeToDirection(90)).toBe('东');
    expect(degreeToDirection(-90)).toBe('西');
    expect(degreeToDirection(359)).toBe('北');
  });

  it('锁2：八卦都查到化解建议，未知卦 ⇒ null（不是通用"宜方正布局补角"）', () => {
    for (const g of ['乾', '坎', '艮', '震', '巽', '离', '坤', '兑']) {
      expect(typeof remedyForGua(g)).toBe('string');
    }
    expect(remedyForGua('中宫')).toBeNull();
    expect(remedyForGua('')).toBeNull();
  });

  it('锁3：源码里不再有通用兜底与空引号拼接', () => {
    expect(SRC.includes("GUA_REMEDY[m.gua] ?? '宜方正布局补角'")).toBe(false);
    expect(SRC.includes('m.family ?? ')).toBe(false);
    expect(SRC.includes('p.family ?? ')).toBe(false);
    expect(SRC).toContain('化解建议待考');
  });
});
