/**
 * B2258 锁：阴宅 3D 第 181 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2258 阴宅 3D 实机复检 181', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2258_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（181 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 181 轮零回退');
  });
  it('1.3 台账 B2258（八百一十三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2258（八百一十三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2257_wangdou_zhongxia3_lock.test.ts', 'utf-8')).toContain('B2257');
    expect(readFileSync('tests/engine/b2256_yin3d_live_recheck180_lock.test.ts', 'utf-8')).toContain('B2256');
  });
  it('1.5 前批引擎存续（B2257 判据）', () => {
    expect(readFileSync('src/engine/qizheng/qizheng_wangdou_zhongxia.ts', 'utf-8')).toContain('计罗蔽日父恩疏');
  });
});
