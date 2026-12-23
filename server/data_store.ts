/**
 * W5 商业化 — 数据层（JSON 文件起步，三表：设备/兑换核销/模块授权）
 *
 * 决策记录：现阶段用户量未知，不引 SQLite/外部数据库（蓝图 Rejected Alternatives），
 * 单 JSON 文件 + 同步 fs 读写（写前整体序列化，量级为千级兑换码/设备，足够）。
 * 结构预留迁移：三"表"平铺为三个顶层字典，后续可 1:1 映射到 SQLite 三张表。
 */

import {
  readFileSync,
  mkdirSync,
  existsSync,
  appendFileSync,
  statSync,
  readdirSync,
  rmSync,
  openSync,
  readSync,
  closeSync,
} from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { copyFileSync } from 'node:fs';
import { atomicWriteJson, readJsonWithFallback } from './atomic_file.ts';
import type { LicenseGrant, LicenseModuleId } from './license_core.ts';
import { expandModules, grantCoversModule, isGrantActive } from './license_core.ts';
import { normalizeIdentifier } from './password_core.ts';

export interface DeviceRow {
  deviceId: string;
  createdAt: number;
}

export interface RedemptionRow {
  /** 兑换码 nonce（全局唯一，防重复核销的主键） */
  nonce: string;
  code: string;
  /** 组合码模块列表（≥1；单模块码为 [module]） */
  modules: string[];
  /** 兼容旧数据与旧调用点：modules[0]（旧台账行无 modules 字段时仅此字段可读） */
  module: LicenseModuleId;
  days: number;
  /** D2 次数码：总次数（时间码行无此字段） */
  quota?: number;
  deviceId: string;
  redeemedAt: number;
  /** R8：登录态核销时记录归属账号 */
  userId?: string;
}

/** R8 账号行：phone/email 至少其一作为登录标识（存归一化小写值） */
export interface UserRow {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源（必填 ≤32 字符；可选字段，旧数据零迁移） */
  source?: string;
  passwordHash: string;
  createdAt: number;
  /** R10 后台管理：账号状态（缺省视为 active，旧数据零迁移） */
  status?: 'active' | 'disabled';
  /** T2 注册/最近登录 IP（服务端解析，不采信客户端上报；可选字段，旧数据零迁移） */
  ip?: string;
  /** T2 IP 归属（服务端解析，县级精度尽力而为；内网/解析失败缺省） */
  ipRegion?: string;
  /** T2 最近登录时间（epoch ms；未登录过缺省） */
  lastLoginAt?: number;
}

/** R10 后台管理：模块级启停开关（未记录 = 启用） */
export interface ModuleFlagRow {
  enabled: boolean;
  updatedAt: number;
}

/** R10 后台管理：管理操作审计日志 */
export interface AuditLogRow {
  id: string;
  /** 操作时刻（epoch ms） */
  at: number;
  /** grant | revoke | reset-password | set-status | generate-codes | toggle-module */
  action: string;
  /** 操作对象（用户/设备标识或模块名） */
  target: string;
  /** 人类可读描述 */
  detail: string;
}

/** P3 收款单（个人收款码模式；P-<ts>-<rand4> 主键，status 推进 pending→confirmed/rejected） */
export interface PaymentOrder {
  id: string;              // P-<ts>-<rand4>
  deviceId: string;
  userId?: string;
  module: string;          // 目标模块（含家族大包）
  amount?: number;         // 用户自填金额（可选）
  payChannel: 'personal';
  status: 'pending' | 'confirmed' | 'rejected';
  submittedAt: number;
  confirmedAt?: number;
  note: string;            // 用户填写的交易单号（必填，≤64 字符）
  adminNote?: string;
  grantedCode?: string;    // code 模式确认时生成的兑换码
}

export interface LicenseStoreData {
  devices: Record<string, DeviceRow>;
  redemptions: Record<string, RedemptionRow>;
  /** deviceId → 模块授权列表（同模块续费合并延期；匿名设备兼容轨道） */
  grants: Record<string, LicenseGrant[]>;
  /** R8：userId → 账号行 */
  users: Record<string, UserRow>;
  /** R8：userId → 模块授权列表（登录态核销/设备迁移写入） */
  userGrants: Record<string, LicenseGrant[]>;
  /** P3：收款单表（id → 订单；确认/拒绝推进状态） */
  payOrders?: Record<string, PaymentOrder>;
  /** R10：模块 → 启停开关（未记录 = 启用） */
  moduleFlags?: Record<string, ModuleFlagRow>;
  /** R10：管理操作审计（环形截断 5000 条） */
  auditLogs?: Record<string, AuditLogRow>;
}

const EMPTY: LicenseStoreData = { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };

/** 数据文件路径（默认 server/data/license_data.json，可 env 覆盖便于测试隔离） */
export function storeFilePath(): string {
  return process.env.LICENSE_DATA_FILE
    ?? path.resolve(process.cwd(), 'server', 'data', 'license_data.json');
}

/** 行级 schema 清洗：仅保留类型合法的行（fix5 P2-2；损坏行丢弃不整库抛错，防单行脏数据拖垮全库） */
function sanitizeRows<T>(
  rows: unknown,
  ok: (v: Record<string, unknown>) => boolean,
): Record<string, T> {
  if (!rows || typeof rows !== 'object') return {};
  const out: Record<string, T> = {};
  for (const [k, v] of Object.entries(rows)) {
    if (v && typeof v === 'object' && ok(v as Record<string, unknown>)) out[k] = v as T;
  }
  return out;
}

// ── B2594 表级损毁守卫（B2593 P0 根因放大器根治）──────────────────────
// B2593 事故链：外部脚本把 users 写成数组化坏键 ["1"] → sanitizeRows 静默清空 →
// 全部真实账号灭失且无任何告警（登录 401 才暴露）。本守卫在 sanitize 之前检测：
// ① top 表类型异常（应为 object 的表变成 array/标量）②users 行级脏数据计数。
// 动作：console.error 醒目横幅 + 原文隔离快照 <file>.corrupt-<ISO时刻>（去重签名，
// 防同一份损毁文件被反复快照）→ 供人工回滚溯源；clean 后自动写盘照常恢复。

