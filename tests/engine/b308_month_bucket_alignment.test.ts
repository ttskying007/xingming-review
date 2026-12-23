/**
 * B308 跨体系事件融合真实时段对齐（三主系月历差异消解）
 *
 * 缺陷（B304 时间口径审计延伸，探针实证）：
 *   三主系 EventWindow.month 语义各异——八字=节气月序（1=寅月立春起）、
 *   紫微=农历月序（1=正月初一）、七政=公历月。旧融合层 isSameEvent 直接比
 *   月序数字（|差|≤2）+ 年槽严格相等：
 *   ①假印证：八字寅月(月序1, 公历2/4-3/5) 与七政公历一月(月序1) 被同桶互证，
 *     真实时段无重叠——月序数字相等≠时间相等；
 *   ②漏印证：八字丑月(月序12, 公历次年1月) 挂 Y 年槽，与七政 Y+1 年 1 月窗
 *     因 year 严格相等永不互证——岁末年初跨系印证结构性丢失。
 *
 * 修复：monthIntervalOf 将三主系月序映射到真实公历时段区间（八字=精确节气边界、
 *   紫微=农历月初一查表、七政=公历月），重叠 ≥ 短区间 50% 判同窗；区间不可用
 *   （其他体系/无月序）回退 B196 年槽严格相等旧路径。展示层 describeWindowMonth
 *   消歧月标签。测试统一 familyCooldown:false（聚焦聚簇语义，排除冷却节流干扰）。
 */
import { describe, it, expect } from 'vitest';
import {
  fuseEvents, monthIntervalOf, describeWindowMonth,
} from '../../src/engine/cross_system/event_fusion';
import type { EventWindow } from '../../src/engine/types';

function mkEvent(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'MARRIAGE_FORMATION',
    year: 2026,
    month: 8,
    probability: 0.6,
    confidence: 0.7,
    age: 30,
    condition: '测试',
    evidence: ['证据'],
    sourceSystems: ['bazi'],
    systemDetails: [{ system: 'bazi', probability: 0.6, confidence: 0.7, basis: ['测试'], detail: '测试' }],
    ...partial,
  } as EventWindow;
}

const DAY = 86400000;

describe('B308 monthIntervalOf 三主系真实公历区间', () => {
  it('八字节气月序：寅月=[立春, 惊蛰)、丑月=[小寒(Y+1), 立春(Y+1)) 跨年槽正确', () => {
    const yin = monthIntervalOf(mkEvent({ year: 2026, month: 1 }))!;
    // 2026 立春 2026-02-04 前后、惊蛰 2026-03-05/06 前后（容差 ±2 天）
    expect(Math.abs(yin.startMs - Date.UTC(2026, 1, 4))).toBeLessThan(2 * DAY);
    expect(Math.abs(yin.endMs - Date.UTC(2026, 2, 6))).toBeLessThan(2 * DAY);
    const chou = monthIntervalOf(mkEvent({ year: 2026, month: 12 }))!;
    // 丑月 = 小寒 2027-01-06 前后 → 立春 2027-02-04 前后
    expect(Math.abs(chou.startMs - Date.UTC(2027, 0, 6))).toBeLessThan(2 * DAY);
    expect(Math.abs(chou.endMs - Date.UTC(2027, 1, 4))).toBeLessThan(2 * DAY);
    const zi = monthIntervalOf(mkEvent({ year: 2026, month: 11 }))!;
    // 子月 = 大雪 2026-12-07 前后 → 小寒 2027-01-06 前后
    expect(Math.abs(zi.startMs - Date.UTC(2026, 11, 7))).toBeLessThan(2 * DAY);
    expect(Math.abs(zi.endMs - Date.UTC(2027, 0, 6))).toBeLessThan(2 * DAY);
  });

  it('七政公历月直读：[Y-m-01, 下月一日) UTC', () => {
    const jan = monthIntervalOf(mkEvent({ sourceSystems: ['qizheng'], year: 2026, month: 1 }))!;
    expect(jan.startMs).toBe(Date.UTC(2026, 0, 1));
    expect(jan.endMs).toBe(Date.UTC(2026, 1, 1));
  });

  it('紫微农历月首锚定：2026 正月=[2026-02-17, 下月初一)；腊月止于 2027 正月初一', () => {
    const z1 = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2026, month: 1 }))!;
    // 2026 正月初一 = 2026-02-17（CNY 2026）
    expect(z1.startMs).toBe(Date.UTC(2026, 1, 17));
    expect(z1.endMs).toBeGreaterThan(z1.startMs);
    expect(z1.endMs - z1.startMs).toBeGreaterThan(28 * DAY);
    const z12 = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2026, month: 12 }))!;
    // 腊月初一在 2027 年 1 月（跨年槽），止于 2027 正月初一（CNY 2027-02-06 前后）
    expect(z12.startMs).toBeGreaterThan(Date.UTC(2026, 11, 25));
    expect(z12.startMs).toBeLessThan(Date.UTC(2027, 0, 20));
    expect(Math.abs(z12.endMs - Date.UTC(2027, 1, 6))).toBeLessThan(2 * DAY);
  });

  it('其他体系/无月序回退 null', () => {
    expect(monthIntervalOf(mkEvent({ sourceSystems: ['tieban'], month: undefined }))).toBeNull();
    expect(monthIntervalOf(mkEvent({ month: undefined }))).toBeNull();
    expect(monthIntervalOf(mkEvent({ sourceSystems: ['huangji'], month: 3 }))).toBeNull();
  });
});

