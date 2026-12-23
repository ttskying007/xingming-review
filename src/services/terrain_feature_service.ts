/**
 * 地物识别集成服务 v1.0
 *
 * 基于 DEM（数字高程模型）+ 卫星图进行地物自动分类：
 * - 山脉走向（ridge line extraction）
 * - 水流方向（drainage network）
 * - 道路网络（road detection from OSM）
 * - 地形特征（峰/谷/崖/平台）
 *
 * 输出结果存入 Supabase terrain_features 表，并在 MapLibre 3D 中标注展示。
 *
 * 数据源：
 * - DEM: Terrarium tiles (AWS S3, 免费) —— 默认经服务端代理 /api/tiles/terrarium 出站（客户端零直连）
 * - 卫星图: Sentinel-2 (Copernicus, 免费)
 * - OSM: Overpass API (免费) —— 默认经服务端代理 POST /api/geo/overpass-proxy 出站（客户端零直连）
 * 构建期 VITE_TILE_PROXY_ENABLED=false 时才允许浏览器直连（无服务端环境的本地降级模式）。
 */

import { getSupabaseClient } from './supabase_client';
import { TILE_PROXY_ENABLED, TERRARIUM_TILE_PREFIX_PROXY, TERRARIUM_TILE_PREFIX_DIRECT } from '../utils/tile_fallback';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface TerrainAnalysisConfig {
  /** 分析中心点 */
  center: { lat: number; lng: number };
  /** 分析半径（米） */
  radius: number;
  /** DEM网格分辨率（米），默认30 */
  resolution?: number;
  /** 启用的分析模块 */
  modules?: TerrainModule[];
}

export type TerrainModule = 'ridges' | 'drainage' | 'roads' | 'landform' | 'vegetation';

export interface TerrainFeatureResult {
  type: 'ridge' | 'valley' | 'peak' | 'cliff' | 'river' | 'lake' | 'road' | 'flat';
  name?: string;
  /** GeoJSON几何 */
  geometry: GeoJSON.Geometry;
  /** 属性 */
  properties: {
    elevation?: number;
    slope?: number;
    aspect?: number;  // 坡向（度数，0=北）
    azimuth?: number; // 走向（度数）
    length?: number;  // 线性要素长度（米）
    area?: number;    // 面要素面积（平方米）
    confidence: number;
    source: 'dem_analysis' | 'satellite' | 'osm';
  };
  /** 风水意义 */
  fengshuiMeaning?: string;
}

export interface TerrainAnalysisReport {
  /** 分析区域信息 */
  area: {
    center: { lat: number; lng: number };
    radius: number;
    bbox: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  };
  /** 识别到的地物 */
  features: TerrainFeatureResult[];
  /** 龙脉分析 */
  dragonVein?: {
    mainDirection: number; // 主龙走向（度数）
    branches: number;      // 支龙数
    quality: 'strong' | 'moderate' | 'weak';
    description: string;
  };
  /** 水法分析 */
  waterAnalysis?: {
    mainFlowDirection: number; // 主要水流方向
    waterMouth?: { lat: number; lng: number }; // 水口位置
    rivers: number;
    lakes: number;
    description: string;
  };
  /** 综合评价 */
  summary: string;
  /** 处理耗时 */
  processingTimeMs: number;
}

// ═══════════════════════════════════════
// DEM 高程数据处理
// ═══════════════════════════════════════

interface DEMTile {
  data: Float32Array;
  width: number;
  height: number;
  bounds: { minLat: number; minLng: number; maxLat: number; maxLng: number };
}

/**
 * 从 Terrarium DEM 瓦片获取高程数据
 * Terrarium 编码: elevation = (R * 256 + G + B / 256) - 32768
 */
