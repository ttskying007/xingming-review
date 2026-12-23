/**
 * B5405 —— 阴宅两处「加权」同词不同值（52 vs 66）
 *
 * 现场（真算）：#1 `rawWeightedScore=52`（调整后），`scoreExplanation.weightedBase=66`（调整前）；
 * 顶部表头写「加权分 52」，下面构成表头写「加权 66」——同一份报告两个「加权」。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5405 阴宅加权口径', () => {
  it('① 顶部「加权(调整后)」与构成「基础加权」分列，52/66 不混淆', () => {
    const text = build({ results: [{ details: { candidateCount: 1, bestPoints: [{
      score: 40, rawWeightedScore: 52,
      scoreExplanation: {
        weightedBase: 66,
        adjustments: [{ kind: 'OSM 水系调整', points: -6 }, { kind: '向不合龙', points: -10 }],
        floor: { from: 52, to: 40, reason: '明堂不纳气' },
        final: 52,
      },
    }] } }] });
    expect(text).toContain('加权(调整后)');
    expect(text).toContain('基础加权');
    expect(text).toContain('#1 40 52');
    expect(text).toContain('#1 66');
    // 不再出现两个同名的「加权」
    expect(text).not.toMatch(/\b加权\b/);
  });
});
