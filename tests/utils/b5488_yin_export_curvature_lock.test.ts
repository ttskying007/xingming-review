/** B5488 —— 导出缺坡面形态统计（curvatureStats 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5488 导出坡面形态', () => {
  it('① 凸/凹/直比例与平均曲率按真实报告输出', () => {
    const h = html();
    expect(h).toContain('<b>坡面形态</b>：凸 0% / 凹 0% / 直 100%（平均曲率 -0.000008）');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<b>坡面形态</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