async function fetchDEMData(
  bounds: { minLat: number; minLng: number; maxLat: number; maxLng: number },
  zoom: number = 12
): Promise<DEMTile | null> {
  try {
    // 计算瓦片坐标
    const tiles = getTilesForBounds(bounds, zoom);
    if (tiles.length === 0) return null;

    // 合并多个瓦片（简化：取中心瓦片）
    const centerTile = tiles[Math.floor(tiles.length / 2)];
    // 发布架构：客户端零直连——Terrarium 一律经服务端代理 /api/tiles/terrarium 出站；
    // 仅构建期 VITE_TILE_PROXY_ENABLED=false 的降级模式才直连 AWS S3
    const url = TILE_PROXY_ENABLED
      ? `${TERRARIUM_TILE_PREFIX_PROXY}/${zoom}/${centerTile.x}/${centerTile.y}.png`
      : `${TERRARIUM_TILE_PREFIX_DIRECT}/${zoom}/${centerTile.x}/${centerTile.y}.png`;

    const response = await fetch(url);
    if (!response.ok) return null;

    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);

    // 解码 Terrarium 高程
    const elevations = new Float32Array(bitmap.width * bitmap.height);
    for (let i = 0; i < elevations.length; i++) {
      const r = imageData.data[i * 4];
      const g = imageData.data[i * 4 + 1];
      const b = imageData.data[i * 4 + 2];
      elevations[i] = (r * 256 + g + b / 256) - 32768;
    }

    return {
      data: elevations,
      width: bitmap.width,
      height: bitmap.height,
      bounds,
    };
  } catch (err) {
    console.warn('[TerrainFeature] DEM fetch failed:', err);
    return null;
  }
}

function getTilesForBounds(
  bounds: { minLat: number; minLng: number; maxLat: number; maxLng: number },
  zoom: number
): Array<{ x: number; y: number }> {
  const tiles: Array<{ x: number; y: number }> = [];
  const n = Math.pow(2, zoom);

  const minTileX = Math.floor(((bounds.minLng + 180) / 360) * n);
  const maxTileX = Math.floor(((bounds.maxLng + 180) / 360) * n);
  const minTileY = Math.floor((1 - Math.log(Math.tan(bounds.maxLat * Math.PI / 180) + 1 / Math.cos(bounds.maxLat * Math.PI / 180)) / Math.PI) / 2 * n);
  const maxTileY = Math.floor((1 - Math.log(Math.tan(bounds.minLat * Math.PI / 180) + 1 / Math.cos(bounds.minLat * Math.PI / 180)) / Math.PI) / 2 * n);

  for (let x = minTileX; x <= maxTileX; x++) {
    for (let y = minTileY; y <= maxTileY; y++) {
      tiles.push({ x: Math.max(0, x), y: Math.max(0, y) });
    }
  }
  return tiles;
}

// ═══════════════════════════════════════
// 地形特征提取算法
// ═══════════════════════════════════════

/** 计算坡度和坡向 */
function computeSlopeAspect(dem: DEMTile): { slope: Float32Array; aspect: Float32Array } {
  const { data, width, height } = dem;
  const slope = new Float32Array(width * height);
  const aspect = new Float32Array(width * height);

  // 像素分辨率（米/像素，近似）
  const latRange = dem.bounds.maxLat - dem.bounds.minLat;
  const cellSize = (latRange / height) * 111000; // 度→米

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      // Sobel 3x3 算子
      const dzdx = (
        (data[(y - 1) * width + x + 1] + 2 * data[y * width + x + 1] + data[(y + 1) * width + x + 1]) -
        (data[(y - 1) * width + x - 1] + 2 * data[y * width + x - 1] + data[(y + 1) * width + x - 1])
      ) / (8 * cellSize);

      const dzdy = (
        (data[(y + 1) * width + x - 1] + 2 * data[(y + 1) * width + x] + data[(y + 1) * width + x + 1]) -
        (data[(y - 1) * width + x - 1] + 2 * data[(y - 1) * width + x] + data[(y - 1) * width + x + 1])
      ) / (8 * cellSize);

      slope[idx] = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * 180 / Math.PI;
      aspect[idx] = ((Math.atan2(-dzdy, dzdx) * 180 / Math.PI) + 360) % 360;
    }
  }

  return { slope, aspect };
}

