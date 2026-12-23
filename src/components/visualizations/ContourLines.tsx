/**
 * 等高线渲染组件 — 基于 Marching Squares 算法从 DEM 高程矩阵生成等高线
 *
 * 原理：
 *   1. 按等高距(interval)确定所有等高级别
 *   2. 对每个级别，遍历 DEM 网格的每个 2×2 cell
 *   3. 根据 cell 四角相对于等高级别的高低关系（16 种 case），
 *      线性插值出等高线段
 *   4. 将零散线段连接成连续折线
 *   5. 以 GeoJSON LineString 形式渲染到 Leaflet 地图
 *
 * 性能：50×50 网格 < 50ms，100×100 网格 < 200ms
 */

import { useEffect, useRef } from 'react';
import { logger } from '../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）

// ===== 类型 =====

interface ContourLinesProps {
  demGrid: number[][];                            // 高程矩阵 [row][col]
  bounds: [[number, number], [number, number]];   // [[south, west], [north, east]]
  interval?: number;                              // 等高距(米)，默认 5m
  map: any;                                       // Leaflet map instance (动态 import，无类型)
}

interface Segment {
  x1: number; y1: number;
  x2: number; y2: number;
}

interface GeoJSONFeature {
  type: 'Feature';
  geometry: { type: 'LineString'; coordinates: [number, number][] };
  properties: { elevation: number };
}

interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}

// ===== Marching Squares 查找表 =====
// Cell 四角编号:  0=左下(row+1,col)  1=右下(row+1,col+1)  2=右上(row,col+1)  3=左上(row,col)
// 边编号:        0=底(0-1)  1=右(1-2)  2=顶(2-3)  3=左(3-0)
// 每种 case 返回穿越的边对列表
const EDGE_TABLE: [number, number][][] = [
  [],             // 0000 = 0
  [[0, 3]],       // 0001 = 1
  [[0, 1]],       // 0010 = 2
  [[1, 3]],       // 0011 = 3
  [[1, 2]],       // 0100 = 4
  [[0, 3], [1, 2]], // 0101 = 5 (ambiguous)
  [[0, 2]],       // 0110 = 6
  [[2, 3]],       // 0111 = 7
  [[2, 3]],       // 1000 = 8
  [[0, 2]],       // 1001 = 9
  [[0, 1], [2, 3]], // 1010 = 10 (ambiguous)
  [[1, 2]],       // 1011 = 11
  [[1, 3]],       // 1100 = 12
  [[0, 1]],       // 1101 = 13
  [[0, 3]],       // 1110 = 14
  [],             // 1111 = 15
];

// ===== 在边上插值出坐标 =====
function interpolateEdge(
  edge: number,
  v0: number, v1: number, v2: number, v3: number,
  level: number,
  row: number, col: number,
): [number, number] {
  switch (edge) {
    case 0: { // 底边: corner0 → corner1
      const t = (level - v0) / (v1 - v0 || 1e-10);
      return [row + 1, col + t];
    }
    case 1: { // 右边: corner1 → corner2
      const t = (level - v1) / (v2 - v1 || 1e-10);
      return [row + 1 - t, col + 1];
    }
    case 2: { // 顶边: corner2 → corner3
      const t = (level - v2) / (v3 - v2 || 1e-10);
      return [row, col + 1 - t];
    }
    case 3: { // 左边: corner3 → corner0
      const t = (level - v3) / (v0 - v3 || 1e-10);
      return [row + t, col];
    }
    default:
      return [row, col];
  }
}

