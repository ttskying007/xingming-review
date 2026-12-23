/**
 * B5314 —— 「报告模式」只有 6 节：大定/奇门六爻/六亲神煞/完整性看不到
 *
 * 综合报告（SummaryReportPanel）已有 13 块，报告模式（ReportLayout）仍是 6 节。
 * 本批复用 `EXTRA_SUMMARY_SECTIONS` 补 4 节，并保证**目录顺序 == 正文 DOM 顺序**
 *（与 B5300 同一把尺：分开维护就必须按源码位置对拍）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const LAYOUT = 'src/components/report/ReportLayout.tsx';
const NAV = 'src/components/report/shared/AnchorNav.tsx';

describe('B5314 报告模式内容对齐', () => {
  it('① 复用同一份渲染体，补 4 节', () => {
    const s = fs.readFileSync(LAYOUT, 'utf8');
    expect(s).toContain('EXTRA_SUMMARY_SECTIONS');
    expect(s).toContain("['dading', 'qimen', 'kinship', 'completeness'] as const");
  });

  it('② 目录顺序 == 正文顺序（静态 6 节 + 两个 map 插入位）', () => {
    const layout = fs.readFileSync(LAYOUT, 'utf8');
    // 4 个新节由 map 渲染（运行时 id = key），源码里没有字面量 <section id="dading">
    const staticIds = [...layout.matchAll(/<section id="([\w-]+)"/g)].map((m) => m[1]);
    expect(staticIds).toEqual(['bazi', 'ziwei-qizheng', 'numerology', 'dayun', 'validation', 'conclusion']);
    // map 插入位：前 2 个在 §3 之后、§4 之前；后 2 个在 §5 之后、§6 之前
    const i3b = layout.indexOf('§ 3b 大定数');
    const i4 = layout.indexOf('§ 4 百年大运');
    const i5b = layout.indexOf('§ 5b 六亲');
    const i6 = layout.indexOf('§ 6 综合结论');
    expect(i3b).toBeGreaterThan(-1);
    expect(i3b).toBeLessThan(i4);
    expect(i5b).toBeLessThan(i6);
    expect(layout.indexOf('EXTRA_LAYOUT_SECTIONS.slice(0, 2)')).toBeLessThan(i4);
    expect(layout.indexOf('EXTRA_LAYOUT_SECTIONS.slice(2)')).toBeLessThan(i6);

    const nav = [...fs.readFileSync(NAV, 'utf8').matchAll(/\{ id: "([\w-]+)"/g)].map((m) => m[1]);
    expect(nav).toEqual([
      'bazi', 'ziwei-qizheng', 'numerology', 'dading', 'qimen',
      'dayun', 'validation', 'kinship', 'completeness', 'conclusion',
    ]);
  });
});
