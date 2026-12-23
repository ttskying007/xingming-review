/**
 * B1416 — 401 失败自动节流（凭据扫描防护）
 *
 * 背景：B1416 运行日志实测（user_activity-20260923）：单 IP 49 分钟 77 笔 401
 * （/api/fs/exec env 命令、/api/graphql 内省、/api/v1/settings 等配置探测），
 * 均不在 B1105 scan_block 黑名单内，且鉴权层 401 之后无节流——同一 IP 可无限
 * 重试不同凭据/路径（凭据爆破与指纹扫描不受限）。
 *
 * 策略：内存滑窗计数 —— 同一 IP 在 windowMs 内产生 >= max 401 后进入 banMs
 * 冷却期，冷却期内请求直接 429（挂载在 body 解析/活动日志之前，零解析零日志
 * 成本）。窗口与冷却均惰性过期，无定时器。与 B1105 互补：黑名单挡已知指纹，
 * 本节流挡未知路径的重复失败。
 */
import type { Request, Response, NextFunction } from "express";

export interface AuthFailThrottleOptions {
  /** 窗口内允许的 401 最大次数（超过即封禁），默认 20 */
  max?: number;
  /** 滑窗长度 ms，默认 60_000 */
  windowMs?: number;
  /** 封禁冷却时长 ms，默认 600_000（10 分钟） */
  banMs?: number;
}

interface ThrottleState {
  fails: number[]; // 401 时间戳列表（滑窗内）
  banUntil: number; // 0 = 未封禁
}

export function createAuthFailThrottle(options: AuthFailThrottleOptions = {}) {
  const max = options.max ?? 20;
  const windowMs = options.windowMs ?? 60_000;
  const banMs = options.banMs ?? 600_000;
  const states = new Map<string, ThrottleState>();

  function keyOf(req: Request): string {
    return req.socket?.remoteAddress || req.ip || "unknown";
  }

  function getState(key: string, now: number): ThrottleState {
    let s = states.get(key);
    if (!s) {
      s = { fails: [], banUntil: 0 };
      states.set(key, s);
    }
    if (s.banUntil > 0 && s.banUntil <= now) s.banUntil = 0; // 惰性解封
    s.fails = s.fails.filter((t) => t > now - windowMs); // 惰性滑窗收缩
    return s;
  }

  /**
   * **B5155 —— 健康探针与预检请求不参与封禁。**
   *
   * 现场（本机实测，2026-11-27）：跑「未鉴权访问矩阵」（118 个路由）时，60 秒内产生 33 个 401
   * ⇒ 触发 20 次阈值 ⇒ 本机 IP 被封 **10 分钟**，此后连 `GET /api/health` 都是
   * `429 {"error":"Too Many Requests"}`。
   *
   * 后果不止是「我被封了」：
   * 1. `patrol:health` / `verify:prod` 都读 `/api/health` ⇒ 会被算成「站点不可达」（**假故障**）；
   * 2. 同一出口 IP 后的**所有人**（家庭/小办公室 NAT）会一起被锁 10 分钟；
   * 3. 一个过期 token 的客户端重试循环就足以触发它（前端每次失败都会 401）。
   *
   * `/api/health` 没有任何可爆破的凭据，且是监控/自证的唯一入口 ⇒ 从节流里排除。
   * **不排除任何带数据的路由**：封禁策略本身不变（20 次 401 / 60s ⇒ 10 分钟）。
   */
  const EXEMPT_PATHS = new Set(['/api/health', '/api/health/', '/healthz']);

  return function authFailThrottle(req: Request, res: Response, next: NextFunction): void {
    // 预检请求不带凭据，也不该被算作爆破尝试
    if (req.method === 'OPTIONS') return next();
    if (EXEMPT_PATHS.has(String(req.path || ''))) return next();
    const now = Date.now();
    const key = keyOf(req);
    const s = getState(key, now);
    if (s.banUntil > now) {
      res.status(429).json({ error: "Too Many Requests" });
      return;
    }
    res.on("finish", () => {
      if (res.statusCode !== 401) return;
      const st = getState(key, Date.now());
      st.fails.push(Date.now());
      if (st.fails.length >= max) {
        st.banUntil = Date.now() + banMs;
        st.fails = [];
      }
    });
    next();
  };
}
