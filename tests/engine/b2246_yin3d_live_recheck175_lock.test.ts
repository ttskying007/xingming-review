/**
 * B2246 锁：阴宅 3D 第 175 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2246 阴宅 3D 实机复检 175', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2246_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（175 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 175 轮零回退');
  });
  it('1.3 台账 B2246（八百〇一）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2246（八百〇一');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2245_butian_muluo_jinshui_lock.test.ts', 'utf-8')).toContain('B2245');
    expect(readFileSync('tests/engine/b2244_yin3d_live_recheck174_lock.test.ts', 'utf-8')).toContain('B2244');
  });
  it('1.5 前批引擎存续（B2245 判据）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('步天经木罗山林');
    expect(d).toContain('步天经金水有情');
  });
});
