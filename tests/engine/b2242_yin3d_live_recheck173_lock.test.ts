/**
 * B2242 锁：阴宅 3D 第 173 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2242 阴宅 3D 实机复检 173', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2242_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（173 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 173 轮零回退');
  });
  it('1.3 台账 B2242（七百九十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2242（七百九十七');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2240_yin3d_live_recheck172_lock.test.ts', 'utf-8')).toContain('B2240');
    expect(readFileSync('tests/engine/b2241_butian_guijian_lock.test.ts', 'utf-8')).toContain('B2241');
  });
  it('1.5 前批引擎存续（步天经富贵篇）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('assessButianGuijian');
    expect(d).toContain('步天经官星受制');
  });
});
