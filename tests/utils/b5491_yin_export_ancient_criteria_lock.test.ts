/** B5491 —— 导出缺评分古籍判据（ancientScoringCriteria 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5491 导出古籍判据', () => {
  it('① 五维判据与古籍引文都在', () => {
    const h = html();
    expect(h).toContain('<h2>评分古籍判据</h2>');
    expect(h).toContain('<b>龙</b>：龙脉宜起伏有致、节节生峰');
    expect(h).toContain('《撼龙经》');
    expect(h).toContain('<b>砂</b>：砂手宜左右环抱');
    expect(h).toContain('<b>向</b>：');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<h2>评分古籍判据</h2>');
    const seg = h.slice(i, h.indexOf('<h2>', i + 5));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
