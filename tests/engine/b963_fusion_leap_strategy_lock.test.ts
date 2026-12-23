/**
 * B963 永久测试：融合层闰月切分**按窗携带策略**（消除硬编码 split）
 *
 * 审计（B960 后续：闰月策略一致性延伸到跨系事件融合）：`event_fusion.monthIntervalOf`
 * 的紫微分支原**硬编码** `split` 切分（注释自称「与紫微本命 leapMonthStrategy 默认 'split'
 * 同源」）✗ —— 对 `next`（三合派/通行本「闰月整月归下月」）与 `solar_term` 用户，
 * 闰月段所映射的真实时间区间错位，进而影响跨系事件窗的重合判定（B308 印证链）。
 * 注：当前紫微窗产物 `month` 恒为 undefined（流月不独立判事件），故该分支属**潜在可达**；
 * 依 B947 先例不臆改语义，但做**防御性正确化**（缺省仍 split，存量行为不变）。
 *
 * 修复（B963）：① `EventWindow` 增可选 `leapStrategy`（随窗携带）；② `monthIntervalOf`
 * 按策略切分——`split`/`solar_term` 用 15 日界（闰月初一 + ceil(闰月天数/2)），
 * `next` 整段并入下月（本月窗止于闰月初一 / 下月窗起于闰月初一）；③ 紫微窗产物写入
 * `chart.leapMonthStrategy`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { monthIntervalOf } from '../../src/engine/cross_system/event_fusion.ts';
import { getLeapMonth, getLeapMonthDays, lunarToSolarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import type { EventWindow } from '../../src/engine/types.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

function win(year: number, month: number, leapStrategy?: EventWindow['leapStrategy']): EventWindow {
  return {
    eventType: 'WEALTH_GAIN', year, month, probability: 0.5, confidence: 0.5, age: 30,
    condition: 't', evidence: [], sourceSystems: ['ziwei'], systemDetails: [],
    ...(leapStrategy ? { leapStrategy } : {}),
  } as unknown as EventWindow;
}

/** 找一个确有闰月的年份（动态，避免硬编码日历） */
function leapYear(): number {
  for (let y = 2020; y <= 2035; y++) if (getLeapMonth(y) > 0) return y;
  throw new Error('未找到闰月年');
}

describe('B963 融合层闰月切分按策略', () => {
  it('缺省（无 leapStrategy）保持 split 行为（向后兼容）', () => {
    const y = leapYear();
    const leap = getLeapMonth(y);
    const iv = monthIntervalOf(win(y, leap))!;
    const leapStart = lunarToSolarAccurate(y, leap, 1, true)!;
    const mid = leapStart.getTime() + Math.ceil(getLeapMonthDays(y) / 2) * 86400000;
    expect(iv.endMs).toBe(mid);
  });

  it('split 与 solar_term 同式（15 日界）', () => {
    const y = leapYear();
    const leap = getLeapMonth(y);
    const a = monthIntervalOf(win(y, leap, 'split'))!;
    const b = monthIntervalOf(win(y, leap, 'solar_term'))!;
    expect(a.endMs).toBe(b.endMs);
  });

  it('next：闰月整段归下月（本月窗止于闰月初一）', () => {
    const y = leapYear();
    const leap = getLeapMonth(y);
    const leapStart = lunarToSolarAccurate(y, leap, 1, true)!;
    const cur = monthIntervalOf(win(y, leap, 'next'))!;
    expect(cur.endMs).toBe(leapStart.getTime());
    const nxt = monthIntervalOf(win(y, leap + 1, 'next'))!;
    expect(nxt.startMs).toBe(leapStart.getTime());
    // 与 split 明显不同（本月窗更短）
    const curSplit = monthIntervalOf(win(y, leap, 'split'))!;
    expect(cur.endMs).toBeLessThan(curSplit.endMs);
  });

  it('下月窗起点：next = 闰月初一 / split = 闰月中点', () => {
    const y = leapYear();
    const leap = getLeapMonth(y);
    const leapStart = lunarToSolarAccurate(y, leap, 1, true)!;
    const nextStart = monthIntervalOf(win(y, leap + 1, 'next'))!.startMs;
    const splitStart = monthIntervalOf(win(y, leap + 1, 'split'))!.startMs;
    expect(nextStart).toBe(leapStart.getTime());
    expect(splitStart).toBeGreaterThan(nextStart);
  });

  it('无闰月年份三策略结果一致', () => {
    let y = 2020;
    while (y <= 2035 && getLeapMonth(y) > 0) y++;
    if (y > 2035) return;
    const a = monthIntervalOf(win(y, 3, 'split'))!;
    const b = monthIntervalOf(win(y, 3, 'next'))!;
    expect(a.startMs).toBe(b.startMs);
    expect(a.endMs).toBe(b.endMs);
  });
});

describe('B963 接线（源码锁）', () => {
  it('EventWindow 增 leapStrategy 字段', () => {
    expect(read('src/engine/types.ts')).toContain("leapStrategy?: 'split' | 'next' | 'solar_term';");
  });

  it('紫微窗产物写入图表生效策略', () => {
    const s = read('src/engine/ziwei/ziwei_monthly_event.ts');
    expect(s).toContain('leapStrategy: chart.leapMonthStrategy');
  });

  it('融合层不再硬编码 split 注释语义（改为按窗策略）', () => {
    const s = read('src/engine/cross_system/event_fusion.ts');
    expect(s).toContain("const leapStrategy = w.leapStrategy ?? 'split';");
    expect(s).toContain("leapStrategy === 'next'");
  });

  it('缓存键含闰月策略（本批实测暴露的缺陷：原键 sys|year|month 会跨策略串值）', () => {
    const s = read('src/engine/cross_system/event_fusion.ts');
    expect(s).toContain("`${sys}|${w.year}|${w.month}|${w.leapStrategy ?? 'split'}`");
  });
});
