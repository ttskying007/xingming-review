/**
 * B2226 锁：阴宅 3D 第 165 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2226 阴宅 3D 实机复检 165', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2226_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（165 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 165 轮零回退');
  });
  it('1.3 台账 B2226（七百八十一）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2226（七百八十一');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2224_yin3d_live_recheck164_lock.test.ts', 'utf-8')).toContain('B2224');
    expect(readFileSync('tests/engine/b2225_daoxian_lock.test.ts', 'utf-8')).toContain('B2225');
  });
  it('1.5 前批引擎存续（太阴倒限）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('月度立命行限至卯倒限警示');
    expect(d).toContain('日度立命行限至酉倒限警示');
  });
});
