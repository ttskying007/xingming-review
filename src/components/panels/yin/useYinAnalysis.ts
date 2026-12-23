/**
 * 阴宅面板 · 分析状态与流程 hook（阶段1-11 拆分）
 *
 * 从 FengshuiYinPanel 拆出：分步 DEM 分析（6c 两段式扩展重跑）、重置、
 * 物理环境识别（D15/D16 聚类）、附近历史查询（C线）。
 * 替代 useYinHouse hook，DEM 获取与引擎调用均走动态 import（Worker 客户端）。
 */

import React, { useState, useCallback } from 'react';
import { markCalcStart } from '../../../utils/calc_timer';   // B4944：**同步**打点（异步 import 会与主流程竞态 ⇒ 取不到 ms）
import { safeJsonClone } from "../../../utils/safe_json.ts";
import type { FengshuiReport, YinHouseInput } from '../../../engine/fengshui/types';
import type { PrefetchedSnapshot } from '../../../engine/fengshui/yin/index';
import { resolveOsmRadius, resolveOsmNearRadius } from '../../../engine/fengshui/constants';
import { capByTimeout, resolvePrefetchTimeoutMs } from '../../../engine/fengshui/yin/prefetch_timeout';   // B5035：有界预取（默认 0=不限制）
import type { DEMGrid } from '../../../engine/fengshui/yin/terrain';
import type { MapAnnotation } from '../../../engine/fengshui/annotation_schema';
import type { DEMSourcePreference, DEMGridSize } from '../../../engine/fengshui/dem_client';
import { logger } from '../../../utils/logger';
import { cacheManager, buildYinAnalysisCacheKey, stableJsonStringify } from '../../../utils/cache_service';
import { getCustomPassagesSnapshot } from '../../../stores/customPassageStore';
import { getEnvFeaturesSnapshot } from '../../../stores/envFeatureStore';
import type { FengshuiPassage } from '../../../engine/fengshui/passages/types';
import type { EnvFeature } from '../../../stores/envFeatureStore';
import { softErrorMessage } from '../../../utils/error_fingerprint.ts'; // B3725：中文引导原样显示，异常原文走指纹

/** 方位向量→八方位中文（用于扩展分析范围提示） */
function bearingToDirection(dLat: number, dLng: number): string {
  const angle = (Math.atan2(dLng, dLat) * 180 / Math.PI + 360) % 360;
  const dirs = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  return dirs[Math.round(angle / 45) % 8];
}

/**
 * 祖山截断检测 + 非对称扩展 bbox（6c 两段式分析）
 *
 * 若祖山（追溯链最远节点）落点距 bbox 边界 < 15% bbox 宽——追溯疑似被截断，
 * 沿"穴点→祖山"方向该侧扩展至 baseDelta×2.5，反方向维持 baseDelta。
 * 不触发截断条件时返回 null（不重跑）。
 *
 * @param point         选中点 [lat, lng]
 * @param ancestorChain traceAncestors 产物（从近到远：少祖山→父山→祖山）
 * @param baseDelta     第一段分析的半宽（度），bbox 格式 [minLng, minLat, maxLng, maxLat]
 */
export function computeExpandedBbox(
  point: [number, number],
  ancestorChain: Array<{ type?: string; position?: { lat: number; lng: number } }> | undefined,
  baseDelta: number,
): { bbox: [number, number, number, number]; direction: string } | null {
  if (!ancestorChain || ancestorChain.length === 0) return null;
  const ancestor = ancestorChain.find(a => a.type === '祖山') ?? ancestorChain[ancestorChain.length - 1];
  if (!ancestor?.position) return null;
  const [lat, lng] = point;
  // 经度半宽按 cos(lat) 曲率修正：baseDelta 为纬度半宽（度），
  // 经度 1° 的物理距离 = 纬度 1° × cos(lat)，保持经纬方向物理范围一致
  const cosLat = Math.cos(lat * Math.PI / 180);
  const deltaLng = baseDelta / cosLat;
  const minLng = lng - deltaLng, maxLng = lng + deltaLng;
  const minLat = lat - baseDelta, maxLat = lat + baseDelta;
  const margin = baseDelta * 2 * 0.15; // 15% bbox 宽（按纬度衡量）
  const aLat = ancestor.position.lat, aLng = ancestor.position.lng;

  const nearWest = aLng < minLng + margin / cosLat;
  const nearEast = aLng > maxLng - margin / cosLat;
  const nearSouth = aLat < minLat + margin;
  const nearNorth = aLat > maxLat - margin;
  if (!nearWest && !nearEast && !nearSouth && !nearNorth) return null;

  const expandLat = baseDelta * 2.5;
  const expandLng = expandLat / cosLat;
  const bbox: [number, number, number, number] = [
    nearWest ? lng - expandLng : minLng,
    nearSouth ? lat - expandLat : minLat,
    nearEast ? lng + expandLng : maxLng,
    nearNorth ? lat + expandLat : maxLat,
  ];
  return { bbox, direction: bearingToDirection(aLat - lat, aLng - lng) };
}

