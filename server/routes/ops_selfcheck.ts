/**
 * B3812 — **运维自证上报**：让"3D 图层自证面"留下可跨部署比较的记录
 *
 * 由来：B3810 把 `emptyIntended / subEmpty` 接进了 `npm run preflight`，但那是一次性的：
 * 跑完就只剩控制台与 `docs/evidence/` 里的文件，`/api/health` 不知道最近一次自证是什么时候、
 * 结果如何。于是"图层又空着了"只能等下一次有人发版才会被发现。
 *
 * 本路由只做一件事：接收**本机**探针上报的最近一次 3D 自证快照，放进进程内状态，
 * 由 `/api/health.selfCheck3d` 暴露（`at / ageSec / ok / empty / subEmpty / counters`），
 * `patrol:health` 再据此告警（超过 7 天没跑 / 结果为红）。
 *
 * 安全口径（与 `PROFILE_QUERY_TOKEN` 同风格，但**默认不需要配令牌**）：
 *  - 配了 `OPS_TOKEN`（或 config.json `ops.selfCheckToken`）⇒ 必须带 `x-ops-token` 或 Bearer；
 *  - 没配 ⇒ **只允许本机回环**（`127.0.0.1 / ::1`），外部一律 404（默认关闭，不暴露面）。
 */
import { Router, type Request, type Response } from 'express';
import { loadConfig } from '../config_store.ts';

export interface SelfCheck3dSnapshot {
  at: number;
  ok: boolean;
  empty: string[];
  subEmpty: string[];
  counters: Record<string, number>;
  pageErrors: number;
  buildId: string | null;
  /** B3852：最近一次 3D `updateTerrain` 的合计耗时（ms）与"跳过地形重建"次数 —— 让"3D 打开变慢"可跨部署比较 */
  buildTotalMs: number | null;
  terrainSkips: number | null;
}

let lastSnapshot: SelfCheck3dSnapshot | null = null;

/**
 * B4357 —— **自证面要带上"层内计数"**（否则"通过"只能证明"层不是空的"）。
 *
 * 现场（2026-11-13）：3D 自证**通过**（`pageErrors 0 / empty [] / subEmpty []`），
 * 但 `waterRenderPaths` 只有 **1**（基线 82）—— 因为那次分析的水系查询命中了负缓存（B4356）。
 * `counters` 一直有上报、也一直在快照里，**但 `getSelfCheck3d()` 不返回它** ⇒ 巡检读不到 ⇒ 等于没上报。
 *
 * 白名单只放"能回答'该画的画出来没有'"的少数几个，避免把整包计数器塞进 health。
 */
