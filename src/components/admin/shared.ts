/**
 * R10 后台管理 — 共享工具与类型（各 Tab 共用）
 *
 * adminFetch：统一 Bearer 令牌请求；样式常量沿用原 AdminPanel 的 dark 主题惯例。
 */

import type { CSSProperties } from 'react';
import { getAdminToken } from '../../utils/admin_token';

export const box = 'rounded-xl p-4 space-y-3';
export const boxStyle: CSSProperties = {
  background: 'rgba(10,10,26,0.90)',
  border: '1px solid rgba(42,42,78,0.6)',
};
export const inputCls =
  'px-2 py-1.5 rounded-lg text-xs text-slate-200 bg-theme-inset border border-theme focus:border-amber-500 outline-none';
export const btnCls =
  'px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/90 hover:bg-amber-500 text-slate-900 disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1';
export const dangerBtnCls =
  'px-3 py-1.5 rounded-lg text-xs font-medium bg-red-500/80 hover:bg-red-500 text-slate-100 disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1';

/** 会话级管理员令牌（sessionStorage 优先，旧 localStorage 自动迁移） */
export function useAdminToken(): string {
  return getAdminToken();
}

/** 统一管理端点请求：Bearer 令牌 + JSON；非 2xx 抛错（错误信息取服务端 error 字段） */
export async function adminFetch(path: string, token: string, init?: RequestInit): Promise<any> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.error ?? `请求失败（${res.status}）`);
  return body;
}

// ─── 共享类型（与 server/routes/admin.ts 返回结构对齐） ───

export interface AdminUserView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源 */
  source?: string;
  /** T2 注册/最近登录 IP（服务端解析，旧用户无此字段） */
  ip?: string;
  /** T2 IP 归属（服务端解析，内网/失败缺省） */
  ipRegion?: string;
  /** T2 最近登录时间（epoch ms；未登录过缺省） */
  lastLoginAt?: number;
  createdAt: number;
  status: 'active' | 'disabled';
  activeGrants: { module: string; expiresAt: number }[];
}

export interface UserDetail {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  /** R16 注册来源 */
  source?: string;
  /** T2 注册/最近登录 IP（服务端解析，旧用户无此字段） */
  ip?: string;
  /** T2 IP 归属（服务端解析，内网/失败缺省） */
  ipRegion?: string;
  /** T2 最近登录时间（epoch ms；未登录过缺省） */
  lastLoginAt?: number;
  createdAt: number;
  status: 'active' | 'disabled';
  grants: { module: string; expiresAt: number }[];
  redemptions: { code: string; module: string; modules: string[]; days: number; deviceId: string; redeemedAt: number }[];
}

export interface RedemptionRow {
  code: string;
  module: string;
  /** 组合码模块列表（后端已按旧行兼容归一：modules ?? [module]） */
  modules: string[];
  days: number;
  /** D2 次数码：总次数（时间码行无此字段） */
  quota?: number;
  deviceId: string;
  redeemedAt: number;
  userId?: string;
  /** P1-C6：服务端从 store.users 解析的用户名（CodesTab 展示） */
  userName?: string;
}

export interface ModuleView {
  id: string;
  label: string;
  family: string[];
  mounts: string[];
  enabled: boolean;
  /** 前台侧边栏是否被隐藏（仅控可见性，不影响功能/授权） */
  hidden?: boolean;
  updatedAt?: number;
}

export interface AuditLogView {
  id: string;
  at: number;
  action: string;
  target: string;
  detail: string;
}

/** 运行时活动日志行（/api/admin/logs/activity） */
export interface ActivityLogRow {
  ts: number;
  type: string;
  path?: string;
  status?: number;
  durationMs?: number;
  ip?: string;
  userId?: string;
  bodyDigest?: string;
  page?: string;
  payload?: Record<string, unknown>;
  [k: string]: unknown;
}

/** 运行时日志聚合摘要（/api/admin/logs/summary） */
export interface ActivitySummary {
  windowMs: number;
  requests: number;
  errors5xx: number;
  errors4xx: number;
  slowCount: number;
  llmTotal: number;
  llmFailed: number;
  slowTop: ActivityLogRow[];
  errorTop: ActivityLogRow[];
  llmErrors: {
    ts: number;
    mode: string;
    provider?: string;
    auditMode: boolean;
    message?: string;
    reply?: string;
    error?: string;
    durationMs?: number;
  }[];
  byPath: { path: string; count: number; error5xx: number; error4xx: number; maxMs: number }[];
}

export interface StatsView {
  users: number;
  disabledUsers: number;
  devices: number;
  redemptions: number;
  activeGrants: number;
  disabledModules: number;
  /** P3 待确认收款订单数（getStats 返回，AdminPanel 徽标与 OverviewTab 共用） */
  pendingPayOrders: number;
}

export interface ApiCatalogView {
  endpoints: { method: string; path: string; guard: string; rateLimit: string; description: string }[];
  rateLimits: Record<string, string>;
  configIssues: { level: 'blocker' | 'warning'; code: string; message: string }[];
  engines: { name: string; status: string; detail?: string }[];
}

// ─── R15 用户画像类型（与 server/routes/admin.ts 返回结构对齐） ───

/** 画像聚合快照（对齐 server/data_store.ts UserProfileSummary） */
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
  /** 活跃时段分布（24 桶，按当地小时计数） */
  activeHours?: number[];
  lastSeen: number;
}

/** 活动明细行（对齐 server/data_store.ts UserActivityRecord） */
export interface UserActivityView {
  ts: number;
  userId: string;
  sessionId?: string;
  type: 'stay' | 'input' | 'calc' | 'map' | 'layout' | 'geo' | 'request' | 'safety';
  path?: string;
  status?: number;
  durationMs?: number;
  ip?: string;
  ipRegion?: string;
  bodyDigest?: string;
  payload?: Record<string, unknown>;
}

/** 用户画像详情（GET /api/admin/users/:userId/profile → { user }） */
export interface UserProfileView {
  userId: string;
  name: string;
  phone?: string;
  email?: string;
  createdAt: number;
  status: 'active' | 'disabled';
  profile: UserProfileSummary | null;
  recentActivity: UserActivityView[];
}

/** 全量画像列表与汇总（GET /api/admin/analytics/users） */
export interface AnalyticsUsersView {
  profiles: UserProfileSummary[];
  summary: {
    users: number;
    totalRequests: number;
    totalStayMs: number;
    avgStayMs: number;
    totalInput: number;
    totalCalc: number;
    totalMap: number;
    topRegions: { region: string; count: number }[];
  };
}
