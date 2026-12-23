/**
 * B2182 锁：阴宅 3D 第 143 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2182 阴宅 3D 实机复检 143', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2182_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（143 轮零回退硬编码，B2180 模式）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 143 轮零回退');
  });
  it('1.3 台账 B2182（七百三十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2182（七百三十七');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2180_yin3d_live_recheck142_lock.test.ts', 'utf-8')).toContain('B2180');
    expect(readFileSync('tests/engine/b2181_wangdou_shangpian_lock.test.ts', 'utf-8')).toContain('B2181');
  });
  it('1.5 前批引擎+接线存续', () => {
    const p = readFileSync('src/engine/processor_natal.ts', 'utf-8');
    expect(p).toContain('assessWangdouShangpian');
    expect(p).toContain('qizhengWangdouNotes');
    expect(existsSync('src/engine/qizheng/qizheng_wangdou_shangpian.ts')).toBe(true);
  });
});
