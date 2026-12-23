/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 构筑物高度多源解析（B3289，用户需求③「寻找并落地更精准的高低数据方案（不局限于 DEM）」）
 *
 * 问题：高低判断此前主要靠 DEM（Copernicus GLO-30 30m / 垂直 ±4m 级），对**建筑、风塔、
 *   高塔**这类小尺度人工地物不可分辨——DEM 上只是「一格」，无法反映真实高度。
 * 方案：**多源高度融合 + 来源诚实分级**（不新增数据采购，先用可得证据）：
 *   ① `height`（人工录入，米；可信度高）
 *   ② `building:levels` × 3.0m（层高经验值——标注为**推算**，非实测）
 *   ③ `generator:height` / `tower:height`（风机/塔专用标签）
 *   ④ `estheight` / `ref:height`（部分测绘常用别名）
 *   ⑤ 缺失 → 按类型基准估值（风机 100m、输电塔 30m、烟囱 40m…）→ 置信最低，标注为估值
 * 地形高低仍以 DEM 为准（自然山体），本模块只管**人工构筑物**——两者在结论中分列，避免混淆。
 *
 * 诚实化：返回值必带 `source` 与 `confidence`，消费方（判据/UI）据来源分级呈现；
 *   推算与估值不得与实测同读。
 */

export type HeightSource =
  | 'osm_height'
  | 'osm_generator_height'
  | 'osm_levels_estimate'
  | 'type_baseline_estimate'
  | 'unknown';

export interface ResolvedHeight {
  /** 高度（米）；unknown 时为 null */
  height: number | null;
  source: HeightSource;
  confidence: 'high' | 'medium' | 'low';
  /** 人类可读说明（UI 直显，含推算/估值提示） */
  note: string;
}

/** 类型基准高度（估值用；来源=工程经验，非实测） */
const TYPE_BASELINE_M: Record<string, number> = {
  wind_generator: 100,
  pylon: 30,
  mast: 25,
  communications_tower: 45,
  chimney: 40,
  water_tower: 30,
  tower: 35,
};

function parseMeters(v: unknown): number | null {
  if (v == null) return null;
  // 保留符号取首个数值（避免 '-' 被清洗成正数：'-5' 曾误判为 5）
  const m = String(v).match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = parseFloat(m[0]);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * 解析构筑物高度（纯函数，供建筑与塔类共用）。
 * @param tags OSM 标签表（原值）
 * @param kind 构筑物类型（用于缺失时的基准估值；建筑传 'building'）
 */
export function resolveStructureHeight(
  tags: Record<string, unknown>,
  kind = 'building',
): ResolvedHeight {
  const h = parseMeters(tags.height);
  if (h != null) {
    return { height: h, source: 'osm_height', confidence: 'high', note: `OSM height=${h}m（实测录入）` };
  }
  const gh = parseMeters(tags['generator:height']) ?? parseMeters(tags['tower:height']);
  if (gh != null) {
    return { height: gh, source: 'osm_generator_height', confidence: 'high', note: `OSM ${tags['generator:height'] ? 'generator:height' : 'tower:height'}=${gh}m（实测录入）` };
  }
  // 别名标签（部分测绘方使用）
  const alias = parseMeters(tags.estheight) ?? parseMeters(tags['ref:height']);
  if (alias != null) {
    return { height: alias, source: 'osm_height', confidence: 'medium', note: `OSM 别名高度标签=${alias}m（第三方测绘，未标 height）` };
  }
  const lv = parseMeters(tags['building:levels']);
  if (lv != null) {
    const est = Math.round(lv * 3 * 10) / 10;
    return {
      height: est, source: 'osm_levels_estimate', confidence: 'medium',
      note: `按 building:levels=${lv} × 3m 层高推算 ≈${est}m（推算值，非实测）`,
    };
  }
  const base = TYPE_BASELINE_M[kind];
  if (base != null) {
    return {
      height: base, source: 'type_baseline_estimate', confidence: 'low',
      note: `无高度标签，按${kind}类型基准估 ≈${base}m（估值，置信低）`,
    };
  }
  return { height: null, source: 'unknown', confidence: 'low', note: '无任何高度证据' };
}

/** 高度来源中文标签（UI 用） */
export const HEIGHT_SOURCE_LABEL: Record<HeightSource, string> = {
  osm_height: '实测(OSM height)',
  osm_generator_height: '实测(OSM 专用标签)',
  osm_levels_estimate: '推算(层数×3m)',
  type_baseline_estimate: '估值(类型基准)',
  unknown: '未知',
};
