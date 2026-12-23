/**
 * 候选点评估 Web Worker（B1 并行化）
 *
 * 从 analyzeYinHouse 主流程中拆分出"候选点评估"纯函数阶段，供主线程池并行调用。
 * 每个 worker 接收候选点子集，独立评估后返回结果。
 *
 * 协议：
 * 入: { type: 'evaluate', chunkId: number, candidates: Coord[], dem, dragonVeins, waterFeatures,
 *        facing: number[], slope: Float32Array, flowAcc: Float32Array,
 *        osm, satelliteCtx, inputFacing: number|null, defaultFacing: number }
 * 出: { type: 'chunkResult', chunkId: number, evaluatedPoints: XuePoint[] }
 *
 * 依赖：evaluateXuePoint + runXingjiaQuantify 的纯函数 import（tree-shake 独立 chunk）。
 */

import { evaluateXuePoint } from './point_selection.ts';
import { runXingjiaQuantify } from './xingjia_runner.ts';
import type { XuePoint, DragonVein, WaterFeature } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import type { OSMRoad, OSMWaterBody } from '../dem_client.ts';
import type { SatelliteIndexResult } from './satellite_index.ts';
import type { XingjiaResult } from './xingjia_runner.ts';

self.onmessage = (e: MessageEvent) => {
  const { type } = e.data;
  if (type !== 'evaluate') return;

  try {
    const {
      chunkId, candidates, dem, dragonVeins, waterFeatures,
      facing, slope, flowAcc, osm, satelliteCtx,
      curtain, // B1205（15-4）：开帐真形态上下文
      circleMask, // B1212：指定寻龙范围圆掩码（圆边界罚分，与串行路径单源）
      inputFacing, defaultFacing,
    } = e.data;

    const veins: DragonVein[] = dragonVeins ?? [];
    const waters: WaterFeature[] = waterFeatures ?? [];
    const osmCtx = osm as {
      roads?: OSMRoad[];
      waterBodies?: OSMWaterBody[];
      bridges?: import('../dem_client.ts').OSMBridge[];
      towers?: import('../dem_client.ts').OSTower[];
      railways?: Array<{ name: string; railType: string; coordinates: [number, number][]; distance: number }>;
    } | undefined;

    const evaluatedPoints: XuePoint[] = candidates.map((coord: [number, number], idx: number) => {
      // 朝向已由主线程预计算（resolveFacing 依赖 index.ts 山法函数，无法在 worker 内 import）
      const pointFacing = (facing as number[])[idx] ?? inputFacing ?? defaultFacing;
      // 每候选点独立形家上下文
      const xj = runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing: pointFacing, dragonVeins: veins });
      return evaluateXuePoint(dem, coord, veins, waters, pointFacing, slope, flowAcc, '综合', osmCtx, circleMask as { centerLat: number; centerLng: number; radiusKm: number } | undefined, xj.peakCtx, xj.sandCtx, satelliteCtx, curtain);
    });

    self.postMessage({ type: 'chunkResult', chunkId, evaluatedPoints }, undefined as any);
  } catch (err: any) {
    self.postMessage({ type: 'chunkError', chunkId: (e.data as { chunkId?: number }).chunkId ?? -1, error: err?.message || '评估失败' });
  }
};