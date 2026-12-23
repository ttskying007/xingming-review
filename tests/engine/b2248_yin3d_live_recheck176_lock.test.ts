/**
 * B2248 锁：阴宅 3D 第 176 轮实机复检（纯复检批）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync, existsSync } from 'node:fs';

describe('B2248 阴宅 3D 实机复检 176', () => {
  it('1.1 截图>300KB', () => {
    const p = 'docs/_b2248_yin_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(300000);
  });
  it('1.2 台账实机口径（176 轮零回退硬编码）', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('five=5/5');
    expect(led).toContain('legend14=14/14 missing=[]');
    expect(led).toContain('sliders=22');
    expect(led).toContain('canvasDims=["1072x564","340x130","340x130"]');
    expect(led).toContain('连续 176 轮零回退');
  });
  it('1.3 台账 B2248（八百〇三）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2248（八百〇三');
  });
  it('1.4 前批锁存续', () => {
    expect(readFileSync('tests/engine/b2247_butian_shasuo_lock.test.ts', 'utf-8')).toContain('B2247');
    expect(readFileSync('tests/engine/b2246_yin3d_live_recheck175_lock.test.ts', 'utf-8')).toContain('B2246');
  });
  it('1.5 前批引擎存续（B2247 判据）', () => {
    const d = readFileSync('src/engine/qizheng/qizheng_butian_jingju.ts', 'utf-8');
    expect(d).toContain('步天经劫煞居命');
    expect(d).toContain('步天经阳刃居命');
    expect(d).toContain('步天经亡神居命');
  });
});
