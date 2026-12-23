/** B5478 —— 导出缺「龙法深化」（入首/九势/缠护/龙真伪） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiPrintHTML } from '../../src/utils/fengshui_pdf_export';

const html = () => {
  const raw = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b4235_report_with_buildings.json', 'utf8'));
  return buildFengshuiPrintHTML(raw.report ?? raw, 'yin');
};

describe('B5478 导出龙法深化', () => {
  it('① 入首/龙势/缠护/龙真伪都在', () => {
    const h = html();
    expect(h).toContain('<h2>龙法深化</h2>');
    expect(h).toContain('潜龙入首（65%）');
    expect(h).toContain('领群龙（85%）');
    expect(h).toContain('<b>缠护</b>：');
    expect(h).toContain('<b>龙真伪</b>：真（65%）');
  });
  it('② evidence 的「最优 N 分」按当前候选分重写（57→73）', () => {
    const seg = html().slice(html().indexOf('<h2>龙法深化</h2>'));
    expect(seg).toContain('最优 73 分');
    expect(seg).not.toContain('最优 57 分');
  });
});
