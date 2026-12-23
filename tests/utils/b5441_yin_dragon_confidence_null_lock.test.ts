/**
 * B5441 —— 龙法/龙真伪 confidence=null 仍显示 0%/NaN%
 *
 * 导出 `pct` 对 null 走 Number(null)=0 → （0%）；
 * 面板龙真伪直接 `Math.round(confidence*100)` → NaN%。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5441 龙法置信 null', () => {
  it('① 龙真伪 confidence:null 不出 0%', () => {
    const text = build({ results: [{ details: { dragonAuthenticity: { verdict: '真', confidence: null, evidence: 'e' } } }] });
    expect(text).toContain('龙真伪 真');
    expect(text).not.toContain('0%');
  });
});
