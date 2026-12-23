/** B5498 —— OSM 水体/道路导出零命中；补计数 + 最近 3 条（去重） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5498 导出 OSM 实测要素', () => {
  it('① 水体/道路计数与最近项（真实报告）', () => {
    const h = html();
    expect(h).toContain('<h2>实测要素（OSM）</h2>');
    expect(h).toContain('<b>水体 52 处</b>');
    expect(h).toContain('未命名水体（运河）距 420m');
    expect(h).toContain('<b>道路 984 条</b>');
    expect(h).toContain('广利街（支路）距 128m');
  });
  it('② 同距同名水体不重复出现', () => {
    const h = html();
    const seg = h.slice(h.indexOf('<b>水体 52 处</b>'), h.indexOf('</p>', h.indexOf('<b>水体 52 处</b>')));
    const n = (seg.match(/未命名水体（运河）距 420m/g) || []).length;
    expect(n).toBe(1);
  });
});
