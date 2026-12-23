import {StrictMode} from 'react';
import { logger } from './utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import ErrorBoundary from './components/ErrorBoundary.tsx';
import AuthGate from './components/auth/AuthGate.tsx';
import AdminRoute from './components/admin/AdminRoute.tsx';
import {ensureBrowserCompat} from './utils/browser_compat.ts';
import './index.css';

import { isChunkLoadFailure, reloadOnceForStaleChunk } from "./utils/chunk_reload.ts"; // B995：陈旧 chunk 自愈
// ── A10 旧内核兼容垫片（ResizeObserver/IntersectionObserver；360/QQ 兼容模式、Chromium <64）──
if (typeof window !== 'undefined') {
  try { ensureBrowserCompat(); } catch { /* 极端环境：降级失败不影响启动 */ }
}

// ── 残留表单草稿清理：历史版本表单组件曾以 text-field-content-* 前缀写入 localStorage，
// 源码已移除写入点，此处启动时一次性清除遗留 key（DevTools Application 仍可见时属 Service Worker 缓存，可手动清站点数据）
if (typeof window !== "undefined") {
  try {
    const doomed = Object.keys(localStorage).filter((k) => k.startsWith("text-field-content-"));
    doomed.forEach((k) => localStorage.removeItem(k));
  } catch { /* 隐私模式/配额异常：静默跳过，不影响应用启动 */ }
}

