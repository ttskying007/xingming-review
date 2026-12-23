/**
 * license_usage_audit — 授权码使用监管纯函数
 *
 * ① 按授权码聚合"谁在用"（核销次数/设备数/用户数/使用者列表）；
 * ② 重复使用检测（同 code 多 deviceId 或多 userId 核销）；
 * ③ 越权检测（访问事件对照有效授权，家族大包展开覆盖子模块）。
 * 纯函数无 IO，供 adminRouter 端点与单测共用。
 */
import type { LicenseStoreData, RedemptionRow } from './data_store.ts';
import { isGrantActive, grantCoversModule, type LicenseGrant, type LicenseModuleId } from './license_core.ts';

export interface CodeUsageUser {
  deviceId: string;
  userId?: string;
  /** G7.1：账号登记姓名（核销时按 store.users 映射；账号已删除/未登记时缺省） */
  userName?: string;
  redeemedAt: number;
}

export interface CodeUsageView {
  code: string;
  modules: string[];
  usedCount: number;
  deviceCount: number;
  userCount: number;
  firstUsedAt: number;
  lastUsedAt: number;
  users: CodeUsageUser[];
}

export interface AccessEvent {
  at: number;
  userId?: string;
  deviceId: string;
  module: string;
}

export interface UsageViolation {
  kind: 'repeated' | 'unauthorized';
  code?: string;
  module?: string;
  userId?: string;
  deviceId?: string;
  at?: number;
  detail: string;
}

/** 按 code 分组核销台账（时间升序） */
export function aggregateRedemptionUsage(store: LicenseStoreData): CodeUsageView[] {
  const byCode = new Map<string, RedemptionRow[]>();
  for (const r of Object.values(store.redemptions ?? {})) {
    const list = byCode.get(r.code) ?? [];
    list.push(r);
    byCode.set(r.code, list);
  }
  const out: CodeUsageView[] = [];
  for (const [code, rows] of byCode) {
    const sorted = [...rows].sort((a, b) => a.redeemedAt - b.redeemedAt);
    const devices = new Set(sorted.map(r => r.deviceId));
    const users = new Set(sorted.map(r => r.userId).filter((u): u is string => !!u));
    out.push({
      code,
      // 旧台账行可能无 modules 字段（仅 module 可读），运行时回退
      modules: rows[0].modules ?? [rows[0].module],
      usedCount: sorted.length,
      deviceCount: devices.size,
      userCount: users.size,
      firstUsedAt: sorted[0].redeemedAt,
      lastUsedAt: sorted[sorted.length - 1].redeemedAt,
      // G7.1：台账附带账号登记姓名（store.users 为 userId → UserRow 映射），前端可直接展示"用户名（ID）"
      users: sorted.map(r => ({
        deviceId: r.deviceId,
        userId: r.userId,
        userName: r.userId ? store.users[r.userId]?.name : undefined,
        redeemedAt: r.redeemedAt,
      })),
    });
  }
  return out.sort((a, b) => b.lastUsedAt - a.lastUsedAt);
}

/** 重复使用：同 code 出现 ≥2 次核销，且设备数或用户数 > 1 */
export function detectRepeatedUsage(store: LicenseStoreData): UsageViolation[] {
  const out: UsageViolation[] = [];
  for (const row of aggregateRedemptionUsage(store)) {
    if (row.usedCount >= 2 && (row.deviceCount > 1 || row.userCount > 1)) {
      out.push({
        kind: 'repeated',
        code: row.code,
        detail: `授权码 ${row.code} 被核销 ${row.usedCount} 次（设备 ${row.deviceCount} 台 / 用户 ${row.userCount} 个），疑似共享/重复使用`,
      });
    }
  }
  return out;
}

/** 用户/设备有效授权集合（账号授权 + 设备授权合并） */
function effectiveGrants(store: LicenseStoreData, ev: AccessEvent): LicenseGrant[] {
  const out: LicenseGrant[] = [];
  if (ev.userId) out.push(...(store.userGrants?.[ev.userId] ?? []));
  out.push(...(store.grants?.[ev.deviceId] ?? []));
  return out;
}

/** 越权：访问事件中，目标模块（含家族覆盖）无任一有效授权命中 */
export function detectUnauthorizedAccess(store: LicenseStoreData, events: AccessEvent[]): UsageViolation[] {
  const out: UsageViolation[] = [];
  for (const ev of events) {
    const ok = effectiveGrants(store, ev).some(
      g => isGrantActive(g, ev.at) && grantCoversModule(g.module, ev.module as LicenseModuleId),
    );
    if (!ok) {
      out.push({
        kind: 'unauthorized',
        module: ev.module,
        userId: ev.userId,
        deviceId: ev.deviceId,
        at: ev.at,
        detail: `${ev.userId ?? ev.deviceId} 在无有效授权下访问模块 ${ev.module}`,
      });
    }
  }
  return out;
}
