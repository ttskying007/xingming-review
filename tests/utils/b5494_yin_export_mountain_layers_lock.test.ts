/** B5494 —— mountainLayers 纸面无文字，导出补案山层 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5494 导出案山层', () => {
  it('① 近案/中案距离/海拔/高差/评分按真实报告输出', () => {
    expect(html()).toContain('<b>案山层</b>：近案 距120m/海拔147m/高差+5m/40分 · 中案 距210m/海拔151m/高差+9m/75分');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<b>案山层</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
