/**
 * B5396 —— 阴宅「龙脉走势图」上下颠倒（纬度直接当 SVG y）
 *
 * 现场：`svgDragonVeinPaths` 用 `lat*scale+oy` 作 y；纬度越大（越北）屏幕上越靠下，
 * 地图北在上、图却南在上。用两点路径 [[10,0],[20,10]] 验证：北点（lat=20）应在更小的 y。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildFengshuiSectionBlocks } from '../../src/utils/report_section_content.ts';

const build = (data: unknown) => buildFengshuiSectionBlocks({ type: 'yin', data, sections: [] })
  .find((b) => b.id === 'yin_visuals')!.bodyHtml;

describe('B5396 龙脉走势图方向', () => {
  it('① 纬度更大（更北）的点在 SVG 中 y 更小（上）', () => {
    const html = build({ dragonVeins: [{ level: 'main', path: [[10, 0], [20, 10]] }] });
    const dragon = html.slice(html.indexOf('龙脉走势图'));
    const m = /M([\d.]+) ([\d.]+) L([\d.]+) ([\d.]+)/.exec(dragon);
    expect(m).toBeTruthy();
    const ySouth = Number(m![2]);
    const yNorth = Number(m![4]);
    expect(yNorth).toBeLessThan(ySouth);
  });

  it('② 真报告：龙脉 SVG 仍存在且路径可解析', () => {
    const ev = 'docs/evidence/_tmp_b4235_report_with_buildings.json';
    if (!fs.existsSync(ev)) return;
    const report = JSON.parse(fs.readFileSync(ev, 'utf8')).report;
    const html = build(report);
    expect(html).toContain('龙脉走势图');
    expect(html).toMatch(/<path d="M[\d.]+ [\d.]+ L[\d.]+ [\d.]+/);
  });
});
