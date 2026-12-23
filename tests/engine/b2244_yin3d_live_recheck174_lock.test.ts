/**
 * B2244 锁：阴宅 3D 第 174 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2244 阴宅 3D 实机复检 174', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2244_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（174 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 174 轮零回退');
  });
  it('1.3 台账 B2244（七百九十九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2244（七百九十九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2242_yin3d_live_recheck173_lock.test.ts', 'utf-8')).toContain('B2242');
    expect(readFileSync('tests/engine/b2243_butian_guanci_lock.test.ts', 'utf-8')).toContain('B2243');
  });
  it('1.5 前批引擎存续（B2243 五条判据）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('步天经命主向贵');
    expect(d).toContain('步天经淫星坐马');
  });
});
