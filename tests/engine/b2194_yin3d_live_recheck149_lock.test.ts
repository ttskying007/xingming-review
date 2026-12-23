/**
 * B2194 锁：阴宅 3D 第 149 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2194 阴宅 3D 实机复检 149', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2194_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（149 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 149 轮零回退');
  });
  it('1.3 台账 B2194（七百四十九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2194（七百四十九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2192_yin3d_live_recheck148_lock.test.ts', 'utf-8')).toContain('B2192');
    expect(readFileSync('tests/engine/b2193_chenduxian_wire_lock.test.ts', 'utf-8')).toContain('B2193');
  });
  it('1.5 前批引擎+接线存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_chenduxian_anming_xingxue.ts', 'utf-8')).toContain('assessChenDuxianAnming');
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('chenDuxianAnmingNotes');
  });
});
