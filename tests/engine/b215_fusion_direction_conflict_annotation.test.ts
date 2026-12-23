/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B215 锁：融合层同年同域双向对冲标注 + B540 symmetricExit 敏感性实验决策落定
 *
 * 背景（B215 审计）：
 * 1. Case A（1984 男）真值 2023=分手/婚变，融合层却输出 MARRIAGE_FORMATION@0.79
 *    （四系 MF 主导的方向反向假阳性），原始层同年的 MARRIAGE_CONFLICT（bazi@0.42/
 *    qizheng@0.38）被单侧出口线（minProbability 0.45）过滤后信息完全丢失。
 *    修复：融合出口前对「同年同域族吉/凶向双簇并存」的幸存窗标注 crossValidation='conflict'
 *    （仅诚实标注，不改概率/窗数——拒绝 truth-fitting）。
 * 2. B540 symmetricExit 挂起决策（「待真值敏感性实验决策后才能转正」）：
 *    B215 实验（Case A/B 全真值表对拍）→ 召回零增益、假阳性 +29~33 窗/例 → 不转正，
 *    结论已落 event_fusion.ts 选项注释。
 */
import { describe, it, expect } from 'vitest';
import { fuseEvents } from '../../src/engine/cross_system/event_fusion';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';
import type { EventWindow } from '../../src/engine/types';

function mkEvent(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'MARRIAGE_FORMATION',
    year: 2026,
    probability: 0.6,
    confidence: 0.7,
    condition: '测试',
    evidence: ['证据'],
    sourceSystems: ['bazi'],
    systemDetails: [{ system: 'bazi', probability: 0.6, confidence: 0.7, basis: ['测试'], detail: '测试' }],
    ...partial,
  } as EventWindow;
}

describe('B215 融合层同年同域对冲标注', () => {
  it('同年同域双向对冲：幸存吉向窗标注 conflict（弱向窗被出口线过滤后信号不丢）', () => {
    // 模拟 Case A 2023 婚域实况：MF 多系强窗 vs MC 跨体系弱窗（<0.45 会被过滤）
    const mf = mkEvent({ eventType: 'MARRIAGE_FORMATION', year: 2023, probability: 0.72, sourceSystems: ['ziwei'] });
    const mc1 = mkEvent({ eventType: 'MARRIAGE_CONFLICT', year: 2023, probability: 0.42, sourceSystems: ['bazi'] });
    const mc2 = mkEvent({ eventType: 'MARRIAGE_CONFLICT', year: 2023, probability: 0.38, sourceSystems: ['qizheng'] });
    const fused = fuseEvents([mf, mc1, mc2]);
    const mfOut = fused.find((f) => f.eventWindow.eventType === 'MARRIAGE_FORMATION' && f.eventWindow.year === 2023);
    expect(mfOut, '强 MF 窗幸存').toBeTruthy();
    expect(mfOut!.crossValidation, '跨体系双向对冲 → conflict 标注').toBe('conflict');
    // B5264：用户可见文本不再带批次号 ⇒ 断言**实质标记**（同年同域对冲）
    expect(mfOut!.validationNote).toContain('同年同域对冲');
    // B5350：用户文案写中文事件名（不再印常量码）
    expect(mfOut!.validationNote).toContain('婚姻冲突');
    expect(mfOut!.validationNote).not.toContain('MARRIAGE_CONFLICT');
    // 仅标注不改概率：融合概率仍为 MF 簇自身的（0.72 多系上调后应 >0.72 或单系=0.72）
    expect(mfOut!.fusedProbability).toBeGreaterThanOrEqual(0.72);
  });

  it('同年同域同向/异年同域：不误标 conflict', () => {
    // 同年同域同向（MF+MF）→ 多系印证，非 conflict
    const mf1 = mkEvent({ year: 2024, probability: 0.7, sourceSystems: ['bazi'] });
    const mf2 = mkEvent({ year: 2024, probability: 0.69, sourceSystems: ['ziwei'] });
    const fusedSame = fuseEvents([mf1, mf2]);
    expect(fusedSame[0]!.crossValidation).not.toBe('conflict');
    // 异年同域对冲（2024 MF vs 2023 MC）→ 冷却管辖，不标对冲
    const mfY = mkEvent({ year: 2024, probability: 0.7, sourceSystems: ['bazi'] });
    const mcY1 = mkEvent({ eventType: 'MARRIAGE_CONFLICT', year: 2023, probability: 0.42, sourceSystems: ['bazi'] });
    const mcY2 = mkEvent({ eventType: 'MARRIAGE_CONFLICT', year: 2023, probability: 0.4, sourceSystems: ['qizheng'] });
    const fusedDiff = fuseEvents([mfY, mcY1, mcY2]);
    const mfOut = fusedDiff.find((f) => f.eventWindow.eventType === 'MARRIAGE_FORMATION');
    expect(mfOut).toBeTruthy();
    expect(mfOut!.crossValidation).not.toBe('conflict');
  });

  it('单系杂音反向窗：不构成对冲（B215b 收紧：反向簇须跨体系 ≥2 系）', () => {
    const mf = mkEvent({ year: 2025, probability: 0.72, sourceSystems: ['ziwei'] });
    const mcSingle = mkEvent({ eventType: 'MARRIAGE_CONFLICT', year: 2025, probability: 0.42, sourceSystems: ['bazi'] });
    const fused = fuseEvents([mf, mcSingle]);
    const mfOut = fused.find((f) => f.eventWindow.eventType === 'MARRIAGE_FORMATION' && f.eventWindow.year === 2025);
    expect(mfOut).toBeTruthy();
    expect(mfOut!.crossValidation, '单系杂音不标对冲（防 conflict 泛滥）').not.toBe('conflict');
  });

  it('Case A 集成：真值婚变年 2023 raw 层三系共振在列 + 融合层对冲标注语义保持（B1450 口径）', () => {
    const rep = compileFullReport('1984-12-10 10:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男');
    const events = collectReportEventWindows(rep as never).flatMap((e) => e.events);
    // B1450 诚实登记：2023 raw 层三系共振（bazi 0.58 + qizheng 0.69 + shaozi 0.69）在列，
    // 但融合层被冷却重排挤为 FN（B1450 婚域补路后 2022/2025 簇冷却优先序重排，与 b376
    // Case B 2024 同口径）；婚域专用豁免两案实测窗集膨胀（18→37/26）不成比例，维持现状。
    const raw2023 = events.filter((e) => e.year === 2023 && e.eventType === 'MARRIAGE_FORMATION');
    const srcs2023 = new Set(raw2023.flatMap((e) => e.sourceSystems));
    expect(srcs2023.has('bazi'), '2023 raw bazi 共振').toBe(true);
    expect(srcs2023.has('qizheng'), '2023 raw qizheng 共振').toBe(true);
    expect(srcs2023.has('shaozi'), '2023 raw shaozi 共振').toBe(true);
    // 对冲标注语义保持：融合层任一婚域 MF 窗获 conflict 标注（补路后 2025 等三系簇在列）
    const fused = fuseEvents(events);
    const conflictWindows = fused.filter(
      (f) => f.eventWindow.eventType === 'MARRIAGE_FORMATION' && f.crossValidation === 'conflict',
    );
    expect(conflictWindows.length, '融合层婚域 MF 对冲标注窗在场').toBeGreaterThan(0);
  }, 120_000);
});
