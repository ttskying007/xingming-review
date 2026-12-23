/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3284 锁：道路高程语义判定（高架/桥/隧道/堤路）——打通镰刀煞/穿心煞死判据
 *
 * 缺陷实测：`LocationContext.roads[].kind` 声明了 `'surface' | 'elevated' | 'water'`，
 * 但全库**无任何赋值点** → `yang/external_sha.ts` 的镰刀煞（curved + elevated + <80m）
 * 与穿心煞（elevated + <50m）恒不可达（死判据）。
 * 本批：①OSM 标签（bridge/embankment/layer>0；反向 tunnel）解析透传；
 * ②DEM 交叉兜底（路中相对两侧地形抬高 ≥3m 判高架，分辨率 ≤60m 才启用，诚实标注 dem_crosscheck）；
 * ③roadsToLocationContext 填 kind（depressed 不误升 elevated），高架近距道路进入 context。
 * 红线：不改扣分口径；DEM 路径标注「地形推测」与置信度，不冒充测绘标签。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { classifyRoadElevation, classifyRoadElevations } from '../../src/engine/fengshui/road_elevation.ts';
import { roadsToLocationContext } from '../../src/engine/fengshui/road_sha_analysis.ts';
import { assessExternalSha } from '../../src/engine/fengshui/yang/external_sha.ts';
import type { RoadFeature } from '../../src/engine/fengshui/osm_types.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const T: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

function road(id: string, extra: Partial<RoadFeature> = {}, distance = 20): RoadFeature {
  return {
    id, name: id, highway: 'primary',
    coordinates: [off(-200, 0), off(-100, 0), off(-20, 0)],
    distance, ...extra,
  } as unknown as RoadFeature;
}

/** 合成 DEM：中央（道路带）抬高 ridge 米，两侧低平 */
function makeDem(ridge: number, resolution = 30): DEMGrid {
  const W = 60, H = 60;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * resolution / kLng, 40.0 - (H / 2) * resolution / 110540,
    116.0 + (W / 2) * resolution / kLng, 40.0 + (H / 2) * resolution / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) data[r * W + c] = 100;
  }
  // 中央一列带抬高（道路带）
  for (let r = 0; r < H; r++) data[r * W + Math.floor(W / 2)] = 100 + ridge;
  return { width: W, height: H, data, bbox, resolution };
}

describe('B3284 道路高程语义判定', () => {
  it('锁1：OSM 标签优先——bridge/embankment/layer>0 → elevated（高置信 osm_tag）', () => {
    for (const extra of [{ bridge: true }, { embankment: true }, { layer: 1 }]) {
      const c = classifyRoadElevation(road('r', extra));
      expect(c.kind).toBe('elevated');
      expect(c.evidence).toBe('osm_tag');
      expect(c.confidence).toBe('high');
    }
    // tunnel 反向：depressed（不误升 elevated）
    const tun = classifyRoadElevation(road('t', { tunnel: true }));
    expect(tun.kind).toBe('depressed');
    expect(tun.evidence).toBe('osm_tag');
  });

  it('锁2：无标签 + DEM 交叉——路中高于两侧 ≥3m → elevated（dem_crosscheck 诚实标注）', () => {
    const dem = makeDem(6);
    const c = classifyRoadElevation(road('r2'), dem);
    expect(c.kind).toBe('elevated');
    expect(c.evidence).toBe('dem_crosscheck');
    expect(c.note).toContain('地形推测');
    expect(['medium', 'low']).toContain(c.confidence);
    expect(c.reliefM).toBeGreaterThanOrEqual(3);
  });

  it('锁3：DEM 交叉——齐平/更低分别判 surface/depressed；粗分辨率不启用（防失真）', () => {
    expect(classifyRoadElevation(road('r3'), makeDem(0)).kind).toBe('surface');
    expect(classifyRoadElevation(road('r4'), makeDem(-5)).kind).toBe('depressed');
    // 分辨率 > 60m：不做地形推测（诚实降级）
    const coarse = classifyRoadElevation(road('r5'), makeDem(6, 90));
    expect(coarse.evidence).toBe('none');
    expect(coarse.kind).toBe('surface');
  });

  it('锁4：无标签无 DEM → surface/none（不臆造高架）', () => {
    const c = classifyRoadElevation(road('r6'));
    expect(c.kind).toBe('surface');
    expect(c.evidence).toBe('none');
    expect(c.confidence).toBe('high');
  });

  it('锁5：批量判定表按 roadId 键化', () => {
    const m = classifyRoadElevations([road('a', { bridge: true }), road('b')]);
    expect(m.get('a')!.kind).toBe('elevated');
    expect(m.get('b')!.kind).toBe('surface');
    expect(m.size).toBe(2);
  });

  it('锁6：端到端——高架弯曲道路打通镰刀煞与穿心煞（此前恒不可达）', () => {
    const elev = classifyRoadElevations([road('r7', { bridge: true }, 25)]);
    const { roads: ctx } = roadsToLocationContext([road('r7', { bridge: true }, 25)], T, 0, elev);
    expect(ctx.length).toBeGreaterThan(0);
    const hit = assessExternalSha({ latitude: T[0], longitude: T[1], facing: 0, roads: ctx });
    const types = hit.result.shaList.map(s => s.type);
    // 弯曲 + elevated + <80m → 镰刀煞；正对中轴 + elevated + <50m → 穿心煞
    expect(types.some(t => t === 'sickle' || t === 'heart_pierce')).toBe(true);
  });

  it('锁7：depressed 不误升 elevated（下穿道路不触发穿心/镰刀）', () => {
    const r = road('r8', { tunnel: true }, 25);
    const elev = classifyRoadElevations([r]);
    const { roads: ctx } = roadsToLocationContext([r], T, 0, elev);
    expect(ctx.every(c => c.kind !== 'elevated')).toBe(true);
  });

  it('锁8：源码锚——OSM 标签解析 + 面板接线 + 证据类型声明', () => {
    const gf = readFileSync(join(__dirname, '../../src/engine/fengshui/geospatial_fetch.ts'), 'utf-8');
    expect(gf).toContain('B3284：高架/桥隧语义标签透传');
    expect(gf).toContain('...(tags.bridge ? { bridge: true } : {})');
    const mod = readFileSync(join(__dirname, '../../src/engine/fengshui/road_elevation.ts'), 'utf-8');
    expect(mod).toContain("evidence: 'osm_tag' | 'dem_crosscheck' | 'none'");
    expect(mod).toContain('const MAX_RESOLUTION_FOR_CROSSCHECK = 60;');
    expect(mod).toContain('const ELEVATED_THRESHOLD_M = 3;');
    const ui = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(ui).toContain('classifyRoadElevations(geo.roads, reliefGrid)');
    expect(ui).toContain("from '../../engine/fengshui/road_elevation'");
  });
});
