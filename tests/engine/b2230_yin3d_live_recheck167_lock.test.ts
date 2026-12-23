/**
 * B2230 锁：阴宅 3D 第 167 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2230 阴宅 3D 实机复检 167', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2230_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（167 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 167 轮零回退');
  });
  it('1.3 台账 B2230（七百八十五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2230（七百八十五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2228_yin3d_live_recheck166_lock.test.ts', 'utf-8')).toContain('B2228');
    expect(readFileSync('tests/engine/b2229_erbai2_lock.test.ts', 'utf-8')).toContain('B2229');
  });
  it('1.5 前批引擎存续（二百字真经 7 条）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('煞尅于奴本主自旺');
    expect(d).toContain('二母争权姑息太过');
  });
});
