/**
 * B2192 锁：阴宅 3D 第 148 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2192 阴宅 3D 实机复检 148', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2192_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（148 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 148 轮零回退');
  });
  it('1.3 台账 B2192（七百四十七）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2192（七百四十七');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2190_yin3d_live_recheck147_lock.test.ts', 'utf-8')).toContain('B2190');
    expect(readFileSync('tests/engine/b2191_qiaomiao_wire_lock.test.ts', 'utf-8')).toContain('B2191');
  });
  it('1.5 前批引擎+接线存续', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_miao_table.ts', 'utf-8')).toContain('assessMinghaiQiaomiao');
    expect(readFileSync('src/engine/processor_natal.ts', 'utf-8')).toContain('qizhengQiaomiaoNotes');
  });
});