describe('B308 融合对齐行为（familyCooldown 关闭，聚焦聚簇）', () => {
  const fuse = (events: EventWindow[]) => fuseEvents(events, { familyCooldown: false });

  it('修复漏印证：八字丑月(2025,12) 与七政 2026 年 1 月真实同段互证合并', () => {
    // 丑月=[2026-01-05, 2026-02-04)，七政一月=[2026-01-01, 2026-02-01)：重叠 27/29 天
    const bazi = mkEvent({ year: 2025, month: 12, probability: 0.6 });
    const qz = mkEvent({ sourceSystems: ['qizheng'], year: 2026, month: 1, probability: 0.65 });
    const fused = fuse([bazi, qz]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('primary');
    expect(fused[0].eventWindow.sourceSystems).toContain('bazi');
    expect(fused[0].eventWindow.sourceSystems).toContain('qizheng');
  });

  it('修复假印证：八字寅月(1) 与七政公历一月(1) 月序数字相等但真实无重叠，不再合并', () => {
    // 寅月=[2026-02-04, 2026-03-06) vs 一月=[01-01, 02-01)：零重叠
    const bazi = mkEvent({ year: 2026, month: 1, probability: 0.6 });
    const qz = mkEvent({ sourceSystems: ['qizheng'], year: 2026, month: 1, probability: 0.65 });
    const fused = fuse([bazi, qz]);
    expect(fused).toHaveLength(2);
    expect(fused.every((f) => f.crossValidation === 'single')).toBe(true);
  });

  it('边缘接触不互证：寅月末(3/1-3/6) 与七政 3 月重叠仅 5/28 < 50%，不合并', () => {
    const bazi = mkEvent({ year: 2026, month: 1, probability: 0.6 });
    const qz = mkEvent({ sourceSystems: ['qizheng'], year: 2026, month: 3, probability: 0.65 });
    expect(fuse([bazi, qz])).toHaveLength(2);
  });

  it('真实同段跨系互证：八字寅月(2/4-3/6) 与七政 2 月重叠 25/28 ≥ 50%，合并', () => {
    const bazi = mkEvent({ year: 2026, month: 1, probability: 0.6 });
    const qz = mkEvent({ sourceSystems: ['qizheng'], year: 2026, month: 2, probability: 0.65 });
    const fused = fuse([bazi, qz]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('primary');
  });

  it('真实同段跨系互证：八字寅月(2/4-3/6) 与紫微正月(2/17-3/19) 重叠 17/29 ≥ 50%，合并', () => {
    const bazi = mkEvent({ year: 2026, month: 1, probability: 0.6 });
    const zw = mkEvent({ sourceSystems: ['ziwei'], year: 2026, month: 1, probability: 0.65 });
    const fused = fuse([bazi, zw]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('primary');
  });

  it('诚实化：八字酉月(月序8, Sep8-Oct8) 与七政公历8月(Aug) 月序数字相等但真实无重叠，不合并', () => {
    const bazi = mkEvent({ year: 2026, month: 8, probability: 0.6 });
    const qz = mkEvent({ sourceSystems: ['qizheng'], year: 2026, month: 8, probability: 0.65 });
    expect(fuse([bazi, qz])).toHaveLength(2);
  });

  it('诚实化正向：八字酉月(8) 与紫微农历八月(8) 真实同段（Sep8-Oct8 vs Sep11-Oct10）合并', () => {
    const bazi = mkEvent({ year: 2026, month: 8, probability: 0.6 });
    const zw = mkEvent({ sourceSystems: ['ziwei'], year: 2026, month: 8, probability: 0.65 });
    const fused = fuse([bazi, zw]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('primary');
  });

  it('回退路径：其他体系（无区间）保持年槽严格相等+数字容差旧行为', () => {
    const a = mkEvent({ sourceSystems: ['tieban'], year: 2026, month: 8, probability: 0.6 });
    const b = mkEvent({ sourceSystems: ['shaozi'], year: 2026, month: 8, probability: 0.65 });
    const fused = fuse([a, b]);
    expect(fused).toHaveLength(1);
    // 年槽严格相等（B196）：其他体系同年月序差超容差不合并（12 vs 1）
    const c = mkEvent({ sourceSystems: ['tieban'], year: 2026, month: 12, probability: 0.6 });
    const d = mkEvent({ sourceSystems: ['shaozi'], year: 2026, month: 1, probability: 0.65 });
    expect(fuse([c, d])).toHaveLength(2);
  });

  it('同系相邻节气月零重叠：寅月与卯月不聚簇（B196 巨簇防回归的区间语义强化）', () => {
    const a = mkEvent({ year: 2026, month: 1, probability: 0.6 });
    const b = mkEvent({ year: 2026, month: 2, probability: 0.62 });
    expect(fuse([a, b])).toHaveLength(2);
  });
});

describe('B308 展示层月标签消歧', () => {
  it('describeWindowMonth 按体系输出人读口径', () => {
    expect(describeWindowMonth(mkEvent({ month: 1 }))).toBe('寅月（节气）');
    expect(describeWindowMonth(mkEvent({ month: 12 }))).toBe('丑月（节气）');
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['qizheng'], month: 1 }))).toBe('1月（公历）');
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['ziwei'], month: 8 }))).toBe('农历8月');
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['tieban'], month: 3 }))).toBe('3月');
    expect(describeWindowMonth(mkEvent({ month: undefined }))).toBeNull();
  });
});
