/**
 * M2-T2.3：形家要素 → 统一地图标注（spec §6.1）
 *
 * buildXingjiaAnnotations 将 XingjiaElement[] 规整为 MapAnnotation[]，汇入
 * R6 统一标注管线（TerrainMap annotations prop → renderAnnotationsLeaflet）：
 * - minZoom 显隐：峰 ≥14、穴星 ≥15（spec §6.1，renderer 侧已按 zoom 过滤）
 * - 类别映射：mountain_shape/xue → luantou、peak → physical、
 *   vein → dragon、water → water
 * - 几何映射：geometry.radiusKm 有值 → circle（米），无值 → point
 * - 九星吉凶 → tone（贪/巨/武/辅弼 吉、禄/文/廉/破 凶、其余中性）
 * - priority：穴星 10 > 山形 9 > 峰 8 > 脉/水 7（标签碰撞保留高位）
 * - detail 含得分/metrics 摘要/evidence/人工标注；无 geometry 要素跳过（降级安全）
 */
import type { MapAnnotation, AnnotationCategory, AnnotationTone } from '../annotation_schema';
import type { XingjiaElement, XingjiaElementType } from './xingjia_types.ts';

/** 要素类型 → 标注语义类别 */
const CATEGORY_BY_TYPE: Record<XingjiaElementType, AnnotationCategory> = {
  mountain_shape: 'luantou',
  peak: 'physical',
  vein: 'dragon',
  water: 'water',
  xue: 'luantou',
};

/** minZoom 显隐（spec §6.1：峰 ≥14、穴星 ≥15）；其余类型不钳制 */
const MIN_ZOOM_BY_TYPE: Partial<Record<XingjiaElementType, number>> = {
  peak: 14,
  xue: 15,
};

/** 标签碰撞保留优先级（1-10，高者保留） */
const PRIORITY_BY_TYPE: Record<XingjiaElementType, number> = {
  peak: 8,
  mountain_shape: 9,
  vein: 7,
  water: 7,
  xue: 10,
};

/** 九星吉凶 → tone（贪/巨/武/辅弼 吉；禄/文/廉/破 凶；其余中性） */
function toneOf(el: XingjiaElement): AnnotationTone {
  const label = el.label ?? '';
  if (/贪狼|巨门|武曲|左辅|右弼/.test(label)) return 'auspicious';
  if (/禄存|文曲|廉贞|破军/.test(label)) return 'inauspicious';
  if (el.tokens.some(t => /greedy_wolf|giant_gate/.test(t))) return 'auspicious';
  if (el.tokens.some(t => /broken_army|fire_star|salary_star/.test(t))) return 'inauspicious';
  return 'neutral';
}

/** 数值保留 2 位小数的 metrics 摘要（键=值 逗号分隔） */
function metricTextOf(el: XingjiaElement): string {
  return Object.entries(el.metrics)
    .map(([k, v]) => `${k}=${typeof v === 'number' ? Math.round(v * 100) / 100 : v}`)
    .join('，');
}

/** 要素 → 标注 geometry（radiusKm 有值 → circle 米，无值 → point） */
function geometryOf(el: XingjiaElement): MapAnnotation['geometry'] | null {
  const g = el.geometry;
  if (!g) return null;
  if (g.radiusKm !== undefined && g.radiusKm > 0) {
    return { kind: 'circle', center: [g.lat, g.lng], radiusMeters: Math.round(g.radiusKm * 1000) };
  }
  return { kind: 'point', position: [g.lat, g.lng] };
}

/**
 * 形家要素 → 统一地图标注数组
 * @param elements 形家量化要素（runXingjiaQuantify 输出）
 * @returns MapAnnotation[]（无 geometry 的要素跳过；id 与要素 id 一致便于联动）
 */
export function buildXingjiaAnnotations(elements: XingjiaElement[]): MapAnnotation[] {
  const annos: MapAnnotation[] = [];
  for (const el of elements) {
    const geometry = geometryOf(el);
    if (!geometry) continue; // 降级安全：无坐标不渲染

    const parts: string[] = [`量化得分 ${el.score}/100`];
    const metrics = metricTextOf(el);
    if (metrics) parts.push(metrics);
    if (el.evidence) parts.push(el.evidence);
    if (el.manualOverride) {
      parts.push(`人工标注：${el.manualOverride.key}=${el.manualOverride.value}${el.manualOverride.note ? `（${el.manualOverride.note}）` : ''}`);
    }

    annos.push({
      id: el.id,
      category: CATEGORY_BY_TYPE[el.type],
      tone: toneOf(el),
      geometry,
      label: el.label,
      detail: parts.join('<br>'),
      priority: PRIORITY_BY_TYPE[el.type],
      minZoom: MIN_ZOOM_BY_TYPE[el.type],
    });
  }
  return annos;
}
