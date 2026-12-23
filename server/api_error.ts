/**
 * B3717 — **500 的响应体不许回显异常原文**
 *
 * 由来：今晚扫描时，用户能拿到的 500 文案是这样的：
 * ```
 * {"error":"风水分析失败: Cannot read properties of undefined (reading 'schools')"}
 * {"error":"八字分析失败: Invalid time value"}
 * {"error":"DEM 数据获取失败: ENOENT: no such file or directory, open 'D:\...'"}   ← 路径泄露
 * ```
 * 两类问题：
 *   ① **信息泄露**：异常原文可能带本地路径、依赖版本、内部结构（扫描器专挑这种回包做指纹）；
 *   ② **对用户无用**：`Cannot read properties of undefined` 既不告诉他该做什么，也不告诉我们哪个请求出的错。
 *
 * 处置：500 统一走 `internalError()`：
 *   - 响应 `{ error: "<标签>失败：服务暂时异常（已记录）", kind:'internal', retryable:true, traceId }`
 *     —— **traceId 让用户/客服能对上日志**，这是"可诊断"与"不泄露"的平衡点；
 *   - 完整异常（含 stack）只进服务端日志，前缀同一个 traceId。
 *
 * 注意：**4xx 仍要具体**（"缺少参数 input"、"2024 年 2 月只有 29 天"），那些是用户能改的；
 * 只有"我们的 bug"才隐去细节。
 */

import type { Response } from 'express';

let seq = 0;

/** 生成短 traceId（进程内自增 + 时间低位，够日志检索，不暴露内部结构） */
export function newTraceId(now: number = Date.now()): string {
  seq = (seq + 1) % 10_000;
  return `E${(now % 1_000_000).toString(36)}${seq.toString(36).padStart(2, '0')}`;
}

export interface InternalErrorBody {
  error: string;
  kind: 'internal';
  retryable: boolean;
  traceId: string;
}

/** 把异常写成 500 响应（同时打日志）。返回 Response，便于 `return internalError(...)` 保持处理函数返回类型一致。 */
export function internalError(res: Response, label: string, err: unknown): Response {
  const traceId = newTraceId();
  const e = err as { message?: string; stack?: string } | null | undefined;
  const detail = e?.stack || e?.message || String(err);
  // 完整信息只留在服务端；用 traceId 把两次记录串起来
  console.error(`[${traceId}] ${label}失败:`, detail);
  const body: InternalErrorBody = {
    error: `${label}失败：服务暂时异常（已记录）`,
    kind: 'internal',
    retryable: true,
    traceId,
  };
  try {
    return res.status(500).json(body);
  } catch {
    /* 响应已发出（如 SSE 已开写）时忽略 */
    return res;
  }
}