/** 提取山脊线（简化版：基于高程局部极大值） */
function extractRidges(dem: DEMTile, slope: Float32Array): TerrainFeatureResult[] {
  const { data, width, height, bounds } = dem;
  const features: TerrainFeatureResult[] = [];
  const visited = new Uint8Array(width * height);

  // 查找局部高点并跟踪脊线
  const ridgePoints: Array<{ x: number; y: number; elev: number }> = [];

  for (let y = 2; y < height - 2; y += 3) {
    for (let x = 2; x < width - 2; x += 3) {
      const idx = y * width + x;
      const elev = data[idx];

      // 检查是否为5x5邻域最高点
      let isMax = true;
      for (let dy = -2; dy <= 2 && isMax; dy++) {
        for (let dx = -2; dx <= 2 && isMax; dx++) {
          if (dx === 0 && dy === 0) continue;
          if (data[(y + dy) * width + (x + dx)] > elev) isMax = false;
        }
      }

      if (isMax && slope[idx] > 5) { // 坡度>5度的高点才算山脊
        ridgePoints.push({ x, y, elev });
      }
    }
  }

  // 连接邻近脊点形成线
  if (ridgePoints.length >= 2) {
    // 简化：按高程排序后连接最近邻
    ridgePoints.sort((a, b) => b.elev - a.elev);

    const lineCoords: [number, number][] = [];
    for (const p of ridgePoints.slice(0, 30)) { // 取前30个高点
      const lng = bounds.minLng + (p.x / width) * (bounds.maxLng - bounds.minLng);
      const lat = bounds.maxLat - (p.y / height) * (bounds.maxLat - bounds.minLat);
      lineCoords.push([lng, lat]);
    }

    if (lineCoords.length >= 2) {
      // 按距离排序形成路径（贪心最近邻）
      const ordered = greedyTSP(lineCoords);

      features.push({
        type: 'ridge',
        name: '主山脊线',
        geometry: { type: 'LineString', coordinates: ordered },
        properties: {
          elevation: ridgePoints[0].elev,
          azimuth: calculateAzimuth(ordered[0], ordered[ordered.length - 1]),
          length: estimateLength(ordered),
          confidence: 0.7,
          source: 'dem_analysis',
        },
        fengshuiMeaning: '龙脉主干，气脉行进方向',
      });
    }
  }

  return features;
}

/** 提取水系（基于DEM洼地追踪） */
function extractDrainage(dem: DEMTile, slope: Float32Array): TerrainFeatureResult[] {
  const { data, width, height, bounds } = dem;
  const features: TerrainFeatureResult[] = [];

  // 流向计算（D8算法简化版）
  const flowAccum = new Float32Array(width * height);

  // 找到各像素的最低邻居方向
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      const elev = data[idx];
      let minElev = elev;
      let minDx = 0, minDy = 0;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nElev = data[(y + dy) * width + (x + dx)];
          if (nElev < minElev) {
            minElev = nElev;
            minDx = dx;
            minDy = dy;
          }
        }
      }

      // 沿下坡累积
      if (minDx !== 0 || minDy !== 0) {
        const targetIdx = (y + minDy) * width + (x + minDx);
        flowAccum[targetIdx] += 1;
      }
    }
  }

  // 高累积值=河流
  const riverThreshold = Math.max(50, width * height * 0.001);
  const riverPoints: Array<{ x: number; y: number; accum: number }> = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (flowAccum[y * width + x] > riverThreshold) {
        riverPoints.push({ x, y, accum: flowAccum[y * width + x] });
      }
    }
  }

  if (riverPoints.length >= 3) {
    riverPoints.sort((a, b) => b.accum - a.accum);
    const lineCoords: [number, number][] = riverPoints.slice(0, 40).map(p => [
      bounds.minLng + (p.x / width) * (bounds.maxLng - bounds.minLng),
      bounds.maxLat - (p.y / height) * (bounds.maxLat - bounds.minLat),
    ]);

    const ordered = greedyTSP(lineCoords);

    features.push({
      type: 'river',
      name: '主水系',
      geometry: { type: 'LineString', coordinates: ordered },
      properties: {
        azimuth: calculateAzimuth(ordered[0], ordered[ordered.length - 1]),
        length: estimateLength(ordered),
        confidence: 0.6,
        source: 'dem_analysis',
      },
      fengshuiMeaning: '水龙行脉，聚气之源',
    });
  }

  return features;
}

