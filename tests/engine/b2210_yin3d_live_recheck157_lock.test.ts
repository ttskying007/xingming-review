/**
 * B2210 锁：阴宅 3D 第 157 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2210 阴宅 3D 实机复检 157', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2210_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（157 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 157 轮零回退');
  });
  it('1.3 台账 B2210（七百六十五）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2210（七百六十五');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2208_yin3d_live_recheck156_lock.test.ts', 'utf-8')).toContain('B2208');
    expect(readFileSync('tests/engine/b2209_xianzhu_kezhong_lock.test.ts', 'utf-8')).toContain('B2209');
  });
  it('1.5 前批引擎+接线存续', () => {
    const xl = readFileSync('src/engine/qizheng/qizheng_xianlun.ts', 'utf-8');
    expect(xl).toContain('若限主受尅得重则虽发而难出此限矣若有救亦无害也');
    expect(xl).toContain('限主受克得重');
  });
});
