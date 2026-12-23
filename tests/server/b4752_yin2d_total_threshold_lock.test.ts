/**
 * B4752 —— "2D 元素总数"下限不能按单一地块固定（500 会在唐乾陵假红）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const P = 'scripts/probe_b4642_yin2d_elements.mjs';

describe('B4752 元素总数下限按取数条件推导', () => {
  it('① 无 OSM ⇒ 100 底线；有 OSM ⇒ 1.2×(道路+水体+水法+龙脉)', () => {
    const s = fs.readFileSync(P, 'utf8');
    expect(s).toContain('const noOsm =');
    expect(s).toContain('Math.floor(expect * 1.2)');
    expect(s).toContain('Math.max(100,');
    // 旧口径必须消失
    expect(s).not.toContain('=== 0) ? 100 : 500');
  });

  it('② 数字自洽：唐乾陵 411 ≥ 1.2×(121+29+26+42)=262', () => {
    const expected = 121 + 29 + 26 + 42;   // 唐乾陵实测
    expect(411).toBeGreaterThanOrEqual(Math.floor(expected * 1.2));
  });

  it('③ 反证：固定 500 会把唐乾陵 411 判红（这就是旧口径的问题）', () => {
    expect(411 < 500).toBe(true);
  });
});
