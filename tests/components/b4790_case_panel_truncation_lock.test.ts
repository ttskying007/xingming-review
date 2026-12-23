// @vitest-environment jsdom
/**
 * B4790 —— 命例对比面板：每节最多列 8 条（断诀 5 条）却**没有任何提示**。
 *
 * 现场（`audit:panel-truncation`）：`CaseComparisonView` 有 7 处 `.slice(0, 8)` / `.slice(0, 5)`，
 * 而 `summary.sections` 是**真的渲染在界面上**（L724-736）—— 用户会把「列前 8」读成「一共就 8 条」。
 * 这与 B4571（导出截断）同族，但发生在**面板内**。
 *
 * 判据：① 类型带 `total` ② 每个截断点都传 `total` ③ 渲染出「列前 N 条」④ `trunc-ok` 注释在场
 * ⑤ 审计未标注数**下降**（棘轮只许降）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { render, cleanup } from '@testing-library/react';
import React from 'react';
import { MultiSystemCard } from '../../src/components/panels/case/CaseComparisonView';

const P = 'src/components/panels/case/CaseComparisonView.tsx';
const SRC = fs.readFileSync(P, 'utf8');

describe('B4790 命例对比面板截断可见', () => {
  it('① 类型带 `total`（缺省不显示，未截断的节不受影响）', () => {
    expect(SRC).toMatch(/export interface MultiSystemSection \{[\s\S]{0,400}total\?: number;/);
    // 反证：不许把它做成必填（现有调用方没传 total 也应编译通过）
    expect(SRC).not.toMatch(/export interface MultiSystemSection \{[\s\S]{0,400}\n\s+total: number;/);
  });

  it('② 每个截断点都必须传 `total`（漏一个就有一节悄悄截断）', () => {
    for (const arr of ['r.ziweiPatterns', 'tr.clauses', 'sr.clauses', 'hr.yearlyScores', 'dr.luck', 'r.patterns', 'dr.duanjue']) {
      const re = new RegExp(`total:\\s*${arr.replace(/\./g, '\\.')}\\.length,`);
      expect(SRC).toMatch(re);
    }
  });

  it('③ 渲染出「列前 N 条」（且只在真截断时显示）', () => {
    expect(SRC).toContain('data-testid="case_section_truncated"');
    expect(SRC).toContain('（列前 {sec.items.length} 条）');
    // 条件：total 是数字且大于实际条数
    expect(SRC).toMatch(/typeof sec\.total === "number" && sec\.total > sec\.items\.length/);
  });

  it('④ 每处截断都有 `trunc-ok` 注释（否则下一轮审计仍会红）', () => {
    const n = (SRC.match(/trunc-ok:/g) ?? []).length;
    expect(n).toBeGreaterThanOrEqual(6);
  });

  it('④b 真渲染：真截断显示「列前 N 条」，未截断不显示', () => {
    const truncated = render(React.createElement(MultiSystemCard, {
      summary: {
        title: '紫微斗数',
        rows: [],
        sections: [{ title: '紫微格局（12）', total: 12, items: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }],
      },
    } as never));
    const chip = truncated.container.querySelector('[data-testid="case_section_truncated"]');
    expect(chip).not.toBeNull();
    expect(chip!.textContent).toContain('列前 8 条');
    expect(truncated.container.textContent).toContain('紫微格局（12）');
    cleanup();

    // 反证：total 等于条数（没截断）⇒ 不许出现提示
    const full = render(React.createElement(MultiSystemCard, {
      summary: { title: 'x', rows: [], sections: [{ title: '全量（3）', total: 3, items: ['a', 'b', 'c'] }] },
    } as never));
    expect(full.container.querySelector('[data-testid="case_section_truncated"]')).toBeNull();
    cleanup();

    // 反证：total 缺省（旧调用方）⇒ 也不显示
    const legacy = render(React.createElement(MultiSystemCard, {
      summary: { title: 'x', rows: [], sections: [{ title: '旧', items: ['a'] }] },
    } as never));
    expect(legacy.container.querySelector('[data-testid="case_section_truncated"]')).toBeNull();
    cleanup();
  });

  it('⑤ 棘轮：审计未标注数必须 = 0（B4815 正则标记 + B4816 JSX 计数表达式后）', async () => {
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs'], { encoding: 'utf8' });
    const m = out.match(/未标注列表截断\s*(\d+)/);
    expect(m).not.toBeNull();
    // B4791 把「已知字符串字段」的裁剪排除（155 → 143；未知上下文仍保守计为列表截断）
    expect(Number(m![1])).toBeLessThanOrEqual(0);
  });
});
