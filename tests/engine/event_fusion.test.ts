import { describe, it, expect } from 'vitest';
import { fuseEvents, filterEvents, eventRiskLevel, eventStrength, EVENT_TYPE_LABELS } from '../../src/engine/cross_system/event_fusion';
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

describe('event_fusion 跨体系事件融合', () => {
  it('单体系：原概率不变 + 单系提示', () => {
    const ev = mkEvent({ sourceSystems: ['bazi'] });
    const fused = fuseEvents([ev]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('single');
    expect(fused[0].validationNote).toContain('单系提示');
    expect(fused[0].fusedProbability).toBeCloseTo(0.6, 2);
  });

  it('多体系同向：概率上调 + 多系印证（神数系）', () => {
    const tieban = mkEvent({ sourceSystems: ['tieban'], sourceQuality: 'derived', probability: 0.6 });
    const shaozi = mkEvent({ sourceSystems: ['shaozi'], sourceQuality: 'derived', probability: 0.65 });
    const fused = fuseEvents([tieban, shaozi]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('multiple');
    expect(fused[0].validationNote).toContain('多系印证');
    expect(fused[0].fusedProbability).toBeGreaterThan(0.6);
    expect(fused[0].fusedProbability).toBeLessThanOrEqual(0.95);
    expect(fused[0].eventWindow.sourceSystems).toContain('tieban');
    expect(fused[0].eventWindow.sourceSystems).toContain('shaozi');
  });

  it('体系相抵（方向不一致）：向中性收敛 + conflict 标注', () => {
    const bazi = mkEvent({ sourceSystems: ['bazi'], probability: 0.85 });
    const ziwei = mkEvent({ sourceSystems: ['ziwei'], probability: 0.15 });
    const fused = fuseEvents([bazi, ziwei]);
    expect(fused[0].crossValidation).toBe('conflict');
    expect(fused[0].fusedProbability).toBeLessThan(0.85);
    expect(fused[0].fusedProbability).toBeGreaterThan(0.15);
  });

  it('不同事件类型不合并', () => {
    const a = mkEvent({ eventType: 'MARRIAGE_FORMATION' });
    const b = mkEvent({ eventType: 'CAREER_RISE' });
    expect(fuseEvents([a, b])).toHaveLength(2);
  });

  it('年份相差>1 不合并（不同域族，不触发冷却）', () => {
    // 域族冷却引入后：同族 <3 年窗口会被节流，此用例改用不同域族保留「聚簇不跨年」语义
    const a = mkEvent({ eventType: 'HEALTH_EVENT', year: 2026 });
    const b = mkEvent({ eventType: 'MIGRATION_EVENT', year: 2028 });
    expect(fuseEvents([a, b])).toHaveLength(2);
  });

  it('B2 域族冷却：同族 2 年内双窗→留最强者', () => {
    // 婚恋族 FORMATION(2026, 0.7) + CONFLICT(2027, 0.6)：间隔 1 <3 → 只留 0.7（互证节流）
    const a = mkEvent({ eventType: 'MARRIAGE_FORMATION', year: 2026, probability: 0.7, month: undefined });
    const b = mkEvent({ eventType: 'MARRIAGE_CONFLICT', year: 2027, probability: 0.6, month: undefined });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(1);
    expect(fused[0].eventWindow.eventType).toBe('MARRIAGE_FORMATION');
    expect(fused[0].fusedProbability).toBeCloseTo(0.7, 2);
  });

  it('B2 域族冷却：同族间隔 ≥3 年双窗都留', () => {
    const a = mkEvent({ year: 2026, probability: 0.6, month: undefined });
    const b = mkEvent({ year: 2029, probability: 0.6, month: undefined });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(2);
  });

  it('B2 域族冷却：不同族近距离不受影响', () => {
    const a = mkEvent({ eventType: 'MARRIAGE_FORMATION', year: 2026, probability: 0.6, month: undefined });
    const b = mkEvent({ eventType: 'CAREER_RISE', year: 2027, probability: 0.6, month: undefined });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(2);
  });

  it('B2 域族冷却可关闭（familyCooldown:false 回退旧行为）', () => {
    // Δ=2 年：不在聚簇容差（±1）内，但同族 <3 冷却会节流；关闭后回退双窗
    const a = mkEvent({ year: 2026, probability: 0.6, month: undefined });
    const b = mkEvent({ year: 2028, probability: 0.6, month: undefined });
    expect(fuseEvents([a, b], { familyCooldown: false })).toHaveLength(2);
  });

  it('filterEvents 按条件过滤', () => {
    const events = [
      mkEvent({ eventType: 'MARRIAGE_FORMATION', probability: 0.8, sourceSystems: ['bazi'] }),
      mkEvent({ eventType: 'CAREER_RISE', probability: 0.3, sourceSystems: ['ziwei'] }),
      mkEvent({ eventType: 'WEALTH_GAIN', probability: 0.9, sourceSystems: ['ziwei'] }),
    ];
    const filtered = filterEvents(events, { minProbability: 0.5, eventTypes: ['MARRIAGE_FORMATION', 'WEALTH_GAIN'] });
    expect(filtered).toHaveLength(2);
  });

  it('eventRiskLevel 分档（B534 方向轴对称：负向强信号不再误标低）', () => {
    // 2026-08-27 门限迁移：引动线 0.55、关键线 0.75；B534：对称强度分档（正向侧不变）
    expect(eventRiskLevel(0.8)).toBe('high');
    expect(eventRiskLevel(0.6)).toBe('medium');
    expect(eventRiskLevel(0.5)).toBe('low');
    expect(eventRiskLevel(0.2)).toBe('high');    // B533 前锁 low：凶向强信号误标低（显示 bug 修正）
    expect(eventRiskLevel(0.25)).toBe('high');   // 边界：强度 0.25
    expect(eventRiskLevel(0.3)).toBe('medium');
    expect(eventRiskLevel(0.35)).toBe('medium');
    expect(eventRiskLevel(0.4)).toBe('medium');  // 强度 0.1 ≥0.05（忠实对称：旧 0.55 线 ⟺ 强度 0.05）
    expect(eventRiskLevel(0.45)).toBe('medium'); // 边界：强度 0.05
    expect(eventRiskLevel(0.5)).toBe('low');
    expect(eventStrength(0.8)).toBeCloseTo(0.3);
    expect(eventStrength(0.2)).toBeCloseTo(0.3);
  });

  it('P0 哨兵：同系统重复窗不得升 key / 不得标 multiple', () => {
    // 皇极月历同卦对月窗：同体系、同年、Δmonth=1（isSameEvent 容差内）——评审发现的自确认伪升格路径
    const a = mkEvent({ sourceSystems: ['huangji'], month: 6, probability: 0.55 });
    const b = mkEvent({ sourceSystems: ['huangji'], month: 7, probability: 0.55 });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(1);
    expect(fused[0].eventWindow.tier).not.toBe('key');
    expect(fused[0].crossValidation).not.toBe('multiple');
    expect(fused[0].validationNote).toContain('同系重复');
  });

  it('两系同年 exact 聚簇：多系印证 + 概率抬升', () => {
    const a = mkEvent({ sourceSystems: ['tieban'], month: 6, probability: 0.6 });
    const b = mkEvent({ sourceSystems: ['shaozi'], month: 6, probability: 0.6 });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('multiple');
    expect(fused[0].fusedProbability).toBeGreaterThan(0.6);
  });

  it('三主系互证：八字+紫微（主系≥2）标 primary，优先级高于神数多系印证', () => {
    // 主系（bazi/ziwei）真实同段同向 → primary（而非 multiple）
    // B308：月序数字相等≠真实同段——八字未月(6)=[7/7,8/7) 与紫微农历六月=[7/14,8/13)
    // 真实重叠，七政与二者同段需公历 7 月（非 6 月，旧数字容差合成口径已修正）
    const a = mkEvent({ sourceSystems: ['bazi'], sourceQuality: 'authored', month: 6, probability: 0.6 });
    const b = mkEvent({ sourceSystems: ['ziwei'], sourceQuality: 'authored', month: 6, probability: 0.6 });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('primary');
    expect(fused[0].validationNote).toContain('主系互证');
    expect(fused[0].fusedProbability).toBeGreaterThan(0.6);
    // 对照：主系+神数（仅 1 主系）仍为普通 multiple
    const c = mkEvent({ sourceSystems: ['tieban'], month: 6, probability: 0.6, sourceQuality: 'derived' });
    const fused2 = fuseEvents([a, c]);
    expect(fused2).toHaveLength(1);
    expect(fused2[0].crossValidation).toBe('multiple');
    // 三主系全部同向：仍 primary，概率抬升（七政取真实同段的公历 7 月）
    const d = mkEvent({ sourceSystems: ['qizheng'], sourceQuality: 'authored', month: 7, probability: 0.6 });
    const fused3 = fuseEvents([a, b, d]);
    expect(fused3).toHaveLength(1);
    expect(fused3[0].crossValidation).toBe('primary');
  });

  it('主系互证但低于出口线：标 primary 不抬升（诚实化）', () => {
    // B308：八字未月(6)=[7/7,8/7) 与七政真实同段为公历 7 月（旧合成口径 6 月无重叠）
    const a = mkEvent({ sourceSystems: ['bazi'], sourceQuality: 'authored', month: 6, probability: 0.3 });
    const b = mkEvent({ sourceSystems: ['qizheng'], sourceQuality: 'authored', month: 7, probability: 0.3 });
    // 出口线设 0：低于默认出口线的簇不被丢弃，验证「标注互证但不抬升」路径
    const fused = fuseEvents([a, b], { minProbability: 0 });
    expect(fused).toHaveLength(1);
    expect(fused[0].crossValidation).toBe('primary');
    expect(fused[0].validationNote).toContain('不作抬升');
    expect(fused[0].fusedProbability).toBeCloseTo(0.3, 2);
    expect(fused[0].eventWindow.tier).not.toBe('key');
  });

  it('升格 key 需簇内至少一系 authored 证据（derived 双系不升）', () => {
    const a = mkEvent({ sourceSystems: ['dading'], month: 6, probability: 0.6, sourceQuality: 'derived' });
    const b = mkEvent({ sourceSystems: ['huangji'], month: 6, probability: 0.6, sourceQuality: 'derived' });
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(1);
    expect(fused[0].eventWindow.tier).not.toBe('key');
    // 对照：其中一系为 authored 条文命中则升 key
    const a2 = mkEvent({ sourceSystems: ['tieban'], month: 6, probability: 0.6, sourceQuality: 'authored' });
    const fused2 = fuseEvents([a2, b]);
    expect(fused2).toHaveLength(1);
    expect(fused2[0].eventWindow.tier).toBe('key');
  });

  it('抬升 cap 0.9：多系极强事件融合概率不超过 0.9', () => {
    const a = mkEvent({ sourceSystems: ['tieban'], probability: 0.9 });
    const b = mkEvent({ sourceSystems: ['ziwei'], probability: 0.9 });
    const c = mkEvent({ sourceSystems: ['shaozi'], probability: 0.9 });
    const fused = fuseEvents([a, b, c]);
    expect(fused[0].fusedProbability).toBeLessThanOrEqual(0.9);
  });

  it('EVENT_TYPE_LABELS 覆盖全部类型', () => {
    expect(EVENT_TYPE_LABELS.MARRIAGE_FORMATION).toBe('婚恋缔结');
    expect(Object.keys(EVENT_TYPE_LABELS)).toContain('OTHER_EVENT');
  });
});
