/**
 * B1948 锁：阴宅 3D 第 28 轮实机复检（B1936 配方第 7 次复用 + B1948 方法学修正）
 * 关键教训：选墓后必须显式点击「寻龙」按钮触发分析链——仅 onTombSelect 不点寻龙会停留在 2D 积木图（legend 6/14、sliders 15）；点寻龙+切 🌐3D 后 legend 14/14、sliders 22 恢复。
 * 实机证据：docs/_b1948_yin_live.png（768KB，主 canvas 1232x744 + 2×340x130 迷你图例）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';

const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

describe('B1948 阴宅 3D 第 28 轮实机复检锁', () => {
  it('1.1 截图在盘且非空（>400KB 主景+迷你图例）', () => {
    expect(existsSync('docs/_b1948_yin_live.png')).toBe(true);
    expect(statSync('docs/_b1948_yin_live.png').size).toBeGreaterThan(400000);
  });

  it('1.2 十四词面 14/14 与滑条 22 口径在台账固化', () => {
    expect(ledger).toContain('B1948（五百零三');
    expect(ledger).toContain('legend14=14/14');
    expect(ledger).toContain('sliders=22');
  });

  it('1.3 方法学修正（选墓后必点寻龙）在台账登记', () => {
    expect(ledger).toContain('选墓后未点寻龙');
    expect(ledger).toContain('2D 积木图');
  });

  it('1.4 五要素逐项对照在台账（向量/水系/夸张/风向/动画）', () => {
    expect(ledger).toContain('五要素逐项对照');
    expect(ledger).toContain('连续第七轮零回退');
  });

  it('1.5 既有实机锁基线存续（B1942 第 27 轮）', () => {
    expect(existsSync('tests/engine/b1942_yin3d_live_recheck27_lock.test.ts')).toBe(true);
  });
});
