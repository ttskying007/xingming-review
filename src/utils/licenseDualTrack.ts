/**
 * D5 次数授权双轨 — 前端纯逻辑（node 直测）
 *
 * 双轨语义（与 server/license_core.ts isGrantActive 对齐；前端不可 import 服务端
 * license_core：其依赖 node:crypto）：
 *   时间轨：expiresAt 未到期即有效（quota == null）；
 *   次数轨：expiresAt 固定为 0（不参与时间判定），used < quota 即有效。
 *
 * 本地扣次缓存（离线兜底，服务端权威）：localStorage key
 *   `xmsy_local_quota_<deviceId>` → { [module]: { used, quota, ts } }
 *   每次核心 API 响应头 X-License-Token 到达即 syncQuotaCache 重建（权威）；
 *   响应头缺失（代理剥离/异常）时 bumpLocalQuota 本地 used+1 兜底展示。
 */

export interface QuotaCacheEntry {
  /** 已用次数 */
  used: number;
  /** 总次数 */
  quota: number;
  /** 更新时间（epoch ms） */
  ts: number;
}

export type QuotaCache = Record<string, QuotaCacheEntry>;

/** 单条授权双轨激活判定（时间未到期 OR 次数未用完） */
export function isGrantActive(
  g: { expiresAt: number; quota?: number; used?: number },
  now = Date.now(),
): boolean {
  if (g.quota == null) return g.expiresAt > now;
  return (g.used ?? 0) < g.quota;
}

/** 本地扣次缓存 key：xmsy_local_quota_<deviceId> */
export function quotaCacheKey(deviceId: string): string {
  return `xmsy_local_quota_${deviceId}`;
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 读取缓存（损坏/不可用一律返回空，静默降级） */
export function readQuotaCache(deviceId: string, storage: Storage | null = defaultStorage()): QuotaCache {
  try {
    if (!storage) return {};
    const raw = storage.getItem(quotaCacheKey(deviceId));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: QuotaCache = {};
    for (const [module, v] of Object.entries(parsed)) {
      const e = v as QuotaCacheEntry;
      if (typeof e?.used === 'number' && typeof e?.quota === 'number' && typeof e?.ts === 'number') {
        out[module] = e;
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** 写入缓存（storage 不可用时静默 no-op） */
export function writeQuotaCache(deviceId: string, cache: QuotaCache, storage: Storage | null = defaultStorage()): void {
  try {
    storage?.setItem(quotaCacheKey(deviceId), JSON.stringify(cache));
  } catch {
    // 静默降级为纯内存
  }
}

/**
 * 服务端权威同步：从 grants 次数轨重建缓存（时间轨跳过；旧值整体覆盖）。
 * 在 token/grants 每次更新处调用（session/redeem/register/login/claim/响应头同步）。
 */
export function syncQuotaCache(
  grants: ReadonlyArray<{ module: string; quota?: number; used?: number }>,
  deviceId: string,
  storage: Storage | null = defaultStorage(),
): void {
  const cache: QuotaCache = {};
  const now = Date.now();
  for (const g of grants) {
    if (g.quota == null) continue;
    cache[g.module] = { used: g.used ?? 0, quota: g.quota, ts: now };
  }
  writeQuotaCache(deviceId, cache, storage);
}

/**
 * 本地兜底：核心 API 成功后 used+1（仅缓存有覆盖该请求模块的次数轨时；无记录/已耗尽 no-op）。
 * family 可选（licenseStore 传 MODULE_FAMILY）：家族授权轨（如 fengshui）覆盖子模块请求（如 fs_yang）。
 * 与服务端 consumeModuleCount 一致：只扣第一个可用轨（break），不双扣。
 */
export function bumpLocalQuota(
  module: string,
  deviceId: string,
  storage: Storage | null = defaultStorage(),
  family?: Record<string, readonly string[]>,
): void {
  const cache = readQuotaCache(deviceId, storage);
  for (const [grantModule, e] of Object.entries(cache)) {
    if (e.used >= e.quota) continue;
    const covers = grantModule === module || (family && family[grantModule]?.includes(module));
    if (!covers) continue;
    cache[grantModule] = { ...e, used: e.used + 1, ts: Date.now() };
    break;
  }
  writeQuotaCache(deviceId, cache, storage);
}
