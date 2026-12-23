/**
 * 形家四兽五败检测（E2.4）
 *
 * 基于 geospatial_fetch 的 OSM 周边建筑/道路数据，以宅为中心判定：
 * - 四兽格局：青龙（左）/白虎（右）/朱雀（前）/玄武（后）四扇区建筑分布
 *   → 白虎开口（右侧两建筑窄缝正对宅）、逼虎（右侧过近过高）、
 *     玄武空陷（背后无靠）、青龙白虎高低对比
 * - 五败（破/伤/散/断/害）：断=四兽缺位、散=四周无围合可自动判定；
 *   破/伤/害涉及建筑残破度，标记为"需人工确认"
 * - 冲煞：路冲/反弓复用 road_sha_analysis 几何判定；
 *   天斩煞=前方两高楼窄缝对宅（建筑轮廓间隙方位角判定）
 *
 * 特征标记与条文库 feature_match 对齐（注入 yangFeatures 自动接通评分）：
 * sky_cutting_sha / tiger_sand_raised / tiger_aggressive / sha_back_empty /
 * house_back_mountain / enclosed_feeling / tiger_longer_dragon /
 * road_rush / sha_road_rush（路冲）/ reverse_bow_water（反弓）
 *
 * OSM 数据缺失时输出"周边数据不足"而非误判（dataSufficient=false）。
 */

import type { TerrainFeatureSummary, BuildingFeature } from '../osm_types';
import { calculateDistance } from '../geospatial_fetch';
import { bearingBetween, analyzeExternalShas } from '../road_sha_analysis';
import type { ExternalShaAnalysis } from '../road_sha_analysis';
import type { MapAnnotation } from '../annotation_schema';

// ===== 常量 =====

/** 四兽扇区检索半径（米） */
const BEAST_RADIUS = 250;
/** 天斩煞检索半径（米） */
const TIANZHAN_RADIUS = 150;
/** 天斩煞判定的最小建筑高度（米） */
const TIANZHAN_MIN_HEIGHT = 15;

// ===== 类型定义 =====

export type BeastName = 'qinglong' | 'baihu' | 'zhuque' | 'xuanwu';

export const BEAST_LABELS: Record<BeastName, string> = {
  qinglong: '青龙（左）', baihu: '白虎（右）', zhuque: '朱雀（前）', xuanwu: '玄武（后）',
};

/** 单兽扇区评估 */
export interface BeastAssessment {
  beast: BeastName;
  /** 扇区中心方位角（度，0=北顺时针） */
  bearing: number;
  /** 扇区内建筑数（250m 内） */
  buildingCount: number;
  /** 最近建筑距离（米，无建筑=Infinity） */
  nearestDistance: number;
  /** 扇区内最大建筑高度（米，高度未知按 10m 估） */
  maxHeight: number;
  /** 高度数据是否可靠（至少一栋建筑带 OSM 高度标签） */
  heightReliable: boolean;
  /** 该兽位是否成形（有建筑围护） */
  present: boolean;
  verdict: string;
}

/** 五败单项 */
export interface WubaiItem {
  name: '破' | '伤' | '散' | '断' | '害';
  status: 'detected' | 'ok' | 'manual_check';
  description: string;
}

/** 天斩煞检测结果 */
export interface TianzhanShaResult {
  detected: boolean;
  /** 缝隙宽度（米） */
  gapWidth: number;
  /** 缝隙中心方位角（度） */
  bearing: number;
  /** 构成缝隙的两建筑 */
  buildings: [string, string];
  confidence: number;
  description: string;
}

/** 形家环境分析结果 */
export interface XingjiaEnvironsResult {
  beasts: Record<BeastName, BeastAssessment>;
  wubai: WubaiItem[];
  tianzhan: TianzhanShaResult | null;
  roadSha: ExternalShaAnalysis;
  annotations: MapAnnotation[];
  /** 条文库 feature_match 标记 */
  features: string[];
  conclusions: string[];
  /** 周边建筑数据是否充足（不足时四兽/五败结论不可靠） */
  dataSufficient: boolean;
}

// ===== 辅助函数 =====

function normDeg(d: number): number {
  return ((d % 360) + 360) % 360;
}

/** 两方位角最小夹角（0-180） */
function angleDiff(a: number, b: number): number {
  const d = Math.abs(normDeg(a) - normDeg(b));
  return d > 180 ? 360 - d : d;
}

