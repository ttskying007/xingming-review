/**
 * B5390 —— 阴宅 DEM 章把数据源枚举原样印出（`terrarium` / `copernicus-gl30`）
 *
 * 现场：真报告 `dem.metadata.source = 'terrarium'`，导出「来源 terrarium」；
 * B5332 只补了 osm/dem/synthetic 等少数键，真实 DEM 源名未登记。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';
import { getSectionsByCategory } from '../../src/components/report/v2/section_registry.ts';

const section = getSectionsByCategory('yin').find((s) => s.id === 'yin_dem')!;
const build = (source: string) => buildFengshuiSectionBlocks({
  type: 'yin', sections: [section],
  data: { results: [{ details: { dem: { width: 100, height: 100, resolution: 30, metadata: { source } } } }] },
})[0].bodyHtml;

describe('B5390 阴宅 DEM 数据源中文名', () => {
  it('① terrarium / copernicus-gl30 / open-meteo 都不直出英文', () => {
    expect(build('terrarium')).toContain('Terrarium 瓦片');
    expect(build('copernicus-gl30')).toContain('Copernicus GLO-30');
    expect(build('open-meteo')).toContain('Open-Meteo');
    expect(build('terrarium')).not.toContain('>terrarium<');
    expect(build('copernicus-gl30')).not.toContain('>copernicus-gl30<');
  });

  it('② 真报告：来源列不再出现裸 terrarium', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = buildFengshuiSectionBlocks({ type: 'yin', data: report, sections: [section] })[0].bodyHtml;
    expect(html).toContain('Terrarium 瓦片');
    expect(html).not.toContain('>terrarium<');
  });
});
