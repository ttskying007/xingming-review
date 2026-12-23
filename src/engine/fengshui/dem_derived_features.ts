/**
 * DEM 派生要素 — OSM 数据稀疏时的替代数据源（降级链第二级）
 *
 * 背景：偏远山区/乡野 OSM 覆盖差，外煞/选址分析拿不到水体道路要素。
 * 但水系可以从 DEM 汇水分析物理推导（D8 流向 + 汇水面积阈值），
 * 不依赖任何人工标注数据，正好覆盖 OSM 最弱的无人区场景。
 *
 * 降级链：OSM（Overpass）→ 扩半径×2 重查 → DEM 汇水派生水系（本模块）→ 空结果 + warning
 *
 * 注意：
 * - DEM 只能派生自然水系（河/溪），道路/建筑/铁塔无法派生，仍标注数据不完整；
 * - 派生水系为地形推测（谷线≠必然有水），要素命名与 warning 明确标注"推测"；
 * - 后续扩展方向（见重设计方案文档）：卫星影像水体指数（NDWI）识别、
 *   Sentinel-2 瓦片分类热力图 —— 均需额外数据源接入，暂未实现。
 */

import logger from '../../utils/logger';
import type { WaterBodyFeature } from './osm_types';
import type { WaterFeature } from './types';
import { pointToPathDistance } from './geospatial_fetch';

/**
 * 将阴宅引擎的 WaterFeature（DEM 汇水线）映射为 OSM 标准水体要素
 * （纯函数，供测试与复用）
 */
export function waterFeaturesToWaterBodies(
  features: WaterFeature[],
  center: [number, number],
): WaterBodyFeature[] {
  const out: WaterBodyFeature[] = [];
  for (let i = 0; i < features.length; i++) {
    const wf = features[i];
    if (!wf.path || wf.path.length < 2) continue;
    out.push({
      id: `dem-water-${i}`,
      name: `DEM派生水系（${wf.direction}方，推测）`,
      waterType: 'stream',
      coordinates: wf.path,
      distance: Math.round(pointToPathDistance(center, wf.path)),
    });
  }
  return out;
}

/**
 * 从 DEM 派生指定坐标周边水系（OSM 稀疏降级用）
 *
 * 获取 center 周边 radius 米的 DEM → 汇水分析 → 提取水系折线。
 * 失败静默返回空数组（降级链末端，不再抛错）。
 */
export async function deriveWaterBodiesFromDEM(
  centerLat: number,
  centerLng: number,
  radius: number,
): Promise<WaterBodyFeature[]> {
  try {
    const dLat = radius / 111000;
    const dLng = radius / (111000 * Math.cos(centerLat * Math.PI / 180));
    // fetchTerrainData bbox 约定 [minLng, minLat, maxLng, maxLat]
    const bbox: [number, number, number, number] = [
      centerLng - dLng, centerLat - dLat, centerLng + dLng, centerLat + dLat,
    ];
    const { fetchTerrainData } = await import('./dem_client');
    const dem = await fetchTerrainData(bbox, 30);
    // 合成 DEM 派生的水系无参考价值，直接放弃
    if (dem.metadata?.synthetic) return [];

    const { computeFlowAccumulation } = await import('./yin/terrain');
    const { extractWaterSystem } = await import('./yin/water_method');
    const flowAcc = computeFlowAccumulation(dem);
    const features = extractWaterSystem(flowAcc, dem)
      .sort((a, b) => b.distance - a.distance)
      .slice(0, 8);

    const bodies = waterFeaturesToWaterBodies(features, [centerLat, centerLng]);
    logger.info('geo', `DEM 派生水系降级: ${bodies.length} 条（OSM 稀疏替代）`);
    return bodies;
  } catch (err) {
    logger.warn('geo', 'DEM 派生水系失败（降级链末端，返回空）:', err);
    return [];
  }
}
