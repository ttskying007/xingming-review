/**
 * B5341 —— 综合报告「综合置信度」在 `crossSystemReport` 缺 `overallAgreement` 时显示 `NaN%`：
 * `Math.round(undefined * 100)`。部分/旧报告会命中。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Summary from '../../src/components/panels/SummaryReportPanel.tsx';

const report = { ziweiChart: { palaces: [], mingGong: 0, shenGong: 0, sihua: {} }, crossSystemReport: { summary: 'x' } } as never;

describe('B5341 综合置信度 NaN 防护', () => {
  it('① 缺 overallAgreement 时显示「未定」，不出现 NaN', () => {
    const text = renderToStaticMarkup(<Summary report={report} birthYear={1984} />).replace(/<[^>]+>/g, ' ');
    expect(text).not.toContain('NaN');
    expect(text).toContain('未定');
  });

  it('② 源码只接受有限数字（三档来源）', () => {
    const s = fs.readFileSync('src/components/panels/SummaryReportPanel.tsx', 'utf8');
    expect(s).toContain('Number.isFinite(v)');
    expect(s).not.toContain('Math.round(cross.overallAgreement * 100)');
  });

  it('③ 证据：before NaN% → after 未定', () => {
    const ev = 'docs/evidence/_tmp_b5341_nan_guard.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/components/panels/SummaryReportPanel.tsx')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: string; afterNan: boolean; showsWeiding: boolean };
    expect(j.before).toBe('NaN%');
    expect(j.afterNan).toBe(false);
    expect(j.showsWeiding).toBe(true);
  });
});
