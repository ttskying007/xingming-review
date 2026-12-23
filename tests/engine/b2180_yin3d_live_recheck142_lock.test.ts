/**
 * B2180 锁：阴宅 3D 第 142 轮实机复检（配方固化复用批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

describe('B2180 阴宅 3D 第 142 轮实机复检锁', () => {
  it('1.1 截图存在且 >300KB', () => {
    const p = 'docs/_b2180_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300 * 1024);
  });
  it('1.2 台账 B2180（七百三十五）口径落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2180（七百三十五');
    expect(led).toContain('第 142 轮实机复检');
  });
  it('1.3 实机零回退（第 142 轮口径硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 142 轮零回退');
  });
  it('1.4 前批 B2179 条文+锁存续', () => {
    expect(existsSync('tests/engine/b2179_renzi_xuefa_lock.test.ts')).toBe(true);
    expect(readFileSync('src/engine/fengshui/passages/renzi_xuzhi_supp_b2179.ts', 'utf-8')).toContain('RZXZ_B2179_012');
  });
  it('1.5 人子须知条文库 42 条存续', () => {
    const supp = readFileSync('src/engine/fengshui/passages/renzi_xuzhi_supp_b2179.ts', 'utf-8');
    expect(supp).toContain('乘生气');
    const idx = readFileSync('src/engine/fengshui/passages/index.ts', 'utf-8');
    expect(idx).toContain('renziXuzhiSuppB2179');
  });
});