const SELFCHECK_COUNTER_KEYS = [
  'waterRenderPaths', 'waterOsmBodies', 'waterOsmDropped', 'waterInferredBands',   // B4588：丢弃数可见
  'roadsVehicleDropped',   // B4589：道路上限丢弃数可见
  'depressionBasinsDropped',   // B4590：洼地上限丢弃数可见
  'depressionPillarsClamped',   // B4595：柱高视觉夹取数可见
  'hydrologyPointsOutOfBbox',   // B4597：水文折线越界点数
  'hydrologySegmentsSpikeDropped',   // B4597：高差异常线段跳过的数量
  'hydrologySegments',   // B4623：水文折线段数
  'hydrologySteepSegments',   // B4623：斜率>1（>45°）的段数
  'hydrologyMaxSlopeX10',   // B4623：最大斜率x10
  'gorgeLabels',   // B4641：过峡文字标识数
  'osmBridgeLabels',   // B4641：桥标签数
  'osmRailwayLabels',   // B4641：铁路标签数
  'hydrologyRibbons', 'hydrologySeedsDrawn',
  'landmarksDrawn', 'landmarksUntyped',
  'depressionWaterQuads', 'totalObjects',
  // B4377：形家层（B4372/B4374/B4375 三批修好的新图层）——"有输入却 0 画出"必须能被巡检看见
  'xingjiaInputs', 'xingjiaDrawn',
  // B4378：风/水尾迹分开（用户反馈的是"风的粒子"，合并计数看不出风那一路是否为空）
  'flowTrailWaterParticles', 'flowTrailWindParticles',
  /**
   * B4503：**桥 / 铁路 / 塔 / 龙脉的"输入 vs 画出"**（用户直报"3D 上的线不完整"）。
   * 此前这三类各 `.slice(0,20|30)` 静默截断，且没有输入计数 ⇒ 自证面永远看不出少了多少条。
   */
  'osmBridgesIn', 'osmBridgesDrawn', 'osmBridgesDropped', 'osmBridgesSinglePoint',
  'osmRailwaysIn', 'osmRailwaysDrawn',
  'osmTowersIn', 'roadsTowerMeshes',
  'dragonVeinsIn', 'dragonVeinsDrawn',
  /**
   * B4676：**脊/谷带与洼地的"输入 vs 画出"**（B4647/B4648 的 3D 对偶层）。
   * 引擎侧已有 `ridgeValleyRidgesIn/Ridges`、`depressionBasinsIn/waterMeshes` 且 `computeSubEmpty` 在用，
   * 但**白名单里没有** ⇒ 巡检读不到 ⇒ 这两层"有输入却 0 画出"没人会知道（B4357 同族）。
   */
  'ridgeValleyRidgesIn', 'ridgeValleyRidges', 'ridgeValleyValleysIn', 'ridgeValleyValleys',
  'depressionBasinsIn', 'depressionWaterMeshes',
  'kaizhangPointsIn', 'kaizhangRings',   // B4718：开帐兜底（3D）
  'longgeUnresolvedMarks',   // B4734：龙格未定的占位标记数（3D；判据不成立也要有图形）
  'mountainLayersUnresolvedMarks',   // B4735：朝案三档全空的占位标记数（3D，与 2D B4730 对齐）
  'guanguiUnresolvedMarks',   // B4738：官鬼禽曜未检出的占位标记数（3D，与 2D B4732 对齐）
  'chumaiUnresolvedMarks',   // B4743：出脉未检出的占位标记数（3D，与 2D B4732b 对齐）
  /**
   * B4677：把 B4676 的口径做成**普查**后的补齐——引擎里所有 `*In`（输入）都要能配到"画出"计数，
   * 否则"有输入却 0 画出"照样看不见。本次补：步道、车行道、OSM 建筑、风场流线、脉旁之水。
   */
  'roadsTrailIn', 'roadsTrailKept',
  'roadsVehicleIn', 'roadsVehicleMeshes',
  'roadsTowersIn',   // 与 osmTowersIn 同源（路面塔统计口径）
  'osmBuildingsIn', 'osmBuildingsDrawn',
  'windStreamlinesIn', 'windStreamlineMeshes',
  'veinWaterVeinsIn', 'veinWaterPoolMarkers',
] as const;

export type SelfCheckCounterKey = typeof SELFCHECK_COUNTER_KEYS[number];

/** 供 `/api/health` 读取（只读；不含任何凭据） */
export function getSelfCheck3d(): {
  at: number | null; ageSec: number | null; ok: boolean | null;
  empty: string[]; subEmpty: string[]; pageErrors: number | null; buildId: string | null;
  buildTotalMs: number | null; terrainSkips: number | null;
  counters: Partial<Record<SelfCheckCounterKey, number>>;
} {
  if (!lastSnapshot) {
    return { at: null, ageSec: null, ok: null, empty: [], subEmpty: [], pageErrors: null, buildId: null, buildTotalMs: null, terrainSkips: null, counters: {} };
  }
  return {
    at: lastSnapshot.at,
    ageSec: Math.max(0, Math.round((Date.now() - lastSnapshot.at) / 1000)),
    ok: lastSnapshot.ok,
    empty: lastSnapshot.empty,
    subEmpty: lastSnapshot.subEmpty,
    pageErrors: lastSnapshot.pageErrors,
    buildId: lastSnapshot.buildId,
    buildTotalMs: lastSnapshot.buildTotalMs,
    terrainSkips: lastSnapshot.terrainSkips,
    counters: pickCounters(lastSnapshot.counters),
  };
}