// ===== Marching Squares 核心 =====
function marchingSquares(
  grid: number[][],
  level: number,
): Segment[] {
  const rows = grid.length;
  const cols = grid[0].length;
  const segments: Segment[] = [];

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      // 四角高程值（跳过 NaN）
      const v0 = grid[r + 1][c];     // 左下
      const v1 = grid[r + 1][c + 1]; // 右下
      const v2 = grid[r][c + 1];     // 右上
      const v3 = grid[r][c];         // 左上

      if (isNaN(v0) || isNaN(v1) || isNaN(v2) || isNaN(v3)) continue;

      // 计算 case index
      let caseIdx = 0;
      if (v0 >= level) caseIdx |= 1;
      if (v1 >= level) caseIdx |= 2;
      if (v2 >= level) caseIdx |= 4;
      if (v3 >= level) caseIdx |= 8;

      const edges = EDGE_TABLE[caseIdx];
      if (!edges || edges.length === 0) continue;

      for (const [e1, e2] of edges) {
        const p1 = interpolateEdge(e1, v0, v1, v2, v3, level, r, c);
        const p2 = interpolateEdge(e2, v0, v1, v2, v3, level, r, c);
        segments.push({ x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] });
      }
    }
  }

  return segments;
}

// ===== 线段连接 =====
function connectSegments(segments: Segment[]): [number, number][][] {
  if (segments.length === 0) return [];

  const PRECISION = 6; // 坐标精度
  const key = (x: number, y: number) => `${x.toFixed(PRECISION)},${y.toFixed(PRECISION)}`;

  // 构建邻接表
  const adj = new Map<string, { segIdx: number; endIsStart: boolean }[]>();
  const addAdj = (k: string, segIdx: number, endIsStart: boolean) => {
    if (!adj.has(k)) adj.set(k, []);
    adj.get(k)!.push({ segIdx, endIsStart });
  };

  segments.forEach((seg, i) => {
    addAdj(key(seg.x1, seg.y1), i, true);
    addAdj(key(seg.x2, seg.y2), i, false);
  });

  const used = new Uint8Array(segments.length);
  const lines: [number, number][][] = [];

  for (let i = 0; i < segments.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const seg = segments[i];
    const line: [number, number][] = [[seg.x1, seg.y1], [seg.x2, seg.y2]];

    // 向前延伸
    let lastKey = key(seg.x2, seg.y2);
    for (;;) {
      const neighbors = adj.get(lastKey);
      if (!neighbors) break;
      const next = neighbors.find(n => !used[n.segIdx]);
      if (!next) break;
      used[next.segIdx] = 1;
      const ns = segments[next.segIdx];
      const nextPt = next.endIsStart ? [ns.x2, ns.y2] as [number, number] : [ns.x1, ns.y1] as [number, number];
      line.push(nextPt);
      lastKey = key(nextPt[0], nextPt[1]);
    }

    // 向后延伸
    let firstKey = key(seg.x1, seg.y1);
    for (;;) {
      const neighbors = adj.get(firstKey);
      if (!neighbors) break;
      const next = neighbors.find(n => !used[n.segIdx]);
      if (!next) break;
      used[next.segIdx] = 1;
      const ns = segments[next.segIdx];
      const nextPt = next.endIsStart ? [ns.x2, ns.y2] as [number, number] : [ns.x1, ns.y1] as [number, number];
      line.unshift(nextPt);
      firstKey = key(nextPt[0], nextPt[1]);
    }

    if (line.length >= 2) lines.push(line);
  }

  return lines;
}

// ===== 网格坐标 → 经纬度 =====
function gridToLatLng(
  gridRow: number, gridCol: number,
  rows: number, cols: number,
  bounds: [[number, number], [number, number]],
): [number, number] {
  const [south, west] = bounds[0];
  const [north, east] = bounds[1];
  // gridRow=0 对应北边（第一行），gridRow=rows-1 对应南边
  const lat = north - (gridRow / (rows - 1)) * (north - south);
  const lng = west + (gridCol / (cols - 1)) * (east - west);
  return [lat, lng];
}

