/**
 * R9/R10 后台管理路由 — 用户管理 / 用户授权 / 前台模块管理 / API 管理 / 操作审计
 *
 * 逻辑复用 scripts/license_admin.ts 已验证的四命令（lookup/redemptions/grant/reset-password），
 * 但以纯函数形式导出（返回结果对象而非 process.exit），便于路由复用与单测。
 * R10 扩展：用户搜索/详情/禁用启用、撤销授权、设备列表、兑换码批量生成、
 * 模块启停目录、API 端点清单（限流/配置/引擎健康）、操作审计日志、统计概览。
 * R11 扩展：管理员账号密码登录（ADMIN_USERNAME/ADMIN_PASSWORD），
 *   签发 2 小时短期会话令牌（JWT role=admin），替代人工粘贴长令牌。
 *
 * 鉴权（Bearer 二选一通过）：
 *   1. 直配令牌：ADMIN_TOKEN 环境变量（生产推荐随机长值）；
 *   2. 会话令牌：POST /api/admin/login 账号密码签发（2h 有效）。
 *   两种均未配置时整条路由 404（默认关闭，且 login 端点同样 404 不暴露存在）。
 * 防探测/防爆破：
 *   - 统一错误文案「账号或密码错误」（不区分用户不存在/密码错误，防枚举）；
 *   - 登录失败限速（每用户名 5 次失败锁 15 分钟，与用户登录同款限流器）；
 *   - 常量时间比较（timingSafeEqual）防计时侧信道；
 *   - 登录端点未配置时 404，不向探测者暴露管理入口存在性。
 */

import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { internalError } from '../api_error.ts';
import { Router, type Request, type Response, type NextFunction } from 'express';
import {
  loadStore, saveStore, findUserByIdentifier, getActiveUserGrants,
  isUserDisabled, appendAudit, createUser, deleteUser, batchGrant,
  getUserProfile, listUserProfiles, readRecentActivity, deleteUserActivity,
  mergeGrants, getPayOrder, setPayOrderStatus,
  type LicenseStoreData, type AuditLogRow,
} from '../data_store.ts';
import { aggregateRedemptionUsage, detectRepeatedUsage, detectUnauthorizedAccess, type AccessEvent } from '../license_usage_audit.ts';
import { queryChatLogs } from '../chat_log_store.ts';
import { queryActivityLogs, summarizeActivity } from '../activity_log_store.ts';
import { geoCacheStats } from '../geo_cache_store.ts';
import {
  getStorageOverview, listEntries, getEntryDetail,
  deleteEntry, clearSection, sweepSection,
} from '../cache_admin.ts';
import {
  isLicenseModule, LICENSE_MODULES, MODULE_FAMILY, MODULE_LABELS, MODULE_MOUNTS,
  batchGenerateRedeemCodes, batchGenerateQuotaCodes, expandModules,
  isGrantActive,
  type LicenseGrant, type LicenseModuleId,
} from '../license_core.ts';
import { normalizeIdentifier, hashPassword, isPasswordAcceptable, createLoginRateLimiter, getSharedLoginLimiter } from '../password_core.ts';
import { jwtSecret } from '../middleware/authGuard.ts';
import { loadConfig, saveConfig, configPublicView, sanitizeConfigPatch, adminCredentialConfigured, paymentConfig, type AppConfig } from '../config_store.ts';
import { sendVerifyCode, consumeVerifyCode } from '../verify_codes.ts';
import { collectConfigIssues } from '../config_check.ts';
// B4011：静态 import（`require` 在 ESM/vitest 下不可用，会让这条告警静默消失）
import { healthConfigWarnings } from '../health_extra.ts';
import { RATE_LIMIT_DESC } from '../middleware/rateLimit.ts';
import { healthCheckAll } from '../../src/engine/cross_system/engine_registry.ts';
import { listServerFallbacks, clearServerFallbacks } from '../../src/engine/audit/fallback_log.ts';
import { hasShutdownController, requestShutdown } from '../shutdown_ctl.ts';

export const adminRouter = Router();

// ─── 纯逻辑层（可单测） ───

export interface AdminUserView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源（从哪里知道我们；旧用户无此字段） */
  source?: string;
  /** T2 注册/最近登录 IP（服务端解析，旧用户无此字段） */
  ip?: string;
  /** T2 IP 归属（服务端解析，内网/失败缺省） */
  ipRegion?: string;
  /** T2 最近登录时间（epoch ms；未登录过缺省） */
  lastLoginAt?: number;
  createdAt: number;
  /** R10：账号状态（缺省视为 active） */
  status: 'active' | 'disabled';
  activeGrants: LicenseGrant[];
}

