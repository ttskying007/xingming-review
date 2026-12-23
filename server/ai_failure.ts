/**
 * B3695 — **上游不可用不是我们的 500**（AI 端点统一失败语义）
 *
 * 由来（10-23 真实日志，B3688 改口径后可见；这些正是真实用户踩到的）：
 * ```
 * LLM Interpretation Error: LLMError: LLM API 请求失败：HTTP 402（Daily check-in required to use free models…）
 * LLM Interpretation Error: TypeError: Cannot read properties of undefined (reading 'reason')
 * Diagnosis Error:          TypeError: Cannot read properties of undefined (reading 'birthDateTime')
 * ```
 * 三条都返回 **500**，但性质完全不同：
 *   ① 402/401/403/429 = **上游账号/配额问题**（不是我们的 bug，用户重试或等一会可能好）；
 *   ② `report.cannotConclude` 缺失 = **请求体不完整**（该 400，并说清缺什么）；
 *   ③ 其它 = 我们的 bug（500 合理）。
 * 把三类都回成 500 的后果：用户只看到"服务器错误"，我们也分不清"该修代码"还是"该去签到"。
 *
 * 这里给三个 AI 端点（interpret / verify / diagnose）一套统一映射：
 *   - 上游 401/402/403 → **503** + `retryable:false`（账号侧问题，重试无用，需运维处理）
 *   - 上游 429 → **503** + `retryable:true` + `retryAfterSec`（限流，等一会可重试）
 *   - 上游 5xx / 网络 → **502** + `retryable:true`
 *   - 其它（含我们自己的 TypeError）→ **500**（保持原样，这才是 bug）
 * 响应体始终带 `upstreamStatus`（若有）与 `stage`，便于在日志/前端一次看清。
 */

export type LlmFailureKind = 'upstream_account' | 'upstream_rate_limit' | 'upstream_unavailable' | 'internal';

export interface LlmFailureResponse {
  status: number;
  body: { error: string; stage: string; retryable: boolean; retryAfterSec?: number; upstreamStatus?: number; kind: LlmFailureKind };
}

/** 上游账号侧"重试无用"的状态码 */
const ACCOUNT_STATUS = new Set([401, 403, 402]);
const RATE_STATUS = new Set([429]);

/**
 * 把 AI 端点的异常翻译成"该回什么"。
 * `label` 用于用户可读前缀（如"AI 解盘""验证分析"）。
 */
export function classifyLlmFailure(err: unknown, label: string): LlmFailureResponse {
  const e = err as { status?: number; message?: string } | null | undefined;
  const upstream = typeof e?.status === 'number' ? e.status : undefined;
  const raw = String(e?.message ?? err ?? '未知错误');

  if (upstream !== undefined && ACCOUNT_STATUS.has(upstream)) {
    return {
      status: 503,
      body: {
        error: `${label}暂时不可用：AI 服务账号侧未就绪（上游 HTTP ${upstream}）。这不是你的操作问题，也不需要反复重试——已记录，运维处理后恢复。`,
        stage: 'upstream_account', retryable: false, upstreamStatus: upstream, kind: 'upstream_account',
      },
    };
  }
  if (upstream !== undefined && RATE_STATUS.has(upstream)) {
    return {
      status: 503,
      body: {
        error: `${label}请求过于频繁（上游 HTTP 429），请稍等约 30 秒后重试。`,
        stage: 'upstream_rate_limit', retryable: true, retryAfterSec: 30, upstreamStatus: upstream, kind: 'upstream_rate_limit',
      },
    };
  }
  if (upstream !== undefined && upstream >= 500) {
    return {
      status: 502,
      body: {
        error: `${label}暂时不可用：上游 AI 服务异常（HTTP ${upstream}），请稍后重试。`,
        stage: 'upstream_error', retryable: true, retryAfterSec: 30, upstreamStatus: upstream, kind: 'upstream_unavailable',
      },
    };
  }
  if (/fetch failed|ECONNRESET|ETIMEDOUT|socket hang up|timeout|aborted/i.test(raw)) {
    return {
      status: 502,
      body: {
        error: `${label}暂时不可用：与上游 AI 服务的连接失败，请稍后重试。`,
        stage: 'upstream_network', retryable: true, retryAfterSec: 30, kind: 'upstream_unavailable',
      },
    };
  }
  return {
    status: 500,
    body: { error: `${label}失败: ${raw}`, stage: 'internal', retryable: false, kind: 'internal', ...(upstream !== undefined ? { upstreamStatus: upstream } : {}) },
  };
}

/**
 * 报告体最少要有什么（AI 端点共用）。
 * 返回缺失字段路径（仅供日志/错误提示，不泄露内容）。
 */
export function missingReportFields(report: unknown): string[] {
  const r = report as Record<string, unknown> | null | undefined;
  if (!r || typeof r !== 'object') return ['report'];
  const missing: string[] = [];
  if (!r.inputData || typeof r.inputData !== 'object') missing.push('inputData');
  if (!r.stability || typeof r.stability !== 'object') missing.push('stability');
  if (!r.meta || typeof r.meta !== 'object') missing.push('meta');
  // B3695 实机补齐：缺 `astrometricData` 时 prompt 拼装会在 `mingDuRuler` 上崩（回 500），
  // 而这种报告根本不是"完整报告"——提前 400 比事后 500 清楚。
  if (!r.astrometricData || typeof r.astrometricData !== 'object') missing.push('astrometricData');
  return missing;
}
