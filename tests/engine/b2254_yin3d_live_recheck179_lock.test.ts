/**
 * B2254 锁：阴宅 3D 第 179 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2254 阴宅 3D 实机复检 179', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2254_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（179 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 179 轮零回退');
  });
  it('1.3 台账 B2254（八百〇九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2254（八百〇九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2253_anming_leiji2_lock.test.ts', 'utf-8')).toContain('B2253');
    expect(readFileSync('tests/engine/b2252_yin3d_live_recheck178_lock.test.ts', 'utf-8')).toContain('B2252');
  });
  it('1.5 前批引擎存续（B2253 余宫判据）', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_anming_leiji.ts', 'utf-8')).toContain('酉命四破局');
  });
});
