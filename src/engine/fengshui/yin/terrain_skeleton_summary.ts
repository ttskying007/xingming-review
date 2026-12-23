/**
 * 阴宅 · 地形骨架摘要（B1053）
 *
 * 定位：把 B1050（脊/谷骨架线）、B1051（龙×脊）、B1052（水×谷）的结论**聚合为单一
 * 摘要对象**，由引擎侧在分析流程中一次计算挂到 `details.terrainSkeleton`——
 * 面板（YinResultsPanel）与 3D 场景（YinTerrain3DScene）共读同一来源，避免前端重复
 * 计算（面板侧无 DEM，引擎 flowAcc 现成复用）。
 *
 * 口径声明（诚实标注，红线 5）：全部为 DEM 推算 + OSM 众包数据的 advisory 判读，
 * 不参与评分（红线 4）；计算失败时返回 null（调用方不显示），不阻断分析主流程。
 */
import type { DEMGrid } from './terrain';
import { extractRidgeValleyLines } from './ridge_valley_lines';
import { crosscheckDragonWithRidges, type DragonRidgeCrosscheck } from './dragon_ridge_crosscheck';
import { crosscheckWaterWithValleys, type WaterValleyCrosscheck } from './water_valley_crosscheck';
import { crosscheckDragonRidgeBearing, type DragonRidgeBearingCrosscheck } from './dragon_ridge_bearing_crosscheck';
import { crosscheckWaterValleyBearing, type WaterValleyBearingCrosscheck } from './water_valley_bearing_crosscheck';
import { detectDepressions } from './hydrology_flow';
import type { GeoPolylineFeature } from './yin_terrain_3d_engine';
import { assessSiteDrainage, type SiteDrainageLink } from './site_drainage_link';
import { crosscheckTrailsWithRidges, type TrailRidgeCrosscheck } from './trail_ridge_crosscheck';
import { crosscheckDragonWithContours, type ContourDragonCross } from './contour_dragon_crosscheck';
import type { DragonVein } from '../types';
import type { WaterFeature } from '../types';

export interface TerrainSkeletonSummary {
  /** 山脊线条数 */
  ridgeCount: number;
  /** 山谷线条数 */
  valleyCount: number;
  /** 龙脉主脉 × 脊线判读（B1051；无主脉/无脊线为 null） */
  dragonRidge: DragonRidgeCrosscheck | null;
  /** OSM 水系 × 谷线判读（B1052；无水系/无谷线为 null） */
  waterValley: WaterValleyCrosscheck | null;
  /** 入首段 × 主脊走向角度级判读（B1056；无主脉/无脊线为 null） */
  dragonBearing: DragonRidgeBearingCrosscheck | null;
  /** 水口流向轴 × 谷线角度级判读（B1063；无水系/无谷线为 null） */
  waterValleyBearing: WaterValleyBearingCrosscheck | null;
  /** 穴场标高 × 洼地/溢流判读（B1072；无穴点/无洼地为 null） */
  siteDrainage: SiteDrainageLink | null;
  /** B1081 择穴排水提示（首穴有险而后穴无险；无则为 null） */
  xueDrainageAdvisory: string | null;
  /** 山径 × 山脊距离级判读（B1074；无山径/无山脊为 null） */
  trailRidge: TrailRidgeCrosscheck | null;
  /** 龙脉 × 等高线形态判读（B2546；DEM 派生第三特征源，advisory-only） */
  contourDragon: ContourDragonCross | null;
  /** 聚合说明（面板直读） */
  note: string;
}

/**
 * 构建**地形骨架摘要**（确定性；失败抛错由调用方兜底）。
 * @param flowAcc 复用引擎已算好的汇流累积场（可选；缺省时内部重算）
 */
