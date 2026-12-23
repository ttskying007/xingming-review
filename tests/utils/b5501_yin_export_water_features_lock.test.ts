/** B5501 —— waterFeaturesList/waterSourceBreakdown 导出零命中 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5501 导出水系明细', () => {
  it('① 52 条、来源拆分、首条类型中文化', () => {
    const h = html();
    // B5597：导出全量 ⇒ 52 条全列，不再"列前 10"
    expect(h).toContain('<h2>水系明细（共 52 条）</h2>');
    expect(h).toContain('来源：OSM 52 · DEM 推演 0');
    expect(h).toContain('1. 酉 664m 来水 湖泊（实测）');
  });
  it('② 不出现原始枚举 osm/lake', () => {
    const h = html();
    const i = h.indexOf('<h2>水系明细');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toContain('（osm）');
    expect(seg).not.toContain(' lake');
  });
});
