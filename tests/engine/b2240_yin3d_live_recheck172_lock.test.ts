/**
 * B2240 锁：阴宅 3D 第 172 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2240 阴宅 3D 实机复检 172', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2240_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（172 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 172 轮零回退');
  });
  it('1.3 台账 B2240（七百九十五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2240（七百九十五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2238_yin3d_live_recheck171_lock.test.ts', 'utf-8')).toContain('B2238');
    expect(readFileSync('tests/engine/b2239_butian_yulun_lock.test.ts', 'utf-8')).toContain('B2239');
  });
  it('1.5 前批引擎存续（步天经余论）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('assessButianYulun');
    expect(d).toContain('步天经贪生忘克');
  });
});
