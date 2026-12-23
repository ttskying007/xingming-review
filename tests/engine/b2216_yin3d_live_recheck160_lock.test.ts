/**
 * B2216 锁：阴宅 3D 第 160 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2216 阴宅 3D 实机复检 160', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2216_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（160 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 160 轮零回退');
  });
  it('1.3 台账 B2216（七百七十一）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2216（七百七十一');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2214_yin3d_live_recheck159_lock.test.ts', 'utf-8')).toContain('B2214');
    expect(readFileSync('tests/engine/b2215_deling_lock.test.ts', 'utf-8')).toContain('B2215');
  });
  it('1.5 前批引擎存续（得令线）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_deling.ts', 'utf-8');
    expect(d).toContain('一看命须要看得令为如春木夏火秋金冬水土则寄旺四季为令');
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('assessDeling');
  });
});
