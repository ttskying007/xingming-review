/**
 * R15 需求⑤ — 行为采集端点（页面停留 + 面板结构化上报）
 *
 * 接入：
 *   - 前端 navigator.sendBeacon POST /api/telemetry/activity（pagehide 时上报停留时长）；
 *   - 各面板提交成功后同步上报结构化行为（type: input/calc/map/layout/geo + payload）。
 *
 * 安全约束：
 *   - type 白名单（stay/input/calc/map/layout/geo），durationMs 限 0~24h；
 *   - IP 一律服务端解析（parseClientIp + resolveIpRegion），忽略客户端上报的 ip 字段；
 *   - payload 键数/字符串长度收敛 + 总长限制（防滥用）；
 *   - userEnforce 开启时本路由放行白名单（未登录页停留以 sessionId 标识统计）。
 */

import { Router, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { verifyToken } from '../license_core.ts';
import { jwtSecret } from '../middleware/authGuard.ts';
import { recordActivity, type ActivityType } from '../data_store.ts';
import { currentRequestContext, isProbeContext } from '../request_context.ts';   // B4957
import { parseClientIp, resolveIpRegion, SENSITIVE_KEYS, summarizeUa } from '../middleware/activityLog.ts';   // B5177：非 request 行也记 ua


/**
 * B4957 —— **探针判定用与 `server_errors` 同一套口径**（B3694/B4361/B4379）：
 * `currentRequestContext()` + `isProbeContext()`（UA / `x-probe-name` / 探针账号 / 本仓出站 UA）。
 */
function isProbeRequest(): boolean {
  const ctx = currentRequestContext();
  const ids = String(process.env.LOG_PROBE_USER_IDS ?? process.env.HISTORY_IGNORE_USERS ?? 'u_mv1yg78j_ip1kp9tu')
    .split(',').map((x) => x.trim()).filter(Boolean);
  const devs = String(process.env.HISTORY_IGNORE_DEVICE_PREFIXES ?? 'probe-')
    .split(',').map((x) => x.trim()).filter(Boolean);
  return isProbeContext(ctx, new Set(ids), devs);
}

const TELEMETRY_TYPES: readonly ActivityType[] = ['stay', 'input', 'calc', 'map', 'layout', 'geo'];
const MAX_STAY_MS = 24 * 3600 * 1000;
/** B1409：stay 单页停留钳制 1h——后台标签页残留会把 durationMs 推到 1~14h
 * （20260919-22 实录 11 条 >1h，最长 13.8h），污染 avgStayMs/停留分布统计。
 * 超限时截断并诚实标注 payload.stayCapped=true，原始值不保留。 */
const STAY_MAX_MS = 60 * 60 * 1000;
const MAX_SESSION_ID = 64;
const MAX_PAGE_LEN = 128;
const MAX_PAYLOAD_KEYS = 20;
const MAX_STRING_LEN = 200;

export const telemetryRouter = Router();

/** 从 Authorization 会话令牌解析 userId（无/无效返回 null） */
function resolveUserIdFromReq(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  try {
    const payload = verifyToken(header.slice(7), jwtSecret());
    return typeof payload?.userId === 'string' ? payload.userId : null;
  } catch {
    return null;
  }
}

/** payload 收敛：仅保留可序列化标量/浅对象，键数 ≤20、字符串 ≤200 字符；敏感键脱敏（fix5e） */
function compactPayload(raw: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_PAYLOAD_KEYS) break;
    // 复用 activityLog 敏感键黑名单：token/password/code 等一律不落真实值
    if (SENSITIVE_KEYS.has(k)) { out[k] = '[REDACTED]'; continue; }
    if (v == null || typeof v === 'boolean') { out[k] = v; continue; }
    if (typeof v === 'number') { out[k] = Number.isFinite(v) ? v : undefined; continue; }
    if (typeof v === 'string') { out[k] = v.slice(0, MAX_STRING_LEN); continue; }
    if (Array.isArray(v)) {
      out[k] = v.slice(0, 20).map(x => (typeof x === 'string' ? x.slice(0, MAX_STRING_LEN) : x));
      continue;
    }
    // 嵌套对象仅保留一层标量
    if (typeof v === 'object') {
      const inner: Record<string, unknown> = {};
      for (const [ik, iv] of Object.entries(v as Record<string, unknown>)) {
        if (SENSITIVE_KEYS.has(ik)) { inner[ik] = '[REDACTED]'; continue; }
        if (iv == null || typeof iv === 'string' || typeof iv === 'number' || typeof iv === 'boolean') {
          inner[ik] = typeof iv === 'string' ? iv.slice(0, MAX_STRING_LEN) : iv;
        }
      }
      out[k] = inner;
      continue;
    }
    // 函数/符号等丢弃
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * B4299：客户端上下文白名单（客户端可伪造 ⇒ 只收固定键 + 截断）。
 * 注意：**不收**任何用户身份/表单内容；`path`/`hash` 已在客户端去掉 query。
 */
const CLIENT_ERROR_CONTEXT_KEYS = ['path', 'hash', 'buildId', 'ua', 'online', 'viewport'] as const;

export function sanitizeClientErrorContext(raw: unknown): Record<string, string | boolean> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const out: Record<string, string | boolean> = {};
  for (const k of CLIENT_ERROR_CONTEXT_KEYS) {
    const v = r[k];
    if (typeof v === 'boolean') { out[k] = v; continue; }
    if (typeof v === 'string' && v.trim()) out[k] = v.slice(0, 200);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

telemetryRouter.post('/api/telemetry/client-error', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const msg = typeof body.message === 'string' ? body.message.slice(0, 2000) : '';
    if (!msg) return res.status(400).json({ error: '缺少 message' });
    const moduleTag = typeof body.module === 'string' ? body.module.slice(0, 40) : 'frontend';
    // 落盘 JSONL（按日分割）：前端错误进入服务端日志体系，运维可直接监控定位
    const dir = process.env.LICENSE_DATA_FILE
      ? path.dirname(process.env.LICENSE_DATA_FILE)
      : path.resolve(process.cwd(), 'server/data');
    const day = new Date().toISOString().slice(0, 10);
    /**
     * B4299：**上下文必须一并落盘**。此前只写 `{time, module, message}`，于是 11-09 那条
     * 「分析失败: 请稍后约 30 秒后重试」**无从归因**（哪个端点 / 什么状态码 / 哪个构建）。
     * 只接收白名单键，且长度受限（客户端可伪造此字段，按不可信输入处理）。
     */
    const context = sanitizeClientErrorContext((body as { context?: unknown }).context);
    const line = `${JSON.stringify({ time: new Date().toISOString(), module: moduleTag, message: msg, ...(context ? { context } : {}) })}\n`;
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, `client_errors-${day}.jsonl`), line);
    return res.status(202).json({ ok: true });
  } catch {
    return res.status(500).json({ error: '上报失败' });
  }
});

