/**
 * B5424 —— 主穴 wuxingValidation 零读者（只在 notes 里一句话）
 *
 * details.wuxingValidation = { relation:'相克', scoreAdjustment:-15, isChuGua, sittingYuan... }
 * 导出候选表/构成/外煞都不消费，审计一直报「无读者」。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_xueScore')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5424 主穴五行校验', () => {
  it('① 结构化输出关系/三元龙/调整分/出卦', () => {
    const text = build({ results: [{ details: {
      bestPoints: [{ score: 50 }],
      wuxingValidation: {
        sittingMountain: '艮', facingMountain: '坤', sittingWuxing: '土', facingWuxing: '土',
        relation: '相克', sittingYuan: '天元龙', facingYuan: '人元龙', isChuGua: true,
        scoreAdjustment: -15, notes: '坐艮(土)向坤(土)，五行相克；出卦(天元龙对人元龙)',
      },
    } }] });
    expect(text).toContain('主穴五行校验');
    expect(text).toContain('相克');
    expect(text).toContain('天元龙 / 人元龙');
    expect(text).toContain('出卦 是');
    expect(text).toContain('评分调整 -15');
  });

  it('② 无字段不出空段', () => {
    expect(build({ results: [{ details: { bestPoints: [{ score: 50 }] } }] })).not.toContain('主穴五行校验');
  });
});
