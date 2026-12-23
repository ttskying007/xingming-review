/**
 * B4066 — 「范围可能不够」的可行动提示（基于 B4065 实测）
 *
 * 实测（同一批预设坐标，1km → 2km）：唐乾陵 75→81、黄帝陵 76→89、**桥陵 59→81**；
 * 候选加权从 19–44 跃到 57–67。根因是 **1km 窗口量不到"大干龙来龙/大江大河环抱"**（数公里级特征）。
 *
 * 判据：**非平原 + 半径 ≤1.2km + 主穴分 <70** 三者同时满足才提示（平原小局不该被打扰）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4066 范围不足提示', () => {
  it('锁1：三条件齐备（非平原 / ≤1.2km / 分<70）', () => {
    // B4066b：用「实际 DEM 半宽」而非请求半径（后者仅在无 bbox 时才由 server 写入）
    expect(SRC).toContain("const effRk = halfExtentM / 1000;");
    expect(SRC).toContain("terrainType !== 'flat' && effRk > 0 && effRk <= 1.2 && topPoint.score < 70");
  });

  it('锁2：文案给可行动信息（实测数字 + 建议 2km）', () => {
    expect(SRC).toContain('改用 2km 复核后主穴分提高 6–22 分');
    expect(SRC).toContain('建议扩大范围重算后再定穴位');
  });

  it('锁3：半径取自**实际 DEM 半宽**（halfExtentM），与实际覆盖一致', () => {
    expect(SRC).toContain('halfExtentM / 1000');
    expect(SRC).toContain('当前分析范围约 ${effRk.toFixed(1)}km 半宽');
  });

  it('锁4：留痕（B4066 + 实测三例）', () => {
    expect(SRC).toContain('B4066');
    expect(SRC).toContain('唐乾陵');
    expect(SRC).toContain('桥陵');
  });
});
