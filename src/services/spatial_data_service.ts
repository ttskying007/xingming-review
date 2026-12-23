/**
 * 空间数据统一访问层（C 线：PostGIS 架构接入）
 *
 * 策略：云端（Supabase + PostGIS）优先，未配置/失败时自动降级 localStorage。
 * - 保存分析点位 + 结果：双写（云端异步、本地同步），互不阻塞
 * - 附近历史分析查询：PostGIS ST_DWithin RPC → 本地 Haversine 降级
 * - 后端状态探测：缓存 60s，避免重复探测
 *
 * 所有云端失败均静默降级并记录日志，不影响分析主流程。
 */

import {
  getSupabaseClient, checkSupabaseConnection,
  saveFengLocation, saveAnalysisResult,
  spatialClusterAnalysis as rpcNearbyAnalyses,
  type FengLocation,
} from './supabase_client';
import { resolveSpatialPgConfig, callClusterRpc } from './pg_client_config';
import { logger } from '../utils/logger';

// ═══ 类型 ═══

export interface SpatialBackendStatus {
  backend: 'postgis' | 'local';
  connected: boolean;
  hasPostGIS: boolean;
  checkedAt: number;
  error?: string;
}

export interface AnalysisSnapshot {
  name: string;
  latitude: number;
  longitude: number;
  locationType: FengLocation['location_type'];
  analysisType: 'yin_house' | 'yang_house' | 'shop_layout' | 'terrain_dragon';
  score?: number;
  resultData: Record<string, any>;
}

export interface NearbyAnalysis {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  locationType: string;
  distanceKm: number;
  score?: number;
  savedAt?: string;
  source: 'postgis' | 'local';
}

// ═══ 后端状态探测（缓存 60s） ═══

const STATUS_TTL = 60_000;
let statusCache: SpatialBackendStatus | null = null;
let statusPromise: Promise<SpatialBackendStatus> | null = null;

export async function getSpatialBackendStatus(force = false): Promise<SpatialBackendStatus> {
  const now = Date.now();
  if (!force && statusCache && now - statusCache.checkedAt < STATUS_TTL) return statusCache;
  if (statusPromise) return statusPromise;

  statusPromise = (async () => {
    if (!getSupabaseClient()) {
      statusCache = { backend: 'local', connected: false, hasPostGIS: false, checkedAt: Date.now(), error: '未配置 Supabase 凭据' };
    } else {
      const r = await checkSupabaseConnection();
      statusCache = {
        backend: r.connected && r.hasPostGIS ? 'postgis' : 'local',
        connected: r.connected, hasPostGIS: r.hasPostGIS,
        checkedAt: Date.now(), error: r.error,
      };
    }
    if (statusCache.backend === 'postgis') {
      logger.info('空间数据', 'PostGIS 云端可用，空间查询走 ST_DWithin');
    } else {
      logger.info('空间数据', `云端不可用(${statusCache.error || 'PostGIS未启用'})，降级本地存储`);
    }
    statusPromise = null;
    return statusCache;
  })();
  return statusPromise;
}

// ═══ 本地降级存储（localStorage 环形缓冲） ═══

const LOCAL_KEY = 'xmsy_spatial_locations_v1';
const LOCAL_MAX = 200;

interface LocalRecord {
  id: string; name: string;
  latitude: number; longitude: number;
  locationType: string; analysisType: string;
  score?: number; savedAt: string;
}

function readLocal(): LocalRecord[] {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]'); } catch { return []; }
}

function writeLocal(records: LocalRecord[]): void {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(records.slice(0, LOCAL_MAX))); } catch { /* 配额满则放弃 */ }
}

