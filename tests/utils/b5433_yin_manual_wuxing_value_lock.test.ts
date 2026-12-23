/**
 * B5433 —— 手动修正当前值漏了 wuxing（五星判形）
 *
 * B5423 的常见值覆盖 8 个键；B5430 补水口；`wuxing` 仍只有要素名，
 * 引擎 `xingjiaElements` 里已有 `xj_mountain_shape` label「土形」。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_manual')!;
const build = (details: Record<string, unknown>) => buildFengshuiSectionBlocks({ type: 'yin', data: { results: [{ details }] }, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5433 五星判形当前值', () => {
  it('① wuxing 从 xingjiaElements 取 label', () => {
    const text = build({
      manualOverrides: ['wuxing'],
      xingjiaElements: [{ id: 'xj_mountain_shape', type: 'mountain_shape', label: '土形' }],
    });
    expect(text).toContain('五星判形');
    expect(text).toContain('土形');
    expect(text).toContain('手动修正当前值');
  });

  it('② 没有 xingjiaElements 时不出值', () => {
    const text = build({ manualOverrides: ['wuxing'] });
    expect(text).toContain('五星判形');
    expect(text).not.toContain('手动修正当前值');
  });
});
