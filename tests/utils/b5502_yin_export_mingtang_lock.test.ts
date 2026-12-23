/** B5502 —— 明堂几何（面积/形状/开阔度/坡度）导出零命中 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5502 导出明堂', () => {
  it('① 面积/内外/形状/开阔度/坡度按真实报告输出', () => {
    expect(html()).toContain('<h2>明堂</h2>');
    expect(html()).toContain('面积 3.9万㎡ · 内 0.5万㎡ · 外 3.4万㎡ · 形状 圆形 · 开阔度 100% · 平均坡度 1.6°');
  });
  it('② 缺字段写 — 不出 NaN/undefined', () => {
    const r = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8')).report;
    r.results[0].details.mingTang = { shape: '方形' };
    const h = buildFengshuiPrintHTML(r, 'yin');
    const seg = h.slice(h.indexOf('<h2>明堂</h2>'), h.indexOf('</p>', h.indexOf('<h2>明堂</h2>')));
    expect(seg).toContain('面积 —');
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
