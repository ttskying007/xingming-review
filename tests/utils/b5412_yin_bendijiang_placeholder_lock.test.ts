/**
 * B5412 —— 本地姜「未产出」被写成「请先在面板完成分析」
 *
 * 现场：fresh 报告 `details.bendijiang` 缺失时输出
 * 「本地姜峦头诀数据未生成：请先在对应面板完成分析后再导出。」
 * 但分析已经完成，只是主龙路径不足/无主脉时引擎跳过——误导用户去重复操作。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_bendijiang')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5412 本地姜未产出文案', () => {
  it('① 无字段：说未包含/未产出，不叫用户重新分析', () => {
    const text = build({ results: [{ details: {} }] });
    expect(text).toContain('未包含该数据');
    expect(text).not.toContain('请先在对应面板完成分析');
  });

  it('② 有字段但无判据：说本次未产出判据', () => {
    const text = build({ results: [{ details: { bendijiang: { sanwei: { checks: [] }, gorgePredictions: [] } } }] });
    expect(text).toContain('本次分析未产出判据');
    expect(text).toContain('不是加载失败');
    expect(text).not.toContain('请先在对应面板完成分析');
  });
});
