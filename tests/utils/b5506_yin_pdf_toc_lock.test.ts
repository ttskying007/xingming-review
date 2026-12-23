/** B5506 —— 风水打印报告缺目录（20+ h2 无锚点） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5506 打印目录', () => {
  it('① 每个 h2 有锚点，目录项与 h2 数量一致', () => {
    const h = html();
    const h2 = (h.match(/<a id="sec-\d+"><\/a><h2>/g) || []).length;
    const li = (h.match(/<li><a href="#sec-\d+">/g) || []).length;
    expect(h2).toBeGreaterThan(15);
    expect(li).toBe(h2);
    expect(h).toContain('<nav class="toc">');
    expect(h).toContain('href="#sec-1">综合评分</a>');
  });
  it('② 目录后强制分页 + 每个 h2 前都有锚点', () => {
    const h = html();
    expect(h).toContain('.toc { page-break-after: always; break-after: page;');
    expect((h.match(/<a id="sec-\d+"><\/a><h2>/g) || []).length).toBe((h.match(/<h2>/g) || []).length);
  });
});
