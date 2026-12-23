/** B5492 —— 导出缺龙脉特征（dragonFeatures 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5492 导出龙脉特征', () => {
  it('① 入首形态与龙身证佐按真实报告输出', () => {
    const h = html();
    expect(h).toContain('<b>入首形态</b>：横入（入首与坐向夹角 73°');
    expect(h).toContain('<b>龙身证佐</b>：束气 有');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<b>入首形态</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
