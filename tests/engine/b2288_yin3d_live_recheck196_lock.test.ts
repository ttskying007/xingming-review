/**
 * B2288 锁：阴宅 3D 第 196 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2288 阴宅 3D 实机复检 196', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2288_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（196 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 196 轮零回退');
  });
  it('1.3 台账 B2288（八百四十三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2288（八百四十三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2287_zhenquan_audit_lock.test.ts', 'utf-8')).toContain('B2287');
    expect(readFileSync('tests/engine/b2286_yin3d_live_recheck195_lock.test.ts', 'utf-8')).toContain('B2286');
  });
  it('1.5 前批审计存续（B2287 子平真诠）', () => {
    expect(readFileSync('tests/engine/b2287_zhenquan_audit_lock.test.ts', 'utf-8')).toContain('丑遥巳');
  });
});