/** 已告警/快照签名（file:size:mtime秒），模块级去重：同文件同内容只告警快照一次 */
const corruptWarned = new Set<string>();

/**
 * B2594：loadStore 读后表级损毁检测+隔离快照。
 * @returns 检测到的告警描述数组（空数组=健康）
 */
function detectAndQuarantineCorruptStore(
  raw: Partial<LicenseStoreData> | null,
): string[] {
  if (!raw || typeof raw !== 'object') return []; // null/非对象由 readJsonWithFallback 兕底，不在此检测
  const problems: string[] = [];
  const TABLE_CHECKS: Array<[string, unknown]> = [
    ['devices', raw.devices], ['redemptions', raw.redemptions],
    ['grants', raw.grants], ['users', raw.users],
    ['userGrants', raw.userGrants], ['payOrders', raw.payOrders],
  ];
  for (const [name, val] of TABLE_CHECKS) {
    if (val === undefined || val === null) continue; // 字段缺失=新建库合法状态
    if (Array.isArray(val)) problems.push(`${name} 表类型异常(array，应为对象映射)`);
    else if (typeof val !== 'object') problems.push(`${name} 表类型异常(${typeof val}，应为对象映射)`);
  }
  // users 行级脏数据（缺 userId）计数——对象态下的行级损毁
  if (raw.users && typeof raw.users === 'object' && !Array.isArray(raw.users)) {
    const entries = Object.entries(raw.users as Record<string, unknown>);
    const bad = entries.filter(([, v]) => !v || typeof v !== 'object' || typeof (v as Record<string, unknown>).userId !== 'string').length;
    if (bad > 0) problems.push(`users 表含 ${bad} 行脏数据(缺 userId)，已按行级清洗丢弃`);
  }
  if (problems.length === 0) return [];
  // 隔离快照（原文 copy，非 JSON 重序列化——保真坏形态供溯源）
  const file = storeFilePath();
  let sig = '';
  try {
    const st = statSync(file);
    sig = `${file}:${st.size}:${Math.round(st.mtimeMs)}`;
  } catch { sig = `${file}:nostat`; }
  if (!corruptWarned.has(sig)) {
    corruptWarned.add(sig);
    const snap = `${file}.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    try {
      copyFileSync(file, snap);
      console.error(
        `\n${'='.repeat(60)}\n[license][B2594] ⚠⚠ 授权库损毁告警 ⚠⚠\n` +
        `  文件: ${file}\n` +
        problems.map((p) => `  - ${p}`).join('\n') +
        `\n  原文已隔离快照: ${snap}\n` +
        `  本次加载按行级清洗降级继续（防整库抛错）；请从 .corrupt- 快照或 .bak 溯源修复！\n${'='.repeat(60)}\n`,
      );
    } catch (e) {
      console.error(`[license][B2594] ⚠ 授权库损毁（快照失败 ${e}）：`, problems.join('；'));
    }
  } else {
    console.error(`[license][B2594] ⚠ 授权库仍处损毁态（已快照过，不重复隔离）：${problems.join('；')}`);
  }
  return problems;
}

export function loadStore(): LicenseStoreData {
  const raw = readJsonWithFallback<Partial<LicenseStoreData> | null>(
    storeFilePath(), () => null, 'license',
  );
  // B2594：sanitize 之前表级损毁检测+隔离快照（sanitizeRows 静默清空的根因放大器根治）
  detectAndQuarantineCorruptStore(raw);
  if (!raw || typeof raw !== 'object') return structuredClone(EMPTY);
  return {
    devices: sanitizeRows<DeviceRow>(raw.devices, (v) => typeof v.deviceId === 'string'),
    redemptions: sanitizeRows<RedemptionRow>(raw.redemptions, (v) =>
      typeof v.nonce === 'string' && typeof v.code === 'string'),
    grants: sanitizeRows<LicenseGrant[]>(raw.grants, (v) => Array.isArray(v)),
    users: sanitizeRows<UserRow>(raw.users, (v) => typeof v.userId === 'string'),
    userGrants: sanitizeRows<LicenseGrant[]>(raw.userGrants, (v) => Array.isArray(v)),
    payOrders: sanitizeRows<PaymentOrder>(raw.payOrders, (v) =>
      typeof v.id === 'string' && typeof v.status === 'string'),
    moduleFlags: raw.moduleFlags && typeof raw.moduleFlags === 'object' ? raw.moduleFlags : {},
    auditLogs: raw.auditLogs && typeof raw.auditLogs === 'object' ? raw.auditLogs : {},
  };
}

export function saveStore(data: LicenseStoreData): void {
  const target = storeFilePath();
  // B2453 P0 兑底守卫：vitest 测试进程若未显式设置 LICENSE_DATA_FILE（测试隔离 env），
  // 一律拒绝写真实库——防 env 切换竞态下把 tmp 测试库覆写到 server/data/license_data.json
  if (process.env.VITEST && !process.env.LICENSE_DATA_FILE) {
    console.warn('[license] saveStore 拒绝写入：vitest 进程未设置 LICENSE_DATA_FILE，已拦截对真实库的覆写:', target);
    return;
  }
  // fix5 P1-1：tmp+rename 原子替换 + .bak 轮换（对齐 config_store.saveConfig）
  // 写盘失败降级为告警而非抛错：调用方含 fire-and-forget 异步回填，不可让请求因落盘失败而挂起
  try {
    atomicWriteJson(target, data);
  } catch (err) {
    console.warn('[license] saveStore 写盘失败（本次改动仅存内存，下次写盘前丢失）:', err);
  }
}

/** 设备注册（幂等） */
export function ensureDevice(data: LicenseStoreData, deviceId: string): void {
  if (!data.devices[deviceId]) {
    data.devices[deviceId] = { deviceId, createdAt: Date.now() };
  }
}

/** nonce 是否已核销 */
export function isRedeemed(data: LicenseStoreData, nonce: string): boolean {
  return nonce in data.redemptions;
}

/**
 * 对单条授权表逐模块合并（纯函数）：
 * 时间轨（quota == null）同模块未过期授权在剩余期上顺延，已过期/首次授权从当前时刻起算；
 * 次数轨（quota != null）同模块次数累加（expiresAt 恒 0，不参与时间判定）。
 * 组合码核销与批量授权共用此语义，保证与旧单模块路径行为逐字节一致。
 */
export function mergeGrants(
  grants: LicenseGrant[],
  modules: readonly LicenseModuleId[],
  days: number,
  quota?: number,
  now = Date.now(),
): LicenseGrant[] {
  const addMs = days * 24 * 3600 * 1000;
  for (const mod of modules) {
    if (quota != null) {
      const existing = grants.find(g => g.module === mod && g.quota != null);
      if (existing) existing.quota = (existing.quota ?? 0) + quota;
      else grants.push({ module: mod, expiresAt: 0, quota, used: 0 });
    } else {
      const existing = grants.find(g => g.module === mod && g.quota == null);
      if (existing) {
        existing.expiresAt = Math.max(existing.expiresAt, now) + addMs;
      } else {
        grants.push({ module: mod, expiresAt: now + addMs });
      }
    }
  }
  return grants;
}

/**
 * 核销兑换码并合并授权（纯内存操作，调用方负责 saveStore）：
 * 组合码逐模块写入（同模块未过期授权在剩余期上顺延，已过期/首次授权从当前时刻起算）。
 * R8：传 userId 时授权写入账号轨道（userGrants），否则写设备轨道（grants）。
 * nonce 主键防重复核销不变（isRedeemed 判定在调用方）。
 */
export function applyRedemption(
  data: LicenseStoreData,
  deviceId: string,
  info: { modules: readonly LicenseModuleId[]; days: number; nonce: string; quota?: number },
  rawCode: string,
  userId?: string,
): LicenseGrant[] {
  ensureDevice(data, deviceId);
  const modules = [...info.modules];
  data.redemptions[info.nonce] = {
    nonce: info.nonce,
    code: rawCode,
    modules,
    module: modules[0],
    days: info.days,
    ...(info.quota != null ? { quota: info.quota } : {}),
    deviceId,
    redeemedAt: Date.now(),
    ...(userId ? { userId } : {}),
  };
  const table = userId ? data.userGrants : data.grants;
  const key = userId ?? deviceId;
  const grants = mergeGrants(table[key] ?? [], modules, info.days, info.quota);
  table[key] = grants;
  return grants;
}

/**
 * 批量授权（后台补发）：目标标识 × 模块矩阵一次授权，原子落盘由调用方单次 saveStore 保证。
 * 目标优先按账号标识（手机/邮箱）解析，未命中则按设备行处理（不存在时幂等创建）；
 * 授权语义与单模块补发完全一致（同模块顺延合并），供 /api/admin/grant-batch 与单目标 grant 复用。
 * 返回逐目标的结果（含 userId/deviceId 与合并后授权表）。
 */
export function batchGrant(
  data: LicenseStoreData,
  targets: readonly string[],
  modules: readonly LicenseModuleId[],
  days: number,
  quota?: number,
): Array<{ target: string; userId?: string; deviceId?: string; grants: LicenseGrant[] }> {
  // A2：家族大包折叠 + 去重 + 小写规范化（与组合码核销展开同一语义）
  const mods = expandModules(modules);
  const results: Array<{ target: string; userId?: string; deviceId?: string; grants: LicenseGrant[] }> = [];
  for (const raw of targets) {
    const norm = normalizeIdentifier(raw);
    const user = norm ? findUserByIdentifier(data, norm.value) : null;
    let deviceId: string | null = null;
    if (!user) {
      if (!(raw in data.devices)) ensureDevice(data, raw);
      deviceId = raw;
    }
    const table = user ? data.userGrants : data.grants;
    const key = user ? user.userId : deviceId!;
    const grants = mergeGrants(table[key] ?? [], mods, days, quota);
    table[key] = grants;
    results.push({ target: key, ...(user ? { userId: user.userId } : { deviceId: key }), grants });
  }
  return results;
}

/** 查询设备的活动授权（时间轨看到期、次数轨看剩余次数） */
export function getActiveGrants(data: LicenseStoreData, deviceId: string, now = Date.now()): LicenseGrant[] {
  return (data.grants[deviceId] ?? []).filter(g => isGrantActive(g, now));
}

/**
 * D2 次数轨扣次（服务端权威）：对目标（设备/账号）授权表扣减一次，返回剩余/总数。
 * 家族大包覆盖判定与时间轨一致（持 fengshui 轨可扣 fs_yang 次数）；仅扣次数轨。
 * 无可用次数返回 { remaining: 0 }。调用方负责 saveStore。
 */
export function consumeModuleCount(
  data: LicenseStoreData,
  target: string,
  module: LicenseModuleId,
  userId?: string,
): { remaining: number; total: number; target: string; userId?: string } | { remaining: 0 } {
  const key = userId ?? target;
  const table = userId ? data.userGrants : data.grants;
  const list = table[key] ?? [];
  const idx = list.findIndex(
    g => g.quota != null && grantCoversModule(g.module, module) && (g.used ?? 0) < g.quota,
  );
  if (idx === -1) return { remaining: 0 };
  const g = list[idx];
  g.used = (g.used ?? 0) + 1;
  return { remaining: g.quota! - g.used, total: g.quota!, target: key, ...(userId ? { userId } : {}) };
}

// ═══════════════════════════════════════
// R8 账号操作
// ═══════════════════════════════════════

/** 按归一化登录标识（手机或邮箱值）查账号；不存在返回 null */
export function findUserByIdentifier(data: LicenseStoreData, identifier: string): UserRow | null {
  for (const u of Object.values(data.users)) {
    if (u.phone === identifier || u.email === identifier) return u;
  }
  return null;
}

/** 建号（调用方已保证标识唯一与密码哈希就绪） */
export function createUser(
  data: LicenseStoreData,
  row: Omit<UserRow, 'userId' | 'createdAt'>,
): UserRow {
  const userId = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const user: UserRow = { ...row, userId, createdAt: Date.now() };
  data.users[userId] = user;
  return user;
}

/** 查询账号的活动授权（时间轨看到期、次数轨看剩余次数） */
export function getActiveUserGrants(data: LicenseStoreData, userId: string, now = Date.now()): LicenseGrant[] {
  return (data.userGrants[userId] ?? []).filter(g => isGrantActive(g, now));
}

/**
 * 设备授权迁移入账号（老设备用户登录后 claim）：
 * 时间轨同模块取到期时间较大者；次数轨同模块合并为一条（quota/used 各自累加）。
 * 时间制与次数制同 module 可并存两条轨；迁移后清空设备轨道防双轨重复计费。
 */
export function claimDeviceGrants(data: LicenseStoreData, deviceId: string, userId: string): LicenseGrant[] {
  const deviceGrants = data.grants[deviceId] ?? [];
  const userGrants = data.userGrants[userId] ?? [];
  for (const dg of deviceGrants) {
    if (dg.quota != null) {
      const existing = userGrants.find(g => g.module === dg.module && g.quota != null);
      if (existing) {
        existing.quota = (existing.quota ?? 0) + (dg.quota ?? 0);
        existing.used = (existing.used ?? 0) + (dg.used ?? 0);
      } else {
        userGrants.push({ ...dg });
      }
    } else {
      const existing = userGrants.find(g => g.module === dg.module && g.quota == null);
      if (existing) {
        existing.expiresAt = Math.max(existing.expiresAt, dg.expiresAt);
      } else {
        userGrants.push({ ...dg });
      }
    }
  }
  data.userGrants[userId] = userGrants;
  delete data.grants[deviceId];
  return userGrants;
}

// ═══════════════════════════════════════
// R10 后台管理辅助（纯函数）
// ═══════════════════════════════════════

/** 账号是否被禁用（status 缺省视为 active） */
export function isUserDisabled(user: UserRow): boolean {
  return user.status === 'disabled';
}

/** 设置账号状态（active | disabled）；不存在返回 null */
export function setUserStatus(
  data: LicenseStoreData,
  userId: string,
  status: 'active' | 'disabled',
): UserRow | null {
  const user = data.users[userId];
  if (!user) return null;
  user.status = status;
  return user;
}

/**
 * 删除账号（行 + 账号授权轨道；核销记录保留 — nonce 是防重复核销主键，
 * 删除会使已用兑换码可再次核销，故只解除归属不删台账）。
 * 返回是否删除成功（不存在返回 false）。
 */
export function deleteUser(data: LicenseStoreData, userId: string): boolean {
  if (!(userId in data.users)) return false;
  delete data.users[userId];
  delete data.userGrants[userId];
  return true;
}

const AUDIT_CAP = 5000;
const AUDIT_TRIM = 500;

/** 追加管理操作审计日志（调用方负责 saveStore；>5000 条时删最旧 500 条环形截断） */
export function appendAudit(
  data: LicenseStoreData,
  entry: Omit<AuditLogRow, 'id' | 'at'>,
): AuditLogRow {
  const logs = data.auditLogs ?? (data.auditLogs = {});
  const row: AuditLogRow = {
    ...entry,
    id: `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    at: Date.now(),
  };
  logs[row.id] = row;
  if (Object.keys(logs).length > AUDIT_CAP) {
    const ids = Object.keys(logs).sort((x, y) => logs[x].at - logs[y].at);
    for (const id of ids.slice(0, AUDIT_TRIM)) delete logs[id];
  }
  return row;
}