// Intercept harmless Vite/WebSocket errors
if (typeof window !== "undefined") {
  let wsDegradedLogged = false;
  const isBenignError = (msg: string) => {
    return (
      msg.includes("Script error.") ||
      msg.includes("WebSocket") ||
      msg.includes("websocket") ||
      msg.includes("vite") ||
      msg.includes("HMR") ||
      msg.includes("connection closed")
    );
  };
  window.addEventListener("error", (e) => {
    const msg = e.message || "";
    if (isBenignError(msg)) {
      // 评审日志：WS/HMR 失败不再完全吞掉，限频一次记录（便于诊断隧道断连）
      if (!wsDegradedLogged && (msg.includes("WebSocket") || msg.includes("HMR") || msg.includes("vite"))) {
        wsDegradedLogged = true;
        console.warn("[WS] HMR 连接异常（已静默，不影响页面功能；可通过 DISABLE_HMR=true 禁用）", msg);
      }
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
  window.addEventListener("unhandledrejection", (e) => {
    const msg = e.reason instanceof Error ? e.reason.message : String(e.reason);
    if (isBenignError(msg)) {
      if (!wsDegradedLogged && (msg.includes("WebSocket") || msg.includes("HMR") || msg.includes("vite"))) {
        wsDegradedLogged = true;
        console.warn("[WS] HMR 连接异常（已静默）", msg);
      }
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);
}

// ── 偶发渲染错误治理：动态 import 失败降级提示 ──
// 懒加载面板失败已被 LazyPanelBoundary 兜住（显示重试/刷新按钮），不会白屏；
// 此处记录一次性降级日志（含 chunk URL/页面/时间戳），便于排查隧道/网络抖动导致的模块加载失败。
if (typeof window !== "undefined") {
  let degraded = false;
  const isImportError = (msg: string) =>
    msg.includes("Failed to fetch dynamically imported module") ||
    msg.includes("Failed to fetch dynamically imported") ||
    msg.includes("dynamically imported module");
  window.addEventListener("error", (e) => {
    const msg = e.message || "";
    // B995：陈旧 chunk（会话中途跨部署）→ 一次性整页重载自愈（先于降级提示）
    if (isChunkLoadFailure(msg) && reloadOnceForStaleChunk(msg)) {
      console.warn(`[StaleChunk] ${new Date().toISOString()} 检测到陈旧 chunk，已自动整页重载一次。`);
      return;
    }
    if (isImportError(msg) && !degraded) {
      degraded = true;
      console.warn(
        `[LazyPanel] ${new Date().toISOString()} 动态 import 失败（网络/隧道抖动），面板将显示重试按钮而非崩溃。`,
        `chunk=${msg.split(":")[1]?.trim() ?? msg}`,
        `href=${location.href}`,
        "生产环境建议使用构建产物部署（npm run build && npm start）。"
      );
    }
  }, true);

  // B3509：上面只监听 `error` 事件 —— 而 `React.lazy(() => import(...))` 失败是以
  // **未处理的 Promise 拒绝** 形式抛出的（线上 2026-10-22 实测：`pageerror: TypeError:
  // Failed to fetch dynamically imported module: /assets/report-*.js` 出现 5 次，页面停在
  // 505 字符骨架、自愈从未触发）。这里补齐另外两条通道：
  //   ① `vite:preloadError`（Vite 预加载失败的专用事件，可 preventDefault 阻止冒泡）
  //   ② `unhandledrejection`（动态 import 拒绝的通用通道）
  const trySelfHeal = (msg: string, ev?: { preventDefault?: () => void }) => {
    if (!isChunkLoadFailure(msg)) return false;
    if (!reloadOnceForStaleChunk(msg)) return false;
    console.warn(`[StaleChunk] ${new Date().toISOString()} 检测到陈旧 chunk（${msg.slice(0, 120)}），已自动整页重载一次。`);
    try { ev?.preventDefault?.(); } catch { /* 忽略 */ }
    return true;
  };
  window.addEventListener('vite:preloadError', (e) => {
    const ev = e as Event & { payload?: { message?: string } };
    trySelfHeal(ev.payload?.message ?? 'dynamically imported module', ev);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = (e as PromiseRejectionEvent).reason;
    const msg = typeof reason === 'string' ? reason : String(reason?.message ?? reason ?? '');
    trySelfHeal(msg, e as unknown as { preventDefault?: () => void });
  });
}

// ── 构建版本守卫：跨部署旧 chunk 残留会话自动整页重载一次 ──
// 用户实测：同一会话跨一次部署，懒加载面板仍是旧代码（新旧两个 chunk 混跑），
// 导致"修复不生效"假象。index.html 的 build-id meta 由 inject_sw_version.ts
// 构建时注入；启动时与 localStorage 上次记录比对，不一致则重载（带一次性标记防循环）。
if (typeof window !== 'undefined') {
  try {
    const current = document.querySelector('meta[name="build-id"]')?.getAttribute('content') ?? '';
    const KEY = 'xmsy_build_id_seen';
    const seen = localStorage.getItem(KEY);
    if (current && seen && seen !== current && !sessionStorage.getItem('xmsy_reloaded_for_' + current)) {
      sessionStorage.setItem('xmsy_reloaded_for_' + current, '1');
      logger.debug('version', `[Version] 检测到新构建（${seen} → ${current}），自动刷新以加载最新代码`);
      location.reload();
    }
    if (current) localStorage.setItem(KEY, current);
  } catch { /* 隐私模式/异常静默跳过 */ }
}

// ── PWA: Service Worker 注册 ──────────────────────────────────
// dev 模式（Vite middleware）不注册 SW：SW 会拦截并缓存 dev 模块请求（@fs 动态 import），
// 隧道断连时缓存陈旧模块引发 HMR 混乱与渲染异常。
// 生产模式（/assets/* 静态资源）注册 SW，配合 network-first 提供离线缓存与断连兜底。
// 判定：import.meta.env.DEV 为构建期常量（Vite 编译时替换，最可靠）；
// 保留 location 检测作为非 Vite 场景兜底（若页面 URL 含 /@fs/ 或 /@vite/ 也视为 dev）。
const isViteDev = typeof import.meta !== 'undefined' && import.meta.env?.DEV === true;
const isFsDevUrl = typeof location !== 'undefined' && (location.href.includes('/@fs/') || location.href.includes('/@vite/') || location.pathname.includes('/@'));
if ('serviceWorker' in navigator && !isViteDev && !isFsDevUrl) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(console.error);
  });
} else if ('serviceWorker' in navigator) {
  // dev 会话注销残留 SW：防止先前 prod 注册的旧 SW 在 dev 会话中拦截请求读
  // prod 时代缓存（cache-first 资源会命中旧 CACHE_NAME，表现为「源码改了前端无变化」）
  navigator.serviceWorker.getRegistrations()
    .then((rs) => rs.forEach((r) => r.unregister()))
    .catch(() => { /* 无残留 SW 或权限异常，静默 */ });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      {/* R10：#/admin 分发到独立后台管理页（绕过用户登录门禁），其余路径渲染主应用 */}
      <AdminRoute>
        <AuthGate>
          <App />
        </AuthGate>
      </AdminRoute>
    </ErrorBoundary>
  </StrictMode>,
);
