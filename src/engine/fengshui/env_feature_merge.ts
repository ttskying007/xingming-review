/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 外环境特征 → 分析上下文合并层（R2a，零感知覆盖模式）
 *
 * 仿 yin/manual_merge.ts 思路：把用户手动标注的 EnvFeature[] 转成条文规则引擎可消费的
 * 特征 token（terrainFeatures / yangFeatures），叠加 sha_detection 的煞气发现，
 * 由 executePassageRules 自动匹配 feature_match / keyword_present 古籍条文计分。
 * 引擎与 Worker 对本模块零感知：阴宅 yin/index.ts 与阳宅分析仅在接线处加一个可选入参。
 *
 * 新增 token 已在 feature_registry.ts 的 PRODUCED_TOKENS 登记（防死规则审计）。
 */

import type { LatLng } from './annotation_schema.ts';
import type { EnvFeature, ShaFinding } from './sha_detection.ts';
import {
  detectSha, haversineMeters, bearingDeg, bowSideOf,
  type ShaDetectionOptions,
} from './sha_detection.ts';

export type { EnvFeature } from './sha_detection.ts';

// ═══════════════════════════════════════
// 煞型 → 特征 token 映射
// ═══════════════════════════════════════

const SHA_TOKEN: Record<ShaFinding['type'], string> = {
  sharp_corner: 'sharp_corner_sha',
  road_rush: 'sha_road_rush',
  reverse_bow_road: 'reverse_bow_water', // 反弓路复用反弓 token 语义（条文多以反弓论）
  reverse_bow_water: 'reverse_bow_water',
  building_pressure: 'building_pressure',
};

/** 四象砂判定结果（相对目标朝向的左右前后） */
export interface FourSymbolsFromEnv {
  qinglong: boolean; // 左·青龙
  baihu: boolean;    // 右·白虎
  zhuque: boolean;   // 前·朱雀（案朝）
  xuanwu: boolean;   // 后·玄武（靠山）
  complete: boolean;
}

/**
 * 由山体特征相对目标朝向判定四象砂。
 * @param facing 目标朝向（正北 0° 顺时针，朝向=朱雀方向）；缺省按各山体绝对方位记
 */
export function fourSymbolsFromMountains(
  target: LatLng,
  mountains: EnvFeature[],
  facing?: number,
): FourSymbolsFromEnv {
  const res: FourSymbolsFromEnv = { qinglong: false, baihu: false, zhuque: false, xuanwu: false, complete: false };
  const face = facing ?? 180; // 缺省坐北朝南
  for (const m of mountains) {
    if (m.type !== 'mountain' || !m.points?.length) continue;
    // 山体重心
    const c = centroid(m.points);
    const bearing = bearingDeg(target, c);
    // 相对朝向的方位角差（-180~180）：0=正前(朱雀)，180=正后(玄武)，+90=右(白虎)，-90=左(青龙)
    let rel = ((bearing - face + 540) % 360) - 180;
    if (Math.abs(rel) <= 45) res.zhuque = true;
    else if (rel > 45 && rel < 135) res.baihu = true;
    else if (rel < -45 && rel > -135) res.qinglong = true;
    else res.xuanwu = true;
  }
  res.complete = res.qinglong && res.baihu && res.zhuque && res.xuanwu;
  return res;
}

function centroid(points: LatLng[]): LatLng {
  let lat = 0, lng = 0;
  for (const p of points) { lat += p[0]; lng += p[1]; }
  return [lat / points.length, lng / points.length];
}

// ═══════════════════════════════════════
// 主合并：features → tokens
// ═══════════════════════════════════════

export interface EnvFeatureContext {
  /** 追加到 terrainFeatures / yangFeatures 的特征 token */
  tokens: string[];
  /** 煞气发现明细（供 UI 与报告展示） */
  sha: ShaFinding[];
  /** 四象砂判定 */
  fourSymbols: FourSymbolsFromEnv | null;
}

export interface EnvMergeOptions extends ShaDetectionOptions {
  /** 目标朝向（正北 0° 顺时针）；用于四象砂左右判定 */
  facing?: number;
  /** 靠山（玄武）判定距离（米） */
  backMountainDist?: number;
  /** 环抱水判定距离（米） */
  embraceWaterDist?: number;
}

/**
 * 把手动环境特征展开为分析上下文（纯函数）。
 * 引擎侧把 tokens 追加进 terrainFeatures / yangFeatures 即自动参与条文匹配。
 */
export function expandEnvFeatures(
  features: EnvFeature[],
  opts: EnvMergeOptions = {},
): EnvFeatureContext {
  const active = (features || []).filter(f => f.enabled !== false);
  const target = active.find(f => f.type === 'target')?.points?.[0];
  if (active.length === 0) return { tokens: [], sha: [], fourSymbols: null };

  const tokens = new Set<string>();
  const push = (t: string) => tokens.add(t);

  // 手动标注了目标点
  if (target) push('manual_target_set');

  // 煞气检测 → token
  const sha = detectSha(active, target, opts);
  for (const s of sha) push(SHA_TOKEN[s.type]);

  // 山体：靠山 / 环抱
  const mountains = active.filter(f => f.type === 'mountain');
  let fourSymbols: FourSymbolsFromEnv | null = null;
  if (target && mountains.length > 0) {
    fourSymbols = fourSymbolsFromMountains(target, mountains, opts.facing);
    if (fourSymbols.xuanwu) { push('house_back_mountain'); push('mountain'); }
    if (fourSymbols.complete) { push('four_symbols_complete'); push('enclosed_feeling'); }
    else if (fourSymbols.qinglong && fourSymbols.baihu) push('left_right_embrace');
    if (mountains.length > 0) push('mountain');
  }

  // 水路：环抱 / 反弓已在 sha；此处补环抱吉象
  const waters = active.filter(f => f.type === 'water');
  if (target && waters.length > 0) {
    const embraceDist = opts.embraceWaterDist ?? 200;
    for (const w of waters) {
      if (w.points.length < 3) continue;
      const side = bowSideOf(target, w.points);
      const d = minDistToPath(target, w.points);
      if (side === 'concave' && d <= embraceDist) { push('water_embrace'); push('water_curved_incoming'); }
    }
    push('water_exit_present');
  }

  // 能量增益点：视为明堂/生气加持
  if (active.some(f => f.type === 'energy_boost')) push('mingtang_present');

  return { tokens: [...tokens], sha, fourSymbols };
}

function minDistToPath(target: LatLng, path: LatLng[]): number {
  let min = Infinity;
  for (let i = 0; i < path.length; i++) min = Math.min(min, haversineMeters(target, path[i]));
  return min;
}
