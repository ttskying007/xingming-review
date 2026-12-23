/** B5493 —— ancestorChain 全仓零读者；导出补祖山链 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5493 导出祖山链', () => {
  it('① 三节点海拔/距离/推断标记按真实报告输出', () => {
    expect(html()).toContain('<b>祖山链</b>：少祖山 142m·367m（推断） · 父山 144m·765m（推断） · 祖山 141m·1194m（推断）');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const i = h.indexOf('<b>祖山链</b>');
    const seg = h.slice(i, h.indexOf('</p>', i));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