// ═══════════════════════════════════════
// R15 用户活动日志与画像（需求⑤：服务端全量数据存盘/行为日志/用户画像）
//
// 存储约定：
//   - 明细日志：server/data/user_activity-YYYYMMDD.jsonl（JSON Lines 追加写）。
//     异步队列批量 flush（100 条或 1s 定时），按日轮转，保留 30 天自动清理；
//     每日文件 50MB 上限（超限丢弃非安全日志，safety 仍写入并每日仅告警一次）。
//   - 画像聚合：内存 Map 增量聚合，每分钟 flush 全量快照到
//     server/data/user_profiles.json（供 admin 画像端点读取）。
//
// 隐私：password/passwordHash/token 等敏感字段由调用方（activityLog 中间件/telemetry）
//       在入队前脱敏；本模块仅负责单条 ≤8KB 截断与落盘，不识别业务字段。
// 开关：ACTIVITY_LOG_DIR env 覆盖目录（测试隔离）；ACTIVITY_LOG_DISABLED=1 全停。
// ═══════════════════════════════════════

export type ActivityType =
  | 'request'
  | 'stay'
  | 'input'
  | 'calc'
  | 'map'
  | 'layout'
  | 'geo'
  | 'safety';

export interface UserActivityRecord {
  /** 事件时刻（epoch ms） */
  ts: number;
  /** 归属用户（登录态 userId；未登录用 sessionId 占位，双空不落盘） */
  userId: string;
  sessionId?: string;
  type: ActivityType;
  path?: string;
  status?: number;
  durationMs?: number;
  /** 非代理 IP（服务端解析，不采信客户端上报） */
  ip?: string;
  /** IP 归属（服务端解析，县级精度尽力而为；不入客户端响应） */
  ipRegion?: string;
  /** 请求体摘要（脱敏后，截断 4KB） */
  bodyDigest?: string;
  /** 结构化载荷（面板行为上报；单条超限时整段截断） */
  payload?: Record<string, unknown>;
  /** User-Agent 摘要（B2888：请求归属诊断——截断 120 字符，砍掉冗长括号特征段） */
  ua?: string;
  /** Referer 路径摘要（B3418：去域名/query、截断 120——定位「谁在发错方法」的页面来源） */
  referer?: string;
  /**
   * B4891 —— **构建号**（`dist/index.html` 的 `build-id`，按 mtime 缓存）。
   *
   * 现场（B4890）：7 天日志 `overpass-proxy p50=25026ms` 像回归，实测当前 15s（25s 是**旧构建**），
   * 但日志里没有构建号，只能靠"改动时间"推断 ⇒ 不区分构建时**任何回归判断都可能错**（B3838 同族）。
   * 可选：旧行没有该字段（读端要能缺省）。
   */
  buildId?: string;
}

