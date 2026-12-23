/**
 * B2595 功能页首次跳转慢治理 —— 悬停预取面板模块（用户反馈批）
 *
 * 背景（2026-10-09 用户反馈）：首页展示很快，跳转功能页面（八字/紫微/风水等）十分慢。
 * 根因：App.tsx 面板全部 lazyWithRetry(() => import(...))——
 *   - dev：首次切面板触发该面板全依赖树的按需转换（数百模块瀑布，含 cesium/three/引擎大图）；
 *   - prod：首次切面板才发起 chunk 网络请求（隧道/远距离 RTT 放大）。
 *
 * 方案：导航按钮 onMouseEnter/hover 与 onTouchStart 时预取目标面板 chunk：
 *   - dev：Vite dev server 提前转换模块图（悬停→点击间隙数百 ms，已消大部分瀑布）；
 *   - prod：浏览器提前 fetch chunk（浏览器 import 缓存去重，点击时命中）。
 *   预取失败静默（预取只是加速，不改变点击语义）；同一 key 只预取一次（Set 去重）。
 *
 * 与 lazyWithRetry 兼容：预取与 React.lazy 用同一 loader 闭包 → Vite/浏览器模块缓存
 * 命中同一次转换/同一个 chunk，lazy 挂载时零等待（或仅剩微任务级合并）。
 */
import { PANEL_PREFETCH_LOADERS } from "./panel_prefetch_map.ts";

const prefetched = new Set<string>();

/**
 * B3732 — **预取要看网络条件**（省流量 / 弱网时不要偷偷下载 8MB）。
 *
 * 实测（`scripts/probe_b3730_first_load_bundle.mjs`）：首页 `load` 之后，
 * 空闲预热会陆续发出 **64 个请求（其中引擎/条文/3D chunk 17 个）**。
 * 这在 WiFi 上是好事（面板首开更快），但在**移动流量 / 省流量模式 / 2G** 上是纯浪费，
 * 而且会与分析请求抢带宽。
 *
 * 判据（`navigator.connection`，不支持就不限制）：
 *   - `saveData === true` → **一律不预取**（用户已明确要求省流量）；
 *   - `effectiveType` 为 `slow-2g` / `2g` → **不做空闲预热**（悬停预取仍保留：那是用户意图）。
 */
export type PrefetchNetwork = { saveData?: boolean; effectiveType?: string };

let netOverride: PrefetchNetwork | null = null;

/** 测试注入（生产代码从不调用） */
export function setPrefetchNetworkForTest(net: PrefetchNetwork | null): void {
  netOverride = net;
}

function readNetwork(): PrefetchNetwork {
  if (netOverride) return netOverride;
  const nav = (typeof navigator !== 'undefined' ? navigator : undefined) as unknown as
    { connection?: { saveData?: boolean; effectiveType?: string } } | undefined;
  const c = nav?.connection;
  return { saveData: c?.saveData === true, effectiveType: c?.effectiveType };
}

/**
 * B3734：**分析进行中暂停空闲预热**。
 *
 * 依据 B3704 的实测：一次阴宅分析的 12–18s 里，`/api/dem/elevation` 3,986ms、`/api/geo/reverse` 3,004ms、
 * 卫星瓦片 ~3.9s —— **大半时间在等网络**。而空闲预热正在同时下 64 个 chunk，
 * 两者抢同一条链路/同一个连接池，等于给正在等的请求添堵。
 * 预热本来就是"以后可能用得上"，晚几秒没有任何损失 → 分析结束后继续。
 */
let analysisActive = false;

/** 由 App 在 `loading` 变化时调用（分析进行中 → 暂停空闲预热） */
export function setPrefetchPaused(paused: boolean): void {
  analysisActive = paused;
}

/** 测试/观测用 */
export function prefetchDebugState(): { paused: boolean; prefetched: number } {
  return { paused: analysisActive, prefetched: prefetched.size };
}

/** 悬停/触摸预取是否允许（只看"省流量"：用户已经指向了那个面板） */
export function hoverPrefetchAllowed(): boolean {
  return readNetwork().saveData !== true;
}

/** 空闲预热是否允许（省流量 或 2G 以下 → 不预热） */
export function idlePrefetchAllowed(): boolean {
  const n = readNetwork();
  if (n.saveData === true) return false;
  const slow = n.effectiveType === 'slow-2g' || n.effectiveType === '2g';
  return !slow;
}

/** 预取单个面板 chunk（幂等；失败静默；模块缓存命中后 lazy 零等待） */
export function prefetchPanel(key: string): void {
  if (!hoverPrefetchAllowed()) return;   // B3732：省流量模式不预取
  if (prefetched.has(key)) return;
  const load = (PANEL_PREFETCH_LOADERS as Record<string, () => Promise<unknown>>)[key];
  if (!load) return;
  prefetched.add(key);
  // 不 await：悬停即后台拉取，失败无需用户感知（点击时 lazyWithRetry 自带重试兜底）
  void load().catch(() => {
    // 预取失败清出集合，允许下次悬停重试
    prefetched.delete(key);
  });
}

/** 批量预取（App 空闲预热入口；requestIdleCallback 不可用时 setTimeout 兜底） */
export function prefetchPanels(keys: string[], staggerMs = 400): void {
  if (typeof window === "undefined") return;
  // B3732：省流量 / 2G 以下不做空闲预热（实测这条路径会拉 64 个请求、含 17 个引擎/条文/3D chunk）
  if (!idlePrefetchAllowed()) return;
  const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
  const schedule = idle ? (cb: () => void) => window.requestIdleCallback!(cb) : (cb: () => void) => window.setTimeout(cb, 800);
  let i = 0;
  const step = () => {
    if (i >= keys.length) return;
    // B3734：分析进行中 → 让路（500ms 后再看，不丢弃队列）
    if (analysisActive) {
      window.setTimeout(step, 500);
      return;
    }
    prefetchPanel(keys[i++]);
    if (i < keys.length) window.setTimeout(step, staggerMs);
  };
  schedule(step);
}

/**
 * 悬停/触摸预取事件 props（SideNav 导航按钮用）：
 *   <button {...hoverPrefetchProps(item.key)} ...>
 */
export function hoverPrefetchProps(key: string): {
  onMouseEnter: () => void;
  onFocus: () => void;
  onTouchStart: () => void;
} {
  return {
    onMouseEnter: () => prefetchPanel(key),
    onFocus: () => prefetchPanel(key),
    onTouchStart: () => prefetchPanel(key),
  };
}
