/**
 * B3961：出生年干支的**唯一解析入口**（大限/流年报告链）。
 *
 * 背景（B3960 同族）：`ziwei_dayun_report.generateZiweiDayunReports` 与
 * `ziwei_dayun_enhanced.analyzeLiunianDetails` 各有一份
 * ```ts
 * const birthYearGan = chart.yearGanzhi?.[0] || (chart.birthYear ? TIANGAN[(y-4)%10] : "甲");
 * const birthYearZhi = chart.yearGanzhi?.[1] || (chart.birthYear ? DIZHI_ARR[(y-4)%12] : "子");
 * ```
 * —— 「先从 birthYear 推导」是合法的（B3919b：能否推导 → 能否降级 → 才轮到拒排），
 * 但**推导也不可得时链尾兜「甲/子」**：整套大限/流年按甲子起排，
 * 报告照出、分数照打，读者看不出这十年属于谁。
 *
 * 本模块把三态（chart 原文 / birthYear 推导 / 无法解析）收在一处，
 * 返回 `source` 供调用方决定"跳过年份明细"还是"照常分析"，避免再出现第二份实现（B3923/B3924）。
 */
import { TIANGAN, BRANCHES } from '../constants.ts';

export type BirthGanzhiSource = 'chart' | 'birthYear' | 'unresolved';

export interface BirthGanzhiResolution {
  /** 年干；无法解析时为空串（**不返回"甲"**） */
  gan: string;
  /** 年支；无法解析时为空串（**不返回"子"**） */
  zhi: string;
  /** 解析来源，供报告留痕 */
  source: BirthGanzhiSource;
}

/** birthYear 合理的推算范围（与服务端 birth 校验的 1857–2100 同量级，留余量给历史命例） */
const MIN_YEAR = 1600;
const MAX_YEAR = 2300;

function isGan(ch: string | undefined): boolean {
  return !!ch && TIANGAN.includes(ch);
}

function isZhi(ch: string | undefined): boolean {
  return !!ch && BRANCHES.includes(ch);
}

/**
 * 解析出生年干支。
 *
 * 优先级：`chart.yearGanzhi`（两字都必须是合法干支）→ `chart.birthYear` 推导 → 无法解析（空串）。
 * 注意：**绝不**回退到 `chart.mingGanzhi`（那是命宫干支，不是生年干，B335 勘误）。
 */
export function resolveBirthGanzhi(chart: { yearGanzhi?: string; birthYear?: number }): BirthGanzhiResolution {
  const gz = chart.yearGanzhi ?? '';
  if (gz.length >= 2 && isGan(gz[0]) && isZhi(gz[1])) {
    return { gan: gz[0], zhi: gz[1], source: 'chart' };
  }

  const year = chart.birthYear;
  if (typeof year === 'number' && Number.isFinite(year) && Number.isInteger(year) && year >= MIN_YEAR && year <= MAX_YEAR) {
    const gan = TIANGAN[(((year - 4) % 10) + 10) % 10];
    const zhi = BRANCHES[(((year - 4) % 12) + 12) % 12];
    return { gan, zhi, source: 'birthYear' };
  }

  return { gan: '', zhi: '', source: 'unresolved' };
}
