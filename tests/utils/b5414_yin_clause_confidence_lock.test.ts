/**
 * B5414 —— 条文置信度量纲混用：0.9 显示 90%，但 90 会显示 9000%
 *
 * 现场：`clauseEvidence` 只做 `*100`；真实报告是 0–1，但历史/外部 JSON 若已是 90，
 * 纸面会出现 9000%。与 B5350「量纲在入口归一」同族。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const section = { id: 'yin_clause', title: '条文证据链', category: 'yin' as const, componentKey: 'clauseEvidence', defaultEnabled: true, estimatedPages: 3 };
const build = (confidence: number) => buildFengshuiSectionBlocks({ type: 'yin', sections: [section], data: { passageEvidence: [{
  passageId: 'P1', passageText: '条文', source: '疑龙经', chapter: '上篇', dimension: 'dragon', scoreDelta: 1, confidence,
}] } })[0].bodyHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5414 条文置信度量纲', () => {
  it('① 0.9 → 90%，90 → 90%（不是 9000%）', () => {
    expect(build(0.9)).toContain('90%');
    expect(build(90)).toContain('90%');
    expect(build(90)).not.toContain('9000%');
  });

  it('② 缺失/非法 → —，不显示 NaN%', () => {
    const text = buildFengshuiSectionBlocks({ type: 'yin', sections: [section], data: { passageEvidence: [{ passageId: 'P1', passageText: 'x', confidence: 'abc' as never }] } })[0].bodyHtml;
    expect(text).toContain('—');
    expect(text).not.toContain('NaN%');
  });
});
