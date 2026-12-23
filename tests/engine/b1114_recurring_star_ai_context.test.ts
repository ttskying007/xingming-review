/**
 * B1114 永久测试：长驻星标注 AI 上下文透传（EngineEventWindowEntry → 圆桌文本块）
 *
 * B1111 引擎标注 → flattenEngineEventWindows 透传 → buildEngineEventBlock
 * 「〔长驻流年星〕」前缀——AI 阐释层须辨析流年驻宫月度采样 vs 独立月度引动
 * （B1110 案：土星长驻男女宫 12 月窗，不标注则 AI 读作 12 次独立凶兆）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { flattenEngineEventWindows } from '../../src/engine/cross_system/report_event_aggregator.ts';
import { buildEngineEventBlock } from '../../src/engine/roundtable/orchestrator.ts';
import type { EventWindow } from '../../src/engine/types.ts';

function mkWin(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'PREGNANCY_LOSS',
    year: 2024,
    month: 5,
    age: 33,
    probability: 0.33,
    confidence: 0.55,
    condition: '土星 行至本命「男女」宫界内（凶照）',
    evidence: [],
    sourceSystems: ['qizheng'],
    systemDetails: [{ system: 'qizheng', probability: 0.33, confidence: 0.55, basis: [] }],
    ...partial,
  } as EventWindow;
}

describe('B1114 长驻星标注 AI 上下文透传', () => {
  it('flattenEngineEventWindows 透传 recurringStar（构建端契约锁）', () => {
    const src = readFileSync('src/engine/cross_system/report_event_aggregator.ts', 'utf-8');
    expect(src).toContain('recurringStar?: boolean');
    expect(src).toContain('...(w.recurringStar ? { recurringStar: true } : {})');
  });

  it('buildEngineEventBlock：标注窗带〔长驻流年星〕前缀，非标注窗无', () => {
    const block = buildEngineEventBlock([
      { system: 'qizheng', eventType: 'PREGNANCY_LOSS', year: 2024, month: 5, probability: 0.33, confidence: 0.55, condition: '土星男女宫', recurringStar: true },
      { system: 'qizheng', eventType: 'MARRIAGE_FORMATION', year: 2024, month: 3, probability: 0.72, confidence: 0.55, condition: '金星夫妻宫' },
    ] as never);
    expect(block).toContain('〔长驻流年星〕[2024-05] qizheng');
    expect(block).toContain('\n[2024-03] qizheng'); // 非标注窗行首无前缀
  });

  it('orchestrator 标注注释锁（防回退）', () => {
    const src = readFileSync('src/engine/roundtable/orchestrator.ts', 'utf-8');
    expect(src).toContain('〔长驻流年星〕');
    expect(src).toContain('B1114');
  });
});
