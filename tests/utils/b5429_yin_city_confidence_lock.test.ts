/**
 * B5429 —— 阴宅城墙水表漏掉 confidence（引擎 result.confidence=0.7）
 *
 * B5392 的城墙水表列 序/水形/吉凶/弯曲数/平均转角/说明；
 * `waterExtended.cityForms[].result.confidence=0.7` 没有上纸。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5429 城墙水置信度', () => {
  it('① confidence 0.7 → 70%，列头有置信', () => {
    const text = build({ results: [{ details: { waterExtended: { cityForms: [{ result: { form: '木城', tone: 'inauspicious', bendCount: 0, avgTurnAngle: 10, confidence: 0.7, description: '直硬' } }] } } }] });
    expect(text).toContain('城墙水形态');
    expect(text).toContain('置信');
    expect(text).toContain('70%');
  });
});
