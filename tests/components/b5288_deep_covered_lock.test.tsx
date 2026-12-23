// @vitest-environment jsdom
/**
 * B5288 —— 深度数据区与「综合报告」新面板重叠：已上屏的字段不再重复展开原始 JSON
 *
 * B5275–B5287 把七政限运神煞/近 10 年、奇门盘、六爻盘、六亲深化补成了人读面板；
 * 本区此前仍把这几个字段整棵对象再递归展开一遍（重复 + 易漂移）。
 * 现在改为「指路」：写明对应面板名，不渲染原始结构；其它未覆盖字段照旧展开。
 */
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'node:fs';
import React from 'react';
import ReportDataExplorerSection from '../../src/components/report/ReportDataExplorerSection.tsx';
import type { FullXMSYReport } from '../../src/engine/types.ts';

describe('B5288 深度数据去重', () => {
  it('① 源码：覆盖清单含 6 个字段，且 DEEP_FIELDS 登记不删（B940 覆盖锁仍成立）', () => {
    const s = fs.readFileSync('src/components/report/ReportDataExplorerSection.tsx', 'utf8');
    for (const k of ['qizhengXianShensha', 'qizhengRecentYears', 'qimenResult', 'qimenChart', 'liuyaoChart', 'liuqinDeepResult']) {
      expect(s).toContain(`${k}:`);
      expect(s).toContain(`['${k}',`);
    }
  });

  it('② 运行时：覆盖字段只给「指路」，其它字段仍可展开', () => {
    const report = {
      qizhengRecentYears: [{ year: 2026, ganZhi: '丙午', limitPalace: '命宫', score: 72, shenshaNames: [], shenshaCount: 0 }],
      liuqinDeepResult: { overallScore: 64, summary: '六亲' },
      monthlyTriggers: { 3: { months: [{ month: 1, level: '平', summary: '流月' }] } },
    } as unknown as FullXMSYReport;
    render(React.createElement(ReportDataExplorerSection, { report }));

    // 展开
    fireEvent.click(screen.getByText('深度数据（引擎全量产出）'));
    expect(screen.getByText(/已在上方面板呈现（此处不重复展开）/)).toBeTruthy();
    expect(screen.getByText(/七政四余/)).toBeTruthy();
    expect(screen.getByText(/六亲 · 神煞 · 格局/)).toBeTruthy();
    // 覆盖字段不再作为可展开分组出现
    expect(screen.queryByText('qizhengRecentYears')).toBeNull();
    expect(screen.queryByText('liuqinDeepResult')).toBeNull();
    // 未覆盖字段照旧
    expect(screen.getByText('monthlyTriggers')).toBeTruthy();
    // 计数写明「2 组已在上面板呈现」
    expect(screen.getByText(/2 组已在上面板呈现/)).toBeTruthy();
  });
});
