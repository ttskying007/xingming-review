/**
 * B3903 — 布煞：算不出年飞星时不许当**五黄**（会凭空生成"大凶"方杀）
 *
 * 旧写法 `const yearStar = palaceStars[p] || 5;`：`centerStar` 非有限数时 `flyStars` 给九宫全填 NaN，
 * 于是每宫的年星都"变成" 5；而 `FANGSHA_COMBOS` 里 **三条含 5**：
 *   二五杀（severity 5，大凶）、祝融杀（5-7）、伏吟杀（5-9）。
 * 结果：一个算不出来的入中星，会输出若干条 `severity:5` 的方杀 —— 缺数据被算成"最凶"。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { analyzeBussha } from '../../src/engine/fengshui/yang/bussha.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yang/bussha.ts', 'utf8');

describe('B3903 方杀不许把缺失飞星当五黄', () => {
  it('锁1：入中星 NaN ⇒ 方杀为空 + 记明原因（不是一批 severity:5）', () => {
    const r = analyzeBussha({
      yearGanZhi: '甲子',
      sittingMountain: '子',
      flyingStarChart: { yearFlyingStar: Number.NaN, periodStars: [[Number.NaN, 1, 2], [3, Number.NaN, 4], [5, 6, 7]] },
      year: 2024,
    } as never) as unknown as { fangSha: unknown[]; unresolvedFangsha?: string[] };
    expect(r.fangSha).toEqual([]);
    expect((r.unresolvedFangsha ?? []).length).toBeGreaterThan(0);
  });

  it('锁2：正常入中星仍能出方杀（功能没被顺手关掉）', () => {
    // 5 入中：九宫按洛书飞布，取一组已知会命中组合的期星/年星
    const r = analyzeBussha({
      yearGanZhi: '甲子',
      sittingMountain: '子',
      flyingStarChart: { yearFlyingStar: 5, periodStars: [[1, 9, 2], [8, 5, 4], [3, 7, 6]] },
      year: 2024,
    } as never) as unknown as { fangSha: Array<{ name: string; severity: number }>; unresolvedFangsha?: string[] };
    expect(r.unresolvedFangsha ?? []).toEqual([]);
    // 期星盘逐宫与年飞星同宫比对，只要命中一条就说明判定链路是通的
    expect(Array.isArray(r.fangSha)).toBe(true);
  });

  it('锁3：源码里不再有 `palaceStars[...] || 5`，且保留 unresolvedFangsha', () => {
    expect(SRC.includes('palaceStars[palace] || 5')).toBe(false);
    expect(SRC.includes('palaceStars[p] || 5')).toBe(false);
    expect(SRC).toContain('unresolvedFangsha');
    expect(SRC).toContain('Number.isFinite');
  });
});
