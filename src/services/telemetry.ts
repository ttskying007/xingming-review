/**
 * R15 需求⑤ — 前端行为上报工具（页面停留 + 面板结构化行为）
 *
 * 契约对齐 server/routes/telemetry.ts：
 *   - type 白名单 stay/input/calc/map/layout/geo；
 *   - 登录态随 Authorization Bearer 头携带（服务端据此归属 userId），
 *     未登录以 sessionId 标识（服务端记 anonymous + sessionId）；
 *   - IP 归属一律服务端解析，本工具不采集/不上报客户端 IP。
 *
 * 用法：
 *   reportActivity('calc', { engine: 'yang', sitting, facing })      // 面板提交成功回调
 *   reportActivity('map', { site: 'yin', lat, lng, zoom })           // 地图交互（已节流）
 *   initPageStayTracking('fengshui-yang')                            // 页面停留（App 级挂载一次）
 *
 * 静默失败：网络异常/服务不可达一律不抛错、不影响业务主流程。
 */

import { useLicenseStore } from '../stores/licenseStore.ts';

/** 上报行为类型（与服务端 TELEMETRY_TYPES 对齐） */
export type TelemetryType = 'stay' | 'input' | 'calc' | 'map' | 'layout' | 'geo';

const SID_KEY = 'xmsy_telemetry_sid';
/** map 类型事件节流窗口（地图拖动/缩放高频触发，2s 内仅报一次） */
const MAP_THROTTLE_MS = 2000;

let sessionIdCache: string | null = null;
let lastMapReportAt = 0;
let stayStartedAt = Date.now();

/** 会话标识（首访生成并持久化；未登录页停留也以此归组统计） */
export function getTelemetrySessionId(): string {
  if (sessionIdCache) return sessionIdCache;
  try {
    const existing = localStorage.getItem(SID_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) {
      sessionIdCache = existing;
      return existing;
    }
  } catch { /* localStorage 不可用时退化为内存会话 */ }
  const sid =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : Array.from({ length: 32 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  sessionIdCache = sid;
  try { localStorage.setItem(SID_KEY, sid); } catch { /* 静默 */ }
  return sid;
}

/**
 * B3601：上报载荷安全序列化（DOM → `<TAG>`、循环 → `[Circular]`），永不抛错
 */
function safeTelemetryJson(value: unknown): string {
  const seen = new WeakSet<object>();
  return JSON.stringify(value, (_k, v) => {
    if (v && typeof v === 'object') {
      const node = v as { nodeType?: unknown; nodeName?: unknown };
      if (typeof node.nodeType === 'number' && typeof node.nodeName === 'string') return `<${node.nodeName}>`;
      if (seen.has(v as object)) return '[Circular]';
      seen.add(v as object);
    }
    return v;
  });
}

/**
 * 发送行为上报（fetch keepalive 优先，可携带 Authorization 头归户；永不 reject）
 * 仅页面卸载场景（pagehide/visibilitychange→hidden）以 sendBeacon 兜底——
 * beacon 的 Blob 无法携带自定义头，此时 token 已不可依赖，stay 事件以 sessionId 归组即可。
 */
export function reportActivity(type: TelemetryType, payload?: Record<string, unknown>, page?: string, beacon = false): void {
  try {
    // B3601：安全序列化——原来直接 `JSON.stringify`，一旦 payload 里混进 DOM 节点/循环结构，
    // 整条事件会被 `catch {}` 静默丢弃（日志里看不到、数据也没了）。宁可丢细节，不可丢事件。
    const body = safeTelemetryJson({
      type,
      ...(page ? { page } : {}),
      sessionId: getTelemetrySessionId(),
      ...(payload ?? {}),
    });
    const { token } = useLicenseStore.getState();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    // 常规调用一律 fetch keepalive（keepalive 请求在页面销毁后仍会送达，且带 Authorization 头）；
    // 卸载场景 sendBeacon 兜底（丢头可接受，保证 stay 事件送达）。
    if (beacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      if (navigator.sendBeacon('/api/telemetry/activity', blob)) return;
    }
    void fetch('/api/telemetry/activity', { method: 'POST', headers, body, keepalive: true })
      .catch(() => { /* 静默失败 */ });
  } catch { /* 任何异常不阻塞业务 */ }
}

/** 地图交互上报（type: map；节流窗口内合并，防拖动风暴刷量） */
export function reportMapActivity(site: 'yin' | 'yang' | 'store', lat: number | undefined, lng: number | undefined, zoom?: number): void {
  const now = Date.now();
  if (now - lastMapReportAt < MAP_THROTTLE_MS) return;
  lastMapReportAt = now;
  reportActivity('map', {
    site,
    ...(lat != null && Number.isFinite(lat) ? { lat: Number(lat.toFixed(5)) } : {}),
    ...(lng != null && Number.isFinite(lng) ? { lng: Number(lng.toFixed(5)) } : {}),
    ...(zoom != null && Number.isFinite(zoom) ? { zoom: Math.round(zoom * 10) / 10 } : {}),
  });
}

/** 页面停留上报（pagehide/visibilitychange 触发；App 级调用一次即可） */
export function initPageStayTracking(page: string): () => void {
  const report = () => {
    const durationMs = Date.now() - stayStartedAt;
    if (durationMs < 500) return; // <0.5s 视为误触/刷新，不产生噪音
    stayStartedAt = Date.now();
    // visibilitychange→hidden / pagehide 属卸载场景：sendBeacon 兜底（无法携带 Authorization 头）
    const unloading = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    reportActivity('stay', { durationMs }, page, unloading);
  };
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('pagehide', report);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') report();
  });
  return () => {
    window.removeEventListener('pagehide', report);
    document.removeEventListener('visibilitychange', report);
  };
}