telemetryRouter.post('/api/telemetry/activity', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const { type, durationMs, page, sessionId, ip: _clientIp, ...payload } = body as Record<string, unknown>;
    if (!TELEMETRY_TYPES.includes(type as ActivityType)) {
      return res.status(400).json({ error: '未知行为类型' });
    }
    let stayCapped = false;
    let dur = typeof durationMs === 'number' && Number.isFinite(durationMs)
      ? Math.max(0, Math.min(durationMs, MAX_STAY_MS))
      : undefined;
    if (type === 'stay' && typeof dur === 'number' && dur > STAY_MAX_MS) {
      dur = STAY_MAX_MS;
      stayCapped = true;
    }
    const sid = typeof sessionId === 'string' && sessionId.length > 0 && sessionId.length <= MAX_SESSION_ID
      ? sessionId
      : undefined;
    const p = typeof page === 'string' && page.length > 0 && page.length <= MAX_PAGE_LEN ? page : undefined;
    const userId = resolveUserIdFromReq(req);
    const ip = parseClientIp(req); // 服务端解析，忽略客户端上报 ip
    // region 解析为 fire-and-forget：先触发后台解析（含 recordActivity 入队），
    // 再立即响应 202，避免每次上报都阻塞等待出站地理编码请求（对齐 activityLog.ts 中间件模式）
    void resolveIpRegion(ip).then((region) => {
      recordActivity(type as ActivityType, {
        userId: userId ?? 'anonymous',
        sessionId: sid,
        durationMs: dur,
        path: p ? `page:${p}` : undefined,
        ip,
        ipRegion: region ?? undefined,
        /**
         * B4957 —— **探针的 `calc`/`stay` 也必须自报**（B4361/B4347 的口径）。
         *
         * 现场：`probe_b4642` 跑完阴宅分析后，那条 `calc`（`engine:'yin'` + `candidates:21`）
         * 在 `user_activity` 里**没有 `probe` 字段** ⇒ `activity_summary` 默认过滤不掉它
         * ⇒ 探针数据被算进"真实用户"（`--include-probe` 那个反证锁就是这么红的）。
         *
         * `req.probe` 由 `request_context` 中间件按"UA / `x-probe` 头 / 探针账号"判定（B3694/B4361/B4379）。
         */
        /**
         * **B5177 —— 非 request 行也要带 `ua`。**
         *
         * 现场：`user_activity` 里 1,821 条 `calc` 行**全都没有 `ua` 字段**（`request` 行有），
         * 于是事后无法区分"真浏览器"与"Playwright 探针/脚本"—— B5168 那类污染在 `calc` 上
         * **连事后过滤都做不到**（只能靠 `probe` 字段，而它依赖 `isProbeRequest()` 当场判定）。
         * 记下 `ua`（已脱敏摘要）成本可忽略，却让"这条信标是谁发的"永远可回溯。
         */
        ua: summarizeUa(req.headers['user-agent']),
        ...(isProbeRequest() ? { probe: true } : {}),
        payload: compactPayload(stayCapped ? { ...payload, stayCapped: true } : payload),
      });
    }).catch(() => { /* 后台解析失败不影响已响应 */ });
    return res.status(202).json({ ok: true });
  } catch {
    return res.status(500).json({ error: '行为上报失败' });
  }
});