// ===== 生成等高线 GeoJSON =====
function generateContourLines(
  grid: number[][],
  bounds: [[number, number], [number, number]],
  interval: number,
): GeoJSONFeatureCollection {
  const rows = grid.length;
  if (rows === 0) return { type: 'FeatureCollection', features: [] };
  const cols = grid[0].length;
  if (cols === 0) return { type: 'FeatureCollection', features: [] };

  // 确定高程范围
  let minElev = Infinity;
  let maxElev = -Infinity;
  for (const row of grid) {
    for (const v of row) {
      if (!isNaN(v) && isFinite(v)) {
        if (v < minElev) minElev = v;
        if (v > maxElev) maxElev = v;
      }
    }
  }
  if (minElev === Infinity || maxElev === minElev) {
    return { type: 'FeatureCollection', features: [] };
  }

  // 生成等高级别
  const levels: number[] = [];
  const startLevel = Math.ceil(minElev / interval) * interval;
  for (let e = startLevel; e <= maxElev; e += interval) {
    levels.push(Math.round(e * 100) / 100);
  }

  const features: GeoJSONFeature[] = [];

  for (const level of levels) {
    const segments = marchingSquares(grid, level);
    const lines = connectSegments(segments);

    for (const line of lines) {
      if (line.length < 2) continue;
      // 网格坐标 → 经纬度
      const coordinates: [number, number][] = line.map(([gr, gc]) =>
        gridToLatLng(gr, gc, rows, cols, bounds)
      );
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates },
        properties: { elevation: level },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

// ===== React 组件 =====
export function ContourLines({ demGrid, bounds, interval = 5, map }: ContourLinesProps) {
  const layerRef = useRef<any>(null);

  useEffect(() => {
    if (!demGrid || !map || demGrid.length === 0) return;

    const t0 = performance.now();
    const contours = generateContourLines(demGrid, bounds, interval);
    const elapsed = performance.now() - t0;
    logger.debug('ContourLines', `[ContourLines] 生成 ${contours.features.length} 条等高线，耗时 ${elapsed.toFixed(1)}ms`);

    if (contours.features.length === 0) return;

    // 动态 import leaflet（避免 SSR 问题）
    let cancelled = false;
    import('leaflet').then((L) => {
      if (cancelled) return;

      const geojsonLayer = L.geoJSON(contours as any, {
        style: (feature: any) => {
          const elev = feature?.properties?.elevation ?? 0;
          const isMajor = elev % (interval * 5) === 0;
          return {
            color: isMajor ? '#8B4513' : '#A0522D',
            weight: isMajor ? 2 : 1,
            opacity: isMajor ? 0.7 : 0.5,
          };
        },
      }).addTo(map);

      // 为主要等高线添加高程标签（间隔显示，避免过密）
      contours.features.forEach((feature) => {
        const elev = feature.properties.elevation;
        const isMajor = elev % (interval * 5) === 0;
        if (!isMajor) return;
        const coords = feature.geometry.coordinates;
        if (coords.length < 4) return;
        // 每隔 20 个点放一个标签
        for (let i = 10; i < coords.length - 1; i += 20) {
          const pt = coords[i];
          L.marker(pt as any, {
            icon: L.divIcon({
              html: `<div style="color:#8B4513;font-size:9px;font-weight:bold;text-shadow:0 0 2px #fff,0 0 2px #fff;pointer-events:none;white-space:nowrap">${Math.round(elev)}m</div>`,
              className: '',
              iconSize: [40, 12],
              iconAnchor: [20, 6],
            }),
            interactive: false,
          }).addTo(geojsonLayer);
        }
      });

      layerRef.current = geojsonLayer;
    });

    return () => {
      cancelled = true;
      if (layerRef.current && map) {
        try { map.removeLayer(layerRef.current); } catch { /* ignore */ }
        layerRef.current = null;
      }
    };
  }, [demGrid, bounds, interval, map]);

  return null;
}

// 导出算法函数供测试使用
export { generateContourLines, marchingSquares, connectSegments };
export type { ContourLinesProps, GeoJSONFeatureCollection };
