/**
 * B5387 —— 阴宅「手动干预记录」印英文键 / 漏读 corrections
 *
 * 现场：`details.manualOverrides` 是 `['facing','dragonVein']` 这样的要素键数组，
 * 旧实现 `fsSection` 直接输出 `<li>facing</li>`；`details.corrections`（moveXue 等）
 * 完全没读，因此有校正补丁时仍写「本次分析无手动干预记录」。
 *
 * 修：manualOverrides → 中文要素名；corrections → 类型中文 + 说明/时间表。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_manual')!;
const build = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({
  type: 'yin', data: { results: [{ details }] }, sections: [section],
})[0].bodyHtml;

describe('B5387 阴宅手动干预记录', () => {
  it('① manualOverrides 要素键翻中文，不再印 facing/dragonVein', () => {
    const html = build({ manualOverrides: ['facing', 'dragonVein', 'sand:qinglong'] });
    expect(html).toContain('本次手动修正 3 项要素：朝向、龙脉、青龙砂');
    expect(html).not.toContain('facing');
    expect(html).not.toContain('dragonVein');
    expect(html).not.toContain('sand:qinglong');
  });

  it('② corrections 校正补丁不再被当成「无手动干预」', () => {
    const html = build({
      corrections: [{ type: 'moveXue', note: '左移 5m', appliedAt: '2026-11-30T10:00:00Z' }],
    });
    expect(html).toContain('本次含 1 条人工校正记录');
    expect(html).toContain('穴位移动');
    expect(html).toContain('左移 5m');
    expect(html).not.toContain('T10:00:00Z');
    expect(html).toContain('2026/11/30');
    expect(html).not.toContain('本次分析无手动干预记录');
    expect(html).not.toContain('moveXue');
  });

  it('③ 三类都无时才写无手动干预', () => {
    const html = build({});
    expect(html).toContain('本次分析无手动干预记录');
  });
});
