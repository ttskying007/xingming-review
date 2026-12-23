/**
 * G42 兜底策略审计标注（用户需求：显示在管理员后台用于审计迭代）
 *
 * 前端引擎各兜底点（DEM 降级/平原阈值放宽/合成龙脉/瓦片回退/简化元运式/七政评分兜底等）
 * 调用 recordFallback 打点：本地环形缓冲（容量 500）+ 同 key 2 秒窗口采样聚合，
 * 再经 scheduleFallbackFlush 防抖批量上报 POST /api/audit/fallbacks；
 * 服务端复用本模块接收落内存缓冲（重启清空，审计迭代够用），
 * 管理员后台 GET /api/admin/audit/fallbacks 审计展示。
 *
 * 铁律：detail 只允许算法/数据面描述（计数、阈值、数据源名），
 * 严禁记录任何用户隐私（姓名/手机/邮箱/经纬度明细/出生信息）与密钥。
 * 纯逻辑无环境依赖：node（vitest/服务端）与浏览器均可安全 import。
 */

/** 单条兜底审计记录 */
export interface FallbackLogEntry {
  /** 自增序号（排序稳定） */
  id: number;
  /** 首次记录时间（epoch ms；聚合窗口内同 key 复用首条时间） */
  ts: number;
  /** 模块/子系统标识（如 yin-dem / tile-fallback / jiugong-yunstar） */
  module: string;
  /** 触发原因（如「DEM 数据降级」「平原龙阈值放宽重试」） */
  reason: string;
  /** 兜底策略（如「合成 DEM」「放宽阈值二次提取」） */
  fallback: string;
  /** 补充细节（算法面描述，禁止隐私/密钥） */
  detail?: string;
  /** 采样聚合计数（同 module+reason 窗口内合并次数） */
  count: number;
}

/** 本地环形缓冲容量（超出丢最旧） */
export const FALLBACK_BUFFER_MAX = 500;
/** 采样聚合窗口（ms）：同 key 窗口内合并为一条并累计 count */
export const FALLBACK_SAMPLE_WINDOW_MS = 2000;
/** 上报批量阈值（条）：缓冲积压超过该数立即触发 flush */
export const FALLBACK_FLUSH_BATCH = 50;
/** 防抖上报延迟（ms）：recordFallback 后合并窗口外再发 */
export const FALLBACK_FLUSH_DELAY_MS = 3000;

let entries: FallbackLogEntry[] = [];
let seq = 0;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
const lastByKey = new Map<string, { ts: number; count: number; id: number }>();

const clean = (s: unknown, max: number): string =>
  typeof s === 'string' ? s.slice(0, max) : '';

/**
 * 记录一条兜底（同 module+reason 窗口内合并计数；缓冲超容量丢最旧）。
 * 字段统一截断防御（服务端接收外部上报同路径，防超长灌入）。
 */
export function recordFallback(
  module: string,
  reason: string,
  fallback: string,
  detail?: string,
): void {
  const m = clean(module, 32) || 'unknown';
  const r = clean(reason, 200);
  const f = clean(fallback, 200);
  const d = detail !== undefined ? clean(detail, 500) : undefined;
  const ts = Date.now();
  const key = `${m}|${r}`;
  const last = lastByKey.get(key);
  if (last && ts - last.ts < FALLBACK_SAMPLE_WINDOW_MS) {
    last.count += 1;
    const e = entries.find(x => x.id === last.id);
    if (e) e.count = last.count; // 聚合计数（条目可能已出缓冲，则仅更新窗口状态）
    return;
  }
  const entry: FallbackLogEntry = { id: ++seq, ts, module: m, reason: r, fallback: f, detail: d, count: 1 };
  entries.push(entry);
  if (entries.length > FALLBACK_BUFFER_MAX) entries = entries.slice(-FALLBACK_BUFFER_MAX);
  lastByKey.set(key, { ts, count: 1, id: entry.id });
  // 惰性清理窗口外 key，防 Map 膨胀
  if (lastByKey.size > FALLBACK_BUFFER_MAX * 2) {
    for (const [k, v] of lastByKey) if (ts - v.ts >= FALLBACK_SAMPLE_WINDOW_MS) lastByKey.delete(k);
  }
}

/**
 * B3756 — **服务端接收侧必须用自己的缓冲**。
 *
 * 由来（实测）：服务端进程里引擎自己也调 `recordAndFlush()`（DEM 合成、OSM 异常、卫星栅格缺失…），
 * 于是"待上报缓冲"和"已接收缓冲"是**同一个模块实例里的同一个数组**：
 * 引擎 flush → POST `/api/audit/fallbacks` → 路由 `recordFallback()` 写入 → 回到 `flushFallbacks()`
 * 成功后 `clearFallbacks()` **把刚写进来的记录一起清掉**。
 * 结果：`GET /api/admin/audit/fallbacks` 永远是空数组（实测 `id` 一直递增到 7，但列表是 `[]`），
 * 服务端降级一条都看不到 —— 而这正是"降级要可观测"最需要的那一半。
 */
