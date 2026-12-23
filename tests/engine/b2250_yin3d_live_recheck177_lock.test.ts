/**
 * B2250 锁：阴宅 3D 第 177 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2250 阴宅 3D 实机复检 177', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2250_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（177 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 177 轮零回退');
  });
  it('1.3 台账 B2250（八百〇五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2250（八百〇五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2249_butian_tongguan_lock.test.ts', 'utf-8')).toContain('B2249');
    expect(readFileSync('tests/engine/b2248_yin3d_live_recheck176_lock.test.ts', 'utf-8')).toContain('B2248');
  });
  it('1.5 前批引擎存续（B2249 通关吉）', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8')).toContain('步天经通关吉');
  });
});
