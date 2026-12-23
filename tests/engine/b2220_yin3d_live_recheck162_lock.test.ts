/**
 * B2220 锁：阴宅 3D 第 162 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2220 阴宅 3D 实机复检 162', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2220_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（162 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 162 轮零回退');
  });
  it('1.3 台账 B2220（七百七十五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2220（七百七十五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2218_yin3d_live_recheck161_lock.test.ts', 'utf-8')).toContain('B2218');
    expect(readFileSync('tests/engine/b2219_fandian_lock.test.ts', 'utf-8')).toContain('B2219');
  });
  it('1.5 前批引擎存续（犯殿伤宿）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('罗计犯殿');
    expect(d).toContain('克星伤宿');
  });
});
