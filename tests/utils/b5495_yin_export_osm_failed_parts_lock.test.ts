/** B5495 —— 导出把「只失败桥塔」写成「水系/道路未取到」 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const base = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return raw.report ?? raw;
};

describe('B5495 导出 OSM 失败范围', () => {
  it('① 仅桥塔失败：写失败部件，不诬告水系/道路', () => {
    const r = base();
    const d = r.results[0].details;
    d.osmDegraded = true;
    d.osmDegradedDetail = 'overpass timeout';
    d.osmFailedParts = ['桥塔'];
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).toContain('失败部件：桥塔');
    expect(h).toContain('其余部件不受影响');
    expect(h).not.toContain('水系/道路未取到');
  });
  it('② 无失败清单：保留原兜底文案', () => {
    const r = base();
    const d = r.results[0].details;
    d.osmDegraded = true;
    d.osmDegradedDetail = 'overall down';
    d.osmFailedParts = [];
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).toContain('水系/道路未取到');
  });
});
