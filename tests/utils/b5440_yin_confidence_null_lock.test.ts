/**
 * B5440 —— 砂法/城墙水 confidence=null 仍显示 0%（B5439 同族三处）
 *
 * `Number(null)=0` + `isFinite(0)` ⇒ 缺失置信被写成「0%」。
 * 导出砂法/城墙水、面板砂摘要都要先判 `!= null`。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5440 置信 null 收口', () => {
  it('① 砂法 confidence:null → —，不显示 0%', () => {
    const text = build({ results: [{ details: { extendedSands: { sands: [{ name: '插耳', tone: 'auspicious', confidence: null }] } } }] });
    expect(text).not.toContain('0%');
  });

  it('② 城墙水 confidence:null → —，不显示 0%', () => {
    const text = build({ results: [{ details: { waterExtended: { cityForms: [{ result: { form: '木城', confidence: null } }] } } }] });
    expect(text).not.toContain('0%');
  });
});
