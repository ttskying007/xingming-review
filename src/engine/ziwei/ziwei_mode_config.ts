/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数三模式排盘配置
 * 飞星盘（梁派）/ 三合盘（中州派）/ 四化盘
 */

export type ZiweiMode = "feixing" | "sanhe" | "sihua";

export interface ZiweiModeConfig {
  mode: ZiweiMode;
  label: string;
  leapMonthStrategy: "solar_term" | "next" | "split";
  /** 是否启用飞星四化系统（calcNatalFlyingStar） */
  useFlyingStar: boolean;
  /** 是否启用宫位互飞（analyzePalaceFlyings） */
  usePalaceFlying: boolean;
  /** 是否启用宫位转换法（analyzeAllTransforms） */
  usePalaceTransform: boolean;
  /** 是否启用自化/互化判定（detectZiHua） */
  useZiHua: boolean;
  /**
   * 【B2485 登记：已废弃门控（原「是否启用格局判定」）】
   * B2464 起 runner 格局检测改为无条件执行（古籍语证输出供参考不参与评分；
   * 门控导致 feixing 盘格局列表永远空）——本标志仅保留表值兼容，无消费方。
   * 与下方 useBrightness 同类：非生效开关。
   */
  usePatterns: boolean;
  /**
   * 【B4473 登记：已废弃门控（原「是否启用三方四正+夹照分析」）】
   * B4473 起 runner **无条件**执行 `analyzeAllJiazhao`（古籍论证「合照不如夹」供参考），
   * 而**计分**由 `scoringWeights.sanfangsizheng` 决定。本标志无消费方，仅保留表值兼容。
   */
  useSanFangSiZheng: boolean;
  /**
   * 【B974 登记：历史遗留字段，**非生效开关**】
   * 本标志当前**无任何消费方**（全仓 grep 仅声明与表值）；亮度维度是否计分、计多少
   * **一律由 `scoringWeights.brightness` 决定**（飞星 10 / 三合 25 / 四化 15，见
   * `ziwei_scoring.ts` 按权重加权）。两机制对本字段的取值本已分叉（飞星盘此处置 false
   * 而权重为 10>0），为免误改保留原值不动，仅在此诚实标注：**读亮度门控请用权重**。
   */
  useBrightness: boolean;
  /**
   * 【B4473 登记：已废弃门控（原「是否启用夹照分析」）】
   * 现场：默认模式是**飞星盘**，而飞星盘 `useJiazhao=false` ⇒ `ziweiJiazhao` **6/6 恒空**（实测 6 个生辰），
   * 报告导出「夹照分析」卡片永远显示"暂无夹照数据"。
   * 现 runner 无条件产出（与 B2464 对格局同口径），**计分**由 `scoringWeights.jiazhao` 决定（飞星盘为 0 ⇒ 只增论证）。
   */
  useJiazhao: boolean;
  /** 四化层数（1=仅本命；4=本命+大限+流年+流月） */
  sihuaLayers: number;
  /** 评分权重（0-100，各维度相对权重） */
  scoringWeights: {
    flyingStar: number;
    pattern: number;
    brightness: number;
    sanfangsizheng: number;
    jiazhao: number;
  };
}

/**
 * 三种排盘模式的完整配置
 */
export const ZIWEI_MODE_CONFIGS: Record<ZiweiMode, ZiweiModeConfig> = {
  feixing: {
    mode: "feixing",
    label: "飞星盘",
    leapMonthStrategy: "solar_term",
    useFlyingStar: true,
    usePalaceFlying: true,
    usePalaceTransform: true,
    useZiHua: true,
    usePatterns: false,
    useSanFangSiZheng: false,
    useBrightness: false,
    useJiazhao: false,
    sihuaLayers: 4,
    scoringWeights: { flyingStar: 40, pattern: 0, brightness: 10, sanfangsizheng: 10, jiazhao: 0 },
  },
  sanhe: {
    mode: "sanhe",
    label: "三合盘",
    leapMonthStrategy: "next",
    useFlyingStar: false,
    usePalaceFlying: false,
    usePalaceTransform: false,
    useZiHua: false,
    usePatterns: true,
    useSanFangSiZheng: true,
    useBrightness: true,
    useJiazhao: true,
    sihuaLayers: 1,
    scoringWeights: { flyingStar: 0, pattern: 30, brightness: 25, sanfangsizheng: 25, jiazhao: 20 },
  },
  sihua: {
    mode: "sihua",
    label: "四化盘",
    leapMonthStrategy: "split",
    useFlyingStar: true,
    usePalaceFlying: false,
    usePalaceTransform: false,
    useZiHua: true,
    usePatterns: true,
    useSanFangSiZheng: true,
    useBrightness: true,
    useJiazhao: true,
    sihuaLayers: 4,
    scoringWeights: { flyingStar: 25, pattern: 20, brightness: 15, sanfangsizheng: 15, jiazhao: 15 },
  },
};

/**
 * 获取指定模式的配置，缺省返回飞星盘（兼容当前默认行为）
 */
export function getZiweiModeConfig(mode: ZiweiMode | undefined): ZiweiModeConfig {
  if (!mode) return ZIWEI_MODE_CONFIGS.feixing;
  return ZIWEI_MODE_CONFIGS[mode] ?? ZIWEI_MODE_CONFIGS.feixing;
}

/** 默认模式（保持向后兼容） */
export const DEFAULT_ZIWEI_MODE: ZiweiMode = "feixing";
