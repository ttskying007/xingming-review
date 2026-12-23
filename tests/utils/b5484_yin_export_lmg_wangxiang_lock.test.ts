/** B5484 —— 导出缺禄马贵人/旺相（理气方位参考） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5484 导出理气参考', () => {
  it('① 禄马贵人按真实报告输出', () => {
    const h = html();
    expect(h).toContain('<h2>理气参考</h2>');
    expect(h).toContain('禄 寅方（未得水） · 马 申方（未得水） · 贵人 丑·未方（评分 39）');
  });
  it('② 旺相按真实报告输出', () => {
    expect(html()).toContain('衰山旺向 · 9运 · 旺星 九紫弼星 · 生气 一白贪狼 · 评分 55');
  });
});
