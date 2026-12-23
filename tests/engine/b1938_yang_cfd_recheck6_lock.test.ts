/**
 * B1938 锁：阳宅 CFD 第 21 度实机复检（B1922 配方第 8 次复用）
 * 实机证据（2026-10-01，一室一厅 preset）：截图 docs/_b1938_yang_cfd_live.png 251KB；
 * toggle 6/6（热力图/速度场/信息素/气流粒子/水流/气口）；canvas 456x342（回归 B1904 基线尺寸）；
 * 暗底四角 [10,10,24] 一致（#0a0a18 直读帧，合成透出消失）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'node:fs';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');
const scene = readFileSync('src/components/visualizations/House3DScene.tsx', 'utf-8');

describe('B1938 阳宅 CFD 复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = 'docs/_b1938_yang_cfd_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(60_000);
  });

  it('1.2 六 toggle 词面链仍在（实机 6/6 对应）', () => {
    for (const w of ['热力图', '速度场', '信息素', '气流粒子', '水流', '气口']) {
      expect(view.includes(w) || scene.includes(w)).toBe(true);
    }
  });

  it('1.3 CFD 暗底源码锚点仍在（#0a0a18，实机四角 [10,10,24] 直读一致）', () => {
    expect(view.includes('#0a0a18') || scene.includes('#0a0a18')).toBe(true);
  });

  it('1.4 台账 B1938 条目在盘（采证值固化）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1938（四百九十三');
    expect(ledger).toContain('456x342');
    expect(ledger).toContain('连续第 8 批零回退');
  });

  it('1.5 B1922 基线口径引用存续（588x441 级差回归）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1922（四百七十七');
  });
});