/** 字符串→32位hex指纹（FNV-1a），取前8位：key保持短且区分度高 */
function fingerprint8(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/**
 * 阴宅客户端缓存 key（接线层，需求⑥补全）：在 buildYinAnalysisCacheKey（坐标/半径/网格/schema版本）
 * 基础上追加其余影响分析结果的入参维度——DEM 分辨率、数据源偏好、自定义条文/外环境标注快照指纹
 * （stableJsonStringify 键序无关 + FNV-1a 前8位）；空快照段记为 none，未配置态稳定同 key。
 * 公共函数 buildYinAnalysisCacheKey 签名保持不变。
 */
export function buildYinClientCacheKey(params: {
  lat: number; lng: number; radiusKm: number; gridSize: DEMGridSize;
  resolution: number; demSource: DEMSourcePreference;
  customPassages?: FengshuiPassage[]; environFeatures?: EnvFeature[];
  /** B3288：评估模式参数（坐标/朝向）——影响结果，必须入键 */
  evaluatePoint?: { coord: [number, number]; facing?: number } | null;
}): string {
  const base = buildYinAnalysisCacheKey({ lat: params.lat, lng: params.lng, radiusKm: params.radiusKm, gridSize: params.gridSize });
  const cp = params.customPassages && params.customPassages.length > 0 ? fingerprint8(stableJsonStringify(params.customPassages)) : 'none';
  const env = params.environFeatures && params.environFeatures.length > 0 ? fingerprint8(stableJsonStringify(params.environFeatures)) : 'none';
  const ev = params.evaluatePoint
    ? `:ev${params.evaluatePoint.coord[0].toFixed(5)},${params.evaluatePoint.coord[1].toFixed(5)}@${params.evaluatePoint.facing ?? 180}`
    : '';
  /**
   * B4454 —— **客户端缓存键必须含构建号**。
   *
   * 现场（2026-11-13）：服务端已 bump 引擎缓存版本（B4452 让龙脉收尾到穴），
   * 而页面里读到的仍是**旧报告**（`dragonRoute` 末点与穴相差 11km、没有 `endGapFilled`）——
   * 因为 `buildYinClientCacheKey()` 只含 坐标/半径/分辨率/DEM 源/自定义条文/环境要素/评估点，
   * **不含任何"算法版本"维度**：内存缓存 1 小时、持久缓存 30 天。
   * ⇒ 引擎改了，页面照样命中旧结果（与 B4432 的"服务端 7 批没 bump"同族，但这次在客户端）。
   *
   * 处置：把页面构建号（`<meta name="build-id">`，任何部署都会变）并入键。
   * 取不到（老页面/无 meta）时用 `'nobuild'` —— 退回旧行为而不是崩。
   */
  const buildId = (() => {
    try {
      return (document.querySelector('meta[name="build-id"]')?.getAttribute('content') ?? '').slice(0, 24) || 'nobuild';
    } catch {
      return 'nobuild';
    }
  })();
  return base + ':' + params.resolution + ':' + params.demSource + ':cp' + cp + ':env' + env + ev + ':b' + buildId;
}

/** 本次分析是否使用了真实 DEM（非合成降级 / 非 DEM 缺失）——决定结果能否进入持久缓存 */
export function isRealDemData(dem: DEMGrid | undefined): boolean {
  if (!dem) return false;
  const m = dem.metadata;
  return m?.synthetic !== true && m?.source !== 'synthetic';
}

/** 持久缓存条目是否由「真实 DEM 分析」写入（拒绝旧格式/降级条目复用） */
export function isRealDemCacheEntry(value: unknown): value is { report: FengshuiReport } {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && (value as Record<string, unknown>).__yinRealDem === true
    && !!((value as Record<string, unknown>).report);
}

interface UseYinAnalysisParams {
  selectedPoint: [number, number] | null;
  resolution: number;
  demSource: DEMSourcePreference;
  gridSize: DEMGridSize;
  searchRadiusKm: number;
  /** B3287：寻穴范围模式（strict=严格圆内；prefer=圆内优先可外扩） */
  searchRangeMode?: 'strict' | 'prefer';
  /** B4508：家庭成员（属相/出生时间）——只产坐山冲煞提示，不参与评分 */
  familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string }>;
  /** B3288：评估模式——待评估的既有穴/坟坐标与朝向（缺省不评估） */
  evaluatePoint?: { coord: [number, number]; facing?: number } | null;
  /** 扩展重跑时同步 bbox（面板本地 + useFengshuiMap） */
  setBbox: (b: [number, number, number, number] | null) => void;
  mapStateSetBbox: (b: [number, number, number, number]) => void;
  /** 重置时清空选点（父级状态） */
  onResetSelection: () => void;
}

