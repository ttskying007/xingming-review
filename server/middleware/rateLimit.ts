/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 发布前体检 — 通用内存滑动窗口限流中间件
 *  - 进程级单实例假设（与 auth.ts 登录限流同约定）；重启即清零
 *  - 窗口滑动：每次请求以"当前时刻 - windowMs"为界清理过期计数
 *  - 命中上限返回 429 + Retry-After；keyFn 决定限流粒度（默认 IP）
 *  - 纯内存实现、零依赖，便于单测（可注入 now）
 */

import type { Request, Response, NextFunction, RequestHandler } from 'express';

/**
 * 限流粒度 IP：
 *  - TRUST_PROXY=1|true 时采信 x-forwarded-for 最左条目（nginx/Cloudflare 反代场景，取真实客户端）；
 *  - 否则直接 socket 地址（Express req.ip 默认即 socket.remoteAddress；不采信 xff 防伪造头绕过限流）。
 */
function rateLimitClientIp(req: Request): string {
  const trust = process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true';
  const fallback = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!trust) return fallback;
  const xff = req.headers['x-forwarded-for'];
  const chain = (typeof xff === 'string' ? xff : Array.isArray(xff) ? xff.join(',') : '')
    .split(',').map(s => s.trim()).filter(Boolean);
  return chain[0] || fallback;
}

export interface RateLimiterOptions {
  /** 窗口时长 ms */
  windowMs: number;
  /** 窗口内最大请求数 */
  max: number;
  /** 限流粒度 key（默认 req.ip） */
  keyFn?: (req: Request) => string;
  /** 限流时返回的提示文案 */
  message?: string;
  /** 时钟注入（单测用） */
  now?: () => number;
  /** 测试钩子：创建时注册的 buckets 实例（供测试重置，生产勿用） */
  __registerBucket?: (buckets: Map<string, WindowEntry>) => void;
}

/**
 * 测试隔离：所有已创建的限流桶注册表（仅当 opts.__registerBucket 传入时注册）。
 * 供 vitest 全量并发下跨文件共享限流器单例时重置，避免 429 断言被其他测试先行消耗。
 */
/** 测试隔离：所有已创建的限流桶注册表（仅当 opts.__registerBucket 传入时注册）。
 * 供 vitest 全量并发下跨文件共享限流器单例时重置，避免 429 断言被其他测试先行消耗。
 */
const TEST_BUCKET_REGISTRY = new Set<Map<string, WindowEntry>>();

export function resetRateLimitBucketsForTest(): void {
  for (const b of TEST_BUCKET_REGISTRY) b.clear();
  TEST_BUCKET_REGISTRY.clear();
}

interface WindowEntry {
  count: number;
  /** 窗口起点（滑动：只保留 windowMs 内的计数） */
  windowStart: number;
}

/** 工厂：创建 Express 限流中间件（返回可直接挂 app.use 的 handler） */
export function createRateLimiter(opts: RateLimiterOptions): RequestHandler {
  const { windowMs, max, keyFn = rateLimitClientIp, message = '请求过于频繁，请稍后再试', now = Date.now, __registerBucket } = opts;
  const buckets = new Map<string, WindowEntry>();
  // B878：无条件注册进测试隔离注册表（生产无影响：reset 仅测试调用）
  TEST_BUCKET_REGISTRY.add(buckets);

  // 周期清理（防 map 无限增长：每窗口长度清理一次过期 key）
  const timer = setInterval(() => {
    const t = now();
    for (const [k, entry] of buckets) {
      if (t - entry.windowStart > windowMs) buckets.delete(k);
    }
  }, Math.max(windowMs, 1000));
  timer.unref?.(); // 不阻塞进程退出

  return (req: Request, res: Response, next: NextFunction) => {
    const key = keyFn(req);
    const t = now();
    let entry = buckets.get(key);
    if (!entry || t - entry.windowStart > windowMs) {
      entry = { count: 0, windowStart: t };
      buckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.windowStart + windowMs - t) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfter)));
      return res.status(429).json({ error: message, retryAfter });
    }
    return next();
  };
}

