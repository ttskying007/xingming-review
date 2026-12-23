/**
 * B5400 —— 阴宅 OSM 水系没有名称（道路有「关林路」，水只有「湖泊」）
 *
 * 现场：名称在 `details.osmWaterBodies[].name`（开元湖），而表读的 `waterFeaturesList`
 * 只有 kind/path。B5394 已给道路带名称，水系仍无法识别。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_osm')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5400 阴宅 OSM 水系名称', () => {
  it('① waterFeaturesList 按首坐标匹配 osmWaterBodies 名称', () => {
    const text = build({ results: [{ details: {
      waterFeaturesList: [{ kind: 'lake', flowType: '来水', path: [[34.6, 112.4]] }],
      osmWaterBodies: [{ name: '开元湖', type: 'lake', coordinates: [[34.6, 112.4]] }],
    } }] });
    expect(text).toContain('来水（湖泊·开元湖）');
  });

  it('② 未命名水体不写「未命名水体」', () => {
    const text = build({ results: [{ details: {
      waterFeaturesList: [{ kind: 'stream', flowType: '去水', path: [[34.6, 112.4]] }],
      osmWaterBodies: [{ name: '未命名水体', coordinates: [[34.6, 112.4]] }],
    } }] });
    expect(text).toContain('去水（溪流）');
    expect(text).not.toContain('未命名水体');
  });

  it('③ 真报告：开元湖出现，道路名仍在', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const text = build(report);
    expect(text).toContain('开元湖');
    expect(text).toContain('主干路（关林路）');
  });
});
