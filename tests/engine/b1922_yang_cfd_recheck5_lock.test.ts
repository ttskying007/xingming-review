/**
 * B1922 锁：阳宅 CFD 第 20 度实机复检（B1904 后隔批）
 *
 * 实机证据（2026-10-01，一室一厅 preset）：截图 docs/_b1922_yang_cfd_live.png（275KB）
 * toggle 6/6（热力图/速度场/信息素/气流粒子/水流/气口）；canvas 588x441；
 * 暗底四角一致 [107,111,134]（页面合成层口径，#0a0a18 源码锚点另锁）；
 * lit=3189（step-16 采样，面积 ×1.66 于 B1888 基线 456x342/lit190，同量级）。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, statSync, readFileSync } from 'node:fs';

const view = readFileSync('src/components/panels/yang/QiFieldSimView.tsx', 'utf-8');
const scene = readFileSync('src/components/visualizations/House3DScene.tsx', 'utf-8');

describe('B1922 阳宅 CFD 复检锁', () => {
  it('1.1 实机截图在盘且非空', () => {
    const p = 'docs/_b1922_yang_cfd_live.png';
    expect(existsSync(p)).toBe(true);
    expect(statSync(p).size).toBeGreaterThan(60_000);
  });

  it('1.2 六 toggle 词面链仍在（实机 6/6 对应）', () => {
    for (const w of ['热力图', '速度场', '信息素', '气流粒子', '水流', '气口']) {
      expect(view.includes(w) || scene.includes(w)).toBe(true);
    }
  });

  it('1.3 CFD 暗底源码锚点仍在（#0a0a18）', () => {
    expect(view.includes('#0a0a18') || scene.includes('#0a0a18')).toBe(true);
  });

  it('1.4 台账 B1922 条目在盘（采证值固化）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1922（四百七十七');
    expect(ledger).toContain('canvas **588x441**');
    expect(ledger).toContain('暗底 4 角 [107,111,134]');
  });

  it('1.5 B1904 基线口径引用存续（456x342 级差登记）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1904 基线 456x342');
  });
});
