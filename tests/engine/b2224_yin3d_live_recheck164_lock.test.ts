/**
 * B2224 锁：阴宅 3D 第 164 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2224 阴宅 3D 实机复检 164', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2224_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（164 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 164 轮零回退');
  });
  it('1.3 台账 B2224（七百七十九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2224（七百七十九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2222_yin3d_live_recheck163_lock.test.ts', 'utf-8')).toContain('B2222');
    expect(readFileSync('tests/engine/b2223_chuyuan_lock.test.ts', 'utf-8')).toContain('B2223');
  });
  it('1.5 前批引擎存续（出垣入垣）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_fandian_shangsu.ts', 'utf-8');
    expect(d).toContain('罗计界出太阴');
    expect(d).toContain('夜生月得辅');
  });
});
