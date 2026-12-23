/**
 * B4403 —— **报表类入参**（`report` / `birthData` / `knownEvents`）的形态校验。
 *
 * 实测 `POST /api/analyze/cross-validation`（基线 200/25ms）：
 * ```
 * 200  report:'x'（字符串）      ｜ 200  report:[1,2]（数组）
 * 200  birthData:'x'             ｜ 200  knownEvents:'x'
 * ```
 * 都能返回一份**看起来很权威**的交叉验证结果（5 个体系全部"不可用"），
 * 而调用方只会看到"验证完成"。这比 500 更危险：**它给的是结论**。
 *
 * 判据（宁松不严，只挡"肯定没意义"的输入）：
 *   · `report` 必须是**非数组对象**，且至少含一个已知体系键
 *     （`baziScoring` / `ziweiChart` / `tiebanResult` / `shaoziResult` / `huangjiResult` / `qimenChart` / `xingqiResult` / `liuyaoChart`）；
 *   · `birthData` 若给出必须是对象；
 *   · `knownEvents` 若给出必须是数组，元素若是对象则 `year` 必须是数字（不给 `year` 不拦）。
 */

/** 校验器实际读取的体系键（与 `verification_engine` 的 `checkXConsistency` 对齐） */
export const REPORT_ENGINE_KEYS = [
  'baziScoring', 'ziweiChart', 'tiebanResult', 'shaoziResult', 'huangjiResult',
  'qimenChart', 'xingqiResult', 'liuyaoChart',
] as const;

export function validateCrossValidationInput(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const report = o.report;
  if (report === undefined || report === null) {
    return 'Missing report payload';
  }
  if (typeof report !== 'object' || Array.isArray(report)) {
    return `report 必须是对象（收到 ${Array.isArray(report) ? 'array' : typeof report}）`;
  }
  const hasEngine = REPORT_ENGINE_KEYS.some((k) => {
    const v = (report as Record<string, unknown>)[k];
    return v !== undefined && v !== null && typeof v === 'object';
  });
  if (!hasEngine) {
    return `report 里没有任何体系结果（需要 ${REPORT_ENGINE_KEYS.join(' / ')} 中至少一个）`;
  }
  const birth = o.birthData;
  if (birth !== undefined && birth !== null && (typeof birth !== 'object' || Array.isArray(birth))) {
    return `birthData 必须是对象（收到 ${Array.isArray(birth) ? 'array' : typeof birth}）`;
  }
  const events = o.knownEvents;
  if (events !== undefined && events !== null) {
    if (!Array.isArray(events)) return `knownEvents 必须是数组（收到 ${typeof events}）`;
    for (let i = 0; i < events.length; i += 1) {
      const e = events[i] as Record<string, unknown> | null;
      if (e && typeof e === 'object' && e.year !== undefined && typeof e.year !== 'number') {
        return `knownEvents[${i}].year 必须是数值（收到 ${typeof e.year}）`;
      }
    }
  }
  return null;
}

/**
 * B4404 —— `/api/verify` 与 `/api/diagnose`：**空报告也返回"结论"**。
 *
 * 实测（`report:'x'` / `report:[1,2]` / `report:{}`）：
 * ```
 * 200  /api/verify    → {verification:{overallConfidence:0, systemScores:{八字:0,…}}}   耗时 **23.5s**（还去调了 AI）
 * 200  /api/diagnose  → {diagnosis:[{step:1, check:'出生时间确定性', result:'pass', …}]}  耗时 **20.3s**
 * ```
 * `diagnose` 尤其危险：**对空报告给出 `result:'pass'`** —— 用户会以为"系统检查过、没问题"。
 *
 * 判据与 B4403 同口径（同一份 `report`，同一套体系键）：`report` 必须是非数组对象且至少含一个
 * 校验器/诊断器真正读取的体系键；否则 400 并指名缺什么（不再白花 20 秒去问 AI）。
 */
export function validateReportBody(input: unknown): string | null {
  const o = (input ?? {}) as Record<string, unknown>;
  const report = o.report;
  if (report === undefined || report === null) return 'Missing report payload';
  if (typeof report !== 'object' || Array.isArray(report)) {
    return `report 必须是对象（收到 ${Array.isArray(report) ? 'array' : typeof report}）`;
  }
  const hasEngine = REPORT_ENGINE_KEYS.some((k) => {
    const v = (report as Record<string, unknown>)[k];
    return v !== undefined && v !== null && typeof v === 'object';
  });
  if (!hasEngine) {
    return `report 里没有任何体系结果（需要 ${REPORT_ENGINE_KEYS.join(' / ')} 中至少一个）`;
  }
  return null;
}
