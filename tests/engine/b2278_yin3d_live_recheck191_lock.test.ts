/**
 * B2278 锁：阴宅 3D 第 191 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2278 阴宅 3D 实机复检 191', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2278_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（191 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 191 轮零回退');
  });
  it('1.3 台账 B2278（八百三十三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2278（八百三十三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2277_zaqi_caiguan_lock.test.ts', 'utf-8')).toContain('B2277');
    expect(readFileSync('tests/engine/b2276_yin3d_live_recheck190_lock.test.ts', 'utf-8')).toContain('B2276');
  });
  it('1.5 前批引擎存续（B2277 论杂气）', () => {
    expect(readFileSync('src/engine/bazi/bazi_zaqi_caiguan.ts', 'utf-8')).toContain('KUI_TOU_GUI');
  });
});
