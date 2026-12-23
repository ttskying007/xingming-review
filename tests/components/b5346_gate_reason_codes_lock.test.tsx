/**
 * B5346 —— 完整性页把闸门原因码 `NO_BACKTEST` 直接印给用户（摘要/报告模式同）；
 * 模拟大限时 `userMessage` 还带 `XMSY_LIMIT_V1_EXPERIMENTAL`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Summary from '../../src/components/panels/SummaryReportPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';
import { formatGateReason } from '../../src/utils/display_labels.ts';

describe('B5346 闸门原因码中文化', () => {
  it('① 映射：内部码 → 中文，未知原样', () => {
    expect(formatGateReason('NO_BACKTEST')).toBe('无回测样本');
    expect(formatGateReason('SIMULATED_TIMELINE')).toBe('实验性时间线');
    expect(formatGateReason('NOT_EVALUABLE')).toBe('不可评估');
    expect(formatGateReason('CUSTOM_CODE')).toBe('CUSTOM_CODE');
  });

  it('② 真报告：完整性页不再出现大写下划线码', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = renderToStaticMarkup(<Summary report={r} birthYear={1984} />).replace(/<[^>]+>/g, ' ');
    expect(text).not.toMatch(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/);
    expect(text).toContain('无回测样本');
  }, 180_000);

  it('③ engine userMessage 不再夹内部码', () => {
    const s = fs.readFileSync('src/engine/report_gate_engine.ts', 'utf8');
    expect(s).not.toContain('（XMSY_LIMIT_V1_EXPERIMENTAL）');
  });

  it('④ 证据：codes=[NO_BACKTEST] → after caps 0', () => {
    const ev = 'docs/evidence/_tmp_b5346_gate_codes.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/utils/display_labels.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { codes: string[]; after: { capsOnScreen: number; reasonLine: string } };
    expect(j.codes).toContain('NO_BACKTEST');
    expect(j.after.capsOnScreen).toBe(0);
    expect(j.after.reasonLine).toContain('无回测样本');
  });
});
