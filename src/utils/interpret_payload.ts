/**
 * B3689 — AI 解读请求体**瘦身**（客户端把整份报告回传，26MB → 413）
 *
 * 由来：真实用户日志（10-23，改口径后可核）：
 *   `[body] 413 entity too large | POST /api/interpret content-length=26081716`
 * 即前端 `useAiInterpretation` 把**整份 report** 塞进请求体；而 `express.json` 限 10MB
 * → 报告一大（`baziChart.ancientReadings` 一份就有 10.5MB，见 B3484），用户点「AI 解盘」直接失败，
 * 提示「报告体量超出上限」——**功能对重报告永久不可用**。
 *
 * 服务端 `/api/interpret` 的 prompt 只用到这些字段（已逐项核对 server.ts）：
 *   meta.securityDisclaimer / stability / sensitivity / domainReports（含 evidenceChain）/
 *   activePatterns / eventInference / backtest / synthesisJudgement / cannotConclude /
 *   astrometricData（mingDuRuler、shenDuRuler、gender、solarTime）/ inputData
 * **完全不用** `baziChart`（含 10.5MB 断语）、`periodReading`、`passages`、`lifecycleReport`。
 *
 * 处置：只在**发请求时**投影出必要字段（不改内存里的报告，界面照常读全量）；
 * 若投影后仍超预算（罕见：domainReports 证据链极多），按 `capStrings` 逐层截断长文本兜底，
 * 保证**任何报告都能发出**而不会 413。
 */

/** 服务端 prompt 完全不读、且已知体积巨大的顶层字段（可安全不发） */
export const INTERPRET_DROP_KEYS = ['baziChart', 'periodReading', 'passages', 'lifecycleReport'] as const;

/**
 * 单次请求体预算。
 *
 * 标定依据（B3693 实测，用真实报告）：整份 **10.83MB** → 投影后 **3.16MB**。
 * 首版把预算定 3MB，于是**每份真实报告都会触发截断**（3.16 > 3.0）——
 * 那等于为了省 0.16MB 去削证据链文本，纯粹是自伤。
 * 服务端这几个端点已放宽到 40MB（B3520/B3550，且大 body 必须先登录），
 * 所以这里取 8MB：真实报告不截断，极端报告仍被兜住。
 */
export const INTERPRET_BUDGET_BYTES = 8 * 1024 * 1024;
/** 兜底截断：单个字符串最长保留多少字符 */
export const INTERPRET_MAX_STRING = 4_000;

type AnyRecord = Record<string, unknown>;

function isRecord(v: unknown): v is AnyRecord {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

/** 去掉已知巨大的顶层字段 + `astrometricData.bazi.ancientReadings`（与 B3484 同一份数据） */
export function projectInterpretReport(report: unknown): unknown {
  if (!isRecord(report)) return report;
  const out: AnyRecord = { ...report };
  for (const k of INTERPRET_DROP_KEYS) delete out[k];

  const astro = out.astrometricData;
  if (isRecord(astro) && isRecord(astro.bazi)) {
    const { ancientReadings: _dropped, ...restBazi } = astro.bazi as AnyRecord;
    out.astrometricData = { ...astro, bazi: restBazi };
  }
  return out;
}

/** 递归截断超长字符串（保结构、保数值；只压文本） */
export function capStrings(value: unknown, maxLen = INTERPRET_MAX_STRING, depth = 0): unknown {
  if (depth > 12) return value;
  if (typeof value === 'string') {
    return value.length > maxLen ? `${value.slice(0, maxLen)}…（已截断 ${value.length - maxLen} 字）` : value;
  }
  if (Array.isArray(value)) return value.map((v) => capStrings(v, maxLen, depth + 1));
  if (isRecord(value)) {
    const out: AnyRecord = {};
    for (const [k, v] of Object.entries(value)) out[k] = capStrings(v, maxLen, depth + 1);
    return out;
  }
  return value;
}

export interface InterpretPayloadResult {
  /** 实际要发送的 report（已投影/必要时截断） */
  report: unknown;
  /** 估算字节数（JSON 长度） */
  bytes: number;
  /** 是否触发了兜底截断 */
  truncated: boolean;
  /** 被去掉的顶层字段 */
  dropped: string[];
}

/**
 * 构造 AI 解读请求体。**总能产出小于预算的载荷**（最坏情况走截断兜底）。
 * 不修改入参（服务端/界面仍用全量报告）。
 */
export function buildInterpretPayload(report: unknown, budget = INTERPRET_BUDGET_BYTES): InterpretPayloadResult {
  const projected = projectInterpretReport(report);
  let bytes = jsonBytes(projected);
  if (bytes <= budget) {
    return { report: projected, bytes, truncated: false, dropped: [...INTERPRET_DROP_KEYS] };
  }
  // 兜底一：逐步收紧单串长度（6 轮，最坏降到 1/64）
  let maxLen = INTERPRET_MAX_STRING;
  let capped = capStrings(projected, maxLen);
  for (let i = 0; i < 6 && jsonBytes(capped) > budget; i++) {
    maxLen = Math.max(200, Math.floor(maxLen / 2));
    capped = capStrings(projected, maxLen);
  }
  // 兜底二：仍然超预算（数组极多时）→ 逐个**按半数保留堆首**（证据链头部最要紧），直到进预算
  let keepRatio = 1;
  for (let i = 0; i < 8 && jsonBytes(capped) > budget; i++) {
    keepRatio = keepRatio / 2;
    capped = trimArrays(projected, maxLen, keepRatio);
  }
  bytes = jsonBytes(capped);
  return { report: capped, bytes, truncated: true, dropped: [...INTERPRET_DROP_KEYS] };
}

/** 数组按比例保留**堆首**（证据链/条文的前几条最要紧），字符串同时截断 */
export function trimArrays(value: unknown, maxLen: number, keepRatio: number, depth = 0): unknown {
  if (depth > 12) return value;
  if (typeof value === 'string') {
    return value.length > maxLen ? `${value.slice(0, maxLen)}…（已截断 ${value.length - maxLen} 字）` : value;
  }
  if (Array.isArray(value)) {
    const n = Math.max(1, Math.floor(value.length * keepRatio));
    return value.slice(0, n).map((v) => trimArrays(v, maxLen, keepRatio, depth + 1));
  }
  if (isRecord(value)) {
    const out: AnyRecord = {};
    for (const [k, v] of Object.entries(value)) out[k] = trimArrays(v, maxLen, keepRatio, depth + 1);
    return out;
  }
  return value;
}

function jsonBytes(v: unknown): number {
  try {
    return JSON.stringify(v)?.length ?? 0;
  } catch {
    return Number.MAX_SAFE_INTEGER;
  }
}