/** 提取地形特征点（峰/谷/崖） */
function extractLandforms(dem: DEMTile, slope: Float32Array): TerrainFeatureResult[] {
  const { data, width, height, bounds } = dem;
  const features: TerrainFeatureResult[] = [];

  for (let y = 5; y < height - 5; y += 8) {
    for (let x = 5; x < width - 5; x += 8) {
      const idx = y * width + x;
      const elev = data[idx];
      const slopeVal = slope[idx];

      const lng = bounds.minLng + (x / width) * (bounds.maxLng - bounds.minLng);
      const lat = bounds.maxLat - (y / height) * (bounds.maxLat - bounds.minLat);

      // 峰：10x10邻域最高点且坡度适中
      let isPeak = true;
      for (let dy = -5; dy <= 5 && isPeak; dy++) {
        for (let dx = -5; dx <= 5 && isPeak; dx++) {
          const ny = y + dy, nx = x + dx;
          if (ny >= 0 && ny < height && nx >= 0 && nx < width) {
            if (data[ny * width + nx] > elev) isPeak = false;
          }
        }
      }

      if (isPeak && slopeVal > 3) {
        features.push({
          type: 'peak',
          name: `峰(${Math.round(elev)}m)`,
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: {
            elevation: elev,
            slope: slopeVal,
            confidence: 0.75,
            source: 'dem_analysis',
          },
          fengshuiMeaning: '龙头/星峰，判断形体五行',
        });
      }

      // 崖：坡度>45度
      if (slopeVal > 45) {
        features.push({
          type: 'cliff',
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: {
            elevation: elev,
            slope: slopeVal,
            confidence: 0.8,
            source: 'dem_analysis',
          },
          fengshuiMeaning: '悬崖峭壁，形煞之一',
        });
      }
    }
  }

  return features;
}

// ═══════════════════════════════════════
// OSM 道路网络获取
// ═══════════════════════════════════════

async function fetchRoadsFromOSM(
  bounds: { minLat: number; minLng: number; maxLat: number; maxLng: number }
): Promise<TerrainFeatureResult[]> {
  const features: TerrainFeatureResult[] = [];

  try {
    // B1269：扩展道路等级（user 2026-09-30 反馈「阳宅也要田路网格」）——原查询仅
    // primary|secondary|tertiary|trunk，乡村居住区 road（residential/unclassified）
    // 与田路/机耕道（service/track）全被漏拉；并按主干优先排序后取前 40 条，
    // 防扩展后 track 数量淹没主干道（原 slice(0,20) 直取 OSM 返回序）。
    const query = `[out:json][timeout:15];
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|track)$"](${bounds.minLat},${bounds.minLng},${bounds.maxLat},${bounds.maxLng});
      out geom;`;

    // 发布架构：客户端零直连——Overpass 默认经服务端代理 POST /api/geo/overpass-proxy（body {ql} JSON，
    // 服务端 9 镜像轮询 + 缓存）出站；仅构建期 VITE_TILE_PROXY_ENABLED=false 的降级模式直连 overpass-api.de
    const response = TILE_PROXY_ENABLED
      ? await fetch('/api/geo/overpass-proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ql: query }),
        })
      : await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          body: `data=${encodeURIComponent(query)}`,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });

    if (!response.ok) return features;
    const data = await response.json();

    // B1269：主干道优先排序（等级权重升序）后再限量，防乡村 track 淹没主干
    const classRank = (h?: string): number => {
      const w = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'track'];
      const i = w.indexOf(h || '');
      return i < 0 ? 99 : i;
    };
    const ways = (data.elements || [])
      .filter((el: { type?: string; tags?: { highway?: string } }) => el.type === 'way' && el.tags?.highway)
      .sort((a: { tags?: { highway?: string } }, b: { tags?: { highway?: string } }) =>
        classRank(a.tags?.highway) - classRank(b.tags?.highway))
      .slice(0, 40);
    for (const element of ways) {
      if (element.type === 'way' && element.geometry) {
        const coords: [number, number][] = element.geometry.map((p: any) => [p.lon, p.lat]);
        if (coords.length < 2) continue;

        features.push({
          type: 'road',
          name: element.tags?.name || '道路',
          geometry: { type: 'LineString', coordinates: coords },
          properties: {
            azimuth: calculateAzimuth(coords[0], coords[coords.length - 1]),
            length: estimateLength(coords),
            confidence: 0.95,
            source: 'osm',
          },
          fengshuiMeaning: '路为虚水，论来去方位',
        });
      }
    }
  } catch (err) {
    console.warn('[TerrainFeature] OSM fetch failed:', err);
  }

  return features;
}

