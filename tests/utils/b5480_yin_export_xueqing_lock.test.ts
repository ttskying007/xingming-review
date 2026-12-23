/** B5480 —— 导出缺「穴情证佐」（天心十道/毡唇/明堂聚气/分金） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5480 导出穴情证佐', () => {
  it('① 四项证佐按真实报告数值输出', () => {
    const h = html();
    expect(h).toContain('<h2>穴情证佐</h2>');
    expect(h).toContain('<b>天心十道</b>：2/4 向');
    expect(h).toContain('<b>毡唇</b>：60m 缓降平台');
    expect(h).toContain('<b>明堂聚气</b>：52/100（四象封闭 64%）');
    expect(h).toContain('<b>分金透出</b>：坤山·正分金');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const seg = h.slice(h.indexOf('<h2>穴情证佐</h2>'), h.indexOf('<h2>', h.indexOf('<h2>穴情证佐</h2>') + 5));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
