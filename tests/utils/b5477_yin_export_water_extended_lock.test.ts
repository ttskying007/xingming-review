/** B5477 —— 导出缺 waterExtended 四个子块（天门地户/九曲/峡序/城墙水） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

describe('B5477 导出水形细节', () => {
  it('① 真实报告：天门地户与城墙水出现在打印 HTML', () => {
    const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
    const html = buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
    expect(html).toContain('<h2>天门地户</h2>');
    expect(html).toContain('天门开阔度 <b>51</b>');
    expect(html).toContain('地户关闭度 <b>15</b>');
    expect(html).toContain('城墙水形态（共 3 条）');
  });
  it('② 该段无 NaN/undefined 直出', () => {
    const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
    const html = buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
    const i = html.indexOf('<h2>天门地户</h2>');
    const seg = html.slice(i, html.indexOf('<h2>', i + 5));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