/** 建筑近似半径（米）：轮廓顶点到质心最大距离，无轮廓按 10m */
function buildingRadius(b: BuildingFeature): number {
  if (!b.coordinates || b.coordinates.length < 2) return 10;
  let max = 0;
  for (const p of b.coordinates) {
    const d = calculateDistance(b.center, p);
    if (d > max) max = d;
  }
  return Math.max(5, Math.min(max, 200));
}

/** 有效高度（米）：OSM height 缺省按低层 10m 估计 */
function effectiveHeight(b: BuildingFeature): { h: number; known: boolean } {
  if (typeof b.height === 'number' && b.height > 0) return { h: b.height, known: true };
  return { h: 10, known: false };
}

// ===== 四兽评估 =====

function assessBeast(
  beast: BeastName,
  bearing: number,
  buildings: BuildingFeature[],
  center: [number, number],
): BeastAssessment {
  // 扇区（±45°）+ 半径内建筑
  const inSector = buildings.filter(b => {
    if (b.distance > BEAST_RADIUS) return false;
    return angleDiff(bearingBetween(center, b.center), bearing) <= 45;
  });

  let nearest = Infinity;
  let maxH = 0;
  let heightReliable = false;
  for (const b of inSector) {
    if (b.distance < nearest) nearest = b.distance;
    const { h, known } = effectiveHeight(b);
    if (h > maxH) maxH = h;
    if (known) heightReliable = true;
  }
  const present = inSector.length > 0;

  let verdict: string;
  if (!present) {
    verdict = `${BEAST_LABELS[beast]}方 ${BEAST_RADIUS}m 内无建筑围护，${beast === 'zhuque' ? '明堂开阔（朱雀宜空）' : '该兽缺位'}`;
  } else {
    verdict = `${BEAST_LABELS[beast]}方有 ${inSector.length} 栋建筑（最近约${Math.round(nearest)}m，最高约${Math.round(maxH)}m${heightReliable ? '' : '·高度估计'}）`;
  }

  return {
    beast, bearing, buildingCount: inSector.length,
    nearestDistance: nearest, maxHeight: maxH, heightReliable, present, verdict,
  };
}

// ===== 天斩煞检测 =====

/**
 * 天斩煞：前方 ±60° 扇区内两栋高建筑（≥15m）之间的窄缝（2-20m）
 * 正对宅（两建筑对宅方位角接近，缝隙中线指向宅 ±15°）
 */
function detectTianzhan(
  buildings: BuildingFeature[],
  center: [number, number],
  facingDeg: number,
): TianzhanShaResult | null {
  const front = buildings.filter(b =>
    b.distance <= TIANZHAN_RADIUS &&
    angleDiff(bearingBetween(center, b.center), facingDeg) <= 60);

  let best: TianzhanShaResult | null = null;
  for (let i = 0; i < front.length; i++) {
    for (let j = i + 1; j < front.length; j++) {
      const b1 = front[i], b2 = front[j];
      const h1 = effectiveHeight(b1), h2 = effectiveHeight(b2);
      // 两楼皆需达到高度阈值（高度未知则按估计值不达标，避免低层误报）
      if (h1.h < TIANZHAN_MIN_HEIGHT || h2.h < TIANZHAN_MIN_HEIGHT) continue;

      // 轮廓间隙 ≈ 质心距 - 两近似半径
      const centerDist = calculateDistance(b1.center, b2.center);
      const gap = centerDist - buildingRadius(b1) - buildingRadius(b2);
      if (gap < 2 || gap > 20) continue;

      // 缝隙中点方位需正对宅（两楼对宅方位角相近即缝隙朝宅）
      const brg1 = bearingBetween(center, b1.center);
      const brg2 = bearingBetween(center, b2.center);
      if (angleDiff(brg1, brg2) > 30) continue;
      const midBearing = normDeg(brg1 + angleDiff(brg1, brg2) / 2 * (normDeg(brg2 - brg1) < 180 ? 1 : -1));
      if (angleDiff(midBearing, facingDeg) > 30) continue;

      const confidence = (h1.known && h2.known) ? 0.85 : 0.55;
      const result: TianzhanShaResult = {
        detected: true,
        gapWidth: Math.round(gap),
        bearing: Math.round(midBearing),
        buildings: [b1.name || b1.id, b2.name || b2.id],
        confidence,
        description: `前方约${Math.round(Math.min(b1.distance, b2.distance))}m 两高楼间${Math.round(gap)}m 窄缝正对宅（方位${Math.round(midBearing)}°），犯天斩煞${confidence < 0.7 ? '（建筑高度为估计值，建议实地确认）' : ''}`,
      };
      if (!best || result.gapWidth < best.gapWidth) best = result;
    }
  }
  return best;
}

