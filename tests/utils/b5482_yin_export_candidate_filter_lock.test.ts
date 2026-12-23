/** B5482 —— 导出缺候选筛选过程（xueFilterStats 零命中） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const base = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return raw.report ?? raw;
};

describe('B5482 导出候选筛选', () => {
  it('① 真实报告：候选 10 个', () => {
    const h = buildFengshuiPrintHTML(base(), 'yin');
    expect(h).toContain('<h2>候选筛选</h2>');
    expect(h).toContain('候选 10 个');
  });
  it('② 有剔除/抽样/合成跳过时逐项写明（固定输入）', () => {
    const r = base();
    r.results[0].details.xueFilterStats = { total: 46, kept: 10, noVeinProximity: 36, cappedFrom: 500, evaluated: 120, synthSkip: true };
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).toContain('候选 10/46 个 · 剔除远脉 36 · 范围过大已抽样评估 120/500 · 合成脉兜底跳过邻近剔除');
  });
});
