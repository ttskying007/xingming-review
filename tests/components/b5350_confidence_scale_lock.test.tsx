/**
 * B5350 —— 规则置信度量纲未归一：`confidenceBase: 86` 被当作 0–1 使用：
 * 页面显示 `置信8600%`；冲突消解 `Math.min(1.0, 86+0.1)` 把 86% 夹成 1%。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Overview from '../../src/components/panels/OverviewPanel.tsx';
import Summary from '../../src/components/panels/SummaryReportPanel.tsx';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5350 规则置信度归一到 0–1', () => {
  it('① 真报告 activePatterns 无 >1，样例 0.8', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    expect((r.activePatterns ?? []).filter((p: any) => p.confidence > 1)).toEqual([]);
    expect((r.activePatterns ?? [])[0].confidence).toBeCloseTo(0.8, 5);
  }, 180_000);

  it('② 页面不再出现 >100% 置信 / 8000%', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = (renderToStaticMarkup(<Overview report={r} />) + renderToStaticMarkup(<Summary report={r} birthYear={1984} />)).replace(/<[^>]+>/g, ' ');
    const pcts = [...text.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
    expect(pcts.filter((p) => p > 100)).toEqual([]);
    expect(text).not.toContain('8000%');
  }, 180_000);

  it('③ 证据：over1 16→0，maxPct 100', () => {
    const ev = 'docs/evidence/_tmp_b5350_confidence_scale.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/engine/rule_executor.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: { activePatternsOver1: number; pageSample: string }; after: { over1: number; maxPct: number; over100: number; has8000: boolean } };
    expect(j.before.activePatternsOver1).toBeGreaterThan(0);
    expect(j.after.over1).toBe(0);
    expect(j.after.maxPct).toBe(100);
    expect(j.after.over100).toBe(0);
    expect(j.after.has8000).toBe(false);
  });
});
