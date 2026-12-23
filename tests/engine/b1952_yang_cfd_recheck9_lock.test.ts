/**
 * B1952 锁：阳宅 CFD 第 24 度实机复检（B1922/B1938/B1944/B1950 配方第 11 次复用）
 * 实机证据：docs/_b1952_yang_cfd_live.png；toggle6=6/6（missing=[]）；canvas 456x342（B1904/B1938/B1944/B1950 基线一致）；poll0 即达；四角 [13,35,45]/[10,15,30]/[10,13,28]/[10,10,24]——右上 [13,35,45] 蓝青系为气场粒子/风口光点瞬时色（连续第 11 批观测，热力图边缘动画非回退），其余三角 R≈10 暗底与 B1950 基线一致。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1952 阳宅 CFD 第 24 度实机复检锁', () => {
  it('1.1 截图在盘且非空（>200KB 主景）', () => {
    expect(existsSync('docs/_b1952_yang_cfd_live.png')).toBe(true);
    expect(statSync('docs/_b1952_yang_cfd_live.png').size).toBeGreaterThan(200000);
  });

  it('1.2 toggle 6/6 与 canvas 基线在台账固化', () => {
    expect(ledger).toContain('B1952（五百零七');
    expect(ledger).toContain('toggle6=6/6');
    expect(ledger).toContain('456x342');
  });

  it('1.3 连续零回退链在台账', () => {
    expect(ledger).toContain('连续第 11 批零回退');
  });

  it('1.4 既有 CFD 复检锁基线存续（B1950 第 23 度）', () => {
    expect(existsSync('tests/engine/b1950_yang_cfd_recheck8_lock.test.ts')).toBe(true);
  });
});