/** Haversine 距离（km），本地降级查询用 */
function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371, d2r = Math.PI / 180;
  const dLat = (lat2 - lat1) * d2r, dLng = (lng2 - lng1) * d2r;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * d2r) * Math.cos(lat2 * d2r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ═══ 核心 API ═══

/**
 * 保存分析快照：本地立即写入，云端异步双写（PostGIS 可用时）。
 * 返回本地记录 id，云端失败不抛错。
 */
export async function saveAnalysisSnapshot(snap: AnalysisSnapshot): Promise<string> {
  // 本地同步写（保底）
  const localId = `loc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: LocalRecord = {
    id: localId, name: snap.name,
    latitude: snap.latitude, longitude: snap.longitude,
    locationType: snap.locationType, analysisType: snap.analysisType,
    score: snap.score, savedAt: new Date().toISOString(),
  };
  writeLocal([record, ...readLocal()]);

  // 云端异步双写
  const status = await getSpatialBackendStatus();
  if (status.connected) {
    try {
      const loc = await saveFengLocation({
        name: snap.name,
        latitude: snap.latitude, longitude: snap.longitude,
        location_type: snap.locationType,
        analysis_data: { score: snap.score, analysisType: snap.analysisType },
      });
      if (loc?.id) {
        await saveAnalysisResult({
          feng_location_id: loc.id,
          analysis_type: snap.analysisType,
          result_data: snap.resultData,
          score: snap.score,
        });
        logger.info('空间数据', `云端持久化成功: ${snap.name} → feng_locations/${loc.id}`);
      }
    } catch (err: any) {
      logger.warn('空间数据', `云端写入失败(已本地保底): ${err?.message ?? err}`);
    }
  }
  return localId;
}

/**
 * 查询附近历史分析：PostGIS ST_DWithin 空间聚类 → 本地 Haversine 降级。
 */
export async function queryNearbyAnalyses(
  lat: number, lng: number, radiusKm = 10,
): Promise<NearbyAnalysis[]> {
  const status = await getSpatialBackendStatus();

  if (status.backend === 'postgis') {
    try {
      const rows: any[] = await rpcNearbyAnalyses(lng, lat, radiusKm);
      if (rows.length > 0) {
        logger.info('空间数据', `PostGIS 空间查询命中 ${rows.length} 条（半径${radiusKm}km）`);
        return rows.map(r => ({
          id: r.id, name: r.name,
          latitude: r.latitude, longitude: r.longitude,
          locationType: r.location_type, distanceKm: r.distance_km,
          score: r.analysis_data?.score,
          source: 'postgis' as const,
        }));
      }
    } catch (err: any) {
      logger.warn('空间数据', `PostGIS 查询失败，降级本地: ${err?.message ?? err}`);
    }
  }

  // 本地降级
  const hits = readLocal()
    .map(r => ({ r, d: haversineKm(lat, lng, r.latitude, r.longitude) }))
    .filter(x => x.d <= radiusKm)
    .sort((a, b) => a.d - b.d)
    .slice(0, 50);
  if (hits.length > 0) logger.debug('空间数据', `本地空间查询命中 ${hits.length} 条（半径${radiusKm}km）`);
  return hits.map(({ r, d }) => ({
    id: r.id, name: r.name,
    latitude: r.latitude, longitude: r.longitude,
    locationType: r.locationType, distanceKm: d,
    score: r.score, savedAt: r.savedAt,
    source: 'local' as const,
  }));
}

// ═══ D16：寻龙点穴空间聚类（ST_ClusterDBSCAN → 本地 DBSCAN 降级） ═══

export interface TerrainPointInput {
  lat: number;
  lng: number;
  /** 点类型：峰/水/砂（默认 peak） */
  kind?: 'peak' | 'water' | 'sand';
}

export interface SpatialCluster {
  clusterId: number;
  /** 龙脉走廊（狭长带状） / 聚气区（紧凑团状） */
  kind: 'dragon_corridor' | 'qi_gather';
  members: TerrainPointInput[];
  center: { lat: number; lng: number };
  radiusKm: number;
  /** 拉伸度（长短轴比，≥2.5 判定走廊） */
  elongation: number;
  source: 'postgis' | 'local';
}

/** 本地 DBSCAN 简化实现（Haversine 距离，O(n²)，n≤几百点可接受） */
function localDbscan(
  points: TerrainPointInput[], epsKm: number, minPts: number,
): number[] {
  const n = points.length;
  const labels = new Array<number>(n).fill(-2); // -2=未访问 -1=噪声
  const neighborsOf = (i: number): number[] => {
    const out: number[] = [];
    for (let j = 0; j < n; j++) {
      if (j !== i && haversineKm(points[i].lat, points[i].lng, points[j].lat, points[j].lng) <= epsKm) out.push(j);
    }
    return out;
  };
  let clusterId = 0;
  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;
    const nbs = neighborsOf(i);
    if (nbs.length + 1 < minPts) { labels[i] = -1; continue; }
    labels[i] = clusterId;
    const queue = [...nbs];
    while (queue.length > 0) {
      const j = queue.shift()!;
      if (labels[j] === -1) labels[j] = clusterId;
      if (labels[j] !== -2) continue;
      labels[j] = clusterId;
      const jNbs = neighborsOf(j);
      if (jNbs.length + 1 >= minPts) queue.push(...jNbs);
    }
    clusterId++;
  }
  return labels;
}

/** 由成员点汇总簇形态：中心/半径/拉伸度→龙脉走廊或聚气区 */
function summarizeCluster(
  clusterId: number, members: TerrainPointInput[], source: 'postgis' | 'local',
): SpatialCluster {
  const cLat = members.reduce((s, p) => s + p.lat, 0) / members.length;
  const cLng = members.reduce((s, p) => s + p.lng, 0) / members.length;
  let radiusKm = 0;
  for (const p of members) {
    radiusKm = Math.max(radiusKm, haversineKm(cLat, cLng, p.lat, p.lng));
  }
  // 拉伸度：经纬向跨度（km）长短轴比
  const latSpanKm = (Math.max(...members.map(p => p.lat)) - Math.min(...members.map(p => p.lat))) * 111.32;
  const lngSpanKm = (Math.max(...members.map(p => p.lng)) - Math.min(...members.map(p => p.lng)))
    * 111.32 * Math.cos(cLat * Math.PI / 180);
  const major = Math.max(latSpanKm, lngSpanKm);
  const minor = Math.max(0.05, Math.min(latSpanKm, lngSpanKm));
  const elongation = major / minor;
  return {
    clusterId,
    kind: elongation >= 2.5 ? 'dragon_corridor' : 'qi_gather',
    members, center: { lat: cLat, lng: cLng },
    radiusKm: Math.max(0.1, radiusKm), elongation, source,
  };
}

/**
 * 寻龙点穴空间聚类：对砂水/峰点做 DBSCAN 空间聚集，
 * 输出龙脉走廊与聚气区候选。
 * 云端 ST_ClusterDBSCAN（Supabase / PolarDB 经 pg_client_config 切换）优先，
 * 失败/未配置时降级前端 DBSCAN（Haversine）。
 */
export async function spatialClusterAnalysis(
  points: TerrainPointInput[],
  options?: { epsKm?: number; minPts?: number },
): Promise<SpatialCluster[]> {
  const epsKm = options?.epsKm ?? 0.8;
  const minPts = options?.minPts ?? 3;
  if (!Array.isArray(points) || points.length < minPts) return [];

  // 云端 ST_ClusterDBSCAN
  const cfg = resolveSpatialPgConfig();
  if (cfg.provider !== 'none') {
    const rows = await callClusterRpc(cfg, points, epsKm, minPts);
    if (rows && rows.length > 0) {
      const byCluster = new Map<number, TerrainPointInput[]>();
      for (const row of rows) {
        if (row.cluster_id === null || row.cluster_id === undefined) continue;
        const src = points[row.idx];
        const member: TerrainPointInput = src ?? { lat: row.lat, lng: row.lng, kind: row.kind as TerrainPointInput['kind'] };
        if (!byCluster.has(row.cluster_id)) byCluster.set(row.cluster_id, []);
        byCluster.get(row.cluster_id)!.push(member);
      }
      const clusters = [...byCluster.entries()]
        .filter(([, ms]) => ms.length >= minPts)
        .map(([id, ms]) => summarizeCluster(id, ms, 'postgis'));
      if (clusters.length > 0) {
        logger.info('空间数据', `ST_ClusterDBSCAN 聚类完成: ${clusters.length} 簇（${cfg.provider}）`);
        return clusters;
      }
    }
    logger.debug('空间数据', '云端聚类未命中，降级本地 DBSCAN');
  }

  // 本地 DBSCAN 降级
  const labels = localDbscan(points, epsKm, minPts);
  const byCluster = new Map<number, TerrainPointInput[]>();
  labels.forEach((label, i) => {
    if (label < 0) return;
    if (!byCluster.has(label)) byCluster.set(label, []);
    byCluster.get(label)!.push(points[i]);
  });
  const clusters = [...byCluster.entries()].map(([id, ms]) => summarizeCluster(id, ms, 'local'));
  if (clusters.length > 0) {
    logger.debug('空间数据', `本地 DBSCAN 聚类: ${clusters.length} 簇 / ${points.length} 点`);
  }
  return clusters;
}