/** 各端点组的限流参数（从宽起步：日志观察后收紧） */
export const RATE_LIMITS = {
  /** 命理推算类：重计算端点，防刷 */
  analyze: createRateLimiter({ windowMs: 60_000, max: 60, message: '命理分析请求过于频繁（60 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** 风水分析类 */
  fengshui: createRateLimiter({ windowMs: 60_000, max: 60, message: '风水分析请求过于频繁（60 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** 地理数据代理（外部 API 中转，防被当代理刷） */
  geo: createRateLimiter({ windowMs: 60_000, max: 120, message: '地理数据请求过于频繁（120 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** 地图瓦片代理：单瓦片高频（地图平移/缩放每秒数十次），独立且放宽上限；代理不可用时前端已自动回退直连 */
  tiles: createRateLimiter({ windowMs: 60_000, max: 600, message: '地图瓦片请求过于频繁（600 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** 分析历史写入：登录用户反复 PUT 可撑爆 history_data.json，独立限流（仅 PUT） */
  history: createRateLimiter({ windowMs: 60_000, max: 30, message: '历史记录保存过于频繁（30 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** 分析历史读取：列表/单条（含 resultFull 全量，读盘+序列化成本高），较宽独立限流防刷 */
  historyRead: createRateLimiter({ windowMs: 60_000, max: 120, message: '历史记录读取过于频繁（120 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** AI 圆桌会议：多 LLM 调用成本高，独立限流（不复用 geo，避免挤占地理代理配额） */
  roundtable: createRateLimiter({ windowMs: 60_000, max: 6, message: '圆桌会议过于频繁（6 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /**
   * B3524：AI 解读/验证类端点此前**没有任何限流**（只有全局登录守卫）——
   * 登录用户（或泄露的探针账号）可以无上限地调用 LLM，直接烧上游额度；
   * 实测 `/api/interpret` 单次会串多个端点重试、耗时 11–70s。
   */
  aiInterpret: createRateLimiter({ windowMs: 60_000, max: 6, message: 'AI 解读请求过于频繁（6 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  aiVerify: createRateLimiter({ windowMs: 60_000, max: 6, message: 'AI 验证请求过于频繁（6 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** 问题诊断是多步 LLM（实测单次 58s），给更紧的配额 */
  aiDiagnose: createRateLimiter({ windowMs: 60_000, max: 3, message: '问题诊断过于频繁（3 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
  /** AI 聊天：对话式，允许更频繁，但仍需上限防刷 */
  aiChat: createRateLimiter({ windowMs: 60_000, max: 30, message: 'AI 对话过于频繁（30 次/分钟），请稍后再试', __registerBucket: (b) => TEST_BUCKET_REGISTRY.add(b) }),
} as const;

/** R10 后台管理：限流配置快照（与 RATE_LIMITS 同步维护，供管理页只读展示） */
export const RATE_LIMIT_DESC: Record<string, string> = {
  analyze: '60 次/分钟（/api/analyze、/api/calculate、/api/license）',
  fengshui: '60 次/分钟（/api/fengshui）',
  geo: '120 次/分钟（/api/geo）',
  tiles: '600 次/分钟（/api/tiles 瓦片代理，独立于 geo 限流）',
  history: '30 次/分钟（PUT /api/history 历史写入，登录用户防刷）',
  historyRead: '120 次/分钟（GET /api/history 历史读取，登录用户防刷）',
  /**
   * B5120 —— **上一行之后原来少了 `roundtable`**。
   * `RATE_LIMITS` 里明明有 `roundtable: createRateLimiter({ max: 6, … })`（AI 圆桌，多 LLM 调用），
   * 而这份"与 RATE_LIMITS 同步维护"的后台快照没有它 ⇒ 运维在管理页看不到这个最贵的桶。
   * 同 B5119（端点清单把有鉴权的标成无鉴权）：**手工维护的清单迟早漂移**。
   */
  roundtable: '6 次/分钟（POST /api/roundtable，多 LLM 调用；独立桶，不挤占 geo 配额）',
  aiInterpret: '6 次/分钟（POST /api/interpret，单次触发 LLM）',
  aiVerify: '6 次/分钟（POST /api/verify，本地校验 + LLM）',
  aiDiagnose: '3 次/分钟（POST /api/diagnose，多步 LLM，单次约 1 分钟）',
  aiChat: '30 次/分钟（POST /api/chat，对话式）',
};
