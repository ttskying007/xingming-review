/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3285 锁：门店风水外煞要素接入补全（用户需求①）
 *
 * 用户反馈：「外煞识别不准确，仅有建筑数据，路、水等元素缺失」——实测根因：
 *   ① `categories` 未请求 `railways` → 诊断计数恒 0，铁路（重罚路）煞完全缺失；
 *   ② 道路配额 12 条、建筑 24 条/150m、水体几何窗 400m 过窄 → 密集区/中距要素漏检；
 *   ③ 铁路未进入几何引擎 → 无铁路冲/反弓判定。
 * 本批：铁路并入道路几何链（rail 标记 + 加等）、配额放宽、水体窗放宽、面板请求 railways。
 * 红线：铁路加等走「现代标准（声/振/割断）」注记，不冒充古籍条文；几何判据口径不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { roadsToLocationContext, assessShaDataCompleteness } from '../../src/engine/fengshui/road_sha_analysis.ts';
import { assessExternalSha } from '../../src/engine/fengshui/yang/external_sha.ts';
import type { RoadFeature, RailwayFeature } from '../../src/engine/fengshui/osm_types.ts';

const T: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

function road(id: string, path: [number, number][], distance = 10): RoadFeature {
  return { id, name: id, highway: 'primary', coordinates: path, distance } as unknown as RoadFeature;
}
function rail(id: string, path: [number, number][], distance = 10): RailwayFeature {
  return { id, name: id, railType: 'rail', coordinates: path, distance };
}

describe('B3285 门店外煞要素接入补全', () => {
  it('锁1：铁路并入几何链——ctx 产出 rail 标记条目（路冲/反弓家族）', () => {
    // 铁路正对门店：端点指向店铺（末段行进方向 → 店铺）
    // 端点距店 30m（>0 方进入下游 distance>0 过滤）且末段行进方向正对店铺
    const railPath = [off(-600, 0), off(-400, 0), off(-200, 0), off(-30, 0)];
    const { roads: ctx, trafficFlow } = roadsToLocationContext([], T, 0, undefined,
      [rail('r1', railPath, 5)]);
    expect(ctx.length).toBeGreaterThan(0);
    expect(ctx.every(r => r.rail === true)).toBe(true);
    // 铁路车流按高流量计
    expect(trafficFlow.some(t => t.volume === 'high')).toBe(true);
  });

  it('锁2：铁路命中路冲 → 名称「铁路冲煞」且分值高于同级公路', () => {
    // 端点距店 30m（>0 方进入下游 distance>0 过滤）且末段行进方向正对店铺
    const railPath = [off(-600, 0), off(-400, 0), off(-200, 0), off(-30, 0)];
    const roadPath = [off(-600, 0), off(-400, 0), off(-200, 0), off(-30, 0)];
    const railCtx = roadsToLocationContext([], T, 0, undefined, [rail('r1', railPath, 5)]).roads!;
    const roadCtx = roadsToLocationContext([road('d1', roadPath, 5)], T, 0, undefined).roads!;
    const railHit = assessExternalSha({ latitude: T[0], longitude: T[1], facing: 0, roads: railCtx });
    const roadHit = assessExternalSha({ latitude: T[0], longitude: T[1], facing: 0, roads: roadCtx });
    const rs = railHit.result.shaList.find(s => s.type === 'road_rush');
    const ds = roadHit.result.shaList.find(s => s.type === 'road_rush');
    expect(rs).toBeDefined();
    expect(rs!.name).toBe('铁路冲煞');
    expect(ds).toBeDefined();
    // 铁路加等：扣分绝对值不小于同级公路
    expect(Math.abs(rs!.score)).toBeGreaterThanOrEqual(Math.abs(ds!.score));
    expect(rs!.description).toContain('铁路');
    expect(rs!.description).toContain('现代标准');
  });

  it('锁3：道路配额放宽 12→30（源码锚）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/road_sha_analysis.ts'), 'utf-8');
    expect(src).toContain('B3285：配额放宽（12→30）');
    expect(src).toContain('allRoads.slice(0, 30)');
    expect(src).toContain("railIds.has(road.id)");
    expect(src).toContain("trafficFlow.slice(0, 8)");
  });

  it('锁4：面板锚——请求 railways 类别 + 传入几何链 + 水体/建筑窗放宽', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(ui).toContain("'railways'");
    expect(ui).toContain('roadsToLocationContext(geo.roads, target, storeFacing, roadElevations, geo.railways)');
    expect(ui).toContain('w.distance < 600');
    expect(ui).toContain('b.distance < 200');
    expect(ui).toContain('.slice(0, 40)');
  });

  it('锁5：无铁路输入不回归——ctx 不含 rail 标记且计数完整性不变', () => {
    const { roads: ctx } = roadsToLocationContext([road('d1', [off(-200, 0), off(0, 0)], 5)], T, 0);
    expect(ctx.some(r => r.rail)).toBe(false);
    // 完整度分级仍按道路/建筑计数工作（铁路并入后由调用方单独计数）
    expect(assessShaDataCompleteness(5, 10).level).toBe('ok');
  });

  it('锁6：OSM 要素字段锚——RoadFeature 携带桥/隧/层标签（B3284 联动）', () => {
    const ty = readFileSync(join(__dirname, '../../src/engine/fengshui/osm_types.ts'), 'utf-8');
    expect(ty).toContain('bridge?: boolean;');
    expect(ty).toContain('tunnel?: boolean;');
    expect(ty).toContain('layer?: number;');
    expect(ty).toContain('embankment?: boolean;');
    // geospatial_fetch 解析透传
    const gf = readFileSync(join(__dirname, '../../src/engine/fengshui/geospatial_fetch.ts'), 'utf-8');
    expect(gf).toContain('B3284：高架/桥隧语义标签透传');
    expect(gf).toContain('tags.embankment');
  });
});
