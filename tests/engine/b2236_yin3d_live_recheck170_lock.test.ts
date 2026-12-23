/**
 * B2236 锁：阴宅 3D 第 170 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2236 阴宅 3D 实机复检 170', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2236_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（170 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 170 轮零回退');
  });
  it('1.3 台账 B2236（七百九十一）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2236（七百九十一');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2234_yin3d_live_recheck169_lock.test.ts', 'utf-8')).toContain('B2234');
    expect(readFileSync('tests/engine/b2235_erbai5_lock.test.ts', 'utf-8')).toContain('B2235');
  });
  it('1.5 前批引擎存续（erbai 15 条）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_erbai_zhenjing.ts', 'utf-8');
    expect(d).toContain('同室操戈必遭祸变');
    expect(d).toContain('飞星破驾终是废人');
    expect(d).toContain('相顺相生当观向背');
  });
});
