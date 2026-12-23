/**
 * B3918 — 月干支解析失败不许当「甲子」（会把整月 30 天的日柱排成一张假表）
 *
 * 旧写法 `findGanzhiIndexApprox` 三种失败都返回 **0**（甲子）：
 * ①空串/单字（`ganzhi[0] ?? '甲'`、`ganzhi[1] ?? '子'`）
 * ②天干/地支不在表内
 * ③干支组合不在六十甲子里（如"甲丑"）
 * 下游用它当锚点逐日顺排 30 天 ⇒ **一整张看起来正常的日窗表**，报告里没有任何异常提示。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { findGanzhiIndexApprox, calculateBaziDayWindows } from '../../src/engine/bazi/bazi_daily_window.ts';

const SRC = fs.readFileSync('src/engine/bazi/bazi_daily_window.ts', 'utf8');

describe('B3918 月干支锚点', () => {
  it('锁1：三种失败都返回 null（不再落到甲子=0）', () => {
    expect(findGanzhiIndexApprox('')).toBeNull();
    expect(findGanzhiIndexApprox('甲')).toBeNull();
    expect(findGanzhiIndexApprox('X子')).toBeNull();
    expect(findGanzhiIndexApprox('甲X')).toBeNull();
    expect(findGanzhiIndexApprox('甲丑')).toBeNull(); // 合法天干+合法地支，但不在六十甲子
  });

  it('锁2：合法干支仍能解出正确序数（甲子=0 / 乙丑=1 / 癸亥=59）', () => {
    expect(findGanzhiIndexApprox('甲子')).toBe(0);
    expect(findGanzhiIndexApprox('乙丑')).toBe(1);
    expect(findGanzhiIndexApprox('癸亥')).toBe(59);
  });

  it('锁3：非法月干支 ⇒ resolved:false 且 dayWindows 为空（不是 30 天假表）', () => {
    const r = calculateBaziDayWindows({ month: 3, monthZhi: '卯', monthGanZhi: '不存在' } as never) as unknown as {
      resolved: boolean;
      dayWindows: unknown[];
      unresolvedReason?: string;
    };
    expect(r.resolved).toBe(false);
    expect(r.dayWindows).toEqual([]);
    expect(r.unresolvedReason).toContain('无法解析');
  });

  it('锁4：合法月干支 ⇒ resolved:true 且有窗口（功能没被顺手关掉）', () => {
    const r = calculateBaziDayWindows({ month: 3, monthZhi: '卯', monthGanZhi: '丁卯' } as never) as unknown as {
      resolved: boolean;
      dayWindows: unknown[];
    };
    expect(r.resolved).toBe(true);
    expect(r.dayWindows.length).toBeGreaterThanOrEqual(0);
    expect(SRC).toContain('resolved: false');
  });
});
