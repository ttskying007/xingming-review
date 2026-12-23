/**
 * B5389 —— 阴宅「OSM 环境要素」一条道路都不显示
 *
 * 现场：引擎把道路写在 `details.osmRoads`（真报告 984 条），导出只 `fsPick('roads')`
 * （不存在）⇒ 阴宅 OSM 章只有水系；且 `osmRoads[].type` 是 primary/trunk 英文，
 * `distance` 是「距分析中心」却被印在「距穴」列。
 *
 * 修：读 `osmRoads` 兜底；道路类型映射中文；无 `distanceFromXueM` 时明确标「（中心）」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_osm')!;
const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [section] })[0].bodyHtml;

describe('B5389 阴宅 OSM 道路', () => {
  it('① osmRoads 兜底：类型中文 + 中心距离标注 + OSM 来源', () => {
    const html = build({
      results: [{ details: {
        waterFeaturesList: [{ direction: '甲', distance: 856, distanceFromXueM: 861, flowType: '去水', source: 'osm' }],
        osmRoads: [{ name: '关林路', type: 'primary', distance: 1296, coordinates: [] }],
      } }],
    });
    expect(html).toContain('水系与道路（共 2 项）');
    expect(html).toContain('道路');
    expect(html).toContain('主干路');
    expect(html).toContain('1296m（中心）');
    expect(html).toContain('OSM');
    expect(html).not.toContain('>primary<');
  });

  it('② roads 为空数组时仍回退 osmRoads', () => {
    const html = build({ results: [{ details: { roads: [], osmRoads: [{ type: 'residential', distance: 300 }] } }] });
    expect(html).toContain('居住区道路');
    expect(html).toContain('300m（中心）');
  });

  it('③ 真报告：984 条 osmRoads 至少有一条道路行', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toContain('水系与道路');
    expect(html).toMatch(/道路/);
    expect(html).toContain('共 1036 项，列前水系 15 / 道路 15');
    expect(html).toContain('主干路');
  });
});
