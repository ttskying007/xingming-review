/** B5496 —— displayFeatures 独立星峰只有图层，导出补文字 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5496 导出独立星峰', () => {
  it('① 三峰标签/分数/相关性按真实报告输出', () => {
    expect(html()).toContain('<b>独立星峰</b>：祖山·右弼 80分（相关 38）、少祖山·右弼 80分（相关 38）、父山·文曲 55分（相关 28）');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<b>独立星峰</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