export function useYinAnalysis({
  selectedPoint, resolution, demSource, gridSize, searchRadiusKm, searchRangeMode, evaluatePoint, familyMembers,
  setBbox, mapStateSetBbox, onResetSelection,
}: UseYinAnalysisParams) {
  const [report, setReport] = useState<FengshuiReport | null>(null);
  // B3325：影像取数失败原因（供数据完整性卡区分「无数据」与「服务失败」）
  const [imageryFailure, setImageryFailure] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // B3302：影像分析结果（2D 地图叠加：建筑轮廓/道路线段/水缘）
  const [imageryResult, setImageryResult] = useState<import('../../../engine/fengshui/yin/imagery_client').ImageryAnalysisResult | null>(null);
  const [progress, setProgress] = useState<{ percent: number; message: string } | null>(null);
  /** B4472：OSM 预取来源/年龄（命中本机缓存时自曝"可能是 24h 前的地图"） */
  const [osmPrefetchInfo, setOsmPrefetchInfo] = useState<import('./osm_prefetch_note').OsmPrefetchInfo | null>(null);
  const abortRef = React.useRef(false);
  // B1826：Pass 1 主脉过峡快照（扩展重跑 hd 网格丢过峡时回填）
  const firstPassMainGorgesRef = React.useRef<[number, number][] | null>(null);
  // 保存完整DEM数据供3D寻龙场景使用
  const [fullDemData, setFullDemData] = useState<DEMGrid | null>(null);
  // D15：物理环境识别结果（R6 统一标识）
  const [physicalAnnotations, setPhysicalAnnotations] = useState<MapAnnotation[]>([]);
  // C线：附近历史分析（PostGIS空间查询→本地降级）
  const [nearbyHistory, setNearbyHistory] = useState<import('../../../services/spatial_data_service').NearbyAnalysis[]>([]);

  // DEM 就绪后识别物理环境要素（崖/峰/鞍/脊/谷/冲沟/台地）
  React.useEffect(() => {
    if (!fullDemData) { setPhysicalAnnotations([]); return; }
    let cancelled = false;
    (async () => {
      try {
        const { detectPhysicalFeatures } = await import('../../../engine/fengshui/yin/physical_features');
        if (cancelled) return;
        const annos = detectPhysicalFeatures(fullDemData);
        if (cancelled) return;
        setPhysicalAnnotations(annos);
        logger.info('阴宅分析', `物理环境识别完成: ${annos.length} 个要素`);

        // D16：峰/水点空间聚类 → 龙脉走廊/聚气区候选（ST_ClusterDBSCAN → 本地 DBSCAN）
        const pts: Array<{ lat: number; lng: number; kind: 'peak' | 'water' | 'sand' }> = [];
        for (const a of annos) {
          const g = a.geometry;
          if ((a.id.startsWith('phys-peak') || a.id.startsWith('phys-highpoint')) && g.kind === 'point') {
            pts.push({ lat: g.position[0], lng: g.position[1], kind: 'peak' });
          } else if ((a.id.startsWith('phys-valley') || a.id.startsWith('phys-gully') || a.id.startsWith('phys-river')) && g.kind === 'polyline') {
            for (let i = 0; i < g.path.length; i += 3) {
              pts.push({ lat: g.path[i][0], lng: g.path[i][1], kind: 'water' });
            }
          }
        }
        if (pts.length < 3) return;
        const { spatialClusterAnalysis } = await import('../../../services/spatial_data_service');
        const clusters = await spatialClusterAnalysis(pts, { epsKm: 0.6, minPts: 3 });
        if (cancelled || clusters.length === 0) return;
        const clusterAnnos: MapAnnotation[] = clusters.slice(0, 6).map((c, i) => ({ // trunc-ok: 穴点聚类只标注前 6 个（地图标注配额）
          id: `cluster-${c.kind}-${i}`,
          category: c.kind === 'dragon_corridor' ? 'dragon' as const : 'luantou' as const,
          tone: c.kind === 'qi_gather' ? 'auspicious' as const : 'neutral' as const,
          geometry: { kind: 'circle' as const, center: [c.center.lat, c.center.lng] as [number, number], radiusMeters: c.radiusKm * 1000 },
          label: c.kind === 'dragon_corridor' ? '龙脉走廊' : '◎聚气区',
          detail: `${c.kind === 'dragon_corridor' ? '峰丘呈带状延伸，龙行走廊候选' : '峰水空间聚集，藏风聚气候选'}（${c.members.length}点，${c.source === 'postgis' ? 'ST_ClusterDBSCAN' : '本地DBSCAN'}）`,
          priority: 8,
        }));
        setPhysicalAnnotations([...annos, ...clusterAnnos]);
        logger.info('阴宅分析', `空间聚类: ${clusters.length} 簇（走廊${clusters.filter(c => c.kind === 'dragon_corridor').length}/聚气${clusters.filter(c => c.kind === 'qi_gather').length}）`);
      } catch (err: any) {
        if (!cancelled) logger.warn('阴宅分析', `物理环境识别失败: ${err?.message ?? err}`);
      }
    })();
    return () => { cancelled = true; };
  }, [fullDemData]);

  // === 分步DEM分析（步骤2：用户选点后加载局部高精度DEM；6c 两段式：祖山截断时非对称扩展重跑一次） ===
  // B3312：支持半径覆盖（「缩小范围并复评」一键动作）——状态 setState 异步，
  // 必须把新半径作为参数直接透传到本次分析（cacheKey/bbox/input 全用同一值）。
  const startAnalysis = useCallback(async (overrideRadiusKm?: number) => {
    if (!selectedPoint) return;
    // B3384：入参守卫——调用方若直接把事件/字符串透传（历史上 Button onClick 即如此），
    // 仍按「未指定覆盖半径」处理，避免 radiusKm 变成对象后 NaN bbox/缓存键崩溃。
    const override = typeof overrideRadiusKm === 'number' && Number.isFinite(overrideRadiusKm)
      ? overrideRadiusKm
      : undefined;
    const radiusKm = override ?? searchRadiusKm;
    abortRef.current = false;
    setLoading(true);
    setError('');
    const imageryClientMod = await import('../../../engine/fengshui/yin/imagery_client');
    imageryClientMod.clearLastImageryFailure();
    setImageryFailure(null);

    // 需求⑥：浏览器持久缓存——坐标+半径+网格+分辨率+数据源+条文/标注快照一致时直接复用报告
    // （跳过 DEM 拉取与两段式重跑；接线层在 buildYinAnalysisCacheKey 4参基础之上追加影响结果维度）
    const cacheKey = buildYinClientCacheKey({
      lat: selectedPoint[0],
      lng: selectedPoint[1],
      radiusKm,
      gridSize,
      resolution,
      demSource,
      customPassages: getCustomPassagesSnapshot(),
      environFeatures: getEnvFeaturesSnapshot(),
      evaluatePoint: evaluatePoint ?? null, // B3288
    });
    try {
      const cached = await cacheManager.get(cacheKey);
      if (isRealDemCacheEntry(cached) && !abortRef.current) {
        logger.info('cache', '[cache] 阴宅分析命中缓存，跳过重新计算');
        setReport(cached.report);
        setProgress({ percent: 100, message: '分析完成（缓存命中）' });
        setLoading(false);
        return;
      }
    } catch (cacheErr) {
      logger.warn('cache', '[cache] 阴宅缓存查询异常，继续正常计算:', cacheErr);
    }

    // 单次分析通道（DEM 获取 + 寻龙点穴），供两段式复用
    const runPass = async (localBbox: [number, number, number, number], phaseLabel: string, gridOverride?: DEMGridSize, prefetched?: PrefetchedSnapshot): Promise<{ report: FengshuiReport; demUsed: boolean }> => {
      /**
       * B4223 — 用户真实等待的分段计时（**只上报，不参与计算**）。
       * 真机实测：点寻龙→完成 7,530ms，而 `/api/fengshui/yin` 只 1,402ms ⇒ 大头在浏览器侧。
       */
      const __tPassStart = Date.now();
      /**
       * B4228 — 前端计算耗时的起点（供面板 `reportActivity('calc', {engine:'yin'})` 取用）。
       * 此前那条打点**根本没传 ms**，下游读到的"前端计算耗时"永远是 0（"打点恒零"）。
       */
      markCalcStart('yin');   // B4944：同步（原来 `void import().then()` 会与主流程竞态）
      let __demMs = 0;
      /**
       * B3770 — **DEM 与 OSM 是两件互不依赖的事，却被串着等**。
       *
       * 实测（引擎分项计时）：网络正常时一次阴宅分析 5.9–7.0s = DEM 取数 + OSM 扇出（2.8–6.0s）串行；
       * 而所有外网都在缓存/冷却里时，**纯计算只要 ~0.3s**（terrain 40ms + analysis 230ms）。
       * 也就是说"用户等的这几秒"全是两段外部取数在排队。
       *
       * 处置：把 OSM 三件套（水体/道路/桥塔）**在 DEM 之前就发起**（浏览器侧，用选中点+范围近似半径），
       * 结果经既有 `prefetched` 通道交给引擎（服务端/Worker 都支持），引擎就不再自己再取一遍。
       * 近似半径与引擎口径一致（`max(2000, min(3000, halfExtent+500))`），偏差只会导致引擎再取一次，
       * 不会出错；失败/异常一律回退 `undefined`（引擎照旧自己取）。
       */
      /** B4305：三件套分段耗时（供 clientTimings 上报） */
      let prefetchParts: { waterMs?: number; roadsMs?: number; bridgeTowerMs?: number; slowest?: string; failed?: string } | undefined;
      /**
       * B4472：预取来源与年龄（命中 B4463 的本机缓存时最多 24h）。界面据此提示"路网可能是缓存里的"。
       */
      setOsmPrefetchInfo(null);
      const osmPrefetch: Promise<PrefetchedSnapshot | undefined> = (async () => {
        if (prefetched) return undefined;            // Pass 2 已带快照，不重复取
        try {
          const latSpanM = Math.abs(localBbox[3] - localBbox[1]) * 111_320;
          const lngSpanM = Math.abs(localBbox[2] - localBbox[0]) * 111_320 * Math.cos(selectedPoint[0] * Math.PI / 180);
          const halfExtent = Math.max(latSpanM, lngSpanM) / 2;
          /**
           * B4320：与引擎同口径 —— 半径跟随寻龙范围（上限 15km），不再固定 3km。
           * 否则预取只覆盖中心 3km，而引擎/评分按整个范围，**大河被漏掉**（用户反馈）。
           */
          // B4321：只引入**常量小模块**（首版 import 整个 yin/index ⇒ 会把引擎拉进前端 chunk）
          const radius = resolveOsmRadius(halfExtent);          // 水系：跟随寻龙范围
          const nearRadius = resolveOsmNearRadius(halfExtent);  // 道路/桥塔：近场（放大即 502，B4321b）
          /**
           * B4463 —— **同一地块的预取结果要能复用**（浏览器侧此前完全没有缓存）。
           *
           * 实测（`yin_perf-20261116.jsonl`，同一座秦始皇陵连续三次分析）：`prefetchMs 8,135 / 7,946`，
           * 而服务端 OSM 缓存 24h、同 key 第二次 0ms（B4306）—— 差异全在"浏览器每次都从头查"。
           * 口径：只缓存**三件套齐全**的结果（瞬时失败不许被 24h TTL 固化，B4356 教训），
           * 键含解析版本 + 量化坐标（3 位小数≈111m）+ 量化半径（100m）。
           */
          let osmCacheKey: string | null = null;
          /** 只依赖 get/set 两个方法（`cacheManager` 的结构子类型；避免直接引用它的类型导致跨 chunk 断言） */
          let osmCacheStore: { get(k: string): Promise<unknown | null>; set(k: string, v: unknown, o?: { memoryTtl?: number; persistentTtl?: number }): Promise<void> } | null = null;
          let writeOsmPrefetch: typeof import('../../../engine/fengshui/yin/osm_prefetch_cache').writeOsmPrefetch | null = null;
          try {
            const cacheMod = await import('../../../engine/fengshui/yin/osm_prefetch_cache');
            const { cacheManager } = await import('../../../utils/cache_service');
            osmCacheKey = cacheMod.osmPrefetchCacheKey({
              lat: selectedPoint[0], lng: selectedPoint[1], waterRadius: radius, nearRadius,
            });
            osmCacheStore = cacheManager;
            writeOsmPrefetch = cacheMod.writeOsmPrefetch;
            if (osmCacheKey) {
              const hit = await cacheMod.readOsmPrefetch(cacheManager, osmCacheKey);
              if (hit) {
                /**
                 * 命中：`slowest:'idb'` 让台账/巡检一眼看出"这次没出网"
                 * （不许写 0ms —— 0 会被读成"瞬间完成"，与 B4326b 同一口径）。
                 */
                prefetchParts = { slowest: 'idb' };
                setOsmPrefetchInfo({ source: 'idb', ageMs: hit.ageMs });
                const { buildYinPrefetchSnapshot } = await import('../../../engine/fengshui/yin/prefetch_snapshot');
                return buildYinPrefetchSnapshot({
                  water: hit.bundle.water as never,
                  roads: hit.bundle.roads as never,
                  bridgeTower: hit.bundle.bridgeTower as never,
                  satelliteCtx: null,
                });
              }
            }
          } catch { /* 缓存不可用 ⇒ 照旧走网络（功能永不因此丢） */ }
          const { fetchOSMWaterBodies, fetchOSMRoads, fetchOSMBridgesTowers, fetchOsmBundleMerged } =
            await import('../../../engine/fengshui/dem_client');
          /**
           * B4326：**先试合并查询**（1 次 fan-out 而非 3 次）。
           * 实测 8×8 交替冷点：`PAR3 10,011ms` vs `MERGED 6,569ms`（快 35%，上游负载 ÷3）。
           * 失败（null/异常）⇒ 照旧走下面的三次独立查询，功能永不丢。
           */
          /**
           * B5035 —— **有界预取（默认关闭）**：`VITE_YIN_PREFETCH_TIMEOUT_MS` 为 0 时**行为逐字不变**；
           * 设成 N 秒后，三次取数各自受限，超时项留 `null`（=「没拿到」，不是「没有」），
           * 由 `buildYinPrefetchSnapshot()` 记成 `osmFetchFailed/osmFailDetail`，引擎复用分支接受空数组且**不重取**。
           * ⇒ 决策 ⑥ 的选项 B 从"要改数据流"降级为"设一个数"。
           */
          /**
           * B5038 —— **必须写成静态成员访问**：`viteEnvValue('KEY')` 是**动态 key**，
           * Vite 无法把这个变量注入到**懒加载 chunk**（本文件就在 `FengshuiYinPanel-*.js` 里）
           * ⇒ 运行时读到空串 ⇒ 上限恒为 0 ⇒ **B5035 的机制在生产构建里根本没生效**（B5037 探针实测 60s 才发现）。
           * 写成 `import.meta.env.VITE_YIN_PREFETCH_TIMEOUT_MS`（字面量成员）后，Vite 会在**本 chunk** 内联它。
           */
          const prefetchTimeoutMs = resolvePrefetchTimeoutMs(
            (() => { try { return import.meta.env?.VITE_YIN_PREFETCH_TIMEOUT_MS; } catch { return undefined; } })(),
          );
          /**
           * B5039 —— **"有界"必须是"整段有界"，不是"每段各有界"**。
           *
           * B5038 修好 env 读取后实测：`prefetchMs = 12,085ms`（= 合并查询 6s + 回退三次各 6s）。
           * 而产品语义是"到 N 秒就带已到手的部分提交" ⇒ 必须用**同一个 deadline** 分配：
           * 合并查询最多吃 N，剩余预算给回退路径，**预算耗尽就不再等**（三件套直接留 null）。
           */
          const prefetchDeadline = prefetchTimeoutMs > 0 ? Date.now() + prefetchTimeoutMs : 0;
          const prefetchRemaining = () => (prefetchDeadline ? Math.max(0, prefetchDeadline - Date.now()) : 0);
          const bundle = await capByTimeout(fetchOsmBundleMerged({
            lat: selectedPoint[0], lng: selectedPoint[1], waterRadius: radius, nearRadius,
          }).catch(() => null), prefetchTimeoutMs);
          if (bundle) {
            /**
             * B4326b：合并路径**没有三件套分段**（只有一条查询）⇒ 不许写 `0ms`（会被读成"瞬间完成"），
             * 只标 `slowest:'merged'`，让台账与巡检一眼看出"这次是一发合并查询"。
             */
            prefetchParts = { slowest: 'merged' };
            setOsmPrefetchInfo({ source: 'network' });
          }
          /**
           * B4305：三件套**各自计时**。实机 prefetchMs 在同一地块 6.3s→28.5s，旧计时只知道"整体慢"，
           * 分不清是水体/道路/桥塔哪一件（也分不清"并行都慢"还是"某一项拖住"）。
           * `timedAll` 永不抛，失败项仍回退 null（与原来的 `.catch(() => null)` 等价）。
           */
          let water: Awaited<ReturnType<typeof fetchOSMWaterBodies>> | null = null;
          let roads: Awaited<ReturnType<typeof fetchOSMRoads>> | null = null;
          let bridgeTower: Awaited<ReturnType<typeof fetchOSMBridgesTowers>> | null = null;
          if (bundle) {
            water = bundle.water; roads = bundle.roads; bridgeTower = bundle.bridgeTower;
          } else {
            const { timedAll } = await import('../../../utils/timed_promise');
            const tripleCapMs = prefetchTimeoutMs > 0 ? prefetchRemaining() : 0;
            if (prefetchTimeoutMs > 0 && tripleCapMs <= 0) {
              // B5039：预算已在合并查询里用完 ⇒ 三件套直接留 null（"没拿到"），不再等
              prefetchParts = { slowest: 'timeout', failed: '水体,道路,桥塔' };
            } else {
            const prefParts = await timedAll(
              {
                // B5035：各自套上限（`0` = 不限制 ⇒ 与引入前逐字等价）
                water: capByTimeout(fetchOSMWaterBodies(selectedPoint[0], selectedPoint[1], radius), tripleCapMs),
                roads: capByTimeout(fetchOSMRoads(selectedPoint[0], selectedPoint[1], nearRadius), tripleCapMs),
                bridgeTower: capByTimeout(fetchOSMBridgesTowers(selectedPoint[0], selectedPoint[1], Math.max(1000, nearRadius)), tripleCapMs),
              },
              () => null,
            );
            water = prefParts.results.water.value as Awaited<ReturnType<typeof fetchOSMWaterBodies>> | null;
            roads = prefParts.results.roads.value as Awaited<ReturnType<typeof fetchOSMRoads>> | null;
            bridgeTower = prefParts.results.bridgeTower.value as Awaited<ReturnType<typeof fetchOSMBridgesTowers>> | null;
          /**
           * 分段耗时写进 `prefetchParts`（随 `clientTimings` 上报；服务端 `normalizeClientTimings`
           * 只做 0..600000 有限化，不参与任何判定）。
           */
            prefetchParts = {
              waterMs: prefParts.results.water.ms,
              roadsMs: prefParts.results.roads.ms,
              bridgeTowerMs: prefParts.results.bridgeTower.ms,
              slowest: typeof prefParts.slowest === 'string' ? prefParts.slowest : undefined,
              failed: Object.entries(prefParts.results).filter(([, v]) => !v.ok).map(([k]) => k).join(','),
            };
            }
          }
          /**
           * B4214 — 快照**不许在调用点手写字面量**。
           *
           * 手写时漏了 `osmBuildings` ⇒ 生产路径（总是带预取）里高建筑恒空、建筑形煞判据不参与。
           * 现在字段集合由 `buildYinPrefetchSnapshot()` 单点维护，`tsc` 管不到"漏一个可选字段"，
           * 但锁 `b4214` 会逐字段核对 `PrefetchedSnapshot` 接口。
           *
           * 卫星指数仍取 `null`（源 `io.biodiversity.ro` 当前整体 502，多等只是白等），
           * 但**必须承认**：进了复用分支后引擎不会再取 NDWI —— 所以报告里 `satelliteIndex` 会是 null，
           * 这是"源不可用"的如实结果，不是"本地没有"。
           */
          const { buildYinPrefetchSnapshot } = await import('../../../engine/fengshui/yin/prefetch_snapshot');
          /**
           * B4463：三件套齐全才写缓存（`skipped-incomplete` = 有件没拿到，24h 内不许把它当成"这一带没有"）。
           */
          if (osmCacheKey && osmCacheStore && writeOsmPrefetch) {
            await writeOsmPrefetch(osmCacheStore, osmCacheKey, { water, roads, bridgeTower }).catch(() => undefined);
          }
          return buildYinPrefetchSnapshot({ water, roads, bridgeTower, satelliteCtx: null });
        } catch {
          return undefined;      // 预取失败 → 引擎照旧自己取（不影响正确性）
        }
      })();
      let __prefetchMs = 0;
      const __prefetchSettled = osmPrefetch.then((v) => { __prefetchMs = Date.now() - __tPassStart; return v; });

      // 步骤2a：获取局部DEM
      setProgress({ percent: 5, message: `正在获取高精度地形数据...${phaseLabel}` });
      logger.info('阴宅分析', `开始分析${phaseLabel}: (${selectedPoint[0].toFixed(4)}, ${selectedPoint[1].toFixed(4)}) 分辨率${resolution}m bbox=[${localBbox.map(v => v.toFixed(3)).join(',')}]`);
      let demData: DEMGrid | undefined;
      const __tDem = Date.now();
      /**
       * B4759 —— DEM 冷启动实测可到 **25s**（日志里 25,004/25,013ms），此前这 25 秒界面只有一句静态文案。
       * 这里加 1s ticker 报"已等 Ns"，并如实预告"超时会换备用高程源"。
       */
      let __demTicker: ReturnType<typeof setInterval> | null = null;
      /** dem_client 的细粒度进度（"读取 3/12 块"之类）——**只作为后缀**，不能覆盖"已等 Ns" */
      let __demDetail = '';
      try {
        const { describeDemWait } = await import('./yin_progress_text');
        __demTicker = setInterval(() => {
          if (abortRef.current) return;
          const txt = describeDemWait(Date.now() - __tDem);
          setProgress(prev => ({
            percent: prev?.percent ?? 5,
            message: `${txt.message}${__demDetail ? ` ${__demDetail}` : ''}${phaseLabel}`,
          }));
        }, 1000);
      } catch { /* 文案模块不可用：退回静态文案 */ }
      try {
        const { fetchTerrainData } = await import('../../../engine/fengshui/dem_client');
        demData = await fetchTerrainData(localBbox, {
          resolution,
          source: demSource,
          // 决策①：用户未钉死具体源时做双源融合（钉死源尊重用户选择不融合）
          fuse: demSource === 'auto' || demSource === 'highres',
          gridSize: gridOverride ?? gridSize,
          onProgress: (p, m) => {
            if (abortRef.current) return;
            if (__demTicker) {
              // B4759b：ticker 在跑时，细节只更新后缀，避免把"已等 Ns"覆盖掉
              __demDetail = m;
              setProgress(prev => ({ percent: p * 0.4 + 5, message: prev?.message ?? `${m}${phaseLabel}` }));
            } else {
              setProgress({ percent: p * 0.4 + 5, message: `${m}${phaseLabel}` });
            }
          },
        });
        logger.info('阴宅分析', `DEM加载成功: ${demData?.width}×${demData?.height} 来源=${demData?.metadata?.source ?? '未知'}`);
      } catch (demErr: any) {
        logger.warn('阴宅分析', `DEM获取失败，降级合成地形: ${demErr?.message ?? demErr}`);
        if (!abortRef.current) setProgress({ percent: 20, message: '使用合成地形...' });
      } finally {
        if (__demTicker) { clearInterval(__demTicker); __demTicker = null; }
      }
      __demMs = Date.now() - __tDem;

      // 步骤2b：执行寻龙点穴分析
      setProgress({ percent: 45, message: `正在寻龙点穴...${phaseLabel}` });
      // R2a 外环境手动标注：展开为特征词注入分析（条文引擎自动消费）
      let environFeatures: string[] | undefined;
      try {
        const { getEnvFeaturesSnapshot } = await import('../../../stores/envFeatureStore');
        const { expandEnvFeatures } = await import('../../../engine/fengshui/env_feature_merge');
        const snap = getEnvFeaturesSnapshot();
        if (snap.length > 0) environFeatures = expandEnvFeatures(snap).tokens;
      } catch { /* 标注不可用时忽略 */ }
      // B3299：影像分析（服务端天地图 18 级瓦片→分类；失败静默 null，不阻塞主分析）
      let imageryAnalysis: unknown = null;
      try {
        const [{ fetchImageryAnalysis }, { useLicenseStore }] = await Promise.all([
          import('../../../engine/fengshui/yin/imagery_client'),
          import('../../../stores/licenseStore'),
        ]);
        imageryAnalysis = await fetchImageryAnalysis(selectedPoint[0], selectedPoint[1], {
          token: useLicenseStore.getState().token ?? null,
        });
      } catch { imageryAnalysis = null; }
      // B3302：影像结果留存（供 2D 地图叠加与交叉校验展示）
      setImageryResult((imageryAnalysis as import('../../../engine/fengshui/yin/imagery_client').ImageryAnalysisResult | null) ?? null);
      // B3325：失败原因留存（成功时为 null）——数据完整性卡据此区分「范围无数据」与「服务/网络失败」
      if (!imageryAnalysis) {
        try {
          const m = await import('../../../engine/fengshui/yin/imagery_client');
          setImageryFailure(m.getLastImageryFailure());
        } catch { setImageryFailure(null); }
      } else {
        setImageryFailure(null);
      }

      const input: YinHouseInput = {
        latitude: selectedPoint[0],
        longitude: selectedPoint[1],
        bbox: localBbox,
        resolution,
        // B1198：用户指定寻龙半径透传引擎——龙穴候选硬约束在圆内（龙脉仍可经 6c 扩界超范围）
        searchRadiusKm: radiusKm,
        // B3287：范围模式（strict=严格圆内；prefer=圆内优先、可就近外扩）
        searchRangeMode: searchRangeMode ?? 'strict',
        // B3299：影像分析结果随请求传入（供建筑覆盖交叉校验；引擎层不发网络请求）
        ...(imageryAnalysis ? { imageryAnalysis } : {}),
        // B3288：评估模式（既有穴/坟——与寻穴同一计算链）
        ...(evaluatePoint ? { evaluatePoint: { coord: evaluatePoint.coord, ...(evaluatePoint.facing != null ? { facing: evaluatePoint.facing } : {}) } } : {}),
        environFeatures,
        // B4508：家庭成员（advisory，引擎只回 familyFit，不改分）
        ...(familyMembers && familyMembers.length ? { familyMembers } : {}),
      };

      // 保存完整DEM供3D寻龙场景使用
      if (demData) setFullDemData(demData);

      const { analyzeYinHouseAsync } = await import('../../../engine/fengshui/yin/yin_analysis_client');
      const { getCustomPassagesSnapshot } = await import('../../../stores/customPassageStore');
      // R8 评分 API 化：enforce 开启走服务端（DEM 与自定义条文随 body 上传，
      // 两段式扩展重跑/进度节奏仍由本 Hook 掌控）；否则走本地 Worker
      const { shouldUseRemoteAnalysis, remoteYinAnalysis } = await import('../../../services/analysis_gateway');
      // B3770：在真正发起分析前收口预取结果（此时 DEM 也已完成，两者是并发的）
      /**
       * B4224 — **等预取这段时间不许界面"看起来卡住"**。
       *
       * B4223 实测：用户等待 16.4s 里 16.4s 全在 OSM 预取，而原实现在 DEM 回来之后
       * （约 1.5s）就静默 `await`，进度条停在 45% 不动最长 15 秒。
       * 这里按住 1s 刷新文案 + 报已等待秒数；>8s 时明确说"上游较慢"，并**如实预告**
       * 此时放弃会缺哪些判据（B4086/B4211 的"降级要说清后果"沿用同一口径）。
       * 注意：**只改可见性，不改数据与阈值** —— 缩短等待属产品取舍（见台账 B4223 ⑥）。
       */
      let prefetchedMerged: PrefetchedSnapshot | undefined = prefetched;
      if (prefetchedMerged === undefined) {
        const { describePrefetchWait } = await import('./yin_progress_text');
        setProgress({ percent: 45, message: `${describePrefetchWait(0).message}${phaseLabel}` });
        const tick = setInterval(() => {
          if (abortRef.current) return;
          const txt = describePrefetchWait(Date.now() - __tPassStart);
          setProgress({ percent: 45, message: `${txt.message}${phaseLabel}` });
        }, 1000);
        try {
          prefetchedMerged = await __prefetchSettled;
        } finally {
          clearInterval(tick);
        }
      }
      /**
       * B4223 — 客户端耗时随请求上报（服务端只写日志，不参与计算）。
       * `prefetchMs` = OSM 三件套预取的墙钟；`demMs` = DEM 取数；`totalMs` = 本段到发请求前。
       */
      const clientTimings = {
        prefetchMs: prefetched ? undefined : __prefetchMs,
        demMs: __demMs,
        totalMs: Date.now() - __tPassStart,
        // B4305：预取三件套各自耗时（哪一件慢一目了然）
        ...(prefetchParts ? { prefetchParts } : {}),
      };
      if (shouldUseRemoteAnalysis()) {
        setProgress({ percent: 60, message: `服务端寻龙点穴中...${phaseLabel}` });
        // 两段式复用：远程路径透传 prefetched（服务端 analyzeYinHouse 同签名）
        return { report: await remoteYinAnalysis(input, demData, getCustomPassagesSnapshot(), prefetchedMerged, clientTimings), demUsed: isRealDemData(demData) };
      }
      return {
        report: await analyzeYinHouseAsync(input, demData, {
          timeout: 120000,
          // R5 自定义条文透传：Worker 独立模块图需显式注入
          customPassages: getCustomPassagesSnapshot(),
          onProgress: (p, m) => {
            if (!abortRef.current) setProgress({ percent: 45 + p * 0.55, message: `${m}${phaseLabel}` });
          },
        }, prefetchedMerged as any),
        demUsed: isRealDemData(demData),
      };
    };

    // 第一段：以选中点为中心，按用户设定的寻龙范围分析（默认半宽2.5km；大范围时建议配合高清网格）
    // 经度半宽按 cos(lat) 曲率修正：纬度 1° ≈ 111km，经度 1° ≈ 111km×cos(lat)。
    // 否则 E-W 实际覆盖范围缩小 cos(lat)（39°N 时约 22%），"寻龙范围"名不副实。
    const cosLat = Math.cos(selectedPoint[0] * Math.PI / 180);
    const deltaLat = radiusKm / 111;
    const deltaLng = radiusKm / (111 * cosLat);
    const localBbox: [number, number, number, number] = [
      selectedPoint[1] - deltaLng,
      selectedPoint[0] - deltaLat,
      selectedPoint[1] + deltaLng,
      selectedPoint[0] + deltaLat,
    ];

    try {
      let pass = await runPass(localBbox, '');
      let result = pass.report;
      if (abortRef.current) return;
      // B1826：快照 Pass 1 主脉过峡（扩展重跑 hd 网格丢过峡时回填，见下方）
      try {
        const d0 = result?.results?.[0]?.details as Record<string, unknown> | undefined;
        const m0 = ((d0?.dragonVeins as any[] | undefined) ?? []).find(v => v?.level === 'main');
        const g0 = Array.isArray(m0?.gorges) ? (m0.gorges as [number, number][]) : null;
        if (g0 && g0.length > 0) firstPassMainGorgesRef.current = g0;
      } catch { /* 快照失败不阻塞 */ }

      // 第二段：祖山落点贴近边界→追溯被截断，非对称扩展 bbox 自动重跑一次（仅一次，防循环）
      const firstBest = ((result?.results?.[0]?.details as any)?.bestPoints as any[] | undefined)?.[0];
      let expanded = computeExpandedBbox(selectedPoint, firstBest?.ancestorChain, deltaLat);
      // P0 补充：主龙/支龙携带 truncated 标记（追踪在分析边界被截断）时也扩界重跑（对称 ×2）
      // G1：支龙截断同样触发——用户反馈“大量龙脉在矩形边上”含支龙/砂龙
      let prevBlockVeinsSnapshot: any[] | undefined;
      if (!expanded) {
        const veinsOfPass = (result?.results?.[0]?.details as any)?.dragonVeins as any[] | undefined;
        const mainTruncated = veinsOfPass?.some(v => (v?.level === 'main' || v?.level === 'branch') && v?.truncated);
        if (mainTruncated) {
          // A9：仅快照被截断的龙脉（main/branch truncated）到局部变量（crossBlock 标记）——
          // 未截断的脉在扩界重跑后会被完整重新提取，快照全部 veins 会与实线重复（幽灵虚线）。
          // 叠加后：新实线（完整龙脉）+ 旧截断段虚线（跨块参考）。
          const truncatedVeins = veinsOfPass?.filter(v => (v?.level === 'main' || v?.level === 'branch') && v?.truncated) ?? [];
          if (truncatedVeins.length > 0) {
            prevBlockVeinsSnapshot = truncatedVeins.map(v => ({ ...v, crossBlock: true as const }));
          }
          const expandLat = deltaLat * 2;
          const expandLng = deltaLng * 2;
          expanded = {
            bbox: [
              selectedPoint[1] - expandLng,
              selectedPoint[0] - expandLat,
              selectedPoint[1] + expandLng,
              selectedPoint[0] + expandLat,
            ],
            direction: '四周',
          };
          logger.info('阴宅分析', '主龙在分析边界被截断，对称扩大范围重跑');
        }
      }
      if (expanded && !abortRef.current) {
        logger.info('阴宅分析', `检测到龙脉来自${expanded.direction}方向，祖山追溯疑似被截断，扩展分析范围重跑`);
        setProgress({ percent: 3, message: `检测到龙脉来自${expanded.direction}方向，已扩展分析范围...` });
        setBbox(expanded.bbox);
        mapStateSetBbox(expanded.bbox);
        // 两段式复用（DEFER 1）：Pass 1 已获取的 OSM/NDWI 直接传给 Pass 2，避免重复网络请求。
        // 安全性：复用条件 = Pass 2 bbox 包含于 Pass 1 覆盖（半径 3000m 封顶），OSM 中心随 DEM 中心
        // 漂移有限；NDWI 按 DEM bbox 拉取，Pass 2 范围更大时仅覆盖子集——不完美但显著减少重复请求，
        // 且两段式仅在同地块扩展重跑时发生（缓存 key 已隔离）。
        // 统一从 details 读取（analyzeYinHouse 始终写入 osmWaterBodies/osmRoads/satelliteIndex；
        // satelliteIndex 可能为 null = NDWI 静默失败，透传 null 让引擎复用 OSM 但不重拉 NDWI）。
        const details1 = (result?.results?.[0]?.details ?? {}) as Record<string, unknown>;
        const prefetched: PrefetchedSnapshot | undefined =
          details1.osmWaterBodies !== undefined || details1.osmRoads !== undefined || details1.satelliteIndex !== undefined
            ? {
                osmWaterBodies: details1.osmWaterBodies as unknown[] | undefined,
                osmRoads: details1.osmRoads as unknown[] | undefined,
                osmBridges: details1.osmBridges as unknown[] | undefined,
                osmTowers: details1.osmTowers as unknown[] | undefined,
                osmRailways: details1.osmRailways as unknown[] | undefined,
                satelliteCtx: (details1.satelliteIndex ?? null) as PrefetchedSnapshot['satelliteCtx'],
                // B3767：降级状态跟着数据走——Pass 1 拉取失败（空数组）时，
                // Pass 2 不许把这些空数组当成"本来就无水无路"，否则同一份报告两段自相矛盾
                osmFetchFailed: details1.osmDegraded === true,
                osmFailDetail: (details1.osmDegradedDetail as string | undefined) ?? undefined,
              }
            : undefined;
        // 扩展重跑范围更大，自动提升为高清网格，避免单格覆盖面积翻倍导致龙脉细节丢失
        pass = await runPass(expanded.bbox, '（扩展范围）', 'hd', prefetched);
        result = pass.report;
        // A9 跨块续接：第一次分析（原小范围）的龙脉端点落在扩展边界内被截断——
        // 将原范围龙脉叠加到扩展结果上（crossBlock 标记 → 渲染端半透明/虚线参考），
        // 实现视觉上的“跨块拼接”：两条龙脉端点相接、来源连续（不重新提取）。
        if (prevBlockVeinsSnapshot && prevBlockVeinsSnapshot.length > 0) {
          const details = (result?.results?.[0]?.details ?? {}) as Record<string, unknown>;
          details.dragonVeins = [...(details.dragonVeins as any[] ?? []), ...prevBlockVeinsSnapshot];
          result.results![0].details = details as any;
          logger.info('阴宅分析', `A9 跨块续接：原范围 ${prevBlockVeinsSnapshot.length} 条龙脉叠加到扩展结果（跨块参考）`);
        // B1826：两段式扩展重跑（hd 大网格）主脉过峡丢失回填——Pass 1（90m 标准
        // 网格）在穴场山体已检出过峡（detectMultipleGorges 自适应阈值对 20km hd
        // 网格主脉无产出），但过峡是地块地形事实，不随分析网格尺寸消失；若 Pass 2
        // 主脉无 gorges 而 Pass 1 主脉有，则回填（dragonVeins + veinStandard 双处，
        // 消费端 useYinDerived/3D 回退链均读这两处）。
        try {
          const d1 = result?.results?.[0]?.details as Record<string, unknown> | undefined;
          const pass1MainGorges = (firstPassMainGorgesRef.current ?? null) as [number, number][] | null;
          const pass2Veins = (d1?.dragonVeins as any[] | undefined) ?? [];
          const pass2Main = pass2Veins.find(v => v?.level === 'main');
          if (pass1MainGorges && pass1MainGorges.length > 0 && pass2Main && !Array.isArray(pass2Main.gorges)) {
            pass2Main.gorges = pass1MainGorges;
            const vs = d1?.veinStandard as any | undefined;
            if (vs?.mainVein && !Array.isArray(vs.mainVein.gorges)) vs.mainVein.gorges = pass1MainGorges;
            logger.info('阴宅分析', 'B1826 过峡回填：扩展重跑主脉无过峡，沿用 Pass 1 检出 ' + pass1MainGorges.length + ' 点');
          }
        } catch { /* 回填失败不阻塞分析 */ }
        }
      }

      if (!abortRef.current) {
        setReport(result);
        setProgress({ percent: 100, message: '分析完成' });
        // 需求⑥：写入缓存（异步，不阻塞 UI；与命理链路同款容错）。
        // 仅真实 DEM 分析结果入缓存：DEM 拉取失败/合成降级地形的报告不写入，
        // 避免一次网络抖动产生的低质量结果被 30 天持久缓存复用；条目带 __yinRealDem
        // 标记，读取路径只接受真实 DEM 条目（旧格式/降级条目拒绝），互不污染。
        if (pass.demUsed) {
          try {
            // B3531：同 useAnalysis——阴宅报告也会带循环引用，用循环安全克隆
            const serializableData = { __yinRealDem: true as const, report: safeJsonClone(result, 'yinReport') };
            await cacheManager.set(cacheKey, serializableData, { memoryTtl: 60 * 60 * 1000, persistentTtl: 30 });
          } catch (cacheErr) {
            logger.warn('cache', '[cache] 阴宅结果写入缓存失败（不影响结果）:', cacheErr);
          }
        } else {
          logger.info('cache', '[cache] 本次分析基于合成/降级地形，结果不入缓存');
        }
        const bp = (result?.results?.[0]?.details as any)?.bestPoints;
        logger.info('阴宅分析', `分析完成: 找到${bp?.length ?? 0}个穴位，最优${bp?.[0]?.score ?? '-'}分`);
        // C线：异步查询附近历史分析（不阻塞主流程）
        import('../../../services/spatial_data_service')
          .then(svc => svc.queryNearbyAnalyses(selectedPoint[0], selectedPoint[1], 10))
          .then(list => { if (!abortRef.current) setNearbyHistory(list); })
          .catch(() => {});
      }
    } catch (err: any) {
      if (!abortRef.current) {
        setError(softErrorMessage('阴宅分析', err, '可换点位或缩小范围后重试'));
        // B2569：错误上报附错误类名+堆栈前 240 字符——「分析失败: shouldUseRemoteAnalysis is not defined」（client_errors 0929×23）因吞堆栈无法定位 chunk 来源
        const errMeta = [err?.name, String(err?.stack ?? '').slice(0, 240)].filter(Boolean).join(' :: ');
        logger.error('阴宅分析', `分析失败: ${err?.message ?? err}${errMeta ? ' :: ' + errMeta : ''}`);
      }
    } finally {
      setLoading(false);
      setTimeout(() => setProgress(null), 500);
    }
  }, [selectedPoint, resolution, demSource, gridSize, searchRadiusKm, setBbox, mapStateSetBbox]);

  const reset = useCallback(() => {
    abortRef.current = true;
    setReport(null);
    setError('');
    setLoading(false);
    setProgress(null);
    onResetSelection();
  }, [onResetSelection]);

  return {
    report,
    /** B4472：预取来源/年龄（面板据此提示缓存数据；network 时不提示） */
    osmPrefetchInfo,
    imageryFailure, setReport, loading, error, setError, progress,
    fullDemData, physicalAnnotations, nearbyHistory,
    imageryResult, // B3302：影像结果（2D 叠加用）
    startAnalysis, reset,
  };
}
