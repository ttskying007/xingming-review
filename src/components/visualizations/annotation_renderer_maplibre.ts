/**
 * MapAnnotation → MapLibre GL 渲染适配器
 *
 * 消费统一标识结构（annotation_schema.ts），以 GeoJSON source + layer
 * 方式渲染。所有线宽为**恒定像素值**（不使用 zoom 插值），
 * 修复"线随地图缩放变粗"问题。
 */

import type { MapAnnotation, LatLng } from '../../engine/fengshui/annotation_schema';
import { resolveAnnotationStyle } from '../../engine/fengshui/annotation_schema';
import { emitTermClick } from './fs_event_bus';

const SOURCE_ID = 'fs-annotations';
const LAYER_IDS = [
  'fs-anno-fill',
  'fs-anno-line',
  'fs-anno-line-dash',
  'fs-anno-point',
];

/** W12：minZoom 门控（写入 filter，按整数 zoom 档生效） */
const MIN_ZOOM_FILTER = ['>=', ['zoom'], ['get', 'minZoom']] as const;

/** W12：模块级保存已绑定事件引用，供 remove 时逐一 off，避免重建后叠加重复监听 */
const boundHandlersMap = new WeakMap<object, { layerId: string; type: string; fn: (e?: any) => void }[]>();

/** [lat,lng] → GeoJSON [lng,lat] */
const toLngLat = (p: LatLng): [number, number] => [p[1], p[0]];

/** 生成扇形多边形环 */
function sectorRing(center: LatLng, radiusMeters: number, startAngle: number, endAngle: number, steps = 24): [number, number][] {
  const [lat, lng] = center;
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * Math.cos((lat * Math.PI) / 180);
  const ring: [number, number][] = [toLngLat(center)];
  let a1 = endAngle;
  if (a1 < startAngle) a1 += 360;
  for (let i = 0; i <= steps; i++) {
    const a = ((startAngle + ((a1 - startAngle) * i) / steps) * Math.PI) / 180;
    ring.push([
      lng + (radiusMeters * Math.sin(a)) / mPerDegLng,
      lat + (radiusMeters * Math.cos(a)) / mPerDegLat,
    ]);
  }
  ring.push(toLngLat(center));
  return ring;
}

/** 生成圆形多边形环 */
function circleRing(center: LatLng, radiusMeters: number, steps = 48): [number, number][] {
  return sectorRing(center, radiusMeters, 0, 360, steps).slice(1);
}

/** MapAnnotation[] → GeoJSON FeatureCollection */
export function annotationsToGeoJSON(annotations: MapAnnotation[]): any {
  const features: any[] = [];

  for (const anno of annotations) {
    const style = resolveAnnotationStyle(anno);
    const props = {
      id: anno.id,
      category: anno.category,
      tone: anno.tone,
      label: anno.label ?? '',
      color: style.color,
      fillColor: style.fillColor ?? style.color,
      fillOpacity: style.fillOpacity ?? 0.12,
      weight: style.weight ?? 2,
      opacity: style.opacity ?? 0.9,
      dashed: !!style.dashArray,
      minZoom: anno.minZoom ?? 0,
      termId: anno.termId ?? '',
    };
    const g = anno.geometry;

    switch (g.kind) {
      case 'point':
      case 'label':
        features.push({ type: 'Feature', properties: { ...props, isPoint: true }, geometry: { type: 'Point', coordinates: toLngLat(g.position) } });
        break;
      case 'line':
        features.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: [toLngLat(g.from), toLngLat(g.to)] } });
        break;
      case 'polyline':
      case 'arrow':
        features.push({ type: 'Feature', properties: { ...props, dashed: g.kind === 'arrow' ? (g as any).dashed !== false : props.dashed }, geometry: { type: 'LineString', coordinates: g.path.map(toLngLat) } });
        break;
      case 'circle':
        features.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [circleRing(g.center, g.radiusMeters)] } });
        break;
      case 'rect': {
        const [sw, ne] = g.bounds;
        const ring: [number, number][] = [
          [sw[1], sw[0]], [ne[1], sw[0]], [ne[1], ne[0]], [sw[1], ne[0]], [sw[1], sw[0]],
        ];
        features.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [ring] } });
        break;
      }
      case 'polygon': {
        const ring = g.path.map(toLngLat);
        if (ring.length && (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])) {
          ring.push(ring[0]);
        }
        features.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [ring] } });
        break;
      }
      case 'sector':
        features.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [sectorRing(g.center, g.radiusMeters, g.startAngle, g.endAngle)] } });
        break;
    }
  }

  return { type: 'FeatureCollection', features };
}

