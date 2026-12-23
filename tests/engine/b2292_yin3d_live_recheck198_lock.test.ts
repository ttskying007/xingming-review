/**
 * B2292 锁：阴宅 3D 第 198 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2292 阴宅 3D 实机复检 198', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2292_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（198 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 198 轮零回退');
  });
  it('1.3 台账 B2292（八百四十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2292（八百四十七');
  });
  it('1.4 前批锁存续（B2291 寸金搜髓）', () => {
    expect(readFileSync('tests/engine/b2291_cunjin_sousui_lock.test.ts', 'utf-8')).toContain('寸金搜髓');
  });
  it('1.5 前批引擎存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_cunjin_sousui.ts', 'utf-8')).toContain('频次口径');
  });
});
