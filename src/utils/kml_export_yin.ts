/**
 * 阴宅分析结果 KML 导出（需求17）
 *
 * 将统一标注管道（MapAnnotation[]，含龙穴砂水向）映射为 kml_exporter 的
 * 龙脉线段 + 点标注，生成可在 Google Earth 打开的 .kml 文件。
 * - line/polyline/arrow/polygon → DragonSegment（多点几何逐段拆分保形）
 * - point/label/circle/sector → StarMarker（点位 + 吉凶/评分入描述）
 */

import { KMLExporter, type DragonSegment, type StarMarker } from '../engine/fengshui/yang/kml_exporter';
import type { MapAnnotation } from '../engine/fengshui/annotation_schema';

type LatLng = [number, number];

const TONE_LABEL: Record<string, string> = {
  auspicious: '吉', inauspicious: '凶', warning: '警示', neutral: '中性', info: '说明',
};

/** 吉凶倾向 → 龙脉品质（KML 线样式复用品质字段） */
function toneToQuality(tone: string): DragonSegment['quality'] {
  if (tone === 'auspicious') return '上格';
  if (tone === 'inauspicious' || tone === 'warning') return '下格';
  return '中格';
}

function stripHtml(html?: string): string {
  return (html ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

/** 从任意几何提取路径点序列（点类几何返回单点；polygon/rect 返回闭合环） */
function geometryPath(geometry: MapAnnotation['geometry']): LatLng[] {
  switch (geometry.kind) {
    case 'point':
    case 'label':
      return [geometry.position];
    case 'line':
      return [geometry.from, geometry.to];
    case 'polyline':
    case 'arrow':
      return geometry.path;
    case 'polygon': {
      // 闭合环：末点≠首点时追加首点，避免导出时缺少收尾边
      const p = geometry.path;
      if (p.length >= 3 && (p[0][0] !== p[p.length - 1][0] || p[0][1] !== p[p.length - 1][1])) {
        return [...p, p[0]];
      }
      return p;
    }
    case 'circle':
    case 'sector':
      return [geometry.center];
    case 'rect': {
      // 双角点 bounds 展开为四边闭合环（避免退化为单点）
      const [[lat1, lng1], [lat2, lng2]] = geometry.bounds;
      return [[lat1, lng1], [lat1, lng2], [lat2, lng2], [lat2, lng1], [lat1, lng1]];
    }
    default:
      return [];
  }
}

/**
 * 由标注列表构建 KML 文本
 */
export function buildYinKML(annotations: MapAnnotation[]): string {
  const dragons: DragonSegment[] = [];
  const stars: StarMarker[] = [];

  for (const ann of annotations) {
    const path = geometryPath(ann.geometry);
    if (path.length === 0) continue;
    const name = ann.label || `${ann.category}标注`;
    const desc = stripHtml(ann.detail);
    const isLineLike = ['line', 'polyline', 'arrow', 'polygon', 'rect'].includes(ann.geometry.kind);

    if (isLineLike && path.length >= 2) {
      // 多点几何逐段拆分，保留形状
      for (let i = 0; i < path.length - 1; i++) {
        dragons.push({
          id: `${ann.id}_seg${i}`,
          name: path.length > 2 ? `${name} (${i + 1}/${path.length - 1})` : name,
          start: { latitude: path[i][0], longitude: path[i][1], altitude: 0 },
          end: { latitude: path[i + 1][0], longitude: path[i + 1][1], altitude: 0 },
          starType: ann.category,
          quality: toneToQuality(ann.tone),
          description: desc || undefined,
        });
      }
    } else {
      const [lat, lng] = path[0];
      stars.push({
        id: ann.id,
        name: `${name}${ann.tone in TONE_LABEL ? `（${TONE_LABEL[ann.tone]}）` : ''}`,
        position: { latitude: lat, longitude: lng, altitude: 0 },
        palaceId: ann.category,
        powerScore: typeof ann.value === 'number' ? Math.round(ann.value) : 0,
      });
    }
  }

  const exporter = new KMLExporter();
  const bytes = exporter.export(dragons, [], stars, {
    includeDragons: true,
    includePalaces: false,
    includeStars: true,
    includeWaterFeatures: false,
    includeAnnotations: false,
    compressed: false,
    styleSet: undefined as any, // export() 未消费 styleSet，走内置样式
  });
  return new TextDecoder().decode(bytes);
}

/**
 * 触发浏览器下载 .kml 文件
 */
export function downloadYinKML(annotations: MapAnnotation[], filename = '阴宅风水分析.kml'): void {
  const kml = buildYinKML(annotations);
  const blob = new Blob([kml], { type: 'application/vnd.google-earth.kml+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  // 延迟释放：部分浏览器（Firefox/Safari）同步 revoke 可能中断下载
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
