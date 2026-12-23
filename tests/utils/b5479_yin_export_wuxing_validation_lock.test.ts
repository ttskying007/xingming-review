/** B5479 —— 导出缺「主穴五行校验」（wuxingValidation 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5479 导出五行校验', () => {
  it('① 坐向/关系/三元龙/出卦/调分都在', () => {
    const h = html();
    expect(h).toContain('<h2>主穴五行校验</h2>');
    expect(h).toContain('<b>坐山</b>：艮');
    expect(h).toContain('<b>朝向</b>：坤');
    expect(h).toContain('<b>五行关系</b>：比和');
    expect(h).toContain('天元龙 / 天元龙');
    expect(h).toContain('<b>出卦</b>：否');
    expect(h).toContain('<b>评分调整</b>：+5');
  });
  it('② 段内无 NaN/undefined', () => {
    const h = html();
    const seg = h.slice(h.indexOf('<h2>主穴五行校验</h2>'), h.indexOf('<h2>', h.indexOf('<h2>主穴五行校验</h2>') + 5));
    expect(seg).not.toMatch(/NaN|undefined/);
  });
});
