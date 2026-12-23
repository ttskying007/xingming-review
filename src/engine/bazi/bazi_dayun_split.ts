/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大运上运/下运细分模块 (Dayun Half Split Module)
 *
 * 八字大运 10 年一柱，在保持 10 年整体结论的前提下，
 * 再细分为上运（天干主前 5 年）与下运（地支主后 5 年）：
 *   - 上运：以天干为执政主干，主管十神 = 天干对日主的十神
 *   - 下运：以地支为执政主干，主管十神 = 地支藏干主气对日主的十神
 *
 * 与 10 年大运、流年互不冲突：半运是大运内的细分观察层，
 * 流年判定仍以当年干支为准，仅在"大运主导"权重上切换执政主干。
 *
 * 语料锚（B714 补录）：《千里命稿·行运杂缀》「古法以一干及一支为一运，
 * 一运管十年，今人以一干一支，各为一运，一运管五年」；同篇例文
 * 「运逢甲戌，忌甲之辅财，喜戌之帮身，前五…」——甲运前五论干、
 * 戌运后五论支的干前支后实例锚。
 */

import {
  type BaziChart,
  getTenGod,
  ZHI_CANG_GAN,
} from "./bazi_engine.ts";
import {
  calcShensha,
  type ShenshaResult,
} from "./shensha_calc.ts";

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** 大运半运（上运/下运） */
export interface DayunHalf {
  /** 上运=天干主前5年，下运=地支主后5年 */
  half: 'shang' | 'xia';
  /** 相对大运起点的年偏移 [0-4] / [5-9] */
  years: [number, number];
  /** 执政主干（上运=天干，下运=地支） */
  gan?: string;
  zhi?: string;
  /** 主管十神（上运=天干十神，下运=地支藏干主气十神） */
  dominantTenGod: string;
  /** 大运维度神煞（上下运共享同一组大运柱神煞） */
  shensha: ShenshaResult[];
}

// ═══════════════════════════════════════════
// 核心函数
// ═══════════════════════════════════════════

/**
 * 将 10 年大运拆分为上运（前5年，天干执政）与下运（后5年，地支执政）。
 *
 * @param luckGanzhi 大运干支（如 "庚子"）
 * @param natal 八字命盘（日主为十神基准，四柱参与神煞计算）
 * @returns [上运, 下运]
 */
export function splitDayunHalves(
  luckGanzhi: string,
  natal: BaziChart,
): [DayunHalf, DayunHalf] {
  const gan = luckGanzhi[0] ?? '';
  const zhi = luckGanzhi[1] ?? '';
  const dayGan = natal.day.gan;

  // 下运主管十神：地支藏干主气对日主之十神
  const mainCangGan = ZHI_CANG_GAN[zhi]?.[0] ?? '';

  // 大运维度神煞（大运柱参与神煞计算，过滤 dayun 维度命中）
  const dayunShensha = calcShensha({
    yearGan: natal.year.gan, yearZhi: natal.year.zhi,
    monthGan: natal.month.gan, monthZhi: natal.month.zhi,
    dayGan: natal.day.gan, dayZhi: natal.day.zhi,
    hourGan: natal.hour.gan, hourZhi: natal.hour.zhi,
    dayun: { gan, zhi },
  }).filter((r) => r.dim === 'dayun');

  const shang: DayunHalf = {
    half: 'shang',
    years: [0, 4],
    gan,
    dominantTenGod: getTenGod(dayGan, gan),
    shensha: dayunShensha,
  };

  const xia: DayunHalf = {
    half: 'xia',
    years: [5, 9],
    zhi,
    dominantTenGod: mainCangGan ? getTenGod(dayGan, mainCangGan) : '',
    shensha: dayunShensha,
  };

  return [shang, xia];
}