// ═══════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════

/**
 * 执行完整地物识别分析
 */
export async function analyzeTerrainFeatures(
  config: TerrainAnalysisConfig
): Promise<TerrainAnalysisReport> {
  const startTime = Date.now();
  const { center, radius } = config;
  const modules = config.modules || ['ridges', 'drainage', 'roads', 'landform'];

  // 计算分析范围
  const latOffset = radius / 111000;
  const lngOffset = radius / (111000 * Math.cos(center.lat * Math.PI / 180));
  const bounds = {
    minLat: center.lat - latOffset,
    maxLat: center.lat + latOffset,
    minLng: center.lng - lngOffset,
    maxLng: center.lng + lngOffset,
  };

  const allFeatures: TerrainFeatureResult[] = [];

  // 获取DEM数据
  const dem = await fetchDEMData(bounds, 12);

  if (dem) {
    const { slope, aspect } = computeSlopeAspect(dem);

    // 山脊提取
    if (modules.includes('ridges')) {
      const ridges = extractRidges(dem, slope);
      allFeatures.push(...ridges);
    }

    // 水系提取
    if (modules.includes('drainage')) {
      const drainage = extractDrainage(dem, slope);
      allFeatures.push(...drainage);
    }

    // 地形特征点
    if (modules.includes('landform')) {
      const landforms = extractLandforms(dem, slope);
      allFeatures.push(...landforms);
    }
  }

  // OSM道路
  if (modules.includes('roads')) {
    const roads = await fetchRoadsFromOSM(bounds);
    allFeatures.push(...roads);
  }

  // 龙脉分析
  const ridgeFeatures = allFeatures.filter(f => f.type === 'ridge');
  const dragonVein = ridgeFeatures.length > 0 ? {
    mainDirection: ridgeFeatures[0].properties.azimuth || 0,
    branches: ridgeFeatures.length - 1,
    quality: (ridgeFeatures[0].properties.length || 0) > 2000 ? 'strong' as const :
             (ridgeFeatures[0].properties.length || 0) > 500 ? 'moderate' as const : 'weak' as const,
    description: `主龙走向${Math.round(ridgeFeatures[0].properties.azimuth || 0)}度，${ridgeFeatures.length > 1 ? `有${ridgeFeatures.length - 1}条支脉` : '单脉行'}`,
  } : undefined;

  // 水法分析
  const waterFeatures = allFeatures.filter(f => f.type === 'river' || f.type === 'lake');
  const waterAnalysis = waterFeatures.length > 0 ? {
    mainFlowDirection: waterFeatures[0].properties.azimuth || 0,
    rivers: waterFeatures.filter(f => f.type === 'river').length,
    lakes: waterFeatures.filter(f => f.type === 'lake').length,
    description: `水系走向${Math.round(waterFeatures[0].properties.azimuth || 0)}度，共${waterFeatures.length}条水脉`,
  } : undefined;

  const processingTimeMs = Date.now() - startTime;

  return {
    area: {
      center,
      radius,
      bbox: [bounds.minLng, bounds.minLat, bounds.maxLng, bounds.maxLat],
    },
    features: allFeatures,
    dragonVein,
    waterAnalysis,
    summary: generateTerrainSummary(allFeatures, dragonVein, waterAnalysis),
    processingTimeMs,
  };
}

