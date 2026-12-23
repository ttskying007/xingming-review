/** B5520 —— xueHeatmap 只有图层，纸面零文字 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5520 导出穴区热度摘要', () => {
  it('① 网格/评分区间/有效格按真实报告输出', () => {
    expect(html()).toContain('<b>穴区热度</b>：24×24 格 · 评分 31–90 · 有效 576');
  });
  it('② 缺字段写 —，不印 NaN', () => {
    const r = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8')).report;
    r.results[0].details.xueHeatmap = { cols: 12, rows: 12 };
    const h = buildFengshuiPrintHTML(r, 'yin');
    const i = h.indexOf('<b>穴区热度</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).toContain('评分 —–—');
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
