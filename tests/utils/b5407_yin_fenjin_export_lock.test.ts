/**
 * B5407 —— 阴宅导出候选表不显示 `fenjinAdvisory`（兼向分金）
 *
 * 现场：真报告 #2 有「巽山兼辰：财退损丁…」分金断语，面板 1170 行有展示，
 * 导出候选穴位表只列 score/weighted/.../notes，整条分金语证在纸上不可见。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5407 阴宅分金导出', () => {
  it('① 有 fenjinAdvisory 时输出分金段（含 tag/text/source/passageId）', () => {
    const text = build({ results: [{ details: { bestPoints: [{
      score: 56, sittingFacing: '坐巽向乾',
      fenjinAdvisory: { tag: '巽山兼辰', text: '财退损丁，人命官非', source: '二十四山罗经', passageId: 'ESSLJ_021' },
    }] } }] });
    expect(text).toContain('兼向分金（仅语证，不计分）');
    expect(text).toContain('坐巽向乾');
    expect(text).toContain('巽山兼辰');
    expect(text).toContain('财退损丁');
    expect(text).toContain('二十四山罗经·ESSLJ_021');
  });

  it('② 真报告 #2「巽山兼辰」出现在导出', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    expect(build(report)).toContain('巽山兼辰');
  });

  it('③ 无分金字段时不出现空段', () => {
    const text = build({ results: [{ details: { bestPoints: [{ score: 50 }] } }] });
    expect(text).not.toContain('兼向分金');
  });
});
