/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B216 锁：婚域方向状态调制（已婚语境婚恋发动类 MF 窗不作缔结互证升格）
 *
 * 背景（B215→B216 审计链）：Case A（1984 男，真值 2021 结婚/2023 分手）融合层
 * 2023 输出 MARRIAGE_FORMATION@0.79/primary——四系 MF 窗全为「婚恋发动类」证据
 * （八字通道年·应期未至 / 七政紫气过夫妻 / 紫微静态质地 / 邵子红鸾条文），
 * 已婚语境下这些信号的典据应事为婚姻动态而非缔结：
 * - 紫微大限读断：「未婚者有喜结良缘之机，已婚者感情升温」（ziwei_dayun_report.ts）
 * - 咸池神煞：「已婚防感情纠葛」（shensha_knowledge x038/m003）
 *
 * 修复（语料锚定，非 truth-fitting）：
 * 1. processor 将 formattedReality 透出到 report.reality；
 * 2. 聚合层：已婚/再婚且 year>marriageYear 且 tier≠key 的 MF 窗标注
 *    marriedContextTrigger（非破坏，对齐 B192 先例，概率/窗数不变）；
 * 3. 融合层：全发动类簇不作缔结互证升格（不升 primary、不抬升概率），
 *    应期年（tier=key）窗保留缔结互证资格（再婚/复合场景）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import { fuseEvents } from '../../src/engine/cross_system/event_fusion';
import type { EventWindow, RealityContext } from '../../src/engine/types';

function mkEvent(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'MARRIAGE_FORMATION',
    year: 2023,
    probability: 0.7,
    confidence: 0.7,
    tier: 'manifestation',
    condition: '测试',
    evidence: ['证据'],
    sourceSystems: ['bazi'],
    systemDetails: [{ system: 'bazi', probability: 0.7, confidence: 0.7, basis: ['测试'], detail: '测试' }],
    ...partial,
  } as EventWindow;
}

describe('B216 婚域方向状态调制', () => {
  it('聚合层：已婚语境发动类 MF 窗标注 marriedContextTrigger（key 应期窗与婚年内窗豁免）', () => {
    const reality: RealityContext = { maritalStatus: '已婚', marriageYear: 2021, kidsCount: 1 };
    const report = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男', undefined, reality);
    expect(report.reality?.maritalStatus, 'reality 透出到 report').toBe('已婚');
    const entries = collectReportEventWindows(report as never);
    const all = entries.flatMap((e) => e.events);
    const mf = all.filter((w) => w.eventType === 'MARRIAGE_FORMATION' && w.year != null && w.year >= 2022 && w.year <= 2024);
    expect(mf.length, '婚域 MF 窗在场').toBeGreaterThan(0);
    const marked = mf.filter((w) => w.systemDetails?.some((d) => d.marriedContextTrigger));
    const keyExempt = mf.filter((w) => w.tier === 'key');
    expect(marked.length + keyExempt.length, '非 key 窗全标注（key 应期窗豁免）').toBe(mf.length);
    for (const w of marked) {
      expect(w.tier, '调制仅作用于发动类（非 key）').not.toBe('key');
      expect(w.year! > 2021, '调制仅作用于婚后年份').toBe(true);
      // B5263：用户可见文本里不再出现开发批次号，改为断言**实质标记**
      expect(w.systemDetails?.some((d) => d.detail.includes('已婚语境')), '标注说明含「已婚语境」').toBe(true);
    }
  }, 120_000);

  it('聚合层：未婚/未传 reality 不标注（现状不变）', () => {
    const report = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男');
    const entries = collectReportEventWindows(report as never);
    const all = entries.flatMap((e) => e.events);
    expect(all.some((w) => w.systemDetails?.some((d) => d.marriedContextTrigger)), '未婚无标注').toBe(false);
  }, 120_000);

  it('融合层：全发动类簇不作缔结互证升格（不升 primary/不抬升概率）', () => {
    const mkTriggered = (sys: EventWindow['sourceSystems'][number], p: number) => {
      const e = mkEvent({ sourceSystems: [sys], probability: p, systemDetails: [{ system: sys, probability: p, confidence: 0.7, basis: ['测试'], detail: '测试', marriedContextTrigger: true }] });
      return e;
    };
    const a = mkTriggered('bazi', 0.6);
    const b = mkTriggered('ziwei', 0.65);
    const fused = fuseEvents([a, b]);
    expect(fused).toHaveLength(1);
    expect(fused[0]!.crossValidation, '全发动类 → 不升 primary').not.toBe('primary');
    expect(fused[0]!.validationNote).toContain('已婚语境调制');   // B5263：不再断言批次号
    // 概率不抬升：等于加权均值（0.6/0.65 同权 → 0.625），无 +0.04×(n-1)
    expect(fused[0]!.fusedProbability).toBeCloseTo(0.63, 1);
  });

  it('融合层：混合簇（含 key 应期窗/非发动窗）仍正常 primary 升格（再婚/复合场景保留）', () => {
    const triggered = mkEvent({
      sourceSystems: ['bazi'], probability: 0.6,
      systemDetails: [{ system: 'bazi', probability: 0.6, confidence: 0.7, basis: ['测试'], detail: '测试', marriedContextTrigger: true }],
    });
    const keyWindow = mkEvent({
      sourceSystems: ['ziwei'], probability: 0.65, tier: 'key',
      systemDetails: [{ system: 'ziwei', probability: 0.65, confidence: 0.7, basis: ['测试'], detail: '测试' }],
    });
    const fused = fuseEvents([triggered, keyWindow]);
    expect(fused).toHaveLength(1);
    expect(fused[0]!.crossValidation, '混合簇正常升格').toBe('primary');
  });

  it('Case A 集成：已婚调制后 2023 假 MF 簇不再 primary（方向反向假阳性降级）', () => {
    const reality: RealityContext = { maritalStatus: '已婚', marriageYear: 2021, kidsCount: 1 };
    const report = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男', undefined, reality);
    const events = collectReportEventWindows(report as never).flatMap((e) => e.events);
    const fused = fuseEvents(events);
    const m2023 = fused.find((f) => f.eventWindow.year === 2023 && f.eventWindow.eventType === 'MARRIAGE_FORMATION');
    expect(m2023, '已婚调制后 2023 发动簇跌破出口线不再输出').toBeUndefined();
    // B1450 补路后再锚：婚域流年宫动/鸾喜通道使 2024 ziwei 静态婚窗恢复（真值召回修复），
    // 融合簇（bazi key 0.58 + qizheng 0.72 + ziwei ~0.69）增强后幸存冷却压制——
    // 2024 真值年融合层恢复在场（FN→TP），2023 假 MF 簇仍被调制压制。
    const m2024 = fused.find((f) => f.eventWindow.year === 2024 && f.eventWindow.eventType === 'MARRIAGE_FORMATION');
    expect(m2024, '2024 真值年融合层恢复在场（B1450 补路 FN→TP）').toBeTruthy();
    expect(m2024!.fusedProbability, '2024 融合量程').toBeGreaterThanOrEqual(0.7);
  }, 120_000);
});