/**
 * 将地物分析结果保存到 Supabase
 */
export async function saveTerrainFeatures(
  locationId: string,
  features: TerrainFeatureResult[]
): Promise<number> {
  const client = getSupabaseClient();
  if (!client) return 0;

  let savedCount = 0;
  for (const feature of features) {
    const { error } = await client.from('terrain_features').insert({
      feng_location_id: locationId,
      feature_type: feature.type,
      name: feature.name,
      geom: JSON.stringify(feature.geometry), // PostGIS accepts GeoJSON
      properties: feature.properties,
      confidence: feature.properties.confidence,
      source: feature.properties.source,
    });
    if (!error) savedCount++;
  }

  return savedCount;
}

// ═══════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════

function calculateAzimuth(from: [number, number], to: [number, number]): number {
  const dLng = (to[0] - from[0]) * Math.PI / 180;
  const lat1 = from[1] * Math.PI / 180;
  const lat2 = to[1] * Math.PI / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
}

function estimateLength(coords: [number, number][]): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    const dLat = (coords[i][1] - coords[i - 1][1]) * 111000;
    const dLng = (coords[i][0] - coords[i - 1][0]) * 111000 * Math.cos(coords[i][1] * Math.PI / 180);
    total += Math.sqrt(dLat * dLat + dLng * dLng);
  }
  return Math.round(total);
}

/** 贪心最近邻排序坐标点 */
function greedyTSP(points: [number, number][]): [number, number][] {
  if (points.length <= 2) return points;
  const ordered: [number, number][] = [points[0]];
  const remaining = new Set(points.slice(1).map((_, i) => i + 1));

  while (remaining.size > 0) {
    const last = ordered[ordered.length - 1];
    let nearest = -1;
    let minDist = Infinity;

    for (const idx of remaining) {
      const p = points[idx];
      const d = (p[0] - last[0]) ** 2 + (p[1] - last[1]) ** 2;
      if (d < minDist) { minDist = d; nearest = idx; }
    }

    if (nearest >= 0) {
      ordered.push(points[nearest]);
      remaining.delete(nearest);
    } else break;
  }

  return ordered;
}

function generateTerrainSummary(
  features: TerrainFeatureResult[],
  dragonVein?: TerrainAnalysisReport['dragonVein'],
  waterAnalysis?: TerrainAnalysisReport['waterAnalysis']
): string {
  const parts: string[] = [];

  const peaks = features.filter(f => f.type === 'peak').length;
  const ridges = features.filter(f => f.type === 'ridge').length;
  const rivers = features.filter(f => f.type === 'river').length;
  const roads = features.filter(f => f.type === 'road').length;

  if (dragonVein) {
    parts.push(`龙脉${dragonVein.quality === 'strong' ? '雄健' : dragonVein.quality === 'moderate' ? '适中' : '弱'}，主走向${Math.round(dragonVein.mainDirection)}度`);
  }
  if (peaks > 0) parts.push(`可见${peaks}处山峰`);
  if (waterAnalysis) {
    parts.push(`水系${rivers}条，流向${Math.round(waterAnalysis.mainFlowDirection)}度`);
  }
  if (roads > 0) parts.push(`周边${roads}条主要道路`);

  return parts.join('；') || '地形平坦，无显著地物特征';
}
