/**
 * B5394 —— OSM 水体/道路类型原样印英文；导出道路没有名称
 *
 * 现场：面板「OSM 地物识别」显示 `lake` / `primary`；导出 OSM 章水形态是 `lake`、
 * 道路只写 `主干路` 没有 `关林路`，报告无法识别是哪一条。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_osm')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('B5394 阴宅 OSM 类型/名称', () => {
  it('① 导出：lake→湖泊，道路带名称，英文枚举不直出', () => {
    const text = build({ results: [{ details: {
      waterFeaturesList: [{ direction: '酉', distance: 856, distanceFromXueM: 861, kind: 'lake', source: 'osm' }],
      osmRoads: [{ name: '关林路', type: 'primary', distance: 1296 }],
    } }] });
    expect(text).toContain('湖泊');
    expect(text).toContain('主干路（关林路）');
    expect(text).not.toContain('>lake<');
    expect(text).not.toContain('>primary<');
  });

  it('② 真报告：开元湖类型中文、关林路可识别', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const text = build(report);
    expect(text).toContain('湖泊');
    expect(text).toContain('主干路（关林路）');
    expect(text).not.toContain('>lake<');
    expect(text).not.toContain('>primary<');
  });

  it('③ 面板也走同一映射，不再打印 w.type/r.type', () => {
    const src = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(src).toContain('formatWaterType(w.type)');
    expect(src).toContain('formatRoadType(r.type)');
    expect(src).not.toContain('{w.type} ·');
    expect(src).not.toContain('{r.type} ·');
  });
});
