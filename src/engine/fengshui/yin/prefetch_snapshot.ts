/**
 * B4214 — 预取快照必须**覆盖引擎要读的每一个字段**（否则"预取"会静默吞掉数据）
 *
 * ## 起点（生产路径上的必然丢数据）
 *
 * B3770 让浏览器在取 DEM 之前就把 OSM 三件套预取好，经 `prefetched` 交给引擎。引擎的复用分支是
 * **整块**的：`if (prefetched && (…)) { 全部字段从快照取；缺失的补空值 }` —— 也就是说
 * **快照里没有的字段，引擎不会再自己去取**。
 *
 * 而 `useYinAnalysis` 手写的快照字面量**漏了 `osmBuildings`**：
 * ```
 * return {
 *   osmWaterBodies, osmRoads,
 *   osmBridges: bridgeTower?.bridges ?? [],
 *   osmTowers:  bridgeTower?.towers ?? [],
 *   osmRailways: bridgeTower?.railways ?? [],
 *   satelliteCtx: null,
 *   osmFetchFailed, osmFailDetail,
 * };                            // ← 没有 osmBuildings
 * ```
 * 后果是**必然的、不是偶发**：只要有预取（生产路径总是有），`details.osmBuildings` 恒为 `[]` ⇒
 * ①面板「人工地物（OSM）」里的「🏢 高建筑」永远空；
 * ②`evalBuildingShas`（B3286 的逼压/尖射判据）永远不参与评分。
 * 实测反证：同一地块桥塔查询返回 `buildings 17`（北京草厂），报告里仍是空。
 *
 * 同族隐患还有 `satelliteCtx`: 快照里写死 `null`，引擎复用后**不会再取 NDWI/NDVI**
 * ——注释写着"卫星指数由引擎侧自行判定"，而在这条分支上**引擎没有这个机会**。
 * 本批只做诚实化标注（源当前 502，见注释），字段覆盖则用**机器可校验的清单**兜住。
 *
 * ## 判据
 * 快照的字段集合必须由**一处**定义，并有锁对照 `PrefetchedSnapshot` 接口逐字段核对；
 * 以后谁给接口加了字段却忘了在预取里填，锁会红。
 */

import type { PrefetchedSnapshot } from './index';

/**
 * 预取快照**必须提供**的字段（undefined = 缺失 = 引擎会当成"本地就没有"）。
 *
 * 与 `PrefetchedSnapshot` 接口一一对应；新增接口字段时必须同步这里（锁 `b4214` 会核对）。
 * `osmFetchFailed` / `osmFailDetail` 允许缺省（缺省 = 未失败），但它们承载 B3767 的诚实化结论，
 * 所以也列进来 —— **"没拿到"必须跟着数据一起走**。
 */
export const PREFETCH_SNAPSHOT_FIELDS = [
  'osmWaterBodies',
  'osmRoads',
  'osmBridges',
  'osmTowers',
  'osmRailways',
  'osmBuildings',
  'satelliteCtx',
  'osmFetchFailed',
  'osmFailDetail',
] as const;

/**
 * 接口上存在、但**不经过快照**交付的字段（附理由）。
 *
 * 判据：一个字段只能有一条交付通道，且**必须写明是哪一条** ——
 * 否则"接口里有、没人填"就会像 B4214 的 `osmBuildings` 一样静默消失。
 * 锁 `b4214` 会核对：接口键 = `PREFETCH_SNAPSHOT_FIELDS` ∪ 本表键（差集必须为空）。
 */
export const PREFETCH_DELIVERED_ELSEWHERE: Record<string, string> = {
  imageryAnalysis:
    '走 `YinHouseInput.imageryAnalysis`（前端影像分析结果随请求 body 传入，B3299），不经预取快照',
};

export interface YinOsmPrefetchInput {
  water: unknown[] | null;
  roads: unknown[] | null;
  bridgeTower: {
    bridges?: unknown[];
    towers?: unknown[];
    railways?: unknown[];
    buildings?: unknown[];
  } | null;
  /**
   * 卫星指数（NDWI）。
   *
   * **默认 `null` 是刻意的**：该源当前整体不可用（`/api/dem/ndwi` 实测一片 502），
   * 预取阶段多等它只会把用户等待拉长；但要注意 `null` 在引擎复用分支里意味着
   * **引擎也不会再取**（这一点以前只写在注释里，现在写进契约）。
   */
  satelliteCtx?: PrefetchedSnapshot['satelliteCtx'];
}

/**
 * 用三个取数结果**构造完整快照**（字段集合由本模块单点维护）。
 *
 * 为什么不让调用点各自写字面量：漏一个字段就是"整条数据链静默消失"，而 `tsc` 不会报错
 * （接口字段全是可选的）—— 这正是 B4214 的成因。
 */
export function buildYinPrefetchSnapshot(input: YinOsmPrefetchInput): PrefetchedSnapshot {
  const { water, roads, bridgeTower } = input;
  const failedParts = [
    ...(water === null ? ['水体'] : []),
    ...(roads === null ? ['道路'] : []),
    ...(bridgeTower === null ? ['桥塔'] : []),
  ];
  return {
    osmWaterBodies: (water ?? []) as unknown[],
    osmRoads: (roads ?? []) as unknown[],
    osmBridges: (bridgeTower?.bridges ?? []) as unknown[],
    osmTowers: (bridgeTower?.towers ?? []) as unknown[],
    osmRailways: (bridgeTower?.railways ?? []) as unknown[],
    // B4214：以前**漏了这一行** ⇒ 生产路径的高建筑恒空（面板 + 建筑形煞判据双失效）
    osmBuildings: (bridgeTower?.buildings ?? []) as unknown[],
    satelliteCtx: input.satelliteCtx ?? null,
    osmFetchFailed: failedParts.length > 0,
    osmFailDetail: failedParts.join('/'),
  };
}

/**
 * 快照里**缺失**哪些必需字段（审计/锁用；正常构造出来的快照应为空数组）。
 *
 * 判据：`undefined` 才算缺失 —— `null` / `[]` 是**合法值**（"确实没有"），不能混为一谈。
 */
export function prefetchGap(snapshot: Partial<PrefetchedSnapshot> | null | undefined): string[] {
  if (!snapshot) return [...PREFETCH_SNAPSHOT_FIELDS];
  return PREFETCH_SNAPSHOT_FIELDS.filter((k) => (snapshot as Record<string, unknown>)[k] === undefined);
}
