/**
 * B5406 —— 阴宅「卫星区位」漏掉 `searchRadiusKm`（fresh 报告没有分析半径）
 *
 * 现场：useYinAnalysis 请求字段是 `searchRadiusKm`；导出只读 `input.radiusKm`，
 * 所以 fresh 报告 `input={... searchRadiusKm:1}` 时「分析半径」整行消失。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_satellite')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5406 卫星区位半径', () => {
  it('① searchRadiusKm 被读入「分析半径」', () => {
    const text = build({ input: { latitude: 34.6, longitude: 112.4, magnitude: 1, searchRadiusKm: 3, facing: 180 } });
    expect(text).toContain('分析半径 3 km');
    expect(text).toContain('立向 180°');
  });

  it('② 旧 radiusKm 仍兼容', () => {
    const text = build({ input: { latitude: 34.6, longitude: 112.4, radiusKm: 2, facing: 90 } });
    expect(text).toContain('分析半径 2 km');
  });

  it('③ 真报告旧字段 radiusKm=2 不回归', () => {
    // 旧存档 input.radiusKm=2；与新字段并存时优先旧字段
    const text = build({ input: { latitude: 34.6, longitude: 112.4, radiusKm: 2, searchRadiusKm: 9 } });
    expect(text).toContain('分析半径 2 km');
    expect(text).not.toContain('9 km');
  });
});
