/**
 * MapAnnotation → Leaflet 渲染适配器
 *
 * 消费统一标识结构（annotation_schema.ts），在 Leaflet 地图上渲染
 * 点/线/箭头/圆/方/多边形/扇形/文字等风水标识。
 * 所有线宽均为像素单位（Leaflet weight 恒定，不随缩放变化）。
 */

import type { MapAnnotation, AnnotationStyle, LatLng } from '../../engine/fengshui/annotation_schema';
import { resolveAnnotationStyle } from '../../engine/fengshui/annotation_schema';
import { emitLinkFocus } from './fs_event_bus';
import { escapeHtml, escapeHtmlKeepBr } from '../../utils/escape_html';

/** 生成扇形多边形顶点（正北0°顺时针角度体系） */
function sectorPoints(center: LatLng, radiusMeters: number, startAngle: number, endAngle: number, steps = 24): LatLng[] {
  const [lat, lng] = center;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);
  const pts: LatLng[] = [center];
  let a0 = startAngle;
  let a1 = endAngle;
  if (a1 < a0) a1 += 360;
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    // 正北0°顺时针：dLat=cos(a)，dLng=sin(a)
    pts.push([
      lat + (radiusMeters * Math.cos(a)) / mPerDegLat,
      lng + (radiusMeters * Math.sin(a)) / mPerDegLng,
    ]);
  }
  pts.push(center);
  return pts;
}

