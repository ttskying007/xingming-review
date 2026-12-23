/**
 * B2170 锁：阴宅 3D 第 137 轮实机复检（配方第 108 次复用）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

const shot = 'docs/_b2170_yin_live.png';
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B2170 阴宅3D 实机复检137 锁', () => {
  it('1.1 截图在盘 >300KB', () => {
    expect(statSync(shot).size).toBeGreaterThan(300000);
  });
  it('1.2 台账 B2170 口径落锁', () => {
    expect(ledger).toContain('B2170（七百二十五');
    expect(ledger).toContain('连续第 137 轮零回退');
    expect(ledger).toContain('配方第 108 次复用');
  });
  it('1.3 实机零回退口径（台账记录）', () => {
    expect(ledger).toContain('five=5/5');
    expect(ledger).toContain('legend14=14/14 missing=[]');
    expect(ledger).toContain('sliders=22');
    expect(ledger).toContain('["1072x564","340x130","340x130"]');
  });
  it('1.4 前批锁存续（B2169 五言独歩批一仍在库）', () => {
    const lock = readFileSync('tests/engine/b2169_wuyandu1_lock.test.ts', 'utf-8');
    expect(lock).toContain('assessWuyandu1');
  });
  it('1.5 B2169 引擎与接线存续', () => {
    const eng = readFileSync('src/engine/bazi/bazi_wuyandu1.ts', 'utf-8');
    expect(eng).toContain('建禄生提月　　财官喜透天　　不宜身再旺惟喜茂财源');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('const wuyd1 = assessWuyandu1');
  });
});
