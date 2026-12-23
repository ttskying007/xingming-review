/**
 * B5413 —— 条文原文标题写死「列前 10」，只有 3 条时也这么写
 *
 * 现场：`clauseEvidence` 的原文小节：
 *   `<h4>条文原文（共 3 条，列前 10）</h4>`
 * 3 < 10，标题自相矛盾；应在真正截断时才写「列前 10」。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const section = { id: 'yin_clause', title: '条文证据链', category: 'yin' as const, componentKey: 'clauseEvidence', defaultEnabled: true, estimatedPages: 3 };
const passages = (n: number) => Array.from({ length: n }, (_, i) => ({
  passageId: `P_${i}`, passageText: `条文${i}`, source: '疑龙经', chapter: '上篇', dimension: 'dragon', scoreDelta: 1, confidence: 0.9,
}));
const build = (n: number) => buildFengshuiSectionBlocks({ type: 'yin', data: { passageEvidence: passages(n) }, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5413 条文原文标题', () => {
  it('① 少于 10 条时不写「列前 10」', () => {
    const text = build(3);
    expect(text).toContain('条文原文（共 3 条）');
    expect(text).not.toContain('条文原文（共 3 条，列前 10）');
  });

  it('② 25 条原文全出（B5596：导出全量，不再"列前 10"）', () => {
    const text = build(25);
    expect(text).toContain('条文原文（共 25 条）');
    expect(text).not.toContain('列前 10');
    expect(text).toContain('条文24');
  });
});