// ===== 主函数 =====

/**
 * 形家四兽五败 + 冲煞分析
 *
 * @param geo OSM 地理要素汇总（fetchGeoSpatialData 输出）
 * @param center 宅坐标 [lat, lng]
 * @param facingDeg 宅朝向方位角（度，0=北顺时针）
 */
export function analyzeXingjiaEnvirons(
  geo: TerrainFeatureSummary,
  center: [number, number],
  facingDeg: number,
): XingjiaEnvironsResult {
  const buildings = geo.buildings || [];
  const features: string[] = [];
  const conclusions: string[] = [];
  const annotations: MapAnnotation[] = [];

  const dataSufficient = buildings.length >= 3;
  if (!dataSufficient) {
    conclusions.push('周边建筑数据不足（OSM 覆盖有限），四兽/五败格局无法可靠判定，建议实地勘察');
  }

  // ── 四兽扇区 ──
  const beasts: Record<BeastName, BeastAssessment> = {
    zhuque: assessBeast('zhuque', normDeg(facingDeg), buildings, center),
    xuanwu: assessBeast('xuanwu', normDeg(facingDeg + 180), buildings, center),
    qinglong: assessBeast('qinglong', normDeg(facingDeg - 90), buildings, center),
    baihu: assessBeast('baihu', normDeg(facingDeg + 90), buildings, center),
  };
  for (const b of Object.values(beasts)) conclusions.push(b.verdict);

  if (dataSufficient) {
    // 玄武空陷 / 有靠
    if (!beasts.xuanwu.present) {
      features.push('sha_back_empty');
      conclusions.push('玄武空陷：宅后无靠，主贵人不助、根基不稳');
    } else if (beasts.xuanwu.maxHeight >= 15 && beasts.xuanwu.nearestDistance < 150) {
      features.push('house_back_mountain');
      conclusions.push('玄武有靠：宅后高楼如山，贵人相助之象');
    }

    // 逼虎（右侧过近过高）
    if (beasts.baihu.present && beasts.baihu.nearestDistance < 20 && beasts.baihu.maxHeight >= 18) {
      features.push('tiger_sand_raised');
      conclusions.push(`逼虎：白虎方建筑过近（约${Math.round(beasts.baihu.nearestDistance)}m）且高压，主口舌伤灾`);
    }

    // 白虎开口（右侧两建筑窄缝对宅，类天斩几何但在白虎扇区、缝隙较宽 5-30m）
    const rightGap = detectSideGap(buildings, center, normDeg(facingDeg + 90));
    if (rightGap) {
      features.push('tiger_aggressive');
      conclusions.push(`白虎开口：右侧两建筑间${rightGap.gap}m 开口正对宅（方位${rightGap.bearing}°），白虎张牙之象`);
      annotations.push({
        id: 'xingjia-baihu-gap',
        category: 'chongsha',
        tone: 'inauspicious',
        geometry: { kind: 'sector', center, radiusMeters: 120, startAngle: normDeg(rightGap.bearing - 8), endAngle: normDeg(rightGap.bearing + 8) },
        label: '白虎开口',
        detail: conclusions[conclusions.length - 1],
        priority: 7,
        termId: 'xingjia_baihu_kaikou',
        linkId: 'xingjia-baihu-gap',
      });
    }

    // 青龙白虎高低对比（虎高于龙为逆）
    if (beasts.qinglong.present && beasts.baihu.present
      && beasts.baihu.maxHeight > beasts.qinglong.maxHeight * 1.5
      && beasts.baihu.maxHeight - beasts.qinglong.maxHeight >= 10) {
      features.push('tiger_longer_dragon');
      conclusions.push(`白虎（约${Math.round(beasts.baihu.maxHeight)}m）明显高于青龙（约${Math.round(beasts.qinglong.maxHeight)}m），虎强龙弱之格`);
    }

    // 围合感（四兽除朱雀外皆有建筑）
    if (beasts.qinglong.present && beasts.baihu.present && beasts.xuanwu.present) {
      features.push('enclosed_feeling');
    }
  }

  // ── 五败 ──
  const missing = (['qinglong', 'baihu', 'xuanwu'] as BeastName[]).filter(k => !beasts[k].present);
  const wubai: WubaiItem[] = [
    {
      name: '断',
      status: dataSufficient ? (missing.length > 0 ? 'detected' : 'ok') : 'manual_check',
      description: dataSufficient
        ? (missing.length > 0 ? `四兽缺位：${missing.map(k => BEAST_LABELS[k]).join('、')}无围护` : '四兽围护齐备，无断败')
        : '数据不足，需人工确认',
    },
    {
      name: '散',
      status: dataSufficient ? (buildings.filter(b => b.distance <= BEAST_RADIUS).length < 3 ? 'detected' : 'ok') : 'manual_check',
      description: dataSufficient
        ? (buildings.filter(b => b.distance <= BEAST_RADIUS).length < 3 ? '四周无围合，气散不聚' : '周边有围合，气聚')
        : '数据不足，需人工确认',
    },
    { name: '破', status: 'manual_check', description: '建筑残破度无法自动判定，需人工确认周边有无破败房屋' },
    { name: '伤', status: 'manual_check', description: '需人工确认周边有无残墙断壁、烂尾工程' },
    { name: '害', status: 'manual_check', description: '需人工确认周边有无污秽（垃圾场/坟场/屠宰场等）' },
  ];
  for (const w of wubai) {
    if (w.status === 'detected') conclusions.push(`五败之「${w.name}」：${w.description}`);
  }
  const wubaiDetected = wubai.filter(w => w.status === 'detected');
  if (wubaiDetected.length > 0) {
    annotations.push({
      id: 'xingjia-wubai',
      category: 'inauspicious',
      tone: 'inauspicious',
      geometry: { kind: 'circle', center, radiusMeters: BEAST_RADIUS },
      label: `五败·${wubaiDetected.map(w => w.name).join('、')}`,
      detail: wubaiDetected.map(w => `「${w.name}」${w.description}`).join('<br/>'),
      priority: 5,
      termId: 'xingjia_wubai',
      linkId: 'xingjia-wubai',
    });
  }

  // ── 天斩煞 ──
  const tianzhan = detectTianzhan(buildings, center, facingDeg);
  if (tianzhan) {
    features.push('sky_cutting_sha');
    conclusions.push(tianzhan.description);
    annotations.push({
      id: 'xingjia-tianzhan',
      category: 'chongsha',
      tone: 'inauspicious',
      geometry: { kind: 'sector', center, radiusMeters: 150, startAngle: normDeg(tianzhan.bearing - 6), endAngle: normDeg(tianzhan.bearing + 6) },
      label: '天斩煞',
      detail: tianzhan.description,
      priority: 9,
      termId: 'sha_tianzhan',
      value: tianzhan.gapWidth,
      linkId: 'xingjia-tianzhan',
    });
  }

  // ── 路冲/反弓/建筑塔类（复用 road_sha_analysis 几何判定） ──
  const roadSha = analyzeExternalShas(geo.roads || [], center, {
    buildings: geo.buildings || [],
    towers: geo.towers || [],
  });
  for (const r of roadSha.roadShaList) {
    // W9：按煞型推送对应条文特征词（路冲≠反弓）：
    // road_rush（genYangHouseA/yangzhai_sanyao 等消费）+ sha_road_rush（genSha50 消费）；
    // reverse_bow_water 仅在真反弓时推送（doutian_baozhao/shuilong_jing 等消费）
    if (r.shaType === 'luchong') {
      features.push('road_rush', 'sha_road_rush');
    } else if (r.shaType === 'fangong') {
      features.push('reverse_bow_water');
    }
    conclusions.push(r.description);
    annotations.push({
      id: `xingjia-road-${r.roadId}`,
      category: 'chongsha',
      tone: 'inauspicious',
      geometry: { kind: 'sector', center, radiusMeters: Math.min(r.minDistance + 50, 200), startAngle: normDeg(r.bearing - 10), endAngle: normDeg(r.bearing + 10) },
      label: r.shaType === 'luchong' ? '路冲煞' : '反弓煞',
      detail: r.description,
      priority: 8,
      termId: r.shaType === 'luchong' ? 'sha_luchong' : 'sha_fangong',
      value: r.minDistance,
      linkId: `xingjia-road-${r.roadId}`,
    });
  }

  // ── 建筑/塔类外煞（P4.1：壁刀/尖角/高压线塔；天斩已由上方 detectTianzhan 处理，不重复） ──
  for (const b of roadSha.buildingShaList ?? []) {
    if (b.shaType === 'sky_cut') continue;
    if (b.shaType === 'sharp_corner') features.push('sharp_corner_sha');
    conclusions.push(b.description);
    annotations.push({
      id: `xingjia-bld-${b.sourceId}`,
      category: 'chongsha',
      tone: 'inauspicious',
      geometry: { kind: 'sector', center, radiusMeters: Math.min(b.distance + 50, 200), startAngle: normDeg(b.bearing - 10), endAngle: normDeg(b.bearing + 10) },
      label: b.shaType === 'wall_blade' ? '壁刀煞' : b.shaType === 'sharp_corner' ? '尖角煞' : '高压逼近煞',
      detail: b.description,
      priority: 7,
      termId: b.shaType === 'wall_blade' ? 'sha_bidian' : b.shaType === 'sharp_corner' ? 'sha_jianjiao' : 'sha_gaoya',
      value: b.distance,
      linkId: `xingjia-bld-${b.sourceId}`,
    });
  }

  // ── 四兽扇区标注 ──
  const BEAST_TONES: Record<BeastName, 'auspicious' | 'inauspicious' | 'neutral'> = {
    qinglong: beasts.qinglong.present ? 'auspicious' : 'neutral',
    baihu: features.includes('tiger_sand_raised') || features.includes('tiger_aggressive') ? 'inauspicious' : 'neutral',
    zhuque: 'neutral',
    xuanwu: beasts.xuanwu.present ? 'auspicious' : 'inauspicious',
  };
  for (const b of Object.values(beasts)) {
    annotations.push({
      id: `xingjia-beast-${b.beast}`,
      category: 'four-symbols',
      tone: dataSufficient ? BEAST_TONES[b.beast] : 'info',
      geometry: { kind: 'sector', center, radiusMeters: BEAST_RADIUS, startAngle: normDeg(b.bearing - 45), endAngle: normDeg(b.bearing + 45) },
      label: BEAST_LABELS[b.beast],
      detail: b.verdict,
      priority: 4,
      termId: `xingjia_${b.beast}`,
      linkId: `xingjia-beast-${b.beast}`,
    });
  }
  // 四兽整体格局标注（termId 挂 xingjia_sibeast 总纲术语；各扇区保留 per-beast 术语）
  if (dataSufficient) {
    const presentCount = (['qinglong', 'baihu', 'xuanwu'] as BeastName[]).filter(k => beasts[k].present).length;
    annotations.push({
      id: 'xingjia-sibeast',
      category: 'four-symbols',
      tone: presentCount === 3 ? 'auspicious' : presentCount >= 1 ? 'neutral' : 'inauspicious',
      geometry: { kind: 'label', position: center },
      label: `四兽格局（${presentCount}/3 围护）`,
      detail: (['qinglong', 'baihu', 'zhuque', 'xuanwu'] as BeastName[]).map(k => beasts[k].verdict).join('<br/>'),
      priority: 3,
      termId: 'xingjia_sibeast',
      linkId: 'xingjia-sibeast',
    });
  }

  // 去重 features
  const uniqFeatures = Array.from(new Set(features));

  return { beasts, wubai, tianzhan, roadSha, annotations, features: uniqFeatures, conclusions, dataSufficient };
}

// ===== 侧向开口检测（白虎开口用） =====

function detectSideGap(
  buildings: BuildingFeature[],
  center: [number, number],
  sideBearing: number,
): { gap: number; bearing: number } | null {
  const side = buildings.filter(b =>
    b.distance <= 100 &&
    angleDiff(bearingBetween(center, b.center), sideBearing) <= 45);

  for (let i = 0; i < side.length; i++) {
    for (let j = i + 1; j < side.length; j++) {
      const b1 = side[i], b2 = side[j];
      const centerDist = calculateDistance(b1.center, b2.center);
      const gap = centerDist - buildingRadius(b1) - buildingRadius(b2);
      if (gap < 5 || gap > 30) continue;
      const brg1 = bearingBetween(center, b1.center);
      const brg2 = bearingBetween(center, b2.center);
      if (angleDiff(brg1, brg2) > 40) continue;
      const mid = normDeg(brg1 + angleDiff(brg1, brg2) / 2 * (normDeg(brg2 - brg1) < 180 ? 1 : -1));
      if (angleDiff(mid, sideBearing) > 45) continue;
      return { gap: Math.round(gap), bearing: Math.round(mid) };
    }
  }
  return null;
}