/** 在折线末端追加箭头标记（用 divIcon 旋转三角形） */
function addArrowHead(L: any, layer: any, path: LatLng[], style: AnnotationStyle) {
  if (path.length < 2) return;
  const end = path[path.length - 1];
  const prev = path[path.length - 2];
  // 屏幕角度：atan2(dLng, dLat) 从正北顺时针
  const angle = (Math.atan2(end[1] - prev[1], end[0] - prev[0]) * 180) / Math.PI;
  const icon = L.divIcon({
    className: 'fs-anno-arrow',
    html: `<div style="transform:rotate(${angle}deg);color:${style.color};font-size:16px;line-height:1;text-shadow:0 0 3px rgba(0,0,0,.6)">▲</div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
  L.marker(end as any, { icon, interactive: false }).addTo(layer);
}

/** 文字标注 divIcon */
function labelIcon(L: any, text: string, style: AnnotationStyle, symbol?: string) {
  const fs = style.fontSize || 11;
  const sym = symbol ? `<span style="margin-right:2px">${symbol}</span>` : '';
  // W18：补足 iconSize（按字符数估算宽度）并移除 pointer-events:none，
  //      使带 popup 的标签可点击弹卡（marker interactive 已按 popupHtml 控制）
  const estW = Math.round(text.length * fs + (symbol ? fs + 4 : 0) + 20);
  const estH = fs + 10;
  return L.divIcon({
    className: 'fs-anno-label',
    html: `<div style="background:rgba(0,0,0,.78);color:#fff;padding:2px 7px;border-radius:4px;font-size:${fs}px;font-weight:bold;white-space:nowrap;border:1.5px solid ${style.color};text-shadow:0 0 3px rgba(0,0,0,.5)">${sym}${text}</div>`,
    iconSize: [estW, estH],
    iconAnchor: [0, 0],
  });
}

/**
 * 渲染标识数组到 Leaflet LayerGroup
 * V1.3 性能改造：面/线几何经共享 canvas renderer 绘制（避免大量 SVG 节点）；
 * 文字标签按屏幕网格聚合（同格仅保留最高 priority），替代全量 DOM divIcon。
 * @param L Leaflet 模块
 * @param map Leaflet 地图实例（用于 zoom 过滤/标签聚合投影）
 * @param annotations 统一标识数组
 * @returns LayerGroup（调用方负责 addTo(map) 与移除）
 */
export function renderAnnotationsLeaflet(L: any, map: any, annotations: MapAnnotation[]): any {
  const group = L.layerGroup();
  const zoom = map?.getZoom?.() ?? 15;
  // 矢量几何共享 canvas 渲染器（大量标注时显著降低 DOM/SVG 开销）
  const canvasRenderer = L.canvas({ padding: 0.3 });
  // 文字标签先收集后聚合，避免同屏幕网格内堆叠 divIcon
  interface PendingLabel { pos: LatLng; text: string; style: AnnotationStyle; symbol?: string; priority: number; popupHtml?: string; }
  const pendingLabels: PendingLabel[] = [];
  // linkId → 几何映射（V1.4 双向联动：挂到返回 group 供 TerrainMap flyTo/高亮）
  const linkMap = new Map<string, { shape: any; center: LatLng | null }>();

  for (const anno of annotations) {
    if (anno.minZoom !== undefined && zoom < anno.minZoom) continue;
    // 第 1 轮评审 SHOULD-FIX 12：四象扇区由评分色 polygon（四象图层开关控制）承担，
    // 过滤 satellite_annotations 产出的 four-symbols 扇区，避免同屏两圈四象范围
    if (anno.category === 'four-symbols' && anno.geometry.kind === 'sector') continue;
    const style = resolveAnnotationStyle(anno);
    const g = anno.geometry;
    let shape: any = null;

    switch (g.kind) {
      case 'point': {
        shape = L.circleMarker(g.position as any, {
          renderer: canvasRenderer,
          radius: 6,
          color: style.color,
          fillColor: style.fillColor,
          fillOpacity: 0.85,
          weight: 2,
        });
        if (anno.label) {
          pendingLabels.push({ pos: g.position, text: anno.label, style, symbol: style.symbol, priority: anno.priority ?? 0 });
        }
        break;
      }
      case 'line': {
        shape = L.polyline([g.from, g.to] as any, {
          renderer: canvasRenderer,
          color: style.color,
          weight: style.weight ?? 2,
          opacity: style.opacity ?? 0.9,
          dashArray: style.dashArray,
        });
        break;
      }
      case 'polyline': {
        shape = L.polyline(g.path as any, {
          renderer: canvasRenderer,
          color: style.color,
          weight: style.weight ?? 2,
          opacity: style.opacity ?? 0.9,
          dashArray: style.dashArray,
          lineCap: 'round',
          lineJoin: 'round',
        });
        break;
      }
      case 'arrow': {
        shape = L.polyline(g.path as any, {
          renderer: canvasRenderer,
          color: style.color,
          weight: style.weight ?? 2,
          opacity: style.opacity ?? 0.9,
          dashArray: g.dashed === false ? undefined : (style.dashArray ?? '8,5'),
          lineCap: 'round',
        });
        addArrowHead(L, group, g.path, style);
        break;
      }
      case 'circle': {
        shape = L.circle(g.center as any, {
          renderer: canvasRenderer,
          radius: g.radiusMeters,
          color: style.color,
          weight: style.weight ?? 2,
          fillColor: style.fillColor,
          fillOpacity: style.fillOpacity ?? 0.12,
          dashArray: style.dashArray,
        });
        break;
      }
      case 'rect': {
        shape = L.rectangle(g.bounds as any, {
          renderer: canvasRenderer,
          color: style.color,
          weight: style.weight ?? 2,
          fillColor: style.fillColor,
          fillOpacity: style.fillOpacity ?? 0.12,
          dashArray: style.dashArray,
        });
        break;
      }
      case 'polygon': {
        shape = L.polygon(g.path as any, {
          renderer: canvasRenderer,
          color: style.color,
          weight: style.weight ?? 2,
          fillColor: style.fillColor,
          fillOpacity: style.fillOpacity ?? 0.12,
          dashArray: style.dashArray,
        });
        break;
      }
      case 'sector': {
        const pts = sectorPoints(g.center, g.radiusMeters, g.startAngle, g.endAngle);
        shape = L.polygon(pts as any, {
          renderer: canvasRenderer,
          color: style.color,
          weight: style.weight ?? 2,
          fillColor: style.fillColor,
          fillOpacity: style.fillOpacity ?? 0.12,
          dashArray: style.dashArray ?? '4,3',
        });
        break;
      }
      case 'label': {
        if (anno.label) {
          pendingLabels.push({
            pos: g.position,
            text: anno.label,
            style,
            symbol: style.symbol,
            priority: anno.priority ?? 0,
            popupHtml: buildPopupHtml(anno, style) ?? undefined,
          });
        }
        break;
      }
    }

    if (!shape) continue;

    // 面/线状几何附带文字标注（放在几何中心）
    if (anno.label && g.kind !== 'point' && g.kind !== 'label') {
      const centerPos = getGeometryCenter(g);
      if (centerPos) {
        pendingLabels.push({ pos: centerPos, text: anno.label, style, symbol: style.symbol, priority: anno.priority ?? 0 });
      }
    }
    const popupHtml = buildPopupHtml(anno, style);
    if (popupHtml) shape.bindPopup(popupHtml);
    if (anno.linkId) {
      // 图→文：点击标注派发联动事件；同时登记供文→图 flyTo
      const lid = anno.linkId;
      shape.on('click', () => emitLinkFocus(lid, 'map'));
      linkMap.set(lid, { shape, center: getGeometryCenter(g) });
    }
    shape.addTo(group);
  }

  // 标签屏幕网格聚合：同一 90px 格内仅保留最高 priority 标签
  const CELL = 90;
  const best = new Map<string, PendingLabel>();
  let seq = 0;
  for (const pl of pendingLabels) {
    let key: string;
    try {
      const pt = map?.project?.(pl.pos, zoom);
      key = pt ? `${Math.round(pt.x / CELL)}_${Math.round(pt.y / CELL)}` : `nk_${seq++}`;
    } catch {
      key = `nk_${seq++}`;
    }
    const prev = best.get(key);
    if (!prev || pl.priority > prev.priority) best.set(key, pl);
  }
  for (const pl of best.values()) {
    const m = L.marker(pl.pos as any, {
      icon: labelIcon(L, pl.text, pl.style, pl.symbol),
      interactive: !!pl.popupHtml,
    });
    if (pl.popupHtml) m.bindPopup(pl.popupHtml);
    m.addTo(group);
  }

  (group as any)._fsLinkMap = linkMap;
  return group;
}

/** 生成标注 popup HTML（detail + termId 术语链接），无内容时返回 null */
function buildPopupHtml(anno: MapAnnotation, style: AnnotationStyle): string | null {
  if (!anno.detail && !anno.termId) return null;
  // termId 链接经 data-fs-term 事件委托（fs_event_bus）打开术语弹卡
  // C5：label/detail/termId 均可能含外部字符串（如 OSM 名称），统一转义防注入
  const termLink = anno.termId
    ? `<div style="margin-top:4px"><a href="#" data-fs-term="${escapeHtml(anno.termId)}" style="color:#22d3ee;font-size:11px;text-decoration:underline;cursor:pointer">📖 术语详解</a></div>`
    : '';
  return `<div style="font-size:12px"><b style="color:${style.color}">${escapeHtml(anno.label ?? '')}</b><br>${escapeHtmlKeepBr(anno.detail ?? '')}${termLink}</div>`;
}

/** 计算几何中心点（用于放置文字标注） */
function getGeometryCenter(g: MapAnnotation['geometry']): LatLng | null {
  switch (g.kind) {
    case 'point':
    case 'label':
      return g.position;
    case 'circle':
    case 'sector':
      return g.center;
    case 'line':
      return [(g.from[0] + g.to[0]) / 2, (g.from[1] + g.to[1]) / 2];
    case 'polyline':
    case 'arrow':
    case 'polygon': {
      if (!g.path.length) return null;
      const mid = g.path[Math.floor(g.path.length / 2)];
      return mid;
    }
    case 'rect': {
      const [sw, ne] = g.bounds;
      return [(sw[0] + ne[0]) / 2, (sw[1] + ne[1]) / 2];
    }
    default:
      return null;
  }
}
