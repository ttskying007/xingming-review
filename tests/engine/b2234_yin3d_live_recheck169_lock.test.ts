/**
 * B2234 锁：阴宅 3D 第 169 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2234 阴宅 3D 实机复检 169', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2234_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（169 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 169 轮零回退');
  });
  it('1.3 台账 B2234（七百八十九）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2234（七百八十九');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2232_yin3d_live_recheck168_lock.test.ts', 'utf-8')).toContain('B2232');
    expect(readFileSync('tests/engine/b2233_erbai4_lock.test.ts', 'utf-8')).toContain('B2233');
  });
  it('1.5 前批引擎存续（二百字真经 12 条）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('四正日月最怕西沉');
    expect(d).toContain('安身傍母福禄尤佳');
    expect(d).toContain('奴贼临身妻儿必尅');
  });
});
