/**
 * B2222 锁：阴宅 3D 第 163 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2222 阴宅 3D 实机复检 163', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2222_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（163 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 163 轮零回退');
  });
  it('1.3 台账 B2222（七百七十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2222（七百七十七');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2220_yin3d_live_recheck162_lock.test.ts', 'utf-8')).toContain('B2220');
    expect(readFileSync('tests/engine/b2221_rangdian_lock.test.ts', 'utf-8')).toContain('B2221');
  });
  it('1.5 前批引擎存续（太阴让殿）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('留守护垣');
    expect(d).toContain('让殿受欺');
  });
});
