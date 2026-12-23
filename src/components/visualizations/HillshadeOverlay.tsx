/**
 * 山体阴影(Hillshade)叠加层 — 基于 DEM 计算光照强度
 *
 * 原理：
 *   对 DEM 每个像素计算坡度和坡向，然后用太阳方位角和高度角
 *   计算漫反射光照强度。结果渲染为灰度 canvas，作为半透明
 *   ImageOverlay 叠加在 Leaflet 地图上，增强 3D 视觉效果。
 *
 * 参数：
 *   sunAzimuth  = 315° (西北光，国际惯例)
 *   sunAltitude = 45°
 *
 * 性能：50×50 网格 < 10ms
 */

import { useEffect, useRef } from 'react';
import { logger } from '../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）

interface HillshadeOverlayProps {
  demGrid: number[][];                            // 高程矩阵 [row][col]
  bounds: [[number, number], [number, number]];   // [[south, west], [north, east]]
  map: any;                                       // Leaflet map instance
  opacity?: number;                               // 叠加透明度，默认 0.35
}

/**
 * 计算 hillshade 灰度图像数据
 *
 * @param grid     高程矩阵
 * @param cellSize 每个像素的实际尺寸（米），用于坡度计算
 * @param azimuth  太阳方位角（弧度，正北=0，顺时针）
 * @param altitude 太阳高度角（弧度）
 * @returns ImageData 灰度图像
 */
function computeHillshade(
  grid: number[][],
  cellSizeX: number,
  cellSizeY: number,
  azimuthRad: number,
  altitudeRad: number,
): ImageData | null {
  const rows = grid.length;
  if (rows < 3) return null;
  const cols = grid[0].length;
  if (cols < 3) return null;

  const img = new ImageData(cols, rows);
  const cosAlt = Math.cos(altitudeRad);
  const sinAlt = Math.sin(altitudeRad);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = (r * cols + c) * 4;
      const val = grid[r][c];

      // 边界像素和 NaN 处理为透明
      if (r === 0 || r === rows - 1 || c === 0 || c === cols - 1 || isNaN(val)) {
        img.data[idx] = 128;
        img.data[idx + 1] = 128;
        img.data[idx + 2] = 128;
        img.data[idx + 3] = 0; // 透明
        continue;
      }

      // 用 3x3 Sobel 算子计算梯度
      const tl = grid[r - 1][c - 1]; const tc = grid[r - 1][c]; const tr = grid[r - 1][c + 1];
      const ml = grid[r][c - 1];                                           const mr = grid[r][c + 1];
      const bl = grid[r + 1][c - 1]; const bc = grid[r + 1][c]; const br = grid[r + 1][c + 1];

      // 检查 NaN 邻居
      if (isNaN(tl) || isNaN(tc) || isNaN(tr) || isNaN(ml) || isNaN(mr) || isNaN(bl) || isNaN(bc) || isNaN(br)) {
        img.data[idx] = 128;
        img.data[idx + 1] = 128;
        img.data[idx + 2] = 128;
        img.data[idx + 3] = 0;
        continue;
      }

      // dz/dx (东西方向梯度)
      const dzdx = ((tr + 2 * mr + br) - (tl + 2 * ml + bl)) / (8 * cellSizeX);
      // dz/dy (南北方向梯度，注意 Y 轴翻转)
      const dzdy = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) / (8 * cellSizeY);

      // 坡度
      const slope = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy));

      // 坡向（从正北顺时针，弧度）
      const aspect = Math.atan2(-dzdy, dzdx);

      // Hillshade 公式
      const hs = cosAlt * Math.cos(slope) +
                 sinAlt * Math.sin(slope) * Math.cos(azimuthRad - aspect);

      const brightness = Math.max(0, Math.min(255, Math.round(hs * 255)));
      img.data[idx] = brightness;
      img.data[idx + 1] = brightness;
      img.data[idx + 2] = brightness;
      img.data[idx + 3] = 200; // 半透明
    }
  }

  return img;
}

export function HillshadeOverlay({ demGrid, bounds, map, opacity = 0.35 }: HillshadeOverlayProps) {
  const overlayRef = useRef<any>(null);

  useEffect(() => {
    if (!demGrid || !map || demGrid.length < 3) return;
    if (typeof document === 'undefined') return;

    const rows = demGrid.length;
    const cols = demGrid[0].length;
    if (cols < 3) return;

    // 计算每个像素的实际尺寸（米）
    const [south, west] = bounds[0];
    const [north, east] = bounds[1];
    const midLat = (south + north) / 2;
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * Math.cos(midLat * Math.PI / 180);
    const cellSizeX = (east - west) * metersPerDegLng / (cols - 1);
    const cellSizeY = (north - south) * metersPerDegLat / (rows - 1);

    // 太阳参数
    const sunAzimuthDeg = 315;  // 西北光
    const sunAltitudeDeg = 45;
    // 转换为数学坐标系弧度
    const azimuthRad = (270 - sunAzimuthDeg) * Math.PI / 180;
    const altitudeRad = sunAltitudeDeg * Math.PI / 180;

    const t0 = performance.now();
    const imageData = computeHillshade(demGrid, cellSizeX, cellSizeY, azimuthRad, altitudeRad);
    const elapsed = performance.now() - t0;
    logger.debug('Hillshade', `[Hillshade] ${rows}×${cols} 网格计算完成，耗时 ${elapsed.toFixed(1)}ms`);

    if (!imageData) return;

    // 渲染到 canvas
    const canvas = document.createElement('canvas');
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.putImageData(imageData, 0, 0);

    const imageUrl = canvas.toDataURL();

    // 添加到 Leaflet 地图
    let cancelled = false;
    import('leaflet').then((L) => {
      if (cancelled) return;
      const imageBounds = bounds as any;
      const overlay = L.imageOverlay(imageUrl, imageBounds, {
        opacity,
        interactive: false,
      }).addTo(map);
      overlayRef.current = overlay;
    });

    return () => {
      cancelled = true;
      if (overlayRef.current && map) {
        try { map.removeLayer(overlayRef.current); } catch { /* ignore */ }
        overlayRef.current = null;
      }
    };
  }, [demGrid, bounds, map, opacity]);

  return null;
}

export { computeHillshade };
export type { HillshadeOverlayProps };
