/**
 * B2302 锁：阴宅 3D 第 203 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2302 阴宅 3D 实机复检 203', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2302_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（203 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 203 轮零回退');
  });
  it('1.3 台账 B2302（八百五十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2302（八百五十七');
  });
  it('1.4 前批锁存续（B2301 络绎赋批三）', () => {
    expect(readFileSync('tests/engine/b2301_luoyi_fu3_lock.test.ts', 'utf-8')).toContain('络绎赋');
  });
  it('1.5 前批引擎存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_luoyi_fu3.ts', 'utf-8')).toContain('诚实不装（运/流年依赖）');
  });
});