const serverEntries: FallbackLogEntry[] = [];
/** 服务端接收侧记录（`POST /api/audit/fallbacks` 落库专用，不与客户端待上报缓冲混用） */
export function recordServerFallback(
  module: string,
  reason: string,
  fallback: string,
  detail?: string,
): void {
  const ts = Date.now();
  const key = `${clean(module, 32) || 'unknown'}|${clean(reason, 200)}`;
  const last = serverLastByKey.get(key);
  if (last && ts - last.ts < FALLBACK_SAMPLE_WINDOW_MS) {
    last.count += 1;
    const e = serverEntries.find(x => x.id === last.id);
    if (e) e.count = last.count;
    return;
  }
  const entry: FallbackLogEntry = {
    id: ++serverSeq, ts,
    module: clean(module, 32) || 'unknown',
    reason: clean(reason, 200),
    fallback: clean(fallback, 200),
    detail: detail !== undefined ? clean(detail, 500) : undefined,
    count: 1,
  };
  serverEntries.push(entry);
  if (serverEntries.length > FALLBACK_BUFFER_MAX) serverEntries.splice(0, serverEntries.length - FALLBACK_BUFFER_MAX);
  serverLastByKey.set(key, { ts, count: 1, id: entry.id });
}
const serverLastByKey = new Map<string, { ts: number; count: number; id: number }>();
let serverSeq = 0;

/** 服务端接收侧缓冲（最新在前） */
export function listServerFallbacks(): FallbackLogEntry[] {
  return [...serverEntries].reverse();
}

/** 清空服务端接收侧缓冲（后台"清空"按钮用） */
export function clearServerFallbacks(): void {
  serverEntries.length = 0;
  serverLastByKey.clear();
}

/** 全部缓冲条目（最新在前）——**客户端待上报**缓冲（服务端接收侧见 listServerFallbacks） */
export function listFallbacks(): FallbackLogEntry[] {
  return [...entries].reverse();
}

/** 清空缓冲与聚合状态（后台/测试用） */
export function clearFallbacks(): void {
  entries = [];
  lastByKey.clear();
}

/** 当前缓冲条数（测试/徽标用） */
export function fallbackCount(): number {
  return entries.length;
}

/**
 * 采样上报：把本地缓冲批量 POST 至服务端公开限流端点（/api/audit/fallbacks），
 * 成功后清空本地缓冲；失败保留待下次重试。非浏览器环境（node 测试/SSR）静默。
 */
import { selfUrl } from '../../utils/self_url.ts';

export async function flushFallbacks(): Promise<boolean> {
  if (entries.length === 0) return true;
  const batch = [...entries]; // 快照：发送期间新增的记录不能被"成功后清空"误删
  try {
    // B3755：服务端跑引擎时相对路径会直接抛错 → 兜底审计**只收到浏览器侧记录**，
    // 服务端降级（DEM 合成、OSM 异常、卫星栅格缺失…）一条都传不上去。改用 selfUrl()。
    const res = await fetch(selfUrl('/api/audit/fallbacks'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: batch }),
    });
    if (!res.ok) return false;
    // B3756：只清"这次真的发出去的"那批——清空整个缓冲会把上报期间新增的记录一起抹掉
    // （服务端自调用场景下，刚写进接收侧的同一条也会被抹，见文件上方说明）。
    const sent = new Set(batch.map((e) => e.id));
    entries = entries.filter((e) => !sent.has(e.id));
    for (const [k, v] of [...lastByKey]) {
      if (sent.has(v.id)) lastByKey.delete(k);
    }
    return true;
  } catch {
    return false; // 离线/服务端不可达：缓冲保留，下次再试
  }
}

/** 防抖调度 flush（引擎打点后调用；缓冲积压超阈值立即发送并取消待决定时器） */
export function scheduleFallbackFlush(): void {
  if (entries.length >= FALLBACK_FLUSH_BATCH) {
    if (flushTimer !== null) {
      clearTimeout(flushTimer);
      flushTimer = null;
    }
    void flushFallbacks();
    return;
  }
  if (flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushFallbacks();
  }, FALLBACK_FLUSH_DELAY_MS);
}

/** 打点便捷封装：记录 + 调度上报（引擎兜底点统一调用入口） */
export function recordAndFlush(
  module: string,
  reason: string,
  fallback: string,
  detail?: string,
): void {
  recordFallback(module, reason, fallback, detail);
  scheduleFallbackFlush();
}
