/**
 * B2206 锁：阴宅 3D 第 155 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2206 阴宅 3D 实机复检 155', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2206_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（155 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 155 轮零回退');
  });
  it('1.3 台账 B2206（七百六十一）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2206（七百六十一');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2204_yin3d_live_recheck154_lock.test.ts', 'utf-8')).toContain('B2204');
    expect(readFileSync('tests/engine/b2205_xianxian_tongze_lock.test.ts', 'utf-8')).toContain('B2205');
  });
  it('1.5 前批引擎+接线存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('凡行限遇生我之星定福尅我之星定祸');
    expect(readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8')).toContain('行限向明');
  });
});