/** 用户列表 + 各自当前有效授权（q 按名字/手机/邮箱/ID 子串过滤，不传 q 返回全部） */
export function listUsers(store: LicenseStoreData, q?: string): AdminUserView[] {
  const needle = q?.trim().toLowerCase();
  return Object.values(store.users)
    .filter(u => {
      if (!needle) return true;
      return (
        u.name.toLowerCase().includes(needle) ||
        (u.phone ?? '').includes(needle) ||
        (u.email ?? '').toLowerCase().includes(needle) ||
        u.userId.toLowerCase().includes(needle)
      );
    })
    .map(u => ({
      userId: u.userId,
      name: u.name,
      phone: u.phone,
      email: u.email,
      source: u.source,
      ip: u.ip,
      ipRegion: u.ipRegion,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      status: u.status ?? 'active',
      activeGrants: getActiveUserGrants(store, u.userId),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** 用户详情：基本信息 + 全量授权（含已过期）+ 关联核销记录；不存在返回 null */
export function getUserDetail(store: LicenseStoreData, userId: string) {
  const user = store.users[userId];
  if (!user) return null;
  return {
    userId: user.userId,
    name: user.name,
    phone: user.phone,
    email: user.email,
    source: user.source,
    ip: user.ip,
    ipRegion: user.ipRegion,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    status: user.status ?? 'active',
    grants: store.userGrants[userId] ?? [],
    redemptions: Object.values(store.redemptions)
      .filter(r => r.userId === userId)
      .map(r => ({ ...r, modules: r.modules ?? [r.module] }))
      .sort((a, b) => b.redeemedAt - a.redeemedAt),
  };
}

/** 兑换台账（可按 deviceId/账号标识过滤） */
export function listRedemptions(store: LicenseStoreData, filter?: string) {
  let rows = Object.values(store.redemptions);
  if (filter) {
    const norm = normalizeIdentifier(filter);
    const user = norm ? findUserByIdentifier(store, norm.value) : null;
    rows = rows.filter(r => (user ? r.userId === user.userId : r.deviceId === filter));
  }
  // P1-C6：从 store.users 映射 userName（参照 aggregateRedemptionUsage 模式），
  // CodesTab 兑换台账可显示用户名称而非原始 userId 串
  return rows
    .map(r => {
      const u = r.userId ? store.users?.[r.userId] : undefined;
      return { ...r, modules: r.modules ?? [r.module], userName: u?.name ?? undefined };
    })
    .sort((a, b) => b.redeemedAt - a.redeemedAt);
}

export interface AdminResult {
  ok: boolean;
  status: number;
  error?: string;
  data?: unknown;
}

/** 校验模块入参（全为合法模块标识，支持组合数组），展开去重后返回；非法返回 null */
function normalizeModuleArgs(modules: unknown): LicenseModuleId[] | null {
  if (!Array.isArray(modules) || modules.length === 0) return null;
  if (!modules.every((m): m is string => typeof m === 'string')) return null;
  const all = modules as string[];
  if (!all.every(m => isLicenseModule(m))) return null;
  return expandModules(all);
}

/** 补发授权（账号优先，未注册 deviceId 建行；modules 数组逐模块顺延合并） */
export function grantToTarget(store: LicenseStoreData, raw: string, modules: readonly string[], days: number): AdminResult {
  if (!raw) return { ok: false, status: 400, error: '缺少目标标识' };
  const expanded = normalizeModuleArgs(modules);
  if (!expanded || !Number.isInteger(days) || days <= 0 || days > 3650) {
    return { ok: false, status: 400, error: `模块或天数非法（模块: ${LICENSE_MODULES.join(' | ')}，天数 1-3650）` };
  }
  const [result] = batchGrant(store, [raw], expanded, days);
  return { ok: true, status: 200, data: { target: result.userId ?? result.deviceId, modules: expanded, days, grants: result.grants } };
}

/** 批量补发授权：targets × modules 矩阵一次授权（原子落盘由路由层单次 saveStore 保证） */
export function grantBatchToTargets(store: LicenseStoreData, targets: readonly string[], modules: readonly string[], days: number): AdminResult {
  if (!Array.isArray(targets) || targets.length === 0 || targets.some(t => typeof t !== 'string' || !t.trim())) {
    return { ok: false, status: 400, error: '目标标识列表非法（至少一个非空字符串）' };
  }
  const expanded = normalizeModuleArgs(modules);
  if (!expanded || !Number.isInteger(days) || days <= 0 || days > 3650) {
    return { ok: false, status: 400, error: `模块或天数非法（模块: ${LICENSE_MODULES.join(' | ')}，天数 1-3650）` };
  }
  const results = batchGrant(store, [...targets], expanded, days);
  return { ok: true, status: 200, data: { targets: results, modules: expanded, days } };
}

/** 文案管理：读取 content 全量 map（config.json content 区，非敏感公开文案） */
export function getContentMap(cfg: AppConfig = loadConfig()): Record<string, string> {
  return { ...(cfg.content ?? {}) };
}

/** 文案管理：按 key 写入（value 空串 = 删除该 key）；key 白名单 ^[A-Za-z0-9_-]{1,64}$（B423 放宽以兼容 ui_texts/moduleLabels 驼峰下划线 key） */
export function putContent(cfg: AppConfig, key: string, value: string): AdminResult {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(key)) {
    return { ok: false, status: 400, error: '文案 key 仅限字母/数字/连字符/下划线（≤64 字符）' };
  }
  if (typeof value !== 'string' || value.length > 50000) {
    return { ok: false, status: 400, error: '文案内容必须为字符串（≤50000 字符）' };
  }
  const content = { ...(cfg.content ?? {}) };
  if (value.trim() === '') delete content[key];
  else content[key] = value;
  return { ok: true, status: 200, data: { key, content } };
}

/** 撤销授权（与 grantToTarget 对称的 target 解析；目标或模块授权不存在 → 404） */
export function revokeGrant(store: LicenseStoreData, raw: string, moduleArg: string): AdminResult {
  if (!raw) return { ok: false, status: 400, error: '缺少目标标识' };
  if (!isLicenseModule(moduleArg)) {
    return { ok: false, status: 400, error: `模块非法（模块: ${LICENSE_MODULES.join(' | ')}）` };
  }
  const norm = normalizeIdentifier(raw);
  const user = norm ? findUserByIdentifier(store, norm.value) : null;
  let deviceId: string | null = null;
  if (!user) {
    if (!(raw in store.devices)) return { ok: false, status: 404, error: '未找到账号或设备' };
    deviceId = raw;
  }
  const table = user ? store.userGrants : store.grants;
  const key = user ? user.userId : deviceId!;
  const grants = table[key] ?? [];
  const idx = grants.findIndex(g => g.module === moduleArg);
  if (idx < 0) return { ok: false, status: 404, error: `目标未持有「${moduleArg}」授权` };
  const [removed] = grants.splice(idx, 1);
  table[key] = grants;
  return { ok: true, status: 200, data: { target: user ? user.userId : deviceId, module: moduleArg, removed: { ...removed } } };
}

/** 设置账号状态（active | disabled）；不存在 → 404 */
export function setAccountStatus(store: LicenseStoreData, userId: string, status: string): AdminResult {
  if (status !== 'active' && status !== 'disabled') {
    return { ok: false, status: 400, error: '状态必须是 active 或 disabled' };
  }
  const user = store.users[userId];
  if (!user) return { ok: false, status: 404, error: '账号不存在' };
  user.status = status;
  return { ok: true, status: 200, data: { userId, name: user.name, status } };
}

/** 后台创建用户入参（名字/密码必填，手机/邮箱至少其一） */
export interface CreateUserInput {
  name: string;
  phone?: string;
  email?: string;
  password: string;
}

/**
 * 后台创建用户账号（复用注册同款校验：名字 ≤32、密码 8-128、标识经 normalizeIdentifier 归一化）；
 * 手机/邮箱至少填一个；标识与现有账号冲突 → 409。
 */
export function createUserAccount(store: LicenseStoreData, input: CreateUserInput): AdminResult {
  const name = input.name?.trim() ?? '';
  if (!name || name.length > 32) return { ok: false, status: 400, error: '名字必填（32 字以内）' };
  if (!isPasswordAcceptable(input.password)) return { ok: false, status: 400, error: '密码需 8-128 位' };
  const phoneNorm = input.phone ? normalizeIdentifier(input.phone) : null;
  const emailNorm = input.email ? normalizeIdentifier(input.email) : null;
  const phone = phoneNorm?.kind === 'phone' ? phoneNorm.value : undefined;
  const email = emailNorm?.kind === 'email' ? emailNorm.value : undefined;
  if (input.phone && !phone) return { ok: false, status: 400, error: '手机号格式不正确' };
  if (input.email && !email) return { ok: false, status: 400, error: '邮箱格式不正确' };
  if (!phone && !email) return { ok: false, status: 400, error: '手机号或邮箱至少填一个' };
  for (const id of [phone, email]) {
    if (id && findUserByIdentifier(store, id)) {
      return { ok: false, status: 409, error: '该手机号/邮箱已注册' };
    }
  }
  const user = createUser(store, { name, phone, email, passwordHash: hashPassword(input.password) });
  return { ok: true, status: 200, data: { userId: user.userId, name: user.name, phone: user.phone, email: user.email } };
}

/**
 * 删除用户账号（行 + 账号授权随删；核销台账保留防 nonce 复用，仅解除归属）。
 * 返回删除信息（含被清授权数/关联核销数，便于审计与 UI 提示）；不存在 → 404。
 */
export function deleteUserAccount(store: LicenseStoreData, userId: string): AdminResult {
  const user = store.users[userId];
  if (!user) return { ok: false, status: 404, error: '账号不存在' };
  const removedGrants = store.userGrants[userId]?.length ?? 0;
  const relatedRedemptions = Object.values(store.redemptions).filter(r => r.userId === userId).length;
  deleteUser(store, userId);
  deleteUserActivity(userId); // R15 合规：画像与待写队列随删（已落盘 jsonl 明细按保留期轮转）
  return { ok: true, status: 200, data: { userId, name: user.name, removedGrants, relatedRedemptions } };
}

/** 人工核身后重置密码 */
export function resetUserPassword(store: LicenseStoreData, raw: string, newPassword: string): AdminResult {
  const norm = normalizeIdentifier(raw);
  if (!norm) return { ok: false, status: 400, error: '标识必须是手机号或邮箱' };
  const user = findUserByIdentifier(store, norm.value);
  if (!user) return { ok: false, status: 404, error: `未找到标识为 ${norm.value} 的账号` };
  if (!isPasswordAcceptable(newPassword)) return { ok: false, status: 400, error: '新密码需 8-128 位' };
  user.passwordHash = hashPassword(newPassword);
  return { ok: true, status: 200, data: { userId: user.userId, name: user.name } };
}

/** 设备列表（q 按 deviceId 子串过滤）+ 各自全部授权（含已过期） */
export function listDevices(store: LicenseStoreData, q?: string) {
  const needle = q?.trim().toLowerCase();
  return Object.values(store.devices)
    .filter(d => !needle || d.deviceId.toLowerCase().includes(needle))
    .map(d => ({
      deviceId: d.deviceId,
      createdAt: d.createdAt,
      grants: store.grants[d.deviceId] ?? [],
    }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

/** 批量生成兑换码（复用 license_core，上限 1000 与 CLI 一致；兑换码不入库，核销时才入库；组合码一码多模块）
 *  D2 双轨：quota 已传（非 undefined）→ 次数码（days 忽略）；否则时间码——days 缺省默认 30D，显式非法（≤0/非整数/>3650）→ 400 */
export function generateCodes(modules: readonly string[], days: number, count: number, quota?: number): AdminResult {
  const expanded = normalizeModuleArgs(modules);
  if (!expanded) {
    return { ok: false, status: 400, error: `模块非法（模块: ${LICENSE_MODULES.join(' | ')}）` };
  }
  if (!Number.isInteger(count) || count <= 0 || count > 1000) {
    return { ok: false, status: 400, error: '数量需为 1-1000 的整数' };
  }
  // D2 次数码分支：quota 已传即视为次数码请求（days 一并忽略）
  if (quota !== undefined) {
    if (!Number.isInteger(quota) || quota <= 0 || quota > 100000) {
      return { ok: false, status: 400, error: '次数需为 1-100000 的整数' };
    }
    const codes = batchGenerateQuotaCodes(expanded, quota, count, jwtSecret());
    return { ok: true, status: 200, data: { modules: expanded, quota, count: codes.length, codes } };
  }
  // 时间码分支：缺省（NaN，即 body 未传 days）默认 30D；显式非法 → 400
  if (Number.isNaN(days)) days = 30;
  if (!Number.isInteger(days) || days <= 0 || days > 3650) {
    return { ok: false, status: 400, error: '天数需为 1-3650 的整数' };
  }
  const codes = batchGenerateRedeemCodes(expanded, days, count, jwtSecret());
  return { ok: true, status: 200, data: { modules: expanded, days, count: codes.length, codes } };
}

/**
 * 前台功能模块（补充目录）：SideNav 中不属于授权体系的独立功能面板。
 * 与 LICENSE_MODULES 不同：仅支持 显示/隐藏（无上线/下线——无服务端拦截语义）。
 */
export const FRONTEND_PANELS: Array<{ id: string; label: string; group: string }> = [
  { id: 'qimen', label: '奇门遁甲', group: '术数' },
  { id: 'liuyao', label: '六爻', group: '术数' },
  { id: 'synastry', label: '合盘配对', group: '命理' },
  { id: 'nameAnalysis', label: '姓名学', group: '命理' },
  { id: 'dailyfortune', label: '每日运势', group: '命理' },
  { id: 'cesarean', label: '剖腹产择日', group: '择日' },
  { id: 'graveRelocation', label: '迁坟计算', group: '风水' },
  { id: 'caselibrary', label: '命例库', group: '工具' },
  { id: 'aiChat', label: 'AI对话', group: '工具' },
  { id: 'lifekline', label: '批命K线', group: '工具' },
  { id: 'lifecycle', label: '百年批算', group: '工具' },
  { id: 'comparison', label: '案例对比', group: '工具' },
];

/** 模块目录：9 模块 × 中文名 × 家族展开 × 挂载路径 × 启停开关 */
export function listModuleCatalog(store: LicenseStoreData) {
  const flags = store.moduleFlags ?? {};
  return LICENSE_MODULES.map(id => ({
    id,
    label: MODULE_LABELS[id] ?? id,
    family: MODULE_FAMILY[id] ?? [],
    mounts: MODULE_MOUNTS[id] ?? [],
    enabled: flags[id]?.enabled ?? true,
    hidden: (flags[id] as { hidden?: boolean } | undefined)?.hidden ?? false,
    updatedAt: flags[id]?.updatedAt,
  }));
}

/** 前台功能模块目录（仅显示/隐藏） */
export function listFrontendPanels(store: LicenseStoreData) {
  const flags = store.moduleFlags ?? {};
  return FRONTEND_PANELS.map(p => ({
    ...p,
    hidden: (flags[p.id] as { hidden?: boolean } | undefined)?.hidden ?? false,
  }));
}

/** 模块/前台面板 显示/隐藏（独立于上线/下线：隐藏仅控制侧边栏可见性，功能不受影响） */
export function setModuleVisibility(store: LicenseStoreData, moduleArg: string, hidden: boolean): AdminResult {
  const isPanel = FRONTEND_PANELS.some(p => p.id === moduleArg);
  if (!isLicenseModule(moduleArg) && !isPanel) {
    return { ok: false, status: 400, error: `模块非法（授权模块或前台面板 id）` };
  }
  const flags = store.moduleFlags ?? (store.moduleFlags = {});
  const prev = (flags[moduleArg] ?? {}) as { enabled?: boolean };
  flags[moduleArg] = { enabled: prev.enabled ?? true, hidden, updatedAt: Date.now() } as never;
  return { ok: true, status: 200, data: { module: moduleArg, hidden } };
}

/** 模块启停（未记录 = 启用；写 moduleFlags） */
export function toggleModule(store: LicenseStoreData, moduleArg: string, enabled: boolean): AdminResult {
  if (!isLicenseModule(moduleArg)) {
    return { ok: false, status: 400, error: `模块非法（模块: ${LICENSE_MODULES.join(' | ')}）` };
  }
  const flags = store.moduleFlags ?? (store.moduleFlags = {});
  flags[moduleArg] = { enabled, updatedAt: Date.now() };
  return { ok: true, status: 200, data: { module: moduleArg, enabled } };
}

/** 审计日志（按时间倒序，limit 默认 100 上限 1000） */
export function listAuditLogs(store: LicenseStoreData, limit = 100): AuditLogRow[] {
  const logs = Object.values(store.auditLogs ?? {});
  logs.sort((a, b) => b.at - a.at);
  return logs.slice(0, limit);
}

// ─── R15 用户画像与安全日志（需求5：画像仅 admin 可见，数据源为 data_store 活动日志聚合） ───

/** 安全相关管理操作 action 白名单（appendAudit 记录中涉安全/权限变更的操作） */
const SAFETY_ACTIONS = new Set([
  'admin-login', 'create-user', 'delete-user', 'set-status',
  'reset-password', 'unlock-login', 'update-config', 'update-content',
]);

/** 安全日志视图：从审计记录中过滤安全相关 action（按时间倒序） */
export function listSafetyLogs(store: LicenseStoreData, limit = 100): AuditLogRow[] {
  return listAuditLogs(store, limit).filter(l => SAFETY_ACTIONS.has(l.action));
}

/** 用户画像详情：基本信息 + 聚合画像（无活动则 null）+ 最近活动明细（倒序 20 条）；账号不存在 → null */
export function getUserProfileView(store: LicenseStoreData, userId: string) {
  const user = store.users[userId];
  if (!user) return null;
  return {
    userId: user.userId,
    name: user.name,
    phone: user.phone,
    email: user.email,
    createdAt: user.createdAt,
    status: user.status ?? 'active',
    profile: getUserProfile(userId),
    recentActivity: readRecentActivity(userId, 20),
  };
}

/** 全量画像列表 + 汇总统计（含地域/IP 归属 Top10；仅画像存在的用户，按 lastSeen 倒序） */
export function listAnalyticsUsers() {
  const profiles = listUserProfiles();
  const regionCounts = new Map<string, number>();
  for (const p of profiles) {
    for (const r of p.topRegions ?? []) regionCounts.set(r, (regionCounts.get(r) ?? 0) + 1);
  }
  const topRegions = [...regionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([region, count]) => ({ region, count }));
  return {
    profiles,
    summary: {
      users: profiles.length,
      totalRequests: profiles.reduce((s, p) => s + p.totalRequests, 0),
      totalStayMs: profiles.reduce((s, p) => s + p.totalStayMs, 0),
      avgStayMs: profiles.length > 0 ? Math.round(profiles.reduce((s, p) => s + p.totalStayMs, 0) / profiles.length) : 0,
      totalInput: profiles.reduce((s, p) => s + p.inputCount, 0),
      totalCalc: profiles.reduce((s, p) => s + p.calcCount, 0),
      totalMap: profiles.reduce((s, p) => s + p.mapCount, 0),
      topRegions,
    },
  };
}

/** 统计概览：用户/设备/兑换/有效授权/禁用用户/禁用模块/待确认收款单（有效授权双轨计数：时间轨看到期、次数轨看剩余次数） */
export function getStats(store: LicenseStoreData) {
  const now = Date.now();
  let activeGrants = 0;
  for (const list of Object.values(store.grants)) activeGrants += list.filter(g => isGrantActive(g, now)).length;
  for (const list of Object.values(store.userGrants)) activeGrants += list.filter(g => isGrantActive(g, now)).length;
  const users = Object.values(store.users);
  const payOrders = Object.values(store.payOrders ?? {});
  return {
    users: users.length,
    disabledUsers: users.filter(u => isUserDisabled(u)).length,
    devices: Object.keys(store.devices).length,
    redemptions: Object.keys(store.redemptions).length,
    activeGrants,
    pendingPayOrders: payOrders.filter(o => o.status === 'pending').length,
    disabledModules: Object.values(store.moduleFlags ?? {}).filter(f => !f.enabled).length,
  };
}

export interface ApiEndpointInfo {
  method: string;
  path: string;
  /** 模块守卫（- 表示无鉴权依赖；家族/任意见描述） */
  guard: string;
  /** 限流组（- 表示未挂通用限流） */
  rateLimit: string;
  description: string;
}

/**
 * R10 API 管理：服务端端点清单（手工维护，与 server.ts / 各 router 挂载对齐；
 * 仅用于管理页只读展示，不参与路由分发）
 */
export const API_CATALOG: ApiEndpointInfo[] = [
  // 认证与许可
  { method: 'GET', path: '/api/auth/status', guard: '-', rateLimit: '-', description: '鉴权开关与模块目录探测（前端启动用）' },
  { method: 'POST', path: '/api/auth/session', guard: '-', rateLimit: '-', description: '设备换发会话令牌' },
  { method: 'POST', path: '/api/auth/redeem', guard: '-', rateLimit: '-', description: '兑换码核销绑定设备/账号' },
  { method: 'POST', path: '/api/auth/register', guard: '-', rateLimit: '-', description: '注册（名字/手机/邮箱/密码）' },
  { method: 'POST', path: '/api/auth/login', guard: '-', rateLimit: '-', description: '登录（含登录失败限速）' },
  { method: 'POST', path: '/api/auth/claim-device', guard: '-', rateLimit: '-', description: '设备授权迁移入账号' },
  { method: 'GET', path: '/api/license/passages/generated', guard: 'fs_yang/fs_yin/fs_tools', rateLimit: 'analyze', description: '条文分片鉴权下发（前端懒加载注入）' },
  { method: 'POST', path: '/api/license/pay/wechat', guard: '-', rateLimit: 'analyze', description: '微信官方支付预留（501 未开通）' },
  { method: 'POST', path: '/api/license/pay/alipay', guard: '-', rateLimit: 'analyze', description: '支付宝官方支付预留（501 未开通）' },
  // 后台管理
  { method: 'POST', path: '/api/admin/login', guard: '-', rateLimit: '登录限速', description: '管理员账号密码登录（签发 2h 会话令牌；未配置时 404）' },
  { method: 'GET', path: '/api/admin/users', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '用户列表（?q= 搜索）' },
  { method: 'POST', path: '/api/admin/users', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '后台创建用户账号（名字/密码必填，手机邮箱至少其一）' },
  { method: 'GET', path: '/api/admin/users/:userId', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '用户详情（全量授权+核销记录）' },
  { method: 'DELETE', path: '/api/admin/users/:userId', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '删除用户账号（授权随删；核销台账保留防兑换码复用）' },
  { method: 'POST', path: '/api/admin/users/:userId/status', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '启用/禁用账号' },
  { method: 'GET', path: '/api/admin/redemptions', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '兑换台账（?q= 过滤）' },
  { method: 'POST', path: '/api/admin/grant', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '补发授权（modules 数组或单 module；多模块逐模块顺延合并）' },
  { method: 'POST', path: '/api/admin/grant-batch', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '批量补发授权（targets × modules 矩阵，原子单次落盘）' },
  { method: 'POST', path: '/api/admin/revoke', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '撤销授权' },
  { method: 'POST', path: '/api/admin/reset-password', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '人工核身后重置密码' },
  { method: 'POST', path: '/api/admin/unlock-login', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '手工解锁用户登录锁定（B2598：清除 5 次失败触发的 15 分钟锁定态与失败计数）' },
  { method: 'GET', path: '/api/admin/devices', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '设备列表（?q= 搜索）' },
  { method: 'POST', path: '/api/admin/generate-codes', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '批量生成兑换码（modules 数组或单 module；组合码一码多模块，≤1000；days 或 quota 二选一，都空默认 30D）' },
  { method: 'GET', path: '/api/admin/modules', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '前台模块目录与启停状态' },
  { method: 'POST', path: '/api/admin/modules/toggle', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '模块上线/下线（enforce 开启时后端拦截）' },
  { method: 'POST', path: '/api/admin/modules/visibility', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '前台模块显示/隐藏（仅控制侧边栏可见性，不影响功能与授权）' },
  { method: 'GET', path: '/api/admin/panels', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '前台功能模块目录（非授权面板：奇门/六爻/合婚/剖腹产等，仅显示/隐藏）' },
  { method: 'GET', path: '/api/admin/api-catalog', guard: 'ADMIN_TOKEN', rateLimit: '-', description: 'API 端点清单/限流/配置/引擎健康' },
  { method: 'GET', path: '/api/admin/audit-logs', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '管理操作审计日志' },
  { method: 'GET', path: '/api/admin/logs/activity', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '运行时活动日志查询（?since/limit/type/status/path）' },
  { method: 'GET', path: '/api/admin/logs/summary', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '运行时日志聚合摘要（?windowMs 窗口）' },
  { method: 'GET', path: '/api/admin/chat-logs', guard: 'ADMIN_TOKEN', rateLimit: '-', description: 'AI 对话日志查询（?q= 关键字 / from / to 时间范围 / limit）' },
  { method: 'GET', path: '/api/admin/geo-cache-stats', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '地理网格缓存统计（命中率 / 出站 / 单元数 / 磁盘字节 / 分类明细）' },
  { method: 'GET', path: '/api/admin/cache/overview', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '缓存与存储概览（磁盘/内存/数据文件/计数器四区 + 业务分类归纳 categories：引擎推算/基础命盘/审计快照/风水/地图数据）' },
  { method: 'GET', path: '/api/admin/cache/entries', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '缓存条目枚举（?section= 分区 & limit= 默认 100 上限 1000）' },
  { method: 'GET', path: '/api/admin/cache/entry', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '缓存条目详情（?section= & key=；内存返回摘要、数据文件返回内容只读）' },
  { method: 'POST', path: '/api/admin/cache/delete', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '删除缓存条目（数据文件区/计数器只读返回 403）' },
  { method: 'POST', path: '/api/admin/cache/clear', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清空缓存分区（数据文件区/计数器只读返回 403）' },
  { method: 'POST', path: '/api/admin/cache/sweep', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清理缓存分区过期条目（仅磁盘区）' },
  { method: 'GET', path: '/api/admin/audit', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '审计/安全日志视图（?type=safety 仅过滤安全操作）' },
  { method: 'GET', path: '/api/admin/analytics/users', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '全量用户画像列表与汇总（含地域/IP 归属统计）' },
  { method: 'GET', path: '/api/admin/users/:userId/profile', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '用户画像详情（停留/频次/活跃时段/地域/录入计算量/最近活动）' },
  { method: 'GET', path: '/api/admin/stats', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '统计概览' },
  { method: 'GET', path: '/api/admin/pay-orders', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '收款订单列表（?status=pending|confirmed|rejected|all；join 用户信息）' },
  { method: 'POST', path: '/api/admin/pay-orders/:id/confirm', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '确认收款订单（按 confirmMode 直接授权落轨或生成兑换码；grantDays/grantQuota 二选一）' },
  { method: 'POST', path: '/api/admin/pay-orders/:id/reject', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '拒绝收款订单（填备注）' },
  { method: 'GET', path: '/api/admin/content', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '文案管理读取（config.json content 区全部 key）' },
  { method: 'PUT', path: '/api/admin/content', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '文案管理写入（按 key 覆盖；空串 = 删除该 key）' },
  // 客户资料与数据代理
  /**
   * B5119 —— 这一行原写 `guard: '-'`，**与事实不符**：`customer_profile.ts` 里有
   * `customerProfileRouter.use('/api/customer-profile', profileGuard)`
   * ⇒ 未配置 `profile.queryToken` 时整条 **404**，令牌不符 **401**。
   * 后台「端点清单」是给运维看曝露面的，标成「无鉴权」会直接误导。
   */
  { method: 'GET', path: '/api/customer-profile', guard: 'PROFILE_QUERY_TOKEN', rateLimit: '-', description: '手机号客户资料查询（本地 TXT 静态资料；router 级 profileGuard）' },
  { method: 'GET', path: '/api/knowledge/identify', guard: 'PROFILE_QUERY_TOKEN', rateLimit: '-', description: '知识库关键字识别（命主/其他人员身份判断）' },
  { method: 'GET', path: '/api/dem/copernicus', guard: '-', rateLimit: '-', description: 'Copernicus GLO-30 高程代理' },
  { method: 'POST', path: '/api/geo/overpass-proxy', guard: '-', rateLimit: 'geo', description: 'Overpass 镜像轮询代理' },
  { method: 'POST', path: '/api/geo/amap-proxy', guard: '-', rateLimit: 'geo', description: '高德周边检索代理' },
  // 命理推算
  { method: 'POST', path: '/api/calculate', guard: 'mingli 任一', rateLimit: 'analyze', description: '高精度命盘推算（完整报告，10 分钟缓存）' },
  { method: 'POST', path: '/api/debug-chart', guard: 'mingli 任一', rateLimit: 'analyze', description: '计算中间态 JSON（时区修正/起点校验）' },
  { method: 'POST', path: '/api/couple-analysis', guard: '-', rateLimit: '-', description: '双人合盘' },
  { method: 'POST', path: '/api/interpret', guard: '-', rateLimit: '-', description: '命理解读（AI）' },
  { method: 'POST', path: '/api/verify', guard: '-', rateLimit: '-', description: '命理验证（AI）' },
  { method: 'POST', path: '/api/rectify-time', guard: '-', rateLimit: '-', description: '生时校正（AI）' },
  { method: 'POST', path: '/api/diagnose', guard: '-', rateLimit: '-', description: '命盘诊断（AI）' },
  { method: 'POST', path: '/api/chat', guard: '-', rateLimit: '-', description: '对话解读（AI）' },
  { method: 'POST', path: '/api/analyze/bazi', guard: 'bazi', rateLimit: 'analyze', description: '子平八字分析' },
  { method: 'POST', path: '/api/analyze/ziwei', guard: 'ziwei', rateLimit: 'analyze', description: '紫微斗数分析' },
  { method: 'POST', path: '/api/analyze/tieban', guard: 'shenshu', rateLimit: 'analyze', description: '铁板神数分析' },
  { method: 'POST', path: '/api/analyze/shaozi', guard: 'shenshu', rateLimit: 'analyze', description: '邵子神数分析' },
  { method: 'POST', path: '/api/analyze/huangji', guard: 'shenshu', rateLimit: 'analyze', description: '皇极神数分析' },
  { method: 'POST', path: '/api/analyze/qizheng', guard: 'qizheng', rateLimit: 'analyze', description: '七政四余分析' },
  { method: 'POST', path: '/api/analyze/fengshui', guard: '-', rateLimit: 'analyze', description: '风水综合分析' },
  // 引擎
  { method: 'GET', path: '/api/engines', guard: '-', rateLimit: '-', description: '引擎清单' },
  { method: 'GET', path: '/api/engines/:name/health', guard: '-', rateLimit: '-', description: '引擎健康检查' },
  // 风水
  { method: 'POST', path: '/api/fengshui/yang', guard: 'fs_yang', rateLimit: 'fengshui', description: '阳宅风水分析' },
  { method: 'GET', path: '/api/fengshui/floorplan/ai-status', guard: 'fs_yang', rateLimit: 'fengshui', description: 'AI 户型识别模型状态' },
  { method: 'POST', path: '/api/fengshui/floorplan/ai-recognize', guard: 'fs_yang', rateLimit: 'fengshui', description: 'AI 户型图识别' },
  { method: 'POST', path: '/api/fengshui/qi-flow', guard: 'fs_yang', rateLimit: 'fengshui', description: '室内气路分析' },
  { method: 'POST', path: '/api/fengshui/yin', guard: 'fs_yin', rateLimit: 'fengshui', description: '阴宅风水分析' },
  { method: 'POST', path: '/api/fengshui/luopan', guard: 'fs_tools', rateLimit: 'fengshui', description: '罗盘分析' },
  { method: 'POST', path: '/api/fengshui/terrain', guard: 'fs_yin', rateLimit: 'fengshui', description: '地形分析' },
];

/** API 管理聚合：端点清单 + 限流快照 + 配置问题 + 引擎健康 */
export function listApiCatalog() {
  /**
   * B4011 — **`/api/health.configWarnings` 此前没有前端读者**。
   *
   * 实况：`geo_keys_missing`（未配高德 key ⇒ 地名不显示）只在 `/api/health`、`verify:prod`、
   * `patrol:health` 里出现过 —— 而后台「总览」的「配置问题」只显示 `collectConfigIssues()`
   * （生产阻断类：JWT_SECRET 等）。结果：**管理员在界面上看不到“地名为什么不出来”**。
   * 处置：把 health 的 configWarnings 以 `warning` 级并入 configIssues（同一区块渲染，不新增通道）。
   */
  const healthWarnings: { level: 'warning'; code: string; message: string }[] = [];
  try {
    for (const w of healthConfigWarnings()) {
      const code = String(w).split('：')[0] || 'health_warning';
      if (!healthWarnings.some((x) => x.code === code)) healthWarnings.push({ level: 'warning', code, message: String(w) });
    }
  } catch { /* 拿不到就不断言（与 health 同口径） */ }

  return {
    endpoints: API_CATALOG,
    rateLimits: { ...RATE_LIMIT_DESC },
    configIssues: [...collectConfigIssues(), ...healthWarnings],
    engines: healthCheckAll(),
  };
}

// ─── 鉴权中间件 ───

/**
 * 开发模式免配置：npm run dev（tsx 下 NODE_ENV 非 production）默认令牌 dev-admin-token 可直接进入；
 * 生产环境（NODE_ENV=production）必须显式配置 ADMIN_TOKEN，否则整条路由 404。
 */
function devTokenOrEmpty(): string {
  return process.env.NODE_ENV === 'production' ? '' : 'dev-admin-token';
}

// ─── R11 管理员账号密码登录 ───

/** 管理会话令牌有效期（2 小时短期，过期需重新登录，降低令牌泄露窗口） */
export const ADMIN_SESSION_TTL = 2 * 3600;

/** 管理员登录失败限速（独立于用户登录限速器：管理员登录锁定不应由用户解锁端点解除） */
const adminLoginLimiter = createLoginRateLimiter();

/** 是否已配置账号密码模式（config.json 的 admin.username + admin.password 均非空） */
export function adminCredentialsConfigured(cfg: AppConfig = loadConfig()): boolean {
  return !!cfg.admin?.username && !!cfg.admin?.password;
}

/** 常量时间比较（先 HMAC 定长再 timingSafeEqual，避免长度/逐字节时序侧信道） */
function safeEqual(a: string, b: string): boolean {
  const ha = createHmac('sha256', 'xmsy-admin-cred').update(a).digest();
  const hb = createHmac('sha256', 'xmsy-admin-cred').update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** 校验管理员账号密码（纯函数，可单测；不区分用户不存在与密码错误） */
export function verifyAdminCredentials(
  username: string,
  password: string,
  cfg: AppConfig = loadConfig(),
): boolean {
  return safeEqual(username, cfg.admin?.username ?? '') && safeEqual(password, cfg.admin?.password ?? '');
}

/** 会话令牌判定：JWT 签名有效、未过期且 role=admin（仅 login 签发；用户令牌无 role 字段不会被误放行）
 *  密钥来源必须与 signAdminToken 签发端一致（jwtSecret() 无参读 config），
 *  不得传 process.env——否则 LICENSE_JWT_SECRET 环境变量存在时签发/校验密钥分叉，管理员会话全部失效。 */
function isAdminSessionToken(t: string): boolean {
  return !!verifyAdminToken(t, jwtSecret());
}

// ─── 管理会话令牌（独立 JWT 实现：与用户令牌签名算法一致但 payload 结构不同，
// 不触碰 license_core 的用户令牌契约（verifyToken 强校验 deviceId/grants）） ───

const b64u = (buf: Buffer): string => buf.toString('base64url');

/** 签发管理会话令牌（HS256；payload: role=admin + sub 账号 + iat/exp） */
export function signAdminToken(username: string, secret: string, ttlSeconds = ADMIN_SESSION_TTL): string {
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(Buffer.from(JSON.stringify({ role: 'admin', sub: username, iat: now, exp: now + ttlSeconds }), 'utf8'));
  const header = b64u(Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), 'utf8'));
  const sig = b64u(createHmac('sha256', secret).update(`${header}.${body}`).digest());
  return `${header}.${body}.${sig}`;
}

/** 校验管理会话令牌：签名/过期/role=admin 任一不符返回 null（常量时间比较） */
export function verifyAdminToken(
  token: string,
  secret: string,
): { role: 'admin'; sub: string; iat: number; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = b64u(createHmac('sha256', secret).update(`${header}.${body}`).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      role?: string; sub?: string; iat?: number; exp?: number;
    };
    if (payload.role !== 'admin' || typeof payload.sub !== 'string') return null;
    if (typeof payload.exp !== 'number' || payload.exp * 1000 < Date.now()) return null;
    return { role: 'admin', sub: payload.sub, iat: payload.iat ?? 0, exp: payload.exp };
  } catch {
    return null;
  }
}

/** 管理操作人（审计用）：会话令牌取 sub（管理员账号），直配令牌识别为 admin-token，无法解析为 unknown */
function adminActorFromAuth(auth: string | undefined): string {
  if (!auth?.startsWith('Bearer ')) return 'unknown';
  const session = verifyAdminToken(auth.slice(7), jwtSecret());
  return session ? session.sub : 'admin-token';
}

/**
 * 鉴权中间件：ADMIN_TOKEN 直配令牌 或 账号密码会话令牌 任一通过（凭证读 config.json）。
 * 两种凭证均未配置 → 整条路由 404（默认关闭）；令牌不符 → 401。
 */
function adminGuard(req: Request, res: Response, next: NextFunction): void {
  const cfg = loadConfig();
  const token = cfg.admin?.token || devTokenOrEmpty();
  if (!token && !adminCredentialsConfigured(cfg)) {
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  const auth = req.headers.authorization ?? '';
  const provided = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const tokenMatch = token ? safeEqual(provided, token) : false;
  const sessionMatch = isAdminSessionToken(provided);
  if (!provided || (!tokenMatch && !sessionMatch)) {
    res.status(401).json({ error: '管理员令牌无效' });
    return;
  }
  next();
}

// POST /api/admin/login — 管理员账号密码登录（须在 adminGuard 之前注册，本身不要求 Bearer）
adminRouter.post('/api/admin/login', (req, res) => {
  const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  // 未配置账号密码 → 404，不暴露登录入口存在性
  if (!adminCredentialsConfigured()) {
    res.status(404).json({ error: 'Not Found' });
    return;
  }
  if (!username || !password) {
    res.status(400).json({ error: '请输入管理员账号和密码' });
    return;
  }
  const rate = adminLoginLimiter.check(username);
  if (!rate.allowed) {
    const mins = Math.ceil((rate.retryAfterMs ?? 0) / 60000);
    res.status(429).json({ error: `失败次数过多，请 ${mins} 分钟后再试` });
    return;
  }
  if (!verifyAdminCredentials(username, password)) {
    adminLoginLimiter.recordFailure(username);
    res.status(401).json({ error: '账号或密码错误' });
    return;
  }
  adminLoginLimiter.recordSuccess(username);
  const token = signAdminToken(username, jwtSecret());
  const store = loadStore();
  appendAudit(store, { action: 'admin-login', target: username, detail: '管理员登录成功' });
  saveStore(store);
  res.json({ token, expiresIn: ADMIN_SESSION_TTL });
});

adminRouter.use('/api/admin', adminGuard);

// ─── 路由 ───

/** 兼容新旧入参：modules 数组（新）或 module 单字符串（旧，向后兼容），非法/缺省返回空数组 */
function parseModuleArg(body: unknown): string[] {
  const b = body as { modules?: unknown; module?: unknown } | null;
  if (Array.isArray(b?.modules)) return b!.modules.filter((m): m is string => typeof m === 'string');
  if (typeof b?.module === 'string' && b.module) return [b.module];
  return [];
}

adminRouter.get('/api/admin/users', (req, res) => {
  const store = loadStore();
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json({ users: listUsers(store, q) });
});

adminRouter.post('/api/admin/users', (req, res) => {
  const store = loadStore();
  const result = createUserAccount(store, {
    name: req.body?.name,
    phone: req.body?.phone,
    email: req.body?.email,
    password: req.body?.password,
  });
  if (result.ok) {
    const created = result.data as { userId: string };
    appendAudit(store, { action: 'create-user', target: created.userId, detail: `后台创建用户（${req.body?.name}）` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.delete('/api/admin/users/:userId', (req, res) => {
  const store = loadStore();
  const result = deleteUserAccount(store, req.params.userId);
  if (result.ok) {
    const deleted = result.data as { name: string };
    appendAudit(store, { action: 'delete-user', target: req.params.userId, detail: `删除用户（${deleted.name}）` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.get('/api/admin/users/:userId', (req, res) => {
  const store = loadStore();
  const detail = getUserDetail(store, req.params.userId);
  if (!detail) {
    res.status(404).json({ error: '账号不存在' });
    return;
  }
  res.json({ user: detail });
});

adminRouter.post('/api/admin/users/:userId/status', (req, res) => {
  const store = loadStore();
  const result = setAccountStatus(store, req.params.userId, req.body?.status);
  if (result.ok) {
    appendAudit(store, { action: 'set-status', target: req.params.userId, detail: `账号状态 → ${req.body?.status}` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.get('/api/admin/redemptions', (req, res) => {
  const store = loadStore();
  const filter = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json({ redemptions: listRedemptions(store, filter) });
});

adminRouter.post('/api/admin/grant', (req, res) => {
  const store = loadStore();
  const raw = typeof req.body?.target === 'string' ? req.body.target : '';
  const modules = parseModuleArg(req.body);
  const days = Number(req.body?.days);
  const result = grantToTarget(store, raw, modules, days);
  if (result.ok) {
    appendAudit(store, { action: 'grant', target: raw, detail: `补发 ${modules.join('+')} +${days} 天` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.post('/api/admin/grant-batch', (req, res) => {
  const store = loadStore();
  const targets: string[] = Array.isArray(req.body?.targets)
    ? req.body.targets.filter((t: unknown): t is string => typeof t === 'string' && t.trim() !== '')
    : [];
  const modules = parseModuleArg(req.body);
  const days = Number(req.body?.days);
  const result = grantBatchToTargets(store, targets, modules, days);
  if (result.ok) {
    appendAudit(store, { action: 'grant-batch', target: `${targets.length} 个目标`, detail: `批量补发 ${modules.join('+')} +${days} 天 × ${targets.length}` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.post('/api/admin/revoke', (req, res) => {
  const store = loadStore();
  const raw = typeof req.body?.target === 'string' ? req.body.target : '';
  const moduleArg = typeof req.body?.module === 'string' ? req.body.module : '';
  const result = revokeGrant(store, raw, moduleArg);
  if (result.ok) {
    appendAudit(store, { action: 'revoke', target: raw, detail: `撤销 ${moduleArg} 授权` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

// B2598：管理员手工解锁用户登录锁定（5 次失败锁 15 分钟的紧急释放通道）
// 场景：用户被锁定后等不了 15 分钟（如现场演示/紧急查档）；或锁定态误伤（共享出口 IP NAT 多人同标识？——
// 本限速按手机号/邮箱标识而非 IP，误伤面小）。解锁与用户登录共享同一限速器单例（password_core.getSharedLoginLimiter）。
adminRouter.post('/api/admin/unlock-login', (req, res) => {
  const raw = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
  const norm = normalizeIdentifier(raw);
  if (!raw || !norm) {
    res.status(400).json({ error: '请输入要解锁的手机号或邮箱' });
    return;
  }
  const store = loadStore();
  // 目标用户须真实存在（防误输入解锁出无关标识；锁定表按归一化标识索引）
  const user = findUserByIdentifier(store, norm.value);
  if (!user) {
    res.status(404).json({ error: `用户不存在: ${raw}` });
    return;
  }
  const limiter = getSharedLoginLimiter();
  const before = limiter.peek(norm.value);
  limiter.unlock(norm.value);
  appendAudit(store, {
    action: 'unlock-login',
    target: norm.value,
    detail: `手工解锁登录锁定（${user.name || user.userId}；解锁前${before.locked ? `锁定中，剩余 ${Math.ceil((before.retryAfterMs ?? 0) / 60000)} 分钟` : '未处于锁定态（顺带清零失败计数）'}）`,
  });
  saveStore(store);
  console.log(`[admin] 登录锁定手工解锁: ${norm.value} (${user.name || user.userId})`);
  res.json({ ok: true, identifier: norm.value, user: { userId: user.userId, name: user.name }, wasLocked: before.locked });
});


adminRouter.post('/api/admin/reset-password', (req, res) => {
  const store = loadStore();
  const raw = typeof req.body?.identifier === 'string' ? req.body.identifier : '';
  const newPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  const result = resetUserPassword(store, raw, newPassword);
  if (result.ok) {
    appendAudit(store, { action: 'reset-password', target: raw, detail: '人工核身后重置密码' });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.get('/api/admin/devices', (req, res) => {
  const store = loadStore();
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json({ devices: listDevices(store, q) });
});

adminRouter.post('/api/admin/generate-codes', (req, res) => {
  const store = loadStore();
  const modules = parseModuleArg(req.body);
  const days = Number(req.body?.days);
  const count = Number(req.body?.count);
  const rawQuota = req.body?.quota;
  const quota = rawQuota === undefined || rawQuota === null || rawQuota === '' ? undefined : Number(rawQuota);
  const result = generateCodes(modules, days, count, quota);
  if (result.ok) {
    const data = result.data as { modules?: string[]; days?: number; quota?: number; count: number };
    const isQuota = data.quota != null;
    appendAudit(store, {
      action: 'generate-codes',
      target: modules.join('+'),
      detail: isQuota
        ? `生成 ${modules.join('+')} ${data.quota} 次 × ${data.count} 个次数码`
        : `生成 ${modules.join('+')} ${data.days} 天 × ${data.count} 个兑换码`,
    });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.get('/api/admin/modules', (_req, res) => {
  const store = loadStore();
  res.json({ modules: listModuleCatalog(store) });
});

adminRouter.post('/api/admin/modules/visibility', (req, res) => {
  const store = loadStore();
  const moduleArg = typeof req.body?.module === 'string' ? req.body.module : '';
  const hidden = req.body?.hidden === true;
  const result = setModuleVisibility(store, moduleArg, hidden);
  if (result.ok) {
    appendAudit(store, { action: 'module-visibility', target: moduleArg, detail: `前台${hidden ? '隐藏' : '显示'}` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.get('/api/admin/panels', (_req, res) => {
  const store = loadStore();
  res.json({ panels: listFrontendPanels(store) });
});

adminRouter.post('/api/admin/modules/toggle', (req, res) => {
  const store = loadStore();
  const moduleArg = typeof req.body?.module === 'string' ? req.body.module : '';
  const enabled = req.body?.enabled === true;
  const result = toggleModule(store, moduleArg, enabled);
  if (result.ok) {
    appendAudit(store, { action: 'toggle-module', target: moduleArg, detail: `模块${enabled ? '启用' : '下线'}` });
    saveStore(store);
  }
  res.status(result.status).json(result.ok ? result.data : { error: result.error });
});

adminRouter.get('/api/admin/api-catalog', (_req, res) => {
  res.json(listApiCatalog());
});

adminRouter.get('/api/admin/audit-logs', (req, res) => {
  const store = loadStore();
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 100), 1000);
  res.json({ logs: listAuditLogs(store, limit) });
});

// 运行时活动日志查询（后台实时监视：?since 起始 ts / limit 1~1000 / type / status / path 关键字；
// 只读 JSONL，ADMIN_TOKEN 鉴权；供监视面板与 AI 观察通道使用）
adminRouter.get('/api/admin/logs/activity', (req, res) => {
  const since = typeof req.query.since === 'string' && /^\d+$/.test(req.query.since) ? Number(req.query.since) : undefined;
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 100), 1000);
  const type = typeof req.query.type === 'string' ? req.query.type : undefined;
  const status = typeof req.query.status === 'string' && /^\d{3}$/.test(req.query.status) ? Number(req.query.status) : undefined;
  const path = typeof req.query.path === 'string' ? req.query.path : undefined;
  res.json({ logs: queryActivityLogs({ since, limit, type, status, path }) });
});

// 运行时日志聚合摘要（?windowMs 窗口 1min~24h，默认 10min；?slowMs 慢阈值默认 2000ms）
adminRouter.get('/api/admin/logs/summary', (req, res) => {
  const windowMs = typeof req.query.windowMs === 'string' && /^\d+$/.test(req.query.windowMs) ? Number(req.query.windowMs) : undefined;
  const slowMs = typeof req.query.slowMs === 'string' && /^\d+$/.test(req.query.slowMs) ? Number(req.query.slowMs) : undefined;
  res.json({ summary: summarizeActivity({ windowMs, slowMs }) });
});

// AI 对话日志查询（?q= 关键字 / from / to 毫秒时间范围 / limit 默认 100 上限 1000；
// 缺省时间仅当日文件，跨日自动枚举按日文件；行级过滤在 queryChatLogs 内完成）
adminRouter.get('/api/admin/chat-logs', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const from = typeof req.query.from === 'string' && /^\d+$/.test(req.query.from) ? Number(req.query.from) : undefined;
  const to = typeof req.query.to === 'string' && /^\d+$/.test(req.query.to) ? Number(req.query.to) : undefined;
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 100), 1000);
  res.json({ logs: queryChatLogs({ q, from, to, limit }) });
});

// 地理网格缓存统计（命中率 / 出站 / 落盘单元与要素 / 磁盘字节 / 按分类指纹明细；
// 仅内存打点与磁盘扫描，无副作用）
adminRouter.get('/api/admin/geo-cache-stats', (_req, res) => {
  res.json({ stats: geoCacheStats() });
});

// ─── 缓存与存储管理（聚合层 cache_admin.ts；写操作走审计落盘） ───

// 概览：磁盘缓存 / 内存缓存 / 数据文件 / 计数器四区汇总（无副作用）
adminRouter.get('/api/admin/cache/overview', (_req, res) => {
  res.json(getStorageOverview());
});

// 条目枚举（?section= 分区 id & limit=；counter 区无条目返回空数组）
adminRouter.get('/api/admin/cache/entries', (req, res) => {
  const section = typeof req.query.section === 'string' ? req.query.section : '';
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 100), 1000);
  res.json({ section, entries: listEntries(section, limit) });
});

// 单条目详情（?section= & key=；mem 返回内容摘要、data 返回文件内容只读）
adminRouter.get('/api/admin/cache/entry', (req, res) => {
  const section = typeof req.query.section === 'string' ? req.query.section : '';
  const key = typeof req.query.key === 'string' ? req.query.key : '';
  const result = getEntryDetail(section, key);
  res.status(result.ok ? 200 : (result.code ?? 404)).json(result.ok ? result : { error: result.error });
});

// 删除单条目（data/counter 只读返回 403；被拒亦落审计 cache-delete-denied）
adminRouter.post('/api/admin/cache/delete', (req, res) => {
  const store = loadStore();
  const section = typeof req.body?.section === 'string' ? req.body.section : '';
  const key = typeof req.body?.key === 'string' ? req.body.key : '';
  const result = deleteEntry(section, key);
  appendAudit(store, { action: result.ok ? 'cache-delete' : 'cache-delete-denied', target: `${section}:${key}`, detail: result.ok ? '删除缓存条目' : result.error });
  saveStore(store);
  res.status(result.ok ? 200 : result.code).json(result.ok ? result.data : { error: result.error });
});

// 清空分区（data/counter 只读返回 403；disk 返回删除文件数）
adminRouter.post('/api/admin/cache/clear', (req, res) => {
  const store = loadStore();
  const section = typeof req.body?.section === 'string' ? req.body.section : '';
  const result = clearSection(section);
  appendAudit(store, { action: result.ok ? 'cache-clear' : 'cache-clear-denied', target: section, detail: result.ok ? `清空分区，移除 ${result.data.removed} 项` : result.error });
  saveStore(store);
  res.status(result.ok ? 200 : result.code).json(result.ok ? result.data : { error: result.error });
});

// 清理过期（仅注册了 sweep 的磁盘分区支持；其余 400）
adminRouter.post('/api/admin/cache/sweep', (req, res) => {
  const store = loadStore();
  const section = typeof req.body?.section === 'string' ? req.body.section : '';
  const result = sweepSection(section);
  appendAudit(store, { action: result.ok ? 'cache-sweep' : 'cache-sweep-denied', target: section, detail: result.ok ? `清扫过期，移除 ${result.data.removed} 项` : result.error });
  saveStore(store);
  res.status(result.ok ? 200 : result.code).json(result.ok ? result.data : { error: result.error });
});

// R15 安全日志视图（?type=safety 仅过滤安全操作；默认与 audit-logs 一致）
adminRouter.get('/api/admin/audit', (req, res) => {
  const store = loadStore();
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 100), 1000);
  const type = req.query.type;
  const logs = type === 'safety' ? listSafetyLogs(store, limit) : listAuditLogs(store, limit);
  res.json({ logs });
});

// R15 用户画像详情（画像仅 adminGuard 可读；无画像用户 profile 为 null）
adminRouter.get('/api/admin/users/:userId/profile', (req, res) => {
  const store = loadStore();
  const view = getUserProfileView(store, req.params.userId);
  if (!view) {
    res.status(404).json({ error: '账号不存在' });
    return;
  }
  res.json({ user: view });
});

// R15 全量画像列表与汇总（含地域/IP 归属统计）
adminRouter.get('/api/admin/analytics/users', (_req, res) => {
  res.json(listAnalyticsUsers());
});

/**
 * POST /api/admin/shutdown — **协作式优雅停机**（B3599b）
 *
 * 为什么需要：Windows 上 `process.kill(pid,'SIGTERM')` 是 TerminateProcess 模拟，**不可捕获** →
 * B3599 装的 SIGTERM 优雅停机在这个平台的发布里根本没生效（实测 97ms 直接死、零日志）。
 * 于是给停止脚本一条**可控通道**：路由先回 200，再触发"停收新连接 → 等在途请求 → 超时兜底"。
 *
 * 安全：
 *   · 走 `adminGuard`（ADMIN_TOKEN；未配置时整条 admin 路由 404，等于关闭）；
 *   · **仅接受本机来源**（除非显式 `ALLOW_REMOTE_SHUTDOWN=1`）——关机这种事不该能被公网随手触发。
 */
adminRouter.post('/api/admin/shutdown', (req, res) => {
  const remote = req.socket?.remoteAddress ?? '';
  const local = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (!local && process.env.ALLOW_REMOTE_SHUTDOWN !== '1') {
    return res.status(403).json({ error: '只允许本机触发停机（如需远程请设 ALLOW_REMOTE_SHUTDOWN=1）' });
  }
  if (!hasShutdownController()) {
    return res.status(501).json({ error: '当前进程未注册优雅停机控制器（dev/测试模式？）' });
  }
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 64) : 'admin-http';
  res.json({ ok: true, reason, note: '已开始优雅停机：停止接收新请求，等待在途请求完成' });
  // 先回响应，下一个事件循环再开始关——否则这次响应自己会被"关闭连接"打断
  setTimeout(() => { requestShutdown(reason); }, 20);
  return undefined;
});

adminRouter.get('/api/admin/stats', (_req, res) => {
  const store = loadStore();
  res.json(getStats(store));
});

// R12 系统配置：脱敏视图下发 + 白名单写入（敏感字段不回显、仅可覆盖）
adminRouter.get('/api/admin/config', (_req, res) => {
  res.json({ config: configPublicView() });
});

adminRouter.post('/api/admin/config', (req, res) => {
  const parsed = sanitizeConfigPatch(req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const merged = saveConfig(parsed.patch);
  const store = loadStore();
  appendAudit(store, { action: 'update-config', target: 'config.json', detail: '更新系统配置（后台）' });
  saveStore(store);
  res.json({ ok: true, config: configPublicView(merged) });
});

// P3 收款码图片上传：dataURI（≤5MB，png/jpeg/webp）落盘 uploads/，返回 /uploads/ 静态地址。
// 落盘路径即 server.ts 托管的 /uploads 静态目录；管理员随后将返回地址填入 personalQrImage 并保存配置。
adminRouter.post('/api/admin/payment/qr-upload', async (req, res) => {
  try {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!m) {
      res.status(400).json({ error: '请上传 png/jpeg/webp 图片（dataURI 格式）' });
      return;
    }
    const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
      res.status(400).json({ error: '图片大小须在 5MB 以内' });
      return;
    }
    const uploadsDir = path.join(process.cwd(), 'uploads');
    await mkdir(uploadsDir, { recursive: true });
    const filename = `payment-qr-${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
    await writeFile(path.join(uploadsDir, filename), buf);
    const store = loadStore();
    appendAudit(store, { action: 'upload-payment-qr', target: `uploads/${filename}`, detail: `收款码图片上传（${(buf.length / 1024).toFixed(0)}KB）` });
    saveStore(store);
    return res.json({ ok: true, url: `/uploads/${filename}` });
  } catch (err: any) {
    console.error('[admin] 收款码上传失败:', err);
    return internalError(res, '保存收款码图片', err);
  }
});

// R16 Logto 邮箱验证码实测端点（仅 email.mode=logto 且凭证齐全可用；send 发码 / verify 校验，结果透传 verify_codes）
adminRouter.post('/api/admin/verify/logto-test', async (req, res) => {
  const { action, email, code } = (req.body ?? {}) as { action?: string; email?: string; code?: string };
  if (action !== 'send' && action !== 'verify') {
    res.status(400).json({ error: 'action 必须为 send / verify' });
    return;
  }
  const to = typeof email === 'string' ? email.trim() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    res.status(400).json({ error: '请输入合法邮箱地址' });
    return;
  }
  if (action === 'verify' && !/^\d{6}$/.test(code ?? '')) {
    res.status(400).json({ error: '请输入 6 位数字验证码' });
    return;
  }
  const cfg = loadConfig();
  if (cfg.email?.mode !== 'logto') {
    res.status(400).json({ error: '邮箱通道当前为 http 模式，请先在系统配置切换为 logto' });
    return;
  }
  const { endpoint, appId, appSecret } = cfg.logto ?? {};
  if (!endpoint || !appId || !appSecret) {
    res.status(400).json({ error: 'Logto 对接参数未配置（系统配置 → Logto 对接）' });
    return;
  }
  const cred = { endpoint, appId, appSecret };
  if (action === 'send') {
    res.json(await sendVerifyCode('email', to, cfg.email, cred));
    return;
  }
  res.json(await consumeVerifyCode('email', to, code!.trim(), cfg.email, cred));
});

// D3 文案管理：config.json content 区（公告等非敏感公开文案；GET 读全量、PUT 按 key 覆盖/空串删除）
adminRouter.get('/api/admin/content', (_req, res) => {
  res.json({ content: getContentMap() });
});

adminRouter.put('/api/admin/content', (req, res) => {
  const key = typeof req.body?.key === 'string' ? req.body.key : '';
  const value = typeof req.body?.value === 'string' ? req.body.value : '';
  const result = putContent(loadConfig(), key, value);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  const merged = saveConfig({ content: (result.data as { content: Record<string, string> }).content });
  const store = loadStore();
  appendAudit(store, { action: 'update-content', target: key, detail: value.trim() ? '更新文案（HTML 富文本）' : `删除文案（${key}）` });
  saveStore(store);
  res.json({ ok: true, content: merged.content ?? {} });
});

// G42 兜底审计：前端引擎采样上报（POST /api/audit/fallbacks 公开限流端点）落服务端内存缓冲，
// 管理员后台此处读取展示（原因/兜底策略/时间/模块/聚合计数；不含用户隐私与密钥）
adminRouter.get('/api/admin/audit/fallbacks', (_req, res) => {
  // B3756：读**服务端接收侧**缓冲（此前读的是客户端待上报缓冲，自调用时被 flush 清空 → 恒空）
  res.json({ fallbacks: listServerFallbacks() });
});

adminRouter.post('/api/admin/audit/fallbacks/clear', (_req, res) => {
  clearServerFallbacks();
  res.json({ ok: true });
});

// P3 收款订单列表（join 用户信息：注册时间/来源/邮箱手机；status 缺省 all）
adminRouter.get('/api/admin/pay-orders', (req, res) => {
  const store = loadStore();
  const status = typeof req.query.status === 'string' ? req.query.status : 'all';
  if (!['pending', 'confirmed', 'rejected', 'all'].includes(status)) {
    return res.status(400).json({ error: 'status 须为 pending|confirmed|rejected|all' });
  }
  const orders = Object.values(store.payOrders ?? {})
    .filter(o => status === 'all' || o.status === status)
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .map(o => {
      const user = o.userId ? store.users[o.userId] : undefined;
      return {
        ...o,
        ...(user
          ? { user: { userId: user.userId, name: user.name, phone: user.phone, email: user.email, source: user.source, createdAt: user.createdAt } }
          : {}),
      };
    });
  return res.json({ orders });
});

// P3 确认收款订单：按 config.payment.confirmMode 分派——grant=直接 mergeGrants 落轨（不经 applyRedemption、不写 redemptions 台账）；
// code=生成兑换码存 grantedCode 并返回。grantDays/grantQuota 二选一，皆空按默认（grant 30 天 / code 时间码 defaultDays）。
adminRouter.post('/api/admin/pay-orders/:id/confirm', (req, res) => {
  const store = loadStore();
  const order = getPayOrder(store, req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  if (order.status !== 'pending') return res.status(409).json({ error: '订单已处理（非待确认状态）' });

  const grantDays = req.body?.grantDays;
  const grantQuota = req.body?.grantQuota;
  const daysGiven = grantDays !== undefined && grantDays !== null && grantDays !== '';
  const quotaGiven = grantQuota !== undefined && grantQuota !== null && grantQuota !== '';
  if (daysGiven && quotaGiven) return res.status(400).json({ error: 'grantDays 与 grantQuota 只能指定其一' });

  let days: number | undefined;
  let quota: number | undefined;
  if (daysGiven) {
    days = Number(grantDays);
    if (!Number.isInteger(days) || days <= 0 || days > 3650) return res.status(400).json({ error: 'grantDays 须为 1-3650 的整数' });
  }
  if (quotaGiven) {
    quota = Number(grantQuota);
    if (!Number.isInteger(quota) || quota <= 0 || quota > 100000) return res.status(400).json({ error: 'grantQuota 须为 1-100000 的整数' });
  }

  const cfg = paymentConfig();
  const isCodeMode = cfg.confirmMode === 'code';
  if (days == null && quota == null) days = cfg.defaultDays; // 两者皆空按默认

  const modules = [order.module as LicenseModuleId];
  let grantedCode: string | undefined;
  if (isCodeMode) {
    grantedCode = quota != null
      ? batchGenerateQuotaCodes(modules, quota, 1, jwtSecret())[0]
      : batchGenerateRedeemCodes(modules, days!, 1, jwtSecret())[0];
  } else {
    const table = order.userId ? store.userGrants : store.grants;
    const key = order.userId ?? order.deviceId;
    table[key] = mergeGrants(table[key] ?? [], modules, quota != null ? 0 : days!, quota);
  }

  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : undefined;
  const confirmed = setPayOrderStatus(store, order.id, 'confirmed', {
    ...(adminNote ? { adminNote } : {}),
    ...(grantedCode ? { grantedCode } : {}),
  })!;

  const grantDesc = quota != null ? `+${quota} 次` : `+${days} 天`;
  appendAudit(store, {
    action: 'pay-confirm',
    target: order.id,
    detail: `确认收款订单 ${order.id}（${order.module}，${grantDesc}，${isCodeMode ? `生成码 ${grantedCode}` : '直接授权'}）操作人：${adminActorFromAuth(req.headers.authorization)}`,
  });
  saveStore(store);
  return res.json({ order: confirmed, ...(grantedCode ? { code: grantedCode } : {}) });
});

// P3 拒绝收款订单（填备注；无授权落库、无码生成）
adminRouter.post('/api/admin/pay-orders/:id/reject', (req, res) => {
  const store = loadStore();
  const order = getPayOrder(store, req.params.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  if (order.status !== 'pending') return res.status(409).json({ error: '订单已处理（非待确认状态）' });

  const adminNote = typeof req.body?.adminNote === 'string' ? req.body.adminNote.trim().slice(0, 200) : undefined;
  const rejected = setPayOrderStatus(store, order.id, 'rejected', adminNote ? { adminNote } : {})!;

  appendAudit(store, {
    action: 'pay-reject',
    target: order.id,
    detail: `拒绝收款订单 ${order.id}（${order.module}${adminNote ? `，备注：${adminNote}` : ''}）操作人：${adminActorFromAuth(req.headers.authorization)}`,
  });
  saveStore(store);
  return res.json({ order: rejected });
});

// ─── 授权码使用监管（谁在用/重复使用/越权；需求③） ───

adminRouter.get('/api/admin/license/usage', (_req, res) => {
  const store = loadStore();
  return res.json({ usage: aggregateRedemptionUsage(store) });
});

adminRouter.post('/api/admin/license/violations', (req, res) => {
  const store = loadStore();
  const events: AccessEvent[] = Array.isArray(req.body?.events)
    ? req.body.events.filter((e: unknown): e is AccessEvent => {
        const ev = e as AccessEvent;
        return !!e && typeof ev.deviceId === 'string' && typeof ev.module === 'string'
          && typeof ev.at === 'number' && (ev.userId === undefined || typeof ev.userId === 'string');
      })
    : [];
  return res.json({
    repeated: detectRepeatedUsage(store),
    unauthorized: detectUnauthorizedAccess(store, events),
  });
});
