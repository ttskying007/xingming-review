/**
 * B5094 —— 合盘「当前命盘」分支用的是**输入框现值**，不是报告实际入参
 *
 * 现场（`useCoupleAnalysis.ts`）：
 * ```ts
 * const getRawDataHelper = (id, activeReport) => {
 *   if (id === "current" || !id) {
 *     if (!activeReport) return null;
 *     return {
 *       birthDateTime: `${params.birthDate}T${params.birthTime}:00`,   // ← 输入框现值
 *       longitude: Number(params.customLng), latitude: Number(params.customLat),
 *       tz: parseTimezoneOffset(params.timeZone), gender: params.gender,
 *     };
 *   } …
 * };
 * useEffect(…, [maleChartId, femaleChartId, params.report, …]);   // ← 这些现值都不在 deps
 * ```
 * 两头都错：
 * 1. **取值错**：用户改了出生日期但还没重新排盘时，报告还是旧盘的 →
 *    合盘却按**输入框新日期 + 旧报告**算，两者不同源；
 * 2. **同步错**：这些现值不在 deps ⇒ 改了也不会重算（`exhaustive-deps` 报的就是这条）。
 * 而**直接把它们加进 deps 更糟**：出生日期是逐字输入的，每敲一个字符就会
 * 重跑两次 `compileFullReport`（单次数秒）。
 *
 * 正解：**用报告自己的入参**（`report.inputData`）—— 与用户正在看的那张盘**同源**，
 * 于是 deps 里已有的 `params.report` 就是充分条件，既正确又不会逐字符重算。
 * `timeZone` / `gender` report 里没有，仍是活值 —— 但它们是**下拉选择**（不是逐字输入），
 * 放进 deps 代价可忽略。
 */

export interface CurrentRawInput {
  birthDateTime: string;
  longitude: number;
  latitude: number;
  tz: number;
  gender: string;
}

export interface ReportInputLike {
  inputData?: { birthDateTime?: string; longitude?: number; latitude?: number } | null;
}

export interface LiveSideInputs {
  /** 时区字符串（如 `Asia/Shanghai` / `+8`），由调用方解析成小时偏移后传入 */
  tzHours: number;
  gender: string;
}

/**
 * 从**报告自身**取「当前命盘」的四柱/坐标；`inputData` 不可用时返回 `null`
 * （**不退回输入框现值** —— 那正是本批要消除的不同源取值）。
 */
export function buildCurrentRawInput(
  report: ReportInputLike | null | undefined,
  live: LiveSideInputs,
): CurrentRawInput | null {
  const inp = report?.inputData;
  const dt = inp?.birthDateTime;
  if (typeof dt !== 'string' || !dt) return null;
  const lng = Number(inp?.longitude);
  const lat = Number(inp?.latitude);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  return {
    birthDateTime: dt,
    longitude: lng,
    latitude: lat,
    tz: Number.isFinite(live.tzHours) ? live.tzHours : 8,
    gender: live.gender || '男',
  };
}
