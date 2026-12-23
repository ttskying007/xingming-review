/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3280 锁：阴宅水体来源置信分层（OSM 实测 vs DEM 推演）
 *
 * 背景（用户 2026-10-19 反馈）：无高精度 DEM/GIS 数据时如何保证准确——阴宅水法判据
 * （玉带/割脚/聚水局/明堂水）依赖水系，而无 OSM 覆盖区只能吃 DEM 汇水推演水；
 * 旧实现不区分来源，推演水与实测水同置信呈现，存在虚假精度风险。
 * 本批：①WaterFeature.source 分层标记（osm / dem_inferred）；②结果透出
 * waterSourceBreakdown + waterSourceNote 诚实注记；③前端「水体来源分层」卡展示。
 * 红线：纯标注不改判据几何口径（B1227 来去水/形态 token 逻辑不动）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { convertOsmWaterToFeatures, mergeWaterFeatures } from '../../src/engine/fengshui/yin/osm_water_features.ts';
import type { WaterFeature } from '../../src/engine/fengshui/types.ts';

const XUE: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

function makeDem(): import('../../src/engine/fengshui/yin/terrain.ts').DEMGrid {
  const W = 100, H = 100, RES = 10;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) data[r * W + c] = 100 + (W / 2 - c) * 0.5;
  }
  return { width: W, height: H, data, bbox, resolution: RES };
}

describe('B3280 阴宅水体来源置信分层', () => {
  it('锁1：convertOsmWaterToFeatures 产物统一标 source=osm', () => {
    const dem = makeDem();
    const line: [number, number][] = [off(-300, -500), off(-300, 0), off(-300, 500), off(-300, 800), off(-300, 1200)];
    const r = convertOsmWaterToFeatures([{ name: '实测河', type: 'river', distance: 300, coordinates: line }], XUE, 180, dem);
    expect(r.features.length).toBeGreaterThan(0);
    expect(r.features.every(f => f.source === 'osm')).toBe(true);
    expect(r.features[0].kind).toBe('river'); // B3104 类型透传不回归
  });

  it('锁2：mergeWaterFeatures 分层——OSM 保留 osm（缺省补齐），DEM 追加标 dem_inferred', () => {
    const osm: WaterFeature[] = [
      { direction: '午', distance: 300, flowType: '来水', path: [off(-300, 0), off(-300, 100)] },
    ];
    const demDup: WaterFeature[] = [
      { direction: '午', distance: 320, flowType: '来水', path: [off(-320, 0), off(-320, 100)] },   // 同山近距 → 去重
      { direction: '卯', distance: 500, flowType: '去水', path: [off(0, 500), off(0, 600)] },       // 异山 → 保留
    ];
    const merged = mergeWaterFeatures(osm, demDup, XUE);
    expect(merged.length).toBe(2);
    // OSM 水源缺省补 'osm'（旧数据无 source 字段亦不误标推演）
    expect(merged[0].source).toBe('osm');
    // 异山 DEM 水保留且标 'dem_inferred'
    const demKept = merged.find(m => m.direction === '卯')!;
    expect(demKept.source).toBe('dem_inferred');
    // 入参不被就地污染（纯函数语义）
    expect((osm[0] as { source?: string }).source).toBeUndefined();
    expect((demDup[1] as { source?: string }).source).toBeUndefined();
  });

  it('锁3：全 OSM 场景无推演水 → note 不产出（不噪声化）——源码条件锚', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    // note 条件：存在任一非 osm 源
    expect(src).toContain("waterFeatures.some(wf => (wf.source ?? 'dem_inferred') !== 'osm')");
    expect(src).toContain('waterSourceNote');
  });

  it('锁4：yin/index.ts 引擎锚——DEM 水统一标 dem_inferred + 构成统计 + 列表透出 source/kind', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(src).toContain("B3280：DEM 汇水推演水统一标记 source='dem_inferred'");
    expect(src).toContain('.map((wf) => ({ ...wf, source: wf.source ?? (\'dem_inferred\' as const) }))');
    expect(src).toContain('waterSourceBreakdown');
    expect(src).toContain('demInferred: waterFeatures.filter');
    // 列表透出 kind+source（此前只透出 direction/distance/flowType/path）
    expect(src).toContain("source: wf.source ?? 'dem_inferred',");
  });

  it('锁5：诚实注记文本语义（置信降级+人工校核引导，不宣称精度）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(src).toContain('DEM 汇水推演');
    expect(src).toContain('置信降级');
    expect(src).toContain('人工校核');
    expect(src).not.toContain('水体判据精确');
  });

  it('锁6：前端锚——水体来源分层卡 + 实测/推演分列（YinResultsPanel）', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain('水体来源分层');
    expect(ui).toContain('实测水系（OSM）');
    expect(ui).toContain('高程推演水系（DEM）');
    expect(ui).toContain('waterSourceBreakdown');
    expect(ui).toContain('AlertTriangle');
  });

  it('锁7：类型锚——WaterFeature.source 三态声明（osm | dem_inferred | undefined）', () => {
    const ty = readFileSync(join(__dirname, '../../src/engine/fengshui/types.ts'), 'utf-8');
    expect(ty).toContain("source?: 'osm' | 'dem_inferred';");
    // dem_inferred 语义在类型处标注为低精度补盲源
    expect(ty).toContain('B3280');
  });
});
