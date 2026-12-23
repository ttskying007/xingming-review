/** B5489 —— 导出缺形家量化要素（xingjiaElements 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5489 导出形家要素', () => {
  it('① 真实报告 5 项全列', () => {
    expect(html()).toContain('<b>形家要素</b>：土形、青龙砂·反背、白虎砂·反背、来龙、穴星');
  });
  it('② 10 项全列（B5597：不再只列 8 项）', () => {
    const r = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8')).report;
    r.results[0].details.xingjiaElements = Array.from({ length: 10 }, (_, i) => ({ label: `要素${i + 1}` }));
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).toContain('要素1、要素2、要素3、要素4、要素5、要素6、要素7、要素8、要素9、要素10');
    expect(h).not.toContain('等 10 项');
  });
});
