/** B5486 —— 导出缺三合取吉（sanheComprehensive 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5486 导出三合取吉', () => {
  it('① 分数 + 三合水法 + 依据都在', () => {
    const h = html();
    expect(h).toContain('<b>三合取吉</b>：64分（三合水法 53 分） · 三合水法：来水胎(胎水，平)');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<b>三合取吉</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
