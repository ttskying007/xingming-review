/**
 * 卫星图标识扩容（D18）
 *
 * 由阴宅分析结果构建 R6 统一标识（MapAnnotation）：
 *   四象范围面 / 明堂范围 / 水口点 / 朝案山连线 / 坐向轴线（带箭头虚线）
 * 输出统一交给 annotation_renderer_leaflet / annotation_renderer_maplibre 渲染。
 *
 * 注：流年煞方（太岁/岁破/三煞/五黄）属阳宅，已按用户要求移除（2026-08）。
 *
 * 纯函数，无 DOM 依赖。角度体系：正北 0° 顺时针（与 AnnotationGeometry sector 一致）。
 */

import type { MapAnnotation, LatLng } from '../annotation_schema';
import { FS_COLORS, type AnnotationTone } from '../annotation_schema';
import type { FourSymbols, MingTangFeature } from '../types';
import type { SatelliteWaterCross } from './satellite_water_crosscheck'; // B2523：多源水体校验标注

interface MountainInfo {
  position: [number, number];
  direction: string;
  height: number;
  distance: number;
  shape: string;
}

export interface SatelliteAnnotationInput {
  /** 穴位坐标 [lat, lng] */
  xuePosition: LatLng;
  /** 向（度，正北0°顺时针） */
  facingDegree?: number;
  /** 坐山 24 山名称 */
  sittingMountainName?: string;
  fourSymbols?: FourSymbols;
  mingTang?: MingTangFeature;
  waterGate?: { position: [number, number]; isLocked: boolean };
  facingMountain?: MountainInfo;
  tableMountain?: MountainInfo;
  /** 流年（公历年，默认当前年） */
  /** 保留兼容调用方（流年煞方已移除，不再消费） */
  year?: number;
  /** 扇形基准半径（米），默认 600 */
  sceneRadiusMeters?: number;
  /** B2523：卫星 NDWI × OSM 水体交叉校验结果（多源相互校验标注） */
  waterCross?: SatelliteWaterCross | null;
}

/** 从原点沿方位角偏移指定米数 */
function offsetPoint(origin: LatLng, bearingDeg: number, meters: number): LatLng {
  const rad = (bearingDeg * Math.PI) / 180;
  const dLat = (meters * Math.cos(rad)) / 111320;
  const dLng = (meters * Math.sin(rad)) / (111320 * Math.cos((origin[0] * Math.PI) / 180));
  return [origin[0] + dLat, origin[1] + dLng];
}

const norm360 = (deg: number) => ((deg % 360) + 360) % 360;

/** 四象展示配置：名称 / 相对向的方位偏移 / 专色 */
const FOUR_SYMBOL_META: Array<{ key: keyof Pick<FourSymbols, 'qinglong' | 'baihu' | 'zhuque' | 'xuanwu'>; name: string; offsetDeg: number; color: string }> = [
  { key: 'zhuque', name: '朱雀', offsetDeg: 0, color: FS_COLORS.zhuque },     // 前（向方）
  { key: 'baihu', name: '白虎', offsetDeg: 90, color: FS_COLORS.baihu },      // 右
  { key: 'xuanwu', name: '玄武', offsetDeg: 180, color: FS_COLORS.xuanwu },   // 后（坐方）
  { key: 'qinglong', name: '青龙', offsetDeg: 270, color: FS_COLORS.qinglong }, // 左
];

/**
 * 构建卫星图扩容标识（D18）
 */
