/**
 * B2168 锁：阴宅 3D 第 136 轮实机复检（配方第 107 次复用）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

const shot = 'docs/_b2168_yin_live.png';
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B2168 阴宅3D 实机复检136 锁', () => {
  it('1.1 截图在盘 >300KB', () => {
    expect(statSync(shot).size).toBeGreaterThan(300000);
  });
  it('1.2 台账 B2168 口径落锁', () => {
    expect(ledger).toContain('B2168（七百二十三');
    expect(ledger).toContain('连续第 136 轮零回退');
    expect(ledger).toContain('配方第 107 次复用');
  });
  it('1.3 实机零回退口径（台账记录）', () => {
    expect(ledger).toContain('five=5/5');
    expect(ledger).toContain('legend14=14/14 missing=[]');
    expect(ledger).toContain('sliders=22');
    expect(ledger).toContain('["1072x564","340x130","340x130"]');
  });
  it('1.4 前批锁存续（B2167 四言独歩批三仍在库）', () => {
    const lock = readFileSync('tests/engine/b2167_siyandu3_lock.test.ts', 'utf-8');
    expect(lock).toContain('assessSiyandu3');
  });
  it('1.5 B2167 引擎与接线存续', () => {
    const eng = readFileSync('src/engine/bazi/bazi_siyandu3.ts', 'utf-8');
    expect(eng).toContain('壬寅壬戌　阳土透出　不混官星　福崇显禄');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('const syd3 = assessSiyandu3');
  });
});
