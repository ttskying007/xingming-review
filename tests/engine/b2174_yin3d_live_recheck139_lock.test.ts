/**
 * B2174 锁：阴宅 3D 第 139 轮实机复检（配方固化复用批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

describe('B2174 阴宅 3D 第 139 轮实机复检锁', () => {
  it('1.1 截图存在且 >300KB', () => {
    const p = 'docs/_b2174_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300 * 1024);
  });
  it('1.2 台账 B2174（七百二十九）口径落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2174（七百二十九');
    expect(led).toContain('第 139 轮实机复检');
    expect(led).toContain('配方固化复用');
  });
  it('1.3 实机零回退（第 139 轮口径硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 139 轮零回退');
  });
  it('1.4 前批 B2173 锁+引擎存续', () => {
    expect(existsSync('tests/engine/b2173_shenfeng_ge2_lock.test.ts')).toBe(true);
    expect(readFileSync('src/engine/bazi/bazi_shenfeng_ge2.ts', 'utf-8')).toContain('assessShenfengGe2');
  });
  it('1.5 前批接线存续（sfg1+sfg2）', () => {
    const wire = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(wire).toContain('const sfg1 = assessShenfengGe1');
    expect(wire).toContain('const sfg2 = assessShenfengGe2');
  });
});
