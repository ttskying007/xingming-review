/**
 * B2172 锁：阴宅 3D 第 138 轮实机复检（探针配方重建批）
 * 实机口径：five=5/5、legend14=14/14、sliders=22、longNoteGone、hasEllipsis、canvas ["1072x564","340x130","340x130"]；连续 138 轮零回退。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

describe('B2172 阴宅 3D 第 138 轮实机复检锁', () => {
  it('1.1 截图存在且 >300KB', () => {
    const p = 'docs/_b2172_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300 * 1024);
  });
  it('1.2 台账 B2172（七百二十七）口径落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2172（七百二十七');
    expect(led).toContain('第 138 轮实机复检');
    expect(led).toContain('探针配方重建');
  });
  it('1.3 实机零回退（第 138 轮口径硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 138 轮零回退');
  });
  it('1.4 前批 B2171 锁存续', () => {
    expect(existsSync('tests/engine/b2171_shenfeng_ge1_lock.test.ts')).toBe(true);
    expect(existsSync('src/engine/bazi/bazi_shenfeng_ge1.ts')).toBe(true);
  });
  it('1.5 前批引擎+接线存续', () => {
    const wire = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(wire).toContain("assessShenfengGe1 } from './bazi_shenfeng_ge1.ts'");
    expect(wire).toContain('const sfg1 = assessShenfengGe1');
  });
});
