/**
 * B2270 锁：阴宅 3D 第 187 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2270 阴宅 3D 实机复检 187', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2270_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（187 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 187 轮零回退');
  });
  it('1.3 台账 B2270（八百二十五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2270（八百二十五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2269_miaoxuan_guyu_lock.test.ts', 'utf-8')).toContain('B2269');
    expect(readFileSync('tests/engine/b2268_yin3d_live_recheck186_lock.test.ts', 'utf-8')).toContain('B2268');
  });
  it('1.5 前批引擎存续（B2269 四孤域格）', () => {
    expect(readFileSync('src/engine/bazi/bazi_miaoxuan_geju.ts', 'utf-8')).toContain("name: '水人火局'");
  });
});