/** 只回白名单里的计数（缺的不补 0——"没上报"与"是 0"必须能区分） */
export function pickCounters(all: Record<string, number>): Partial<Record<SelfCheckCounterKey, number>> {
  const out: Partial<Record<SelfCheckCounterKey, number>> = {};
  for (const k of SELFCHECK_COUNTER_KEYS) {
    const v = all?.[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
  }
  return out;
}

/** 仅供测试：清空快照（避免用例间互相污染） */
export function clearSelfCheck3dForTest(): void { lastSnapshot = null; }

/**
 * **纯函数**：是否允许上报（导出供单测）。
 * @param remoteIp   TCP 对端地址（`req.socket.remoteAddress`；可能是 `::ffff:127.0.0.1`）
 * @param provided   请求携带的令牌
 * @param configured 服务端配置的令牌（空串 = 未配置）
 */
export function isOpsSelfCheckAllowed(remoteIp: string | undefined, provided: string, configured: string): boolean {
  const ip = (remoteIp ?? '').replace(/^::ffff:/, '');
  const loopback = ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
  if (!configured) return loopback;              // 未配置令牌：只允许本机
  return provided === configured;                 // 配了令牌：只认令牌（更强的显式授权）
}

function configuredToken(): string {
  const fromConfig = (loadConfig() as { ops?: { selfCheckToken?: string } }).ops?.selfCheckToken;
  return String(fromConfig || process.env.OPS_TOKEN || '');
}

function providedToken(req: Request): string {
  const auth = req.headers.authorization ?? '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const hdr = req.headers['x-ops-token'];
  return bearer || (typeof hdr === 'string' ? hdr : '');
}

export const opsSelfCheckRouter = Router();

opsSelfCheckRouter.post('/api/ops/3d-selfcheck', (req: Request, res: Response) => {
  if (!isOpsSelfCheckAllowed(req.socket?.remoteAddress, providedToken(req), configuredToken())) {
    // 未授权时**不说原因**（不暴露"是令牌错还是不许本机外"）
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  const body = (req.body ?? {}) as {
    counters?: unknown; emptyIntended?: unknown; subEmpty?: unknown;
    pageErrors?: unknown; buildId?: unknown;
    buildTotalMs?: unknown; terrainSkips?: unknown;
  };
  const toStrArr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 32) : []);
  /**
   * B4357b —— **不许"按前 40 项截断"**：现场探针上报 ~45 个计数，而 `waterRenderPaths` 排在后面
   * ⇒ 被 `slice(0, 40)` **悄悄丢掉**，于是"自证面"刚好缺了最能说明问题的那几个（本批实测：health 只看到 3 个键）。
   * 现在：白名单键**优先**保留，其余按序补足到 200（仍防超大 payload）。
   */
  const counters: Record<string, number> = {};
  if (body.counters && typeof body.counters === 'object') {
    const all = Object.entries(body.counters as Record<string, unknown>)
      .filter(([, v]) => typeof v === 'number' && Number.isFinite(v)) as Array<[string, number]>;
    const priority = new Set<string>(SELFCHECK_COUNTER_KEYS as readonly string[]);
    const ordered = [...all.filter(([k]) => priority.has(k)), ...all.filter(([k]) => !priority.has(k))];
    for (const [k, v] of ordered.slice(0, 200)) counters[k] = v;
  }
  const empty = toStrArr(body.emptyIntended);
  const subEmpty = toStrArr(body.subEmpty);
  if (Object.keys(counters).length === 0 && empty.length === 0 && subEmpty.length === 0) {
    res.status(400).json({ error: 'empty payload：至少需要 counters / emptyIntended / subEmpty 之一' });
    return;
  }
  lastSnapshot = {
    at: Date.now(),
    ok: empty.length === 0 && subEmpty.length === 0,
    empty,
    subEmpty,
    counters,
    pageErrors: typeof body.pageErrors === 'number' ? body.pageErrors : 0,
    // B3852：**性能也进自证面**（B3845–B3851 把 buildTotalMs 从 676 压到 ~390，得有个地方记住它）
    buildTotalMs: typeof body.buildTotalMs === 'number' && Number.isFinite(body.buildTotalMs) ? Math.round(body.buildTotalMs) : null,
    terrainSkips: typeof body.terrainSkips === 'number' && Number.isFinite(body.terrainSkips) ? Math.round(body.terrainSkips) : null,
    buildId: typeof body.buildId === 'string' ? body.buildId.slice(0, 64) : null,
  };
  res.json({ ok: true, at: lastSnapshot.at });
});
