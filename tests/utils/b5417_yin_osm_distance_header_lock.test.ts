/**
 * B5417 —— OSM 表头写「距穴」，但无 distanceFromXueM 的行显示「（中心）」
 *
 * 现场：老报告/外部数据只有 `distance`（相对分析中心），行里写 `664m（中心）`，
 * 表头仍叫「距穴」；应写「距穴/中心」，让列名与单元格口径一致。
 */
import { describe, it, expect } from 'vitest';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_osm')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5417 OSM 距离列头', () => {
  it('① 只有中心距离的行：列头「距穴/中心」+ 单元格「（中心）」', () => {
    const text = build({ results: [{ details: {
      waterFeaturesList: [{ direction: '酉', distance: 664, flowType: '来水', kind: 'lake' }],
    } }] });
    expect(text).toContain('距穴/中心');
    expect(text).toContain('664m（中心）');
  });

  it('② 有穴距时也保留列头，单元格不带（中心）', () => {
    const text = build({ results: [{ details: {
      waterFeaturesList: [{ direction: '酉', distance: 664, distanceFromXueM: 649, flowType: '来水', kind: 'lake' }],
    } }] });
    expect(text).toContain('距穴/中心');
    expect(text).toContain('649m');
    expect(text).not.toContain('649m（中心）');
  });
});
