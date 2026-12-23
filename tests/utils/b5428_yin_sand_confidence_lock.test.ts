/**
 * B5428 —— 阴宅导出砂法表漏掉 confidence（引擎有 0.6）
 *
 * extendedSands.sands[0].confidence=0.6；B5392 的砂法表只列
 * 砂名/方位/距穴/高差/吉凶/依据，置信度没上纸。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5428 阴宅砂法置信度', () => {
  it('① confidence 0.6 → 60%，列头有置信', () => {
    const text = build({ results: [{ details: { extendedSands: { sands: [{ name: '插耳', direction: '亥', distance: 147, relativeHeight: 5, tone: 'auspicious', confidence: 0.6, description: '护穴' }] } } }] });
    expect(text).toContain('砂法（共 1 条）');
    expect(text).toContain('置信');
    expect(text).toContain('60%');
  });

  it('② 真报告砂法行含 60%', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    expect(build(report)).toContain('60%');
  });
});
