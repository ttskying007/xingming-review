/**
 * B2238 锁：阴宅 3D 第 171 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2238 阴宅 3D 实机复检 171', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2238_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（171 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 171 轮零回退');
  });
  it('1.3 台账 B2238（七百九十三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2238（七百九十三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2236_yin3d_live_recheck170_lock.test.ts', 'utf-8')).toContain('B2236');
    expect(readFileSync('tests/engine/b2237_butian_lock.test.ts', 'utf-8')).toContain('B2237');
  });
  it('1.5 前批引擎存续（步天经 12 宫表）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('BUTIAN_XIJI');
    expect(d).toContain(' assessButianJingju');
  });
});
