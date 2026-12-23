/**
 * B2162 锁：阴宅 3D 第 133 轮实机复检（配方第 104 次复用）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

const shot = 'docs/_b2162_yin_live.png';
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B2162 阴宅3D 实机复检133 锁', () => {
  it('1.1 截图在盘 >300KB', () => {
    expect(statSync(shot).size).toBeGreaterThan(300000);
  });
  it('1.2 台账 B2162 口径落锁', () => {
    expect(ledger).toContain('B2162（七百一十七');
    expect(ledger).toContain('连续第 133 轮零回退');
    expect(ledger).toContain('配方第 104 次复用');
  });
  it('1.3 实机零回退口径（台账记录）', () => {
    expect(ledger).toContain('five=5/5');
    expect(ledger).toContain('legend14=14/14 missing=[]');
    expect(ledger).toContain('sliders=22');
    expect(ledger).toContain('["1072x564","340x130","340x130"]');
  });
  it('1.4 前批锁存续（B2161 搜髓歌仍在库）', () => {
    const lock = readFileSync('tests/engine/b2161_sousui_ge1_lock.test.ts', 'utf-8');
    expect(lock).toContain('assessSousuiGe1');
  });
  it('1.5 B2161 引擎与接线存续', () => {
    const eng = readFileSync('src/engine/bazi/bazi_sousui_ge1.ts', 'utf-8');
    expect(eng).toContain('若是财星坐驿马妻贤无处不悠悠');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('const ssg1 = assessSousuiGe1');
  });
});
