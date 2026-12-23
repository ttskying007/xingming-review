/**
 * B5431 —— 历史报告龙真伪 evidence 仍写「最优 57 分」，候选表是 73
 *
 * B5402 只修了引擎重算；旧 JSON/缓存里的 evidence 不会自动更新。
 * 显示层应以当前 bestPoints[0].score 重写「最优 N 分」。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_fiveEval')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5431 龙真伪 evidence 与候选分同步', () => {
  it('① 旧 evidence 57 被当前 73 重写', () => {
    const text = build({ results: [{ details: {
      bestPoints: [{ score: 73 }],
      dragonAuthenticity: { verdict: '真', confidence: 0.65, evidence: '以穴辨之：穴候选 5（最优 57 分，分数平平）' },
    } }] });
    expect(text).toContain('最优 73 分');
    expect(text).not.toContain('最优 57 分');
  });

  it('② 无 bestPoints 时保留原 evidence', () => {
    const text = build({ results: [{ details: { dragonAuthenticity: { verdict: '真', confidence: 0.6, evidence: '最优 55 分' } } }] });
    expect(text).toContain('最优 55 分');
  });
});
