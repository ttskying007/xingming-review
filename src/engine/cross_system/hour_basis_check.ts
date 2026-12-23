/**
 * B1047b 跨系**时辰口径检查**（display-only，不参与任何计算）
 *
 * 背景（B1047 审计发现）：三系「时」的输入基准不一致 ——
 *   · **八字**：带经纬度、可作**真太阳时**校正；
 *   · **七政**：星盘接收 `calculateTrueSolarTime` 产出的真太阳时；
 *   · **紫微**：仅用钟表时（`birthDate.getHours()`）推导时辰。
 * ⇒ 在**临时辰边界**（奇数整点前后）时，紫微时支可能与八字时支**相差一支**，
 *   进而影响命宫/身宫，用户跨系对照会看到「同一天却不同时辰」。
 *
 * 本模块**只做检测与提示**：不修改任何盘面、不参与计分（红线 4：口径未定不擅改，
 * 与 B952 先例一致）。待产品口径确认后，可据本信号决定是否统一或提供开关。
 */

/** 十二地支（时辰支序，0=子 … 11=亥） */
export const HOUR_BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;

export interface HourBasisCheck {
  /** 八字时支（真太阳时基准） */
  baziHourZhi: string;
  /** 紫微时辰支（钟表时基准） */
  ziweiHourZhi: string;
  /** 二者是否一致 */
  consistent: boolean;
  /** 面向用户的诚实提示（一致时也为说明性文案） */
  message: string;
}

/**
 * 检查八字时支与紫微时辰支是否一致。
 * @param baziHourZhi 八字时柱地支（如「午」）
 * @param ziweiHourIndex 紫微时辰序号（0-11，0=子）
 * @returns 检查结果；入参非法时返回 null（不抛错）
 */
export function checkHourBasis(baziHourZhi: string | undefined, ziweiHourIndex: number | undefined): HourBasisCheck | null {
  if (!baziHourZhi || typeof ziweiHourIndex !== 'number' || !Number.isFinite(ziweiHourIndex)) return null;
  const idx = Math.max(0, Math.min(11, Math.round(ziweiHourIndex)));
  const ziweiHourZhi = HOUR_BRANCHES[idx];
  const consistent = ziweiHourZhi === baziHourZhi;
  const message = consistent
    ? `八字时柱与紫微时辰一致（${baziHourZhi}时）。`
    : `⚠ 时辰口径不一致：八字用时柱「${baziHourZhi}时」（真太阳时基准），紫微用「${ziweiHourZhi}时」（钟表时基准）。`
      + `多发生在临时辰边界（奇数整点前后）。若出生时间接近时辰交界，建议核实出生时刻与地点后重排。`;
  return { baziHourZhi, ziweiHourZhi, consistent, message };
}
