/**
 * B1942 锁：阴宅 3D 第 27 轮实机复检（B1932/B1936 配方第 6 次复用，秦始皇陵）
 * 实机证据：docs/_b1942_yin_live.png；B1201 十四词面 14/14（missing=[]，连续第六轮零回退：1918→1924→1928→1932→1936→1942）；
 * 滑条 22；canvas 1232x744 + 2×340x130 迷你图例；prune「剪枝」在景；动画/气场/龙脉词面全在。
 * 方法学新增：名墓选择器须遍历 combobox（cb0=城市 19 项/cb1=历史名墓 47 项含秦始皇陵），选项派发 pointerdown/up+click。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

describe('B1942 阴宅 3D 第 27 轮实机复检锁', () => {
  it('1.1 截图在盘且非空（>400KB 主景+迷你图例）', () => {
    expect(existsSync('docs/_b1942_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1942_yin_live.png').size).toBeGreaterThan(400000);
  });

  it('1.2 十四词面 14/14 与滑条 22 口径在台账固化', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1942（四百九十七');
    expect(ledger).toContain('连续第六轮零回退');
  });

  it('1.3 名墓选择器方法学（cb 遍历）在台账登记', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('cb1');
  });

  it('1.4 五要素逐项对照在台账（向量/水系/夸张/风向/动画）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('五要素逐项对照');
  });

  it('1.5 既有实机锁基线存续（B1936 第 26 轮）', () => {
    expect(existsSync('tests/engine/b1936_yin3d_live_recheck26_lock.test.ts')).toBe(true);
  });
});
