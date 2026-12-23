/** B5505 —— 报告 HTML（命理/阳宅/导出面板）缺表格跨页与标题分页控制 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('src/utils/report_html.ts', 'utf8');

describe('B5505 报告 HTML 分页 CSS', () => {
  it('① 标题 avoid-after / 行 avoid-inside（表格本身允许跨页）/ 孤行控制', () => {
    expect(src).toContain('h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }');
    /**
     * B5594 —— **旧断言 `table, tr, td, th { break-inside: avoid }` 是行为变更的源头**：
     * 整表不拆页 ⇒ 31 行择日全表 / 158 字段风水表在 A4 放不下时被整体顶到下一页（前一页留白/叠字）。
     * 现在：table 允许断页，**行不许撕开**，表头逐页重复（thead display: table-header-group）。
     */
    expect(src).toContain('table { break-inside: auto; page-break-inside: auto; }');
    expect(src).toContain('tr, td, th { break-inside: avoid; page-break-inside: avoid; }');
    expect(src).toContain('thead { display: table-header-group; }');
    expect(src).toContain('p, li { orphans: 2; widows: 2; }');
    // 旧写法不得回归（整表不拆）
    expect(src).not.toContain('table, tr, td, th { break-inside: avoid; page-break-inside: avoid; }');
  });
  it('② 位于 @media print 块内', () => {
    const i = src.indexOf('@media print');
    const seg = src.slice(i, src.indexOf('}`;', i));
    expect(seg).toContain('page-break-after');
    expect(seg).toContain('page-break-inside');
    expect(seg).toContain('table-header-group');
  });
});
