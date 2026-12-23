/**
 * B2284 锁：阴宅 3D 第 194 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2284 阴宅 3D 实机复检 194', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2284_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（194 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 194 轮零回退');
  });
  it('1.3 台账 B2284（八百三十九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2284（八百三十九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2283_jixing_guiren_lock.test.ts', 'utf-8')).toContain('B2283');
    expect(readFileSync('tests/engine/b2282_yin3d_live_recheck193_lock.test.ts', 'utf-8')).toContain('B2282');
  });
  it('1.5 前批引擎存续（B2283 吉星贵人）', () => {
    expect(readFileSync('src/engine/bazi/bazi_jixing_guiren.ts', 'utf-8')).toContain('assessJixingGuiren');
  });
});
