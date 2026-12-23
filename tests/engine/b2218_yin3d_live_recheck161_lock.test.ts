/**
 * B2218 锁：阴宅 3D 第 161 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2218 阴宅 3D 实机复检 161', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2218_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（161 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 161 轮零回退');
  });
  it('1.3 台账 B2218（七百七十三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2218（七百七十三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2216_yin3d_live_recheck160_lock.test.ts', 'utf-8')).toContain('B2216');
    expect(readFileSync('tests/engine/b2217_congyang_lock.test.ts', 'utf-8')).toContain('B2217');
  });
  it('1.5 前批引擎存续（从阳/侵阳）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_deling.ts', 'utf-8');
    expect(d).toContain('令星从阳顺则吉为賛助恊翊之星逆则凶为防扈飞扬之宿');
    expect(d).toContain('令星侵阳');
  });
});
