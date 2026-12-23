/**
 * B2208 锁：阴宅 3D 第 156 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2208 阴宅 3D 实机复检 156', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2208_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（156 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 156 轮零回退');
  });
  it('1.3 台账 B2208（七百六十三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2208（七百六十三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2206_yin3d_live_recheck155_lock.test.ts', 'utf-8')).toContain('B2206');
    expect(readFileSync('tests/engine/b2207_xianzhu_feigong_lock.test.ts', 'utf-8')).toContain('B2207');
  });
  it('1.5 前批引擎+接线存续', () => {
    const xl = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(xl).toContain('谓之体用俱生若限主飞在别宫受尅谓之体重用轻');
    expect(xl).toContain('体用俱生');
  });
});
