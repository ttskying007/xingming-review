/** B5500 —— 桥/塔/铁路/建筑导出零命中；补计数 + 最近 3 条 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5500 导出邻近要素', () => {
  it('① 四类计数与最近项（真实报告）', () => {
    const h = html();
    expect(h).toContain('<h2>邻近要素（OSM）</h2>');
    expect(h).toContain('<b>桥梁 114 处</b>');
    expect(h).toContain('未命名桥 465m');
    expect(h).toContain('<b>塔类 81 处</b>');
    expect(h).toContain('输电铁塔 253m');
    expect(h).toContain('<b>铁路 6 处</b>');
    expect(h).toContain('徐兰高速线 2476m');
    expect(h).toContain('<b>高建筑 2 处</b>');
    expect(h).toContain('合成验证建筑A 120m');
  });
  it('② 空列表不输出该组', () => {
    const r = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8')).report;
    r.results[0].details.osmRailways = [];
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).not.toContain('<b>铁路');
  });
});
