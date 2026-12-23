/** B5574 —— broad_analysis 命卦第二份实现：也必须按立春边界 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { calcMingGua } from '../../src/engine/fengshui/yang/broad_analysis';

describe('B5574 居家命卦立春', () => {
  it('① 1990-01-20 女 → 巽；1990-06-01 女 → 艮', () => {
    expect(calcMingGua(1990, 'female', 1, 20)).toEqual({ gua: '巽', num: 4 });
    expect(calcMingGua(1990, 'female', 6, 1)).toEqual({ gua: '艮', num: 8 });
  });
  it('② 不复写第二套公式（必须走 bazhai 的 calculateMingGua）', () => {
    const src = fs.readFileSync('src/engine/fengshui/yang/broad_analysis.ts', 'utf8');
    expect(src).toContain('calculateMingGua(mingGuaYear(');
    expect(src).not.toContain('(last2 - 4) % 9');
  });
});
