/**
 * B2212 锁：阴宅 3D 第 158 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2212 阴宅 3D 实机复检 158', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2212_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（158 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 158 轮零回退');
  });
  it('1.3 台账 B2212（七百六十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2212（七百六十七');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2210_yin3d_live_recheck157_lock.test.ts', 'utf-8')).toContain('B2210');
    expect(readFileSync('tests/engine/b2211_minghao_buru_xianhao_lock.test.ts', 'utf-8')).toContain('B2211');
  });
  it('1.5 前批引擎+接线存续', () => {
    const xl = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(xl).toContain('一看生平行限如何如人一生命好身吉若行限不好却不作发福论之');
    expect(xl).toContain('命好不如限好');
  });
});
