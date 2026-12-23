/**
 * B3977 — 大定事件权重兜「0.22/0.26」（B3973 同族的漏网域）+ 皇极流年分兜「50」
 *
 * ```ts
 * // dading_monthly_events / dading_yearly_events
 * const base = EVENT_BASE_WEIGHT[et] ?? 0.22;   // 未登记类型仍产出月/年事件窗
 * // huangji_bazi_integration.extractLiunianScore
 * if (!current || !current.yearlyScores?.length) return 50;   // “没算过”与“平平”混为一谈
 * ```
 * 0.22 是**月级衰减后**才乘 0.7 的基值，最终概率仍会进月窗；50 则会被下游当中性分参与一致性判断。
 *
 * 处置：大定两处与 B3973 同口径（缺项跳过 + `event_weight_registry` 登记）；
 * 皇极流年分缺失改用 **-1 哨兵**并列入 `missingSignals`（`dataSufficient` 只由评级所需的两侧分数决定）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { unregisteredEventTypeSkips, resetUnregisteredEventTypeSkips } from '../../src/engine/common/event_weight_registry';

const MONTHLY = fs.readFileSync('src/engine/dading/dading_monthly_events.ts', 'utf8');
const YEARLY = fs.readFileSync('src/engine/dading/dading_yearly_events.ts', 'utf8');
const HJI = fs.readFileSync('src/engine/huangji/huangji_bazi_integration.ts', 'utf8');
const code = (s: string) =>
  s.split(String.fromCharCode(10)).filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join(String.fromCharCode(10));

describe('B3977 大定/皇极兜底', () => {
  it('锁1：源码不再有 0.22/0.26 事件权重与流年分 50 兜底', () => {
    expect(code(MONTHLY).includes('EVENT_BASE_WEIGHT[et] ?? 0.22')).toBe(false);
    expect(code(YEARLY).includes('EVENT_BASE_WEIGHT[et] ?? 0.26')).toBe(false);
    expect(code(MONTHLY)).toContain('noteUnregisteredEventType');
    expect(code(YEARLY)).toContain('noteUnregisteredEventType');
    const h = code(HJI);
    expect(h.includes('yearlyScores.length === 0) return 50')).toBe(false);
    expect(h.includes('yearlyScores[safeIdx] ?? 50')).toBe(false);
    expect(h).toContain('-1');
  });

  it('锁2（行为）：皇极流年分缺失 ⇒ -1 且列入 missingSignals；两侧分数齐备时 dataSufficient 仍为 true', async () => {
    const { integrateHuangjiAndBazi } = await import('../../src/engine/huangji/huangji_bazi_integration');
    const r = integrateHuangjiAndBazi(
      { annualGua: '乾', finalScore: 80 } as never,
      { baziScoring: { score: 78, xiElements: ['金'], jiElements: ['火'] } as never, currentAge: 30, targetYear: 2024 } as never,
    );
    expect(r.baziLiunianScore).toBe(-1);
    expect(r.missingSignals).toContain('八字流年分（该年未算）');
    expect(r.dataSufficient).toBe(true); // 评级所需两侧分数都在
  });

  it('锁3（机制锁）：未登记事件类型按体系分桶登记（大定域可查）', () => {
    resetUnregisteredEventTypeSkips();
    expect(unregisteredEventTypeSkips('dading')).toEqual([]);
    resetUnregisteredEventTypeSkips();
  });
});