/** 画像聚合快照（供 admin 画像端点与 /api/admin/analytics/users 读取） */
export interface UserProfileSummary {
  userId: string;
  totalRequests: number;
  totalStayMs: number;
  avgStayMs: number;
  activeDays: number;
  topPaths: string[];
  topRegions: string[];
  inputCount: number;
  calcCount: number;
  mapCount: number;
  /** 活跃时段分布（24 桶，按当地小时计数；画像端点「活跃时段」字段来源，缺省无记录） */
  activeHours?: number[];
  /** 停留次数（avgStayMs 分母；随快照持久化为计数桶基数，旧格式无此字段时重启后由 avgStayMs 反推近似） */
  stayCount?: number;
  lastSeen: number;
}

const MAX_QUEUE_BATCH = 100;
const FLUSH_INTERVAL_MS = 1000;
const PROFILE_FLUSH_INTERVAL_MS = 60_000;
const MAX_LINE_BYTES = 8 * 1024;
const DAILY_FILE_CAP_BYTES = 50 * 1024 * 1024;
const ACTIVITY_RETENTION_DAYS = 30;
const PROFILE_TOP_N = 5;

let overrideActivityDir: string | null = null;

/** 活动日志目录（默认 server/data，env ACTIVITY_LOG_DIR 或测试注入可覆盖） */
export function activityLogDir(): string {
  return overrideActivityDir
    ?? process.env.ACTIVITY_LOG_DIR
    ?? path.resolve(process.cwd(), 'server', 'data');
}

