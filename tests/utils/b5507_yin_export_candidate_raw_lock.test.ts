/** B5507 —— candidateCount（筛前原始）与 xueFilterStats.kept（评估后）不同时必须都写 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const base = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return raw.report ?? raw;
};

describe('B5507 原始候选与评估候选', () => {
  it('① 不同时写「原始候选 46 · 候选 10/12 个」', () => {
    const r = base();
    r.results[0].details.candidateCount = 46;
    r.results[0].details.xueFilterStats = { total: 12, kept: 10, noVeinProximity: 34 };
    const h = buildFengshuiPrintHTML(r, 'yin');
    expect(h).toContain('原始候选 46 · 候选 10/12 个 · 剔除远脉 34');
  });
  it('② 相等时不重复（真实报告 10=10）', () => {
    const h = buildFengshuiPrintHTML(base(), 'yin');
    expect(h).toContain('候选 10 个');
    expect(h).not.toContain('原始候选 10');
  });
});
