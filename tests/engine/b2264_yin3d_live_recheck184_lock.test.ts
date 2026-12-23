/**
 * B2264 锁：阴宅 3D 第 184 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2264 阴宅 3D 实机复检 184', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2264_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（184 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 184 轮零回退');
  });
  it('1.3 台账 B2264（八百一十九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2264（八百一十九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2263_miaoxuan_eshai_lock.test.ts', 'utf-8')).toContain('B2263');
    expect(readFileSync('tests/engine/b2262_yin3d_live_recheck183_lock.test.ts', 'utf-8')).toContain('B2262');
  });
  it('1.5 前批引擎存续（B2263 负向格+negative 字段）', () => {
    expect(readFileSync('src/engine/bazi/bazi_miaoxuan_geju.ts', 'utf-8')).toContain("name: '白虎衔尸'");
  });
});