/** 按日轮转的文件名（user_activity-YYYYMMDD.jsonl） */
export function activityFilePath(date = new Date()): string {
  return path.join(activityLogDir(), `user_activity-${ymdOf(date)}.jsonl`);
}

/** 画像快照文件路径 */
export function profilesFilePath(): string {
  return path.resolve(activityLogDir(), 'user_profiles.json');
}

function ymdOf(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}${m}${d}`;
}

const activityQueue: UserActivityRecord[] = [];
let flushTimer: NodeJS.Timeout | null = null;
let profileTimer: NodeJS.Timeout | null = null;
let dailyCapWarnedDate = '';
let profilesLoaded = false;

const userProfiles = new Map<string, UserProfileSummary>();
const profilePathCounts = new Map<string, Map<string, number>>();
const profileRegionCounts = new Map<string, Map<string, number>>();
const profileActiveDaySet = new Map<string, Set<string>>();
const profileStayCounts = new Map<string, number>();
/** 活跃时段分布（24 桶，按本地小时计数；画像端点「活跃时段」字段来源） */
const profileActiveHours = new Map<string, number[]>();
/** 最近活动明细读取的尾部字节上限（防止 50MB 日文件全量读入内存） */
const RECENT_ACTIVITY_TAIL_BYTES = 4 * 1024 * 1024;

/** 入队一条活动记录（不阻塞请求路径；队列达 100 条立即 flush，否则 1s 定时批量 flush） */
export function enqueueActivity(record: UserActivityRecord): void {
  if (process.env.ACTIVITY_LOG_DISABLED === '1') return;
  if (!record.userId && !record.sessionId) return; // 双空无主记录不落盘
  if (!Number.isFinite(record.ts) || record.ts <= 0) record.ts = Date.now();
  activityQueue.push(record);
  updateUserProfile(record);
  ensureActivityTimers();
  if (activityQueue.length >= MAX_QUEUE_BATCH) {
    setImmediate(() => { void flushActivityQueue(); });
  }
}

/** 组装并入队（type 单独参数，其余字段白名单透传） */
export function recordActivity(
  type: ActivityType,
  fields: Omit<UserActivityRecord, 'ts' | 'type'>,
): void {
  enqueueActivity({ ts: Date.now(), type, ...fields });
}

/**
 * 批量 flush：合并拼接单次追加写，返回实际写入条数。
 * 单条 >8KB 时先剔除 payload/bodyDigest/ipRegion 再重序列化；
 * 当日文件 >50MB 时丢弃非 safety 日志（safety 恒写，每日告警一次）。
 */
export function flushActivityQueue(): number {
  if (activityQueue.length === 0) return 0;
  const batch = activityQueue.splice(0, activityQueue.length);
  const lines: string[] = [];
  for (const rec of batch) {
    let line = JSON.stringify(rec);
    if (line.length > MAX_LINE_BYTES) {
      const slim = { ...rec, payload: undefined, bodyDigest: undefined, ipRegion: undefined };
      line = JSON.stringify(slim);
      if (line.length > MAX_LINE_BYTES) line = line.slice(0, MAX_LINE_BYTES);
    }
    lines.push(line);
  }
  if (lines.length === 0) return 0;
  const dir = activityLogDir();
  const file = activityFilePath();
  try {
    mkdirSync(dir, { recursive: true });
    const stat = existsSync(file) ? statSync(file) : null;
    const overCap = !!stat && stat.size > DAILY_FILE_CAP_BYTES;
    if (overCap) {
      const day = path.basename(file);
      /**
       * B5108 —— **别让自家探针把真实用户的日志挤掉**。
       *
       * 原实现：超 50MB 只留 `type:"safety"`，其余（含**真实用户**的 request/calc/stay）全丢。
       * 实测 11-19 这天 41.7MB / 24,800 行里 **约 60% 是探针**（`ua=node` 14,865 行、
       * `/api/dem/elevation` 破万行）—— 探针一多，**先被丢掉的恰恰是真实用户那条**。
       * 现改为三级优先：`safety` 恒留 → **非探针行**保留 → 探针行丢弃。
       * 口径与日志分析工具一致：探针自报 `probe: true`（`x-probe` / `x-probe-name` / `__probe=1`）。
       */
      const isSafety = (l: string) => l.includes('"type":"safety"');
      const isProbe = (l: string) => l.includes('"probe":true');
      const safety = lines.filter(isSafety);
      const real = lines.filter((l) => !isSafety(l) && !isProbe(l));
      const keep = [...safety, ...real];
      if (dailyCapWarnedDate !== day) {
        dailyCapWarnedDate = day;
        console.warn(`[activity] ${day} 已达 50MB 上限：保留 safety ${safety.length} 条 + 真实用户 ${real.length} 条，丢弃探针 ${lines.length - keep.length} 条`);
      }
      if (keep.length > 0) appendFileSync(file, keep.join('\n') + '\n', 'utf8');
      return keep.length;
    }
    appendFileSync(file, lines.join('\n') + '\n', 'utf8');
    return lines.length;
  } catch (err) {
    // fix5 P1-2：出队后写盘失败 → 整批回填队列头部，下轮定时/批量 flush 重试，不丢明细
    console.warn('[activity] 活动日志写入失败，已回填队列稍后重试:', err);
    activityQueue.unshift(...batch);
    return 0;
  }
}

/** 清理超过保留期（30 天）的按日活动日志；返回删除文件数 */
export function cleanupOldActivityLogs(now = Date.now()): number {
  const dir = activityLogDir();
  let removed = 0;
  try {
    if (!existsSync(dir)) return 0;
    const cutoff = new Date(now - ACTIVITY_RETENTION_DAYS * 24 * 3600 * 1000);
    const cutoffYmd = ymdOf(cutoff);
    for (const name of readdirSync(dir)) {
      const m = /^user_activity-(\d{8})\.jsonl$/.exec(name);
      if (!m) continue;
      if (m[1] < cutoffYmd) {
        rmSync(path.join(dir, name), { force: true });
        removed++;
      }
    }
  } catch (err) {
    console.warn('[activity] 活动日志清理失败:', err);
  }
  return removed;
}

/**
 * 惰性恢复画像快照（首次入队时读一次，避免模块加载即读盘）
 * 兼容两代格式：
 *   - v2（当前写入）：{ version: 2, profiles, counts }——恢复快照本体 + 派生计数桶，
 *     重启后 totalRequests/avgStayMs/activeDays/topPaths/topRegions/activeHours 以快照为基数精确续算；
 *   - v1（旧版遗留）：纯 Record<userId, UserProfileSummary>——仅恢复快照本体，派生桶无从还原：
 *     avgStayMs 由 totalStayMs/avgStayMs 反推停留次数作近似基数，activeDays 由 updateUserProfile 的
 *     Math.max 保护不归零。
 */
function ensureProfilesLoaded(): void {
  if (profilesLoaded) return;
  profilesLoaded = true;
  try {
    const raw = readJsonWithFallback<Record<string, unknown> | null>(
      profilesFilePath(), () => null, 'profile',
    );
    if (!raw || typeof raw !== 'object') return;
    // v2 格式：恢复计数桶（pathCounts/regionCounts/activeDays/stayCounts/activeHours）
    if (raw.version === 2 && raw.profiles && typeof raw.profiles === 'object') {
      // 计数桶仅内部写入，结构可信；仍按宽松类型读取，避免运行时类型依赖
      const counts = (raw.counts ?? {}) as {
        pathCounts?: Record<string, Record<string, number>>;
        regionCounts?: Record<string, Record<string, number>>;
        activeDays?: Record<string, string[]>;
        stayCounts?: Record<string, number>;
        activeHours?: Record<string, number[]>;
      };
      for (const [key, v] of Object.entries(raw.profiles)) {
        const p = v as UserProfileSummary;
        if (!p || typeof p.userId !== 'string') continue;
        userProfiles.set(key, p);
        const pathCounts = counts.pathCounts?.[key];
        if (pathCounts && typeof pathCounts === 'object') {
          profilePathCounts.set(key, new Map(Object.entries(pathCounts as Record<string, number>)));
        }
        const regionCounts = counts.regionCounts?.[key];
        if (regionCounts && typeof regionCounts === 'object') {
          profileRegionCounts.set(key, new Map(Object.entries(regionCounts as Record<string, number>)));
        }
        const days = counts.activeDays?.[key];
        if (Array.isArray(days)) profileActiveDaySet.set(key, new Set(days as string[]));
        const stay = counts.stayCounts?.[key];
        if (typeof stay === 'number') profileStayCounts.set(key, stay);
        const hours = counts.activeHours?.[key];
        if (Array.isArray(hours)) profileActiveHours.set(key, [...(hours as number[])]);
      }
      return;
    }
    // v1 遗留格式：仅恢复快照本体（见函数头注的近似策略）
    for (const [key, v] of Object.entries(raw)) {
      const p = v as UserProfileSummary;
      if (!p || typeof p.userId !== 'string') continue;
      userProfiles.set(key, p);
      if (
        typeof p.totalStayMs === 'number' && p.totalStayMs > 0 &&
        typeof p.avgStayMs === 'number' && p.avgStayMs > 0
      ) {
        profileStayCounts.set(key, Math.max(1, Math.round(p.totalStayMs / p.avgStayMs)));
      }
    }
  } catch (err) {
    console.warn('[activity] 画像快照读取失败，按空聚合处理:', err);
  }
}

/** 增量聚合（内存 Map，不读盘）；avgStayMs 按停留次数重算 */
function updateUserProfile(rec: UserActivityRecord): void {
  ensureProfilesLoaded();
  const key = rec.userId || rec.sessionId!;
  let p = userProfiles.get(key);
  if (!p) {
    p = {
      userId: key,
      totalRequests: 0,
      totalStayMs: 0,
      avgStayMs: 0,
      activeDays: 0,
      topPaths: [],
      topRegions: [],
      inputCount: 0,
      calcCount: 0,
      mapCount: 0,
      lastSeen: rec.ts,
    };
    userProfiles.set(key, p);
  }
  if (rec.type === 'request') p.totalRequests++;
  if (rec.type === 'stay' && typeof rec.durationMs === 'number' && rec.durationMs > 0) {
    p.totalStayMs += rec.durationMs;
    const n = (profileStayCounts.get(key) ?? 0) + 1;
    profileStayCounts.set(key, n);
    p.avgStayMs = Math.round(p.totalStayMs / n);
  }
  const day = ymdOf(new Date(rec.ts));
  const days = profileActiveDaySet.get(key) ?? new Set<string>();
  if (!days.has(day)) {
    days.add(day);
    // Math.max 保护：v1 旧格式快照无 days 明细，以快照 activeDays 为底，防新数据把历史天数覆盖归零
    p.activeDays = Math.max(p.activeDays, days.size);
    profileActiveDaySet.set(key, days);
  }
  if (rec.path) {
    const m = profilePathCounts.get(key) ?? new Map<string, number>();
    m.set(rec.path, (m.get(rec.path) ?? 0) + 1);
    profilePathCounts.set(key, m);
  }
  if (rec.ipRegion) {
    const m = profileRegionCounts.get(key) ?? new Map<string, number>();
    m.set(rec.ipRegion, (m.get(rec.ipRegion) ?? 0) + 1);
    profileRegionCounts.set(key, m);
  }
  if (rec.type === 'input') p.inputCount++;
  if (rec.type === 'calc') p.calcCount++;
  if (rec.type === 'map') p.mapCount++;
  const hour = new Date(rec.ts).getHours();
  const hours = profileActiveHours.get(key) ?? new Array(24).fill(0);
  hours[hour] = (hours[hour] ?? 0) + 1;
  profileActiveHours.set(key, hours);
  p.lastSeen = Math.max(p.lastSeen, rec.ts);
}

/**
 * 生成 Top-N 榜单并全量快照写盘（v2：附带派生计数桶，重启后可精确续算）；返回画像数。
 * 供每分钟定时与测试调用。
 */
export function flushProfiles(): number {
  for (const [key, p] of userProfiles) {
    const paths = profilePathCounts.get(key);
    p.topPaths = paths
      ? [...paths.entries()].sort((a, b) => b[1] - a[1]).slice(0, PROFILE_TOP_N).map(e => e[0])
      : [];
    const regions = profileRegionCounts.get(key);
    p.topRegions = regions
      ? [...regions.entries()].sort((a, b) => b[1] - a[1]).slice(0, PROFILE_TOP_N).map(e => e[0])
      : [];
    const stayCount = profileStayCounts.get(key);
    if (stayCount) p.avgStayMs = Math.round(p.totalStayMs / stayCount);
    p.stayCount = stayCount ?? 0;
    const hours = profileActiveHours.get(key);
    if (hours) p.activeHours = [...hours];
  }
  try {
    // fix5 P1-1：画像快照同走原子写 + .bak 轮换（崩溃不损坏快照）
    atomicWriteJson(profilesFilePath(), {
      version: 2,
      profiles: Object.fromEntries(userProfiles),
      counts: {
        pathCounts: Object.fromEntries([...profilePathCounts].map(([k, m]) => [k, Object.fromEntries(m)])),
        regionCounts: Object.fromEntries([...profileRegionCounts].map(([k, m]) => [k, Object.fromEntries(m)])),
        activeDays: Object.fromEntries([...profileActiveDaySet].map(([k, s]) => [k, [...s]])),
        stayCounts: Object.fromEntries(profileStayCounts),
        activeHours: Object.fromEntries([...profileActiveHours].map(([k, h]) => [k, [...h]])),
      },
    });
    return userProfiles.size;
  } catch (err) {
    console.warn('[activity] 画像快照写入失败:', err);
    return 0;
  }
}

/** 查询单用户画像（admin 端点用；无则 null） */
export function getUserProfile(userId: string): UserProfileSummary | null {
  ensureProfilesLoaded();
  return userProfiles.get(userId) ?? null;
}

/** 全量画像列表（按 lastSeen 倒序） */
export function listUserProfiles(): UserProfileSummary[] {
  ensureProfilesLoaded();
  return [...userProfiles.values()].sort((a, b) => b.lastSeen - a.lastSeen);
}

/**
 * 删除单用户画像与队列内待写记录（供 deleteUser 合规级联调用）。
 * 已落盘 jsonl 明细按行删除成本过高，明细属审计留痕按保留期自动轮转清理。
 */
export function deleteUserActivity(userId: string): void {
  userProfiles.delete(userId);
  profilePathCounts.delete(userId);
  profileRegionCounts.delete(userId);
  profileActiveDaySet.delete(userId);
  profileStayCounts.delete(userId);
  profileActiveHours.delete(userId);
  for (let i = activityQueue.length - 1; i >= 0; i--) {
    if (activityQueue[i].userId === userId) activityQueue.splice(i, 1);
  }
  void flushProfiles();
}

/**
 * 读取最近活动明细（admin 画像端点用）：仅当日文件；超大文件只读尾部 4MB 防止全量载入；
 * 按 userId 精确匹配，倒序返回最近 limit 条。明细属审计留痕，删除用户后已落盘行保留至轮转清理。
 */
export function readRecentActivity(userId: string, limit = 20): UserActivityRecord[] {
  const file = activityFilePath();
  try {
    if (!existsSync(file)) return [];
    const stat = statSync(file);
    let content: string;
    if (stat.size > RECENT_ACTIVITY_TAIL_BYTES) {
      const fd = openSync(file, 'r');
      try {
        const buf = Buffer.alloc(RECENT_ACTIVITY_TAIL_BYTES);
        const bytesRead = readSync(fd, buf, 0, RECENT_ACTIVITY_TAIL_BYTES, Math.max(0, stat.size - RECENT_ACTIVITY_TAIL_BYTES));
        content = buf.subarray(0, bytesRead).toString('utf8');
      } finally {
        closeSync(fd);
      }
    } else {
      content = readFileSync(file, 'utf8');
    }
    const rows: UserActivityRecord[] = [];
    for (const line of content.split('\n')) {
      if (!line.trim()) continue;
      try {
        const rec = JSON.parse(line) as UserActivityRecord;
        if (rec.userId === userId) rows.push(rec);
      } catch {
        /* 坏行跳过（尾部截断兜底） */
      }
    }
    return rows.slice(-limit).reverse();
  } catch (err) {
    console.warn('[activity] 最近活动明细读取失败:', err);
    return [];
  }
}

/** 测试注入：重定向活动日志目录 */
export function setActivityLogDirForTest(dir: string): void {
  overrideActivityDir = dir;
}

/** 停止定时器（测试隔离；生产进程退出由 unref 保证不悬挂） */
export function stopActivityTimers(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (profileTimer) {
    clearInterval(profileTimer);
    profileTimer = null;
  }
}

/** 测试清理：清空队列/画像/定时器与目录重定向（不删磁盘文件） */
export function clearActivityStateForTest(): void {
  stopActivityTimers();
  overrideActivityDir = null;
  activityQueue.length = 0;
  userProfiles.clear();
  profilePathCounts.clear();
  profileRegionCounts.clear();
  profileActiveDaySet.clear();
  profileStayCounts.clear();
  profileActiveHours.clear();
  dailyCapWarnedDate = '';
  profilesLoaded = false;
}

function ensureActivityTimers(): void {
  if (flushTimer == null) {
    flushTimer = setInterval(() => {
      try {
        void flushActivityQueue();
        cleanupOldActivityLogs();
      } catch {
        /* 定时器异常不冒泡 */
      }
    }, FLUSH_INTERVAL_MS);
    flushTimer.unref?.();
  }
  if (profileTimer == null) {
    profileTimer = setInterval(() => {
      try {
        void flushProfiles();
      } catch {
        /* 同上 */
      }
    }, PROFILE_FLUSH_INTERVAL_MS);
    profileTimer.unref?.();
  }
}

// ═══════════════════════════════════════
// P3 收款单
// ═══════════════════════════════════════

/** 同一设备待确认（pending）订单上限：人工收款确认模式下防刷单无界堆积（超限返回 null，调用方转 429） */
export const MAX_PENDING_PAY_ORDERS = 5;

/**
 * 创建待确认收款单（个人收款码模式；单号 P-<ts>-<rand4> 防同毫秒碰撞）。
 * 同一 deviceId 的 pending 单数已达 MAX_PENDING_PAY_ORDERS 时返回 null（拒绝创建）。
 */
export function createPayOrder(
  data: LicenseStoreData,
  deviceId: string,
  input: { module: string; note: string; amount?: number; userId?: string },
): PaymentOrder | null {
  // 防刷单：pending 单数上限（confirmed/rejected 历史单不占额度）
  const pendingCount = Object.values(data.payOrders ?? {}).filter(
    o => o.deviceId === deviceId && o.status === 'pending',
  ).length;
  if (pendingCount >= MAX_PENDING_PAY_ORDERS) return null;
  const order: PaymentOrder = {
    id: `P-${Date.now()}-${randomBytes(2).toString('hex')}`,
    deviceId,
    userId: input.userId,
    module: input.module,
    amount: input.amount,
    payChannel: 'personal',
    status: 'pending',
    submittedAt: Date.now(),
    note: input.note,
  };
  data.payOrders = data.payOrders ?? {};
  data.payOrders[order.id] = order;
  return order;
}

/** 订单列表：按 submittedAt 倒序（新单在前）；status 缺省返回全部 */
export function listPayOrders(data: LicenseStoreData, status?: PaymentOrder['status']): PaymentOrder[] {
  const all = Object.values(data.payOrders ?? {});
  return (status ? all.filter(o => o.status === status) : all)
    .sort((x, y) => y.submittedAt - x.submittedAt);
}

/** 精确读取单笔订单；不存在返回 undefined */
export function getPayOrder(data: LicenseStoreData, id: string): PaymentOrder | undefined {
  return data.payOrders?.[id];
}

/** 状态推进：pending → confirmed/rejected；patch 仅写目标字段（grantedCode/adminNote），confirmed 落 confirmedAt */
export function setPayOrderStatus(
  data: LicenseStoreData,
  id: string,
  status: 'confirmed' | 'rejected',
  patch: { grantedCode?: string; adminNote?: string } = {},
): PaymentOrder | undefined {
  const order = data.payOrders?.[id];
  if (!order) return undefined;
  order.status = status;
  if (patch.grantedCode !== undefined) order.grantedCode = patch.grantedCode;
  if (patch.adminNote !== undefined) order.adminNote = patch.adminNote;
  if (status === 'confirmed') order.confirmedAt = Date.now();
  return order;
}
