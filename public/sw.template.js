/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 星命易学平台 — Service Worker（模板）
 * 本文件是 SW 源码模板：构建时由 scripts/inject_sw_version.ts 将 __SW_VERSION__
 * 占位符替换为版本号后写入 public/sw.js（构建产物）。
 * 缓存策略：HTML/JS/CSS/Worker 使用 network-first（确保代码更新即时生效），其他静态资源 cache-first
 */

// 缓存版本号由构建脚本注入：`xmsy-<git hash>`。
// 每次构建版本变化 → 激活时自动清理旧缓存（见下方 activate），避免发布后缓存陈旧资源。
const CACHE_NAME = 'xmsy-__SW_VERSION__';
const STATIC_ASSETS = ['/', '/index.html'];

// 安装时只缓存静态资源
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

// 激活时清理旧缓存（包括 xmsy-v2 等历史版本）
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// fetch事件：HTML/JS/CSS 使用 network-first，其他同源资源 cache-first
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 外部API请求直接放行，不拦截
  if (url.origin !== self.location.origin) {
    return;
  }

  // 同源 API（/api/*）也直接放行，避免鉴权状态/授权目录等业务响应被 SW 缓存导致陈旧（如 userEnforce 开关变更后仍读到旧值）
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  const request = event.request;

  // HTML 导航请求：network-first，确保用户总是看到最新页面
  // B2704（b2770 锚演进回模板源）：缓存前校验 body 含 /src/main.tsx（dev index 特征）则不写缓存——
  // 防 dev index.html 落入生产缓存后动态 import 全 404（2026-10-08 xm365.top cesium_integration.ts 加载失败事故）。
  // 注：此防御必须写在 sw.template.js（源），写 public/sw.js（生成物）会被每次构建覆盖丢失（b2770 回归根因）。
  const isDevIndexHtml = (html) => typeof html === 'string' && html.includes('/src/main.tsx');
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request).then(response => {
        const clone = response.clone();
        clone.text().then(html => {
          if (!isDevIndexHtml(html)) {
            caches.open(CACHE_NAME).then(cache => cache.put(request, new Response(html, {
              status: response.status,
              statusText: response.statusText,
              headers: response.headers,
            })));
          }
        }).catch(() => { /* 非 HTML body 或读取失败：不缓存 */ });
        return response;
      }).catch(() => caches.match(request))
    );
    return;
  }

  // JS/CSS/模块/Worker 资源：network-first，确保代码更新即时生效
  // 注：Web Worker（如 yin_analysis_worker）若走 cache-first 会导致分析引擎更新后用户仍运行旧代码
  if (request.destination === 'script' || request.destination === 'style' || request.destination === 'worker' || request.destination === 'sharedworker') {
    event.respondWith(
      fetch(request).then(response => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
        }
        return response;
      }).catch(() => caches.match(request))
    );
    return;
  }

  // 其他同源静态资源：cache-first
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok && request.method === 'GET') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, clone));
        }
        return response;
      });
    })
  );
});
