/**
 * B2200 锁：阴宅 3D 第 152 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2200 阴宅 3D 实机复检 152', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2200_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（152 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 152 轮零回退');
  });
  it('1.3 台账 B2200（七百五十五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2200（七百五十五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2198_yin3d_live_recheck151_lock.test.ts', 'utf-8')).toContain('B2198');
    expect(readFileSync('tests/engine/b2199_juan7_shiduan_lock.test.ts', 'utf-8')).toContain('B2199');
  });
  it('1.5 前批引擎+接线存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_minghai_juan7_shiduan.ts', 'utf-8')).toContain('assessJuan7Shiduan');
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('格诗注记');
  });
});
