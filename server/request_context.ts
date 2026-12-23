/**
 * B3694 — 请求上下文（把"谁触发了这条错误"带进 `server_errors`）
 *
 * 由来：2026-10-25 我用探针账号对生产跑端到端验证（真实 `/api/analyze` 产物 → `/api/interpret`），
 * 故意发了两个**缺字段**的请求，服务端如实回 500 并落盘 `LLM Interpretation Error:` / `Verification Error:`。
 * 结果 `verify:prod` 第 ⑥ 条（近 10 分钟无真实错误）立刻变红 —— **闸门是对的**（那两条确实是 500），
 * 但它分不清"我的探针"和"真实用户"，于是**我自己的验收动作会把自己的发布门禁打红**。
 *
 * 这与 B3688 是同一类问题：判定要基于**身份**，而不是靠事后猜。区别是：
 *  - activityLog 里每个请求都有 `userId`/`deviceId`（已有），
 *  - 但 `console.error` 落盘时**没有任何请求身份**，所以事后无法归因。
 *
 * 处置：用 `AsyncLocalStorage` 把最小心跳（userId/deviceId/ua/path）放进请求作用域，
 * `appendServerError` 在落盘时把它一并写上（`req` 字段）。这样：
 *  - `verify:prod` 能把"探针造成的错误"和"真实用户的错误"分开（见 prod_check_rules 的归因规则）；
 *  - **归因不到的错误仍然算真实错误**（默认从严），不会被这条机制顺手藏掉。
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  userId?: string;
  deviceId?: string;
  ua?: string;
  path?: string;
  /**
   * B3740：**脚本探针自报身份**（`x-probe-name: b3709-sweep`）。
   *
   * 由来：B3709/B3714 的入参扫描脚本用 Node 直接打生产 API（故意发缺字段/非法值），
   * 它们既没有探针账号 token，也没有 `probe-` 设备号，UA 只有裸 `node` ——
   * 于是 `isProbeContext` 认不出来。今天实测：**463 条 400 全是我这些脚本**，
   * 却 **0 条**被归因为探针；一旦它们撞出 500，`verify:prod` 第⑥条会直接变红。
   *
   * 为什么不按 `node` UA 判：三方服务端对接也是 `node` UA，
   * 把它当探针就**等于把真实故障藏掉**（B3694"归因不到一律从严"）。
   * 所以只认**显式自报**（且格式受限，防注入）。
   */
  probeName?: string;
}

/**
 * 合法探针名：**必须符合本仓命名约定**（`probe-*` / `probe_*` / `b####…`），且短、无空格。
 *
 * B4388 —— 原来这里是 `/^[A-Za-z0-9._-]{2,40}$/`（**任意名字都算**），而 B4379 已经给
 * `activityLog.ts` 收紧了同一判据。两处不一致的后果很实在：`server_errors` 行的 `req.probe` 由**本文件**决定，
 * 而 `verify:prod` 第⑥条会**忽略**探针行 ⇒ 任何人发一个 `x-probe-name: whatever` 就能让真错误被跳过。
 * 收紧后，不符合约定的自报名一律**当真实请求**（`readProbeName` 返回 undefined，从严）。
 */
const PROBE_NAME_RE = /^(?:probe[-_]|b\d{3,4})[A-Za-z0-9._-]{0,40}$/i;

/** 从请求头读探针自报名（不合法 → undefined，从严处理） */
export function readProbeName(headers: Record<string, unknown> | undefined): string | undefined {
  const raw = headers?.['x-probe-name'];
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (typeof v !== 'string') return undefined;
  const name = v.trim();
  return PROBE_NAME_RE.test(name) ? name : undefined;
}

const storage = new AsyncLocalStorage<RequestContext>();

/** 在请求作用域内执行（之后该请求里的 console.error 都能带上身份） */
export function runWithRequestContext<T>(ctx: RequestContext, fn: () => T): T {
  return storage.run(ctx, fn);
}

/** 当前请求上下文（不在请求作用域内 → undefined） */
export function currentRequestContext(): RequestContext | undefined {
  return storage.getStore();
}

/** 是否为"探针"造成的错误 —— 与 B3662/B3688 同一套身份口径（不按 IP） */
export function isProbeContext(
  ctx: RequestContext | undefined,
  probeUserIds: Set<string>,
  probeDevicePrefixes: string[],
): boolean {
  if (!ctx) return false;
  if (ctx.userId && probeUserIds.has(ctx.userId)) return true;
  if (ctx.deviceId && probeDevicePrefixes.some((p) => p && ctx.deviceId!.startsWith(p))) return true;
  if (ctx.ua && /HeadlessChrome/i.test(ctx.ua)) return true;
  /**
   * B4347 —— **我们自己的服务端 UA 也是探针**（`xingming-analysis/…`）。
   *
   * 与上面"不按裸 `node` UA 判"并不矛盾：`node` 是通用的（三方服务端也可能用），
   * 而 `xingming-analysis/` 是**本仓自造的唯一标识**（`dem_client` 出站时自打），
   * 出现在请求头里只可能是我们自己的进程在调自己（例如引擎线程走 `/api/geo/overpass-proxy`）。
   * 实测（11-11 日志窗）：110 条 overpass 502 的 UA 全是它，却被算成"真实用户错误"。
   */
  if (ctx.ua && /^xingming-analysis\//i.test(ctx.ua.trim())) return true;
  // B3740：脚本探针自报（见 RequestContext.probeName 注释——只认显式自报，不认裸 node UA）
  if (ctx.probeName && PROBE_NAME_RE.test(ctx.probeName)) return true;
  return false;
}

/** 从环境变量读探针身份（与历史库忽略规则同源，便于统一配置） */
export function probeIdentityFromEnv(): { userIds: Set<string>; devicePrefixes: string[] } {
  const users = String(process.env.HISTORY_IGNORE_USERS ?? 'u_mv1yg78j_ip1kp9tu')
    .split(',').map((s) => s.trim()).filter(Boolean);
  const prefixes = String(process.env.HISTORY_IGNORE_DEVICE_PREFIXES ?? 'probe-')
    .split(',').map((s) => s.trim()).filter(Boolean);
  return { userIds: new Set(users), devicePrefixes: prefixes };
}