export function buildTerrainSkeletonSummary(
  dem: DEMGrid,
  dragonVeins: DragonVein[] | undefined,
  waterFeatures: WaterFeature[] | undefined,
  opts: { flowAcc?: Float32Array; maxLines?: number; toleranceM?: number; xuePoint?: [number, number]; xuePoints?: Array<[number, number]>; trails?: GeoPolylineFeature[] } = {},
): TerrainSkeletonSummary {
  const skeleton = extractRidgeValleyLines(dem, { maxLines: opts.maxLines ?? 14 });
  const dragonRidge = crosscheckDragonWithRidges(dragonVeins, skeleton.ridges, dem, { toleranceM: opts.toleranceM });
  const waterValley = crosscheckWaterWithValleys(waterFeatures, skeleton.valleys, dem, { toleranceM: opts.toleranceM });
  const dragonBearing = crosscheckDragonRidgeBearing(dragonVeins, skeleton.ridges);
  const waterValleyBearing = crosscheckWaterValleyBearing(waterFeatures, skeleton.valleys);

  // B1074：山径 × 山脊距离级判读（advisory-only，与 3D 场景同源同参）
  const trailRidge = crosscheckTrailsWithRidges(opts.trails, skeleton.ridges);

  // B2546：龙脉 × 等高线形态（DEM 派生海拔带穿越率；advisory-only）
  const contourDragon = crosscheckDragonWithContours(dragonVeins, dem);

    // B1072：穴场排水联动（大网格守卫同 3D 场景 >25 万格跳过；advisory-only）
  let siteDrainage: SiteDrainageLink | null = null;
  // B1081：逐穴排水档 + 择穴提示（advisory-only；首穴有险而后穴无险时提示复核）
  let xueDrainageLevels: (string | null)[] = [];
  if ((opts.xuePoint || opts.xuePoints?.length) && dem.width * dem.height <= 250000) {
    try {
      const dep = detectDepressions(dem, { minDepth: 0.5 });
      const pts: Array<[number, number] | undefined> = opts.xuePoints?.length
        ? opts.xuePoints.slice(0, 5)
        : (opts.xuePoint ? [opts.xuePoint] : []);
      xueDrainageLevels = pts.map((p) => (p ? (assessSiteDrainage(p, dep, dem)?.level ?? null) : null));
      if (opts.xuePoint && !opts.xuePoints?.length) xueDrainageLevels = [xueDrainageLevels[0] ?? null];
      const primary = opts.xuePoint ?? pts[0];
      siteDrainage = primary ? (assessSiteDrainage(primary, dep, dem) ?? null) : null;
    } catch {
      siteDrainage = null;
      xueDrainageLevels = [];
    }
  }

  const parts: string[] = [
    `DEM 山脊 ${skeleton.ridges.length} 条 / 山谷 ${skeleton.valleys.length} 条`,
  ];
  if (dragonRidge) parts.push(`龙脊对偶：${dragonRidge.level}（${Math.round(dragonRidge.onRidgeRatio * 100)}% 贴脊）`);
  if (waterValley) parts.push(`水谷对偶：${waterValley.level}（${Math.round(waterValley.onValleyRatio * 100)}% 沿谷）`);
  if (dragonBearing) parts.push(`入首对偶：${dragonBearing.level}（轴差 ${Math.round(dragonBearing.angleDiffDeg)}°）`);
  if (waterValleyBearing) parts.push(`水口对偶：${waterValleyBearing.level}（轴差 ${waterValleyBearing.angleDiffDeg}°）`);
  if (siteDrainage?.level) parts.push(`穴场排水：${siteDrainage.level}（淤积 ${siteDrainage.fillDepthM}m）`);
  if (trailRidge) parts.push(`山径对偶：${trailRidge.level}`);
  if (contourDragon) parts.push(`等高线形态：${contourDragon.level}（穿越率 ${Math.round(contourDragon.crossingRatio * 100)}%）`);
  // B1081：择穴提示（首穴有险而存在无险后穴 → 提示复核；仅 advisory 不改排序）
  let xueDrainageAdvisory: string | null = null;
  if (xueDrainageLevels.length > 1) {
    const risky = xueDrainageLevels.map((l, i) => ({ l, i })).filter((x) => x.l && x.l !== '无险');
    const clean = xueDrainageLevels.map((l, i) => ({ l, i })).filter((x) => !x.l || x.l === '无险');
    if (risky.some((x) => x.i === 0) && clean.some((x) => x.i > 0)) {
      const riskyTxt = risky.map((x) => `穴${x.i + 1}${x.l}`).join('、');
      const cleanTxt = clean.map((x) => `穴${x.i + 1}`).join('、');
      xueDrainageAdvisory = `择穴提示：${riskyTxt}，${cleanTxt} 无险（排水维度建议复核，供参考不评分）`;
      parts.push(xueDrainageAdvisory);
    }
  }

  return {
    ridgeCount: skeleton.ridges.length,
    valleyCount: skeleton.valleys.length,
    dragonRidge,
    waterValley,
    dragonBearing,
    waterValleyBearing,
    siteDrainage,
    xueDrainageAdvisory,
    trailRidge,
    contourDragon,
    note: parts.join(' · ') + '（地形推算判读，供参考不评分）',
  };
}
