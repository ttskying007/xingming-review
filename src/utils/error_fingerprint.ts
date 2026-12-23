/**
 * B3724 — **前端也要"说人话 + 给编号"**（与后端 B3717/B3719 同一口径）
 *
 * 由来：`useAnalysis` 的失败分支直接把引擎异常原文拼给用户看：
 * ```
 * setErrorStatus("星盘推算失败: " + msg)
 * ```
 * 于是用户可能读到 `星盘推算失败: Cannot read properties of undefined (reading 'birthDateTime')`
 * 或 `星盘推算失败: Invalid time value` —— 既看不懂，也没法告诉我们具体是哪一次。
 *
 * 处置（分读者给信息）：
 *   - **给用户**：一句能行动的话 + **短错误码**（报障时复述即可）；
 *   - **给我们**：原文/栈仍走 `logger.error`（进而经 `/api/telemetry/client-error` 上报），
 *     错误码是把两边对上用的。
 */

/** 去掉行列号：行号随构建/改动漂移，算进指纹会让同一个 bug 每次发版换一个码 */
function normalizeFrame(line: string): string {
  const trimmed = line.trim().replace(/^at\s+/, '');
  // 去掉结尾的 `:行:列` 与括号
  return trimmed.replace(/:[\d]+:[\d]+\)?$/, '');
}

/** 6 位 base36 指纹：同一份 (name|message|首帧) 恒定，不同错误几乎不会撞 */
export function fingerprintError(err: unknown): string {
  const e = err as { name?: string; message?: string; stack?: string } | null | undefined;
  const name = typeof e?.name === 'string' ? e.name : typeof err === 'string' ? 'string' : 'unknown';
  const message = typeof e?.message === 'string' ? e.message : String(err ?? '');
  let firstFrame = '';
  if (typeof e?.stack === 'string') {
    const frameLine = e.stack.split('\n').slice(1).find((l) => /^\s*at\s/.test(l)) ?? '';
    firstFrame = normalizeFrame(frameLine);
  }
  const base = `${name}|${message}|${firstFrame}`;
  // FNV-1a 32bit（同步、无依赖、稳定）
  let h = 0x811c9dc5;
  for (let i = 0; i < base.length; i++) {
    h ^= base.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36).padStart(6, '0').slice(0, 6).toUpperCase();
}

export interface ClientFailureCopy {
  /** 给用户的状态行（不含内部原文） */
  status: string;
  /** 给用户的补充说明（含错误码） */
  detail: string;
  /** 错误码（同时进日志/上报，便于对齐） */
  code: string;
}

/**
 * @param label 业务标签（如「星盘推算」）
 * @param err 原始异常
 * @param hint 可选的可行动建议
 */
export function describeClientFailure(label: string, err: unknown, hint?: string): ClientFailureCopy {
  const code = fingerprintError(err);
  return {
    status: `${label}失败：过程出现异常（已记录）`,
    detail: `${hint ?? '可尝试重新排盘或调整输入参数'}；若持续失败，请把错误码 ${code} 告诉管理员。`,
    code,
  };
}

/**
 * B3725：**"我们自己写的中文引导"与"上游/库的异常原文"要分开处理**。
 *
 * 前端有 18 处 `setError(err.message)`。不能一刀切换成"已记录"——
 * 其中多数是我们**主动抛**的中文校验语（"请先选择坐山"、"户型图里没有识别到墙体"），
 * 那正是用户最需要看的东西；一刀切会把有用的提示也吞掉。
 *
 * 判据：**消息里含中文且长度合理 → 当作我们的引导原样显示；否则 → 通用文案 + 错误码**。
 * 于是"引擎抛 TypeError"这类意外会被指纹化，而"请先选择坐山"一字不改。
 *
 * @param label 业务标签（如「户型图识别」）
 * @param err 原始异常
 * @param fallback 无异常消息时的兜底文案（中文）
 */
export function softErrorMessage(label: string, err: unknown, fallback?: string): string {
  const raw = (err as { message?: string } | null | undefined)?.message ?? String(err ?? '');
  const msg = raw.trim();
  // ① 我们自己写的中文引导：原样显示（"请先选择坐山"这类正是用户需要看的）
  if (/[一-鿿]/.test(msg) && msg.length <= 200) return msg;
  const code = fingerprintError(err);
  // ② 上游状态码：保留"多少号"，但不说内部细节（用户能据此判断该等还是该报障）
    const httpStatus = /^(?:HTTP ?)?([45][0-9][0-9])/.exec(msg);
  if (httpStatus) {
    const st = httpStatus[1];
    const hintText = st.startsWith('5') ? '服务暂时异常，请稍后重试' : '请求未通过校验，请检查输入后重试';
    return `${label}失败：${hintText}（HTTP ${st}，错误码 ${code}）`;
  }
  // ③ 其余（库异常/路径/栈/任意英文）一律不外显原文
  return `${label}失败：过程出现异常（已记录）${fallback ? `，${fallback}` : ''}（错误码 ${code}）`;
}
