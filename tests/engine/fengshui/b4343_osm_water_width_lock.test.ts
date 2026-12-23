/**
 * B4343 —— **用 OSM 标注的真实河宽**（`width` / `river:width`）替代"按类型编的示意宽度"
 *
 * 用户："水系在卫星图上……不准确"。缎带宽度此前只有"类型 + 距离"两个因子，与真实河宽无关。
 * OSM 里不少河道带 `width=30`（或 `30 m` / `0.03km` / `100 feet`），有就直接用；没有才回退示意宽度。
 *
 * 判据：解析器**不猜**——解析不出或超出 [1, 5000] m 一律 `undefined`（下游回退），并在对象上只写真实值。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { parseOsmWidthMeters } from '../../../src/engine/fengshui/dem_client.ts';

const DEM = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B4343 OSM 真实河宽', () => {
  it('① 解析：常见写法', () => {
    expect(parseOsmWidthMeters('30')).toBe(30);
    expect(parseOsmWidthMeters('30 m')).toBe(30);
    expect(parseOsmWidthMeters('0.03km')).toBe(30);
    expect(parseOsmWidthMeters('100 feet')).toBeCloseTo(30.5, 1);
    expect(parseOsmWidthMeters('12,5')).toBe(12.5);
  });

  it('② 反证：解析不出/越界 ⇒ undefined（不许兜一个数字）', () => {
    for (const bad of ['', 'wide', '-5', '0', '5001', '9999km', null, undefined, 30 as unknown]) {
      expect(parseOsmWidthMeters(bad as unknown), `bad=${String(bad)}`).toBeUndefined();
    }
  });

  it('③ 接线：解析进对象（width 优先于 river:width），且只有拿到才写字段', () => {
    expect(DEM).toContain('parseOsmWidthMeters(tags.width) ?? parseOsmWidthMeters(tags[');
    expect(DEM).toContain('river:width');
    expect(DEM).toContain('...(widthM !== undefined ? { widthM } : {}),');
  });

  it('④ 3D：有真实河宽时按真实宽度画（缺失才回退示意宽度），且夹取防极端', () => {
    expect(ENGINE).toContain('widthM !== undefined');
    expect(ENGINE).toContain('Math.max(0.25, Math.min(2.5, (widthM / Math.max(1, waterScale)) * 4))');
    expect(ENGINE).toContain('widthOf(wb.type, wb.widthM)');
    // 反证：回退分支必须仍在（否则没有 width 的河就画不出来）
    expect(ENGINE).toContain("(t === 'river' ? 1.7 :");
  });
});
