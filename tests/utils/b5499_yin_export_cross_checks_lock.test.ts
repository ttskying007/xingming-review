/** B5499 —— 卫星/影像交叉校验导出零命中；不可用必须明写 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5499 导出交叉校验', () => {
  it('① 三项不可用都明写「不可用」+ 原因', () => {
    const h = html();
    expect(h).toContain('<h2>交叉校验（卫星/影像）</h2>');
    expect(h).toContain('<b>水体交叉</b>：不可用');
    expect(h).toContain('仅 OSM 水体展示，未交叉校验');
    expect(h).toContain('<b>建筑覆盖交叉</b>：不可用');
    expect(h).toContain('建筑覆盖交叉校验跳过');
    expect(h).toContain('<b>植被交叉</b>：不可用');
    expect(h).toContain('童山交叉校验跳过');
  });
  it('② 可用时输出数值，需人工核对有标记', () => {
    const r = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8')).report;
    const d = r.results[0].details;
    d.buildingCoverageCross = { status: 'available', imageBuiltRatio: 0.42, osmBuildingCount: 7, needsManualCheck: true, note: '影像与 OSM 有差异' };
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).toContain('<b>建筑覆盖交叉</b>：可用（影像建成占比 42% · OSM 建筑 7 处）');
    expect(h).toContain('需人工核对');
  });
});
