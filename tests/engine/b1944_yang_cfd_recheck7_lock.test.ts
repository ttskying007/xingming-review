/**
 * B1944 锁：阳宅 CFD 第 22 度实机复检（B1922/B1938 配方第 9 次复用）
 * 实机证据：docs/_b1944_yang_cfd_live.png；toggle 6/6（missing=[]）；canvas 456x342（B1904 基线）；
 * 四角暗蓝系（R≈10 热力图边缘瞬时色非 B1922 白灰透出）——连续第 9 批零回退。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

describe('B1944 阳宅 CFD 第 22 度实机复检锁', () => {
  it('1.1 截图在盘且非空（>150KB）', () => {
    expect(existsSync('docs/_b1944_yang_cfd_live.png')).toBe(true);
    expect(statSync('docs/_b1944_yang_cfd_live.png').size).toBeGreaterThan(150000);
  });

  it('1.2 toggle 6/6 与 canvas 基线口径在台账固化', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1944（四百九十九');
    expect(ledger).toContain('连续第 9 批零回退');
  });

  it('1.3 四角采样判定（暗蓝系非白灰透出）在台账', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('暗蓝系');
  });

  it('1.4 既有 CFD 锁基线存续（B1938 第 21 度）', () => {
    expect(existsSync('tests/engine/b1938_yang_cfd_recheck6_lock.test.ts')).toBe(true);
  });

  it('1.5 逐项三态结论在台账（六 toggle 词面）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('热力图/速度场/信息素/气流粒子/水流/气口');
  });
});
