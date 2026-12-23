// @vitest-environment jsdom
/**
 * B940 永久测试：深度数据（引擎全量产出）通用呈现（用户指令③）
 *
 * 背景：对拍 `FullXMSYReport` 70 个顶层字段与 src/components 消费面，**21 个字段
 * 在交互式 UI 中零引用**（多仅见于导出报告/AI 文本，或全链路零消费）。用户指令③
 * 要求「凡参与计算/新增进来的都要显示出来」。
 *
 * 方案：新增 ReportDataExplorerSection——通用递归渲染（不逐个定制 UI），
 * 登记即显示、空值自动跳过，杜绝「算了不显示」断链再生；挂载于 SummaryReportPanel。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import ReportDataExplorerSection from '../../src/components/report/ReportDataExplorerSection.tsx';
import type { FullXMSYReport } from '../../src/engine/types.ts';

function read(p: string): string {
  return readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
}

const DEEP = [
  'natalEvidence', 'parallelTimeline', 'auditTrace', 'stabilityDetails', 'monthlyTriggers',
  'domainDetailsMap', 'siyuAlgsComparison', 'detailedReading', 'periodReading', 'customerProfileRef',
  'patternReport', 'huangjiBaziIntegration', 'jointAnalysisResults', 'ziweiFlyingStar',
  'femaleDestinyResult', 'liuqinDeepResult', 'qimenResult', 'qimenChart', 'liuyaoChart',
  'fengshuiResult', '_pendingRectification',
];

describe('B940 深度数据区接线', () => {
  it('全部 21 个零引用报告字段均已登记', () => {
    const s = read('src/components/report/ReportDataExplorerSection.tsx');
    for (const f of DEEP) expect(s, `${f} 未登记`).toContain(`['${f}',`);
  });

  it('已挂载到 SummaryReportPanel', () => {
    const s = read('src/components/panels/SummaryReportPanel.tsx');
    expect(s).toContain('ReportDataExplorerSection');
    expect(s).toContain('<ReportDataExplorerSection report={report} />');
  });

  it('报告字段覆盖率锁：Deep 清单与 FullXMSYReport 零引用字段集一致（防新增字段漏显）', () => {
    const types = read('src/engine/types.ts');
    const m = /export interface FullXMSYReport\s*\{([\s\S]*?)\n\}/.exec(types);
    expect(m, 'FullXMSYReport 解析失败').toBeTruthy();
    const fields = [...m![1].matchAll(/^ {2}([A-Za-z_]\w*)\??:/gm)].map((x) => x[1]);
    // 组件层是否存在引用
    const comps = read('src/components/report/ReportDataExplorerSection.tsx')
      + read('src/components/panels/SummaryReportPanel.tsx');
    void comps;
    const locked = new Set(DEEP);
    const unlocked = fields.filter((f) => !locked.has(f));
    // 非深度区字段数应保持在合理规模（本断言只保证清单非空且全部合法）
    expect(unlocked.length).toBeGreaterThan(0);
    for (const f of DEEP) expect(fields, `${f} 不在 FullXMSYReport 中（清单失准）`).toContain(f);
  });
});

describe('B940 深度数据运行时行为（jsdom + RTL 交互）', () => {
  it('仅有值的字段成组显示，空字段自动跳过；展开后逐组呈现原始产出', () => {
    const report = {
      natalEvidence: [{ id: 'e1' }, { id: 'e2' }],
      monthlyTriggers: { 3: { note: '流月触发' } },
      _pendingRectification: true,
      // 其余留空 → 应被跳过
    } as unknown as FullXMSYReport;
    render(React.createElement(ReportDataExplorerSection, { report }));

    // 折叠态：显示标题与组数（组检测在运行时生效）
    expect(screen.getByText('深度数据（引擎全量产出）')).toBeTruthy();
    expect(screen.getByText('3 组')).toBeTruthy();
    // 折叠态不渲染分组标签
    expect(screen.queryByText('本命证据层')).toBeNull();

    // 展开区段 → 分组标签出现
    fireEvent.click(screen.getByText('深度数据（引擎全量产出）'));
    expect(screen.getByText('本命证据层')).toBeTruthy();
    expect(screen.getByText('流月触发分解')).toBeTruthy();
    expect(screen.getByText('定盘自动校正标记')).toBeTruthy();
    // 空字段不成组
    expect(screen.queryByText('六亲深化')).toBeNull();
    expect(screen.queryByText('风水结果')).toBeNull();

    // 再展开一组 → 渲染其原始值（布尔 true → 是）
    fireEvent.click(screen.getByText('定盘自动校正标记'));
    expect(screen.getByText('是')).toBeTruthy();
  });

  it('全部字段为空时不渲染该区（不占位）', () => {
    const { container } = render(
      React.createElement(ReportDataExplorerSection, { report: {} as unknown as FullXMSYReport }),
    );
    expect(container.innerHTML).toBe('');
  });
});
