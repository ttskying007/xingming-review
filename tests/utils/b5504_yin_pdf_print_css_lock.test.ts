/** B5504 —— 风水打印 HTML 缺分页 CSS：标题落页脚、表格跨页撕开 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5504 打印分页 CSS', () => {
  it('① 标题 avoid-after / 表格图 avoid-inside / 孤行控制', () => {
    const h = html();
    expect(h).toContain('h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }');
    expect(h).toContain('table, tr, td, th, img { break-inside: avoid; page-break-inside: avoid; }');
    expect(h).toContain('p, li { orphans: 2; widows: 2; }');
  });
  it('② 规则在 @media print 内（屏幕预览不受影响）', () => {
    const h = html();
    const i = h.indexOf('@media print');
    expect(i).toBeGreaterThan(0);
    expect(h.slice(i, h.indexOf('</style>', i))).toContain('page-break-after');
  });
});
