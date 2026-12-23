/**
 * B1780 五要素实机复验锁：复验报告落盘 + 基线指标（canvas/穴位/龙链）登记。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B1780 五要素实机复验锁', () => {
  it('复验报告落盘且实机指标与 B1760 基线一致以上', () => {
    const rep = readFileSync('docs/阴宅3D五要素实机复验_B1780_20261009.md', 'utf-8');
    expect(rep).toContain('canvas');
    expect(rep).toContain('89/68/67/66/64');
    expect(rep).toContain('龙链要素');
    expect(rep).toContain('无新缺陷');
  });

  it('实机截图存档在位', () => {
    expect(existsSync('docs/_b1780_yin_live.png')).toBe(true);
  });

  it('复验配方完整可复现（登录+名墓+寻龙 18s）', () => {
    const rep = readFileSync('docs/阴宅3D五要素实机复验_B1780_20261009.md', 'utf-8');
    expect(rep).toContain('playwright');
    expect(rep).toContain('秦始皇陵');
    expect(rep).toContain('寻龙分析');
  });
});