export function buildSatelliteAnnotations(input: SatelliteAnnotationInput): MapAnnotation[] {
  const annos: MapAnnotation[] = [];
  const xue = input.xuePosition;
  const baseR = input.sceneRadiusMeters ?? 600;
  const facing = input.facingDegree;

  // ── 四象范围面（需坐向确定前后左右） ──
  if (input.fourSymbols && facing !== undefined) {
    for (const meta of FOUR_SYMBOL_META) {
      const sym = input.fourSymbols[meta.key];
      if (!sym) continue;
      const center = norm360(facing + meta.offsetDeg);
      const radius = Math.min(2000, Math.max(150, sym.distance || baseR));
      annos.push({
        id: `sat-foursym-${meta.key}`,
        category: 'four-symbols',
        tone: 'neutral',
        geometry: { kind: 'sector', center: xue, radiusMeters: radius, startAngle: norm360(center - 45), endAngle: norm360(center + 45) },
        label: `${meta.name} ${sym.score}分`,
        detail: `${meta.name}：${sym.shape || '—'}，高${Math.round(sym.height)}m，距${Math.round(sym.distance)}m。${sym.notes || ''}`,
        priority: 5,
        termId: meta.key === 'qinglong' || meta.key === 'baihu' ? 'sand_longhu' : undefined,
        style: { color: meta.color, fillColor: meta.color, fillOpacity: 0.08 },
      });
    }
  }

  // ── 明堂范围（穴前沿向方） ──
  if (input.mingTang && facing !== undefined) {
    const r = Math.min(500, Math.max(30, Math.sqrt((input.mingTang.area || 5000) / Math.PI)));
    annos.push({
      id: 'sat-mingtang',
      category: 'mingtang',
      tone: input.mingTang.openness >= 0.6 ? 'auspicious' : 'neutral',
      geometry: { kind: 'circle', center: offsetPoint(xue, facing, r), radiusMeters: r },
      label: `◎明堂·${input.mingTang.shape || ''}`,
      detail: `明堂面积约${Math.round(input.mingTang.area)}㎡，开阔度${(input.mingTang.openness * 100).toFixed(0)}%`,
      priority: 7,
    });
  }

  // ── 水口点 ──
  if (input.waterGate) {
    annos.push({
      id: 'sat-watergate',
      category: 'water',
      tone: input.waterGate.isLocked ? 'auspicious' : 'warning',
      geometry: { kind: 'point', position: input.waterGate.position },
      label: input.waterGate.isLocked ? '水口·关锁' : '水口·未锁',
      detail: input.waterGate.isLocked ? '水口有砂关锁，气聚财藏' : '水口无关锁，气散宜补救',
      priority: 9,
      termId: 'water_shuikou',
    });
  }

  // ── 朝案山连线 ──
  const mountainLines: Array<{ id: string; name: string; m?: MountainInfo }> = [
    { id: 'sat-facing-mtn', name: '朝山', m: input.facingMountain },
    { id: 'sat-table-mtn', name: '案山', m: input.tableMountain },
  ];
  for (const { id, name, m } of mountainLines) {
    if (!m?.position) continue;
    annos.push({
      id: `${id}-line`,
      category: 'luantou',
      tone: 'neutral',
      geometry: { kind: 'line', from: xue, to: m.position },
      priority: 4,
      style: { dashArray: '2,6', weight: 1.5 },
    });
    annos.push({
      id,
      category: 'luantou',
      tone: 'neutral',
      geometry: { kind: 'point', position: m.position },
      label: `${name}·${m.shape || m.direction}`,
      detail: `${name}（${m.direction}方）：${m.shape}，高${Math.round(m.height)}m，距${Math.round(m.distance)}m`,
      priority: 6,
      termId: 'sand_anchao',
      style: { symbol: '▲' },
    });
  }

  // ── 坐向轴线（带箭头虚线，坐后→穴→向前） ──
  if (facing !== undefined) {
    const tail = offsetPoint(xue, norm360(facing + 180), baseR * 0.5);
    const head = offsetPoint(xue, facing, baseR);
    annos.push({
      id: 'sat-axis',
      category: 'axis',
      tone: 'neutral',
      geometry: { kind: 'arrow', path: [tail, xue, head], dashed: true },
      label: `${input.sittingMountainName ? `坐${input.sittingMountainName}` : '坐向'} · 向${Math.round(facing)}°`,
      priority: 8,
    });
  }

  // ── 流年煞方（太岁/岁破/三煞/五黄均属阳宅，阴宅不显示——用户明确要求取消） ──

  
  // ── B2523：多源水体校验标注（卫星 NDWI × OSM 交叉结论可视化） ──
  // 五态→tone：confirm=info（双证实）/ mismatch_osm_only、satellite_only=warning（源间矛盾，
  // 提示数据缺口或季节性变化）/ both_silent=neutral（双源均无水体信号，如实标注）/ unavailable=不生成。
  if (input.waterCross && input.waterCross.status !== 'unavailable') {
    const wc = input.waterCross;
    const toneMap: Record<string, AnnotationTone> = {
      confirm: 'info',
      mismatch_osm_only: 'warning',
      satellite_only: 'warning',
      both_silent: 'neutral',
    };
    const titleMap: Record<string, string> = {
      confirm: '卫星×地图水体双证实',
      mismatch_osm_only: '卫星×地图水体不一致（OSM 有·卫星无信号）',
      satellite_only: '卫星×地图水体不一致（卫星有信号·OSM 缺数据）',
      both_silent: '卫星×地图均未检出水体',
    };
    annos.push({
      id: 'sat-water-cross',
      category: 'water',
      tone: toneMap[wc.status] ?? 'neutral',
      geometry: { kind: 'circle', center: xue, radiusMeters: baseR * 0.5 },
      label: titleMap[wc.status] ?? '多源水体校验',
      detail: `${wc.note}${wc.ndwiMedian !== null ? `｜NDWI中位 ${wc.ndwiMedian.toFixed(2)}` : ''}${wc.ndwiWaterRatio !== null ? `｜水体像元占比 ${(wc.ndwiWaterRatio * 100).toFixed(0)}%` : ''}｜OSM水体 ${wc.osmWaterCount} 条·采样 ${wc.sampledCount} 点`,
      priority: 6,
    });
  }

return annos;
}
