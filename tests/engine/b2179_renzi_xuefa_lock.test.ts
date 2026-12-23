/**
 * B2179 锁：《地理人子须知》穴法域条文补充 12 条（B 方向数据完整性）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renziXuzhiSuppB2179 } from '../../src/engine/fengshui/passages/renzi_xuzhi_supp_b2179.ts';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index.ts';

describe('B2179 人子须知穴法补充锁', () => {
  it('1.1 12 条且 ID 连续', () => {
    expect(renziXuzhiSuppB2179).toHaveLength(12);
    renziXuzhiSuppB2179.forEach((p, i) => {
      expect(p.id).toBe(`RZXZ_B2179_${String(i + 1).padStart(3, '0')}`);
      expect(p.text.length).toBeGreaterThan(8);
      expect(p.sourceVerification).toBe('verified_original');
    });
  });
  it('1.2 关键异体字照录（眞/寔）', () => {
    const all = renziXuzhiSuppB2179.map((p) => p.text).join('');
    expect(all).toContain('眞气融聚');
    expect(all).toContain('寔则不过阴阳两字');
    expect(all).toContain('寔古今之正传');
  });
  it('1.3 四象/穴忌/就生弃死核心断语在库', () => {
    const all = renziXuzhiSuppB2179.map((p) => p.text).join('');
    expect(all).toContain('窝、钳、乳、突');
    expect(all).toContain('罡斗杀');
    expect(all).toContain('就生弃死');
  });
  it('1.4 allFengshuiPassages allFengshuiPassages 已接线（42 条人子须知系）', () => {
    const rz = allFengshuiPassages.filter((p) => p.id.startsWith('RZXZ'));
    expect(rz.length).toBeGreaterThanOrEqual(42);
    expect(allFengshuiPassages.some((p) => p.id === 'RZXZ_B2179_001')).toBe(true);
  });
  it('1.5 index.ts 分组导出接线', () => {
    const idx = readFileSync('src/engine/fengshui/passages/index.ts', 'utf-8');
    expect(idx).toContain("from './renzi_xuzhi_supp_b2179'");
    expect(idx).toContain("'地理人子须知·穴法补'");
  });
  it('1.6 台账 B2179（七百三十四）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2179（七百三十四');
  });
});