/**
 * 渲染/刷新标识到 MapLibre 地图
 * 重复调用时自动更新数据（source.setData）
 */
export function renderAnnotationsMapLibre(map: any, annotations: MapAnnotation[]): void {
  const geojson = annotationsToGeoJSON(annotations);

  const existing = map.getSource(SOURCE_ID);
  if (existing) {
    existing.setData(geojson);
    return;
  }

  map.addSource(SOURCE_ID, { type: 'geojson', data: geojson });

  // 面填充（透明度上限已在 schema 中约束）
  map.addLayer({
    id: 'fs-anno-fill',
    type: 'fill',
    source: SOURCE_ID,
    filter: ['all', MIN_ZOOM_FILTER, ['==', ['geometry-type'], 'Polygon']],
    paint: {
      'fill-color': ['get', 'fillColor'],
      'fill-opacity': ['get', 'fillOpacity'],
    },
  });

  // 实线（恒定像素宽，不随 zoom 插值 —— 修复线变粗问题）
  map.addLayer({
    id: 'fs-anno-line',
    type: 'line',
    source: SOURCE_ID,
    filter: ['all', MIN_ZOOM_FILTER, ['!', ['get', 'dashed']], ['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'Polygon']]],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['get', 'weight'],
      'line-opacity': ['get', 'opacity'],
    },
  });

  // 虚线
  map.addLayer({
    id: 'fs-anno-line-dash',
    type: 'line',
    source: SOURCE_ID,
    filter: ['all', MIN_ZOOM_FILTER, ['get', 'dashed'], ['any', ['==', ['geometry-type'], 'LineString'], ['==', ['geometry-type'], 'Polygon']]],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': ['get', 'weight'],
      'line-opacity': ['get', 'opacity'],
      'line-dasharray': [2, 1.5],
    },
  });

  // 点 + 文字标注
  map.addLayer({
    id: 'fs-anno-point',
    type: 'circle',
    source: SOURCE_ID,
    filter: ['all', MIN_ZOOM_FILTER, ['==', ['geometry-type'], 'Point']],
    paint: {
      'circle-radius': 5,
      'circle-color': ['get', 'fillColor'],
      'circle-stroke-color': ['get', 'color'],
      'circle-stroke-width': 2,
      'circle-opacity': 0.85,
    },
  });

  // 文字标签（若样式已含 glyphs 字体则启用）
  try {
    map.addLayer({
      id: 'fs-anno-text',
      type: 'symbol',
      source: SOURCE_ID,
      filter: ['all', MIN_ZOOM_FILTER, ['has', 'label']],
      layout: {
        'text-field': ['get', 'label'],
        'text-size': 11,
        'text-offset': [0, 1.2],
        'text-anchor': 'top',
        'text-allow-overlap': false, // 自动碰撞隐藏，防止拥挤
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': 'rgba(0,0,0,0.85)',
        'text-halo-width': 1.5,
      },
    });
  } catch {
    // 样式缺少 glyphs 时跳过文字层
  }

  // termId 点击 → 术语弹卡（仅首次建层时绑定；W12：保存引用供 remove 时解绑）
  const termClickHandler = (e: any) => {
    const termId = e.features?.[0]?.properties?.termId;
    if (termId) emitTermClick(String(termId));
  };
  const bound: { layerId: string; type: string; fn: (e?: any) => void }[] = [];
  for (const layerId of ['fs-anno-fill', 'fs-anno-point']) {
    const enter = () => { map.getCanvas().style.cursor = 'pointer'; };
    const leave = () => { map.getCanvas().style.cursor = ''; };
    map.on('click', layerId, termClickHandler);
    map.on('mouseenter', layerId, enter);
    map.on('mouseleave', layerId, leave);
    bound.push({ layerId, type: 'click', fn: termClickHandler }, { layerId, type: 'mouseenter', fn: enter }, { layerId, type: 'mouseleave', fn: leave });
  }
  boundHandlersMap.set(map, bound);
}

/** 移除标识图层、数据源与事件监听（W12：防止重建后监听叠加泄漏） */
export function removeAnnotationsMapLibre(map: any): void {
  const bound = boundHandlersMap.get(map);
  if (bound) {
    for (const { layerId, type, fn } of bound) {
      try { map.off(type, layerId, fn); } catch { /* 地图已销毁时忽略 */ }
    }
    boundHandlersMap.delete(map);
  }
  for (const id of [...LAYER_IDS, 'fs-anno-text']) {
    if (map.getLayer(id)) map.removeLayer(id);
  }
  if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
}
