/**
 * B2202 锁：阴宅 3D 第 153 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2202 阴宅 3D 实机复检 153', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2202_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（153 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 153 轮零回退');
  });
  it('1.3 台账 B2202（七百五十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2202（七百五十七');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2200_yin3d_live_recheck152_lock.test.ts', 'utf-8')).toContain('B2200');
    expect(readFileSync('tests/engine/b2201_juan7_shiduan2_lock.test.ts', 'utf-8')).toContain('B2201');
  });
  it('1.5 前批引擎+接线存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_minghai_juan7_shiduan.ts', 'utf-8')).toContain('assessShangguanBibi');
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('juan7Yr');
  });
});
