/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字五行辅助函数共享模块 (Bazi Wuxing Shared Utilities)
 *
 * 提取自 bazi_scoring / bazi_patterns / bazi_yongshen / bazi_wangshuai_4d /
 * bazi_comprehensive_report / bazi_numing / bazi_dayun_detail / bazi_hehun /
 * bazi_liuyue / lifecycle_engine 中重复定义的五行生克常量与辅助函数。
 */

import { FIVE_ELEMENTS } from "./ganzhi.ts";

// ═══════════════════════════════════════════
// 五行常量
// ═══════════════════════════════════════════

/** 五行相生：金生水 / 水生木 / 木生火 / 火生土 / 土生金 */
export const SHENG_MAP: Record<string, string> = {
  "金": "水", "水": "木", "木": "火", "火": "土", "土": "金",
};

/** 五行相克：金克木 / 木克土 / 土克水 / 水克火 / 火克金 */
export const KE_MAP: Record<string, string> = {
  "金": "木", "木": "土", "土": "水", "水": "火", "火": "金",
};

/** 五行列表（固定顺序） */
export const FIVE_ELEMENTS_LIST: string[] = ['木', '火', '土', '金', '水'];

// ═══════════════════════════════════════════
// 天干/地支五行映射
// ═══════════════════════════════════════════

/** 天干 → 五行 */
export const TIANGAN_ELEMENT: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
};

/** 地支 → 五行 */
export const DIZHI_ELEMENT: Record<string, string> = {
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火",
  "午": "火", "未": "土", "申": "金", "酉": "金", "戌": "土", "亥": "水",
};

// ═══════════════════════════════════════════
// 五行关系判断函数
// ═══════════════════════════════════════════

/** 取天干/地支对应的五行 */
export function getElement(char: string): string {
  return FIVE_ELEMENTS[char as keyof typeof FIVE_ELEMENTS] || "";
}

/** a 生 b（如 金生水 → generates("金","水") === true） */
export function generates(a: string, b: string): boolean {
  return SHENG_MAP[a] === b;
}

/** a 克 b（如 金克木 → overcomes("金","木") === true） */
export function overcomes(a: string, b: string): boolean {
  return KE_MAP[a] === b;
}

/**
 * a 与 b 同五行（就是 `a === b`）。
 *
 * @unwired 已知未接线（B4849）：**一行 `===`**，主链直接比较；保留仅为 API 对称（与 `overcomes` 并列）。
 */
export function sameElement(a: string, b: string): boolean {
  return a === b;
}

// ═══════════════════════════════════════════
// 五行推导函数
// ═══════════════════════════════════════════

/** 生我者（印星五行）：逆推相生 */
export function elementThatGeneratesMe(me: string): string {
  for (const k of FIVE_ELEMENTS_LIST) {
    if (SHENG_MAP[k] === me) return k;
  }
  return "";
}

/** 克我者（官杀五行）：逆推相克 */
export function elementThatOvercomesMe(me: string): string {
  for (const k of FIVE_ELEMENTS_LIST) {
    if (KE_MAP[k] === me) return k;
  }
  return "";
}

/** 我生者（食伤五行） */
export function elementIGenerate(me: string): string {
  return SHENG_MAP[me] || "";
}

/** 我克者（财星五行） */
export function elementIOvercome(me: string): string {
  return KE_MAP[me] || "";
}

// ═══════════════════════════════════════════
// 十神 → 五行映射
// ═══════════════════════════════════════════

/**
 * 根据十神名称和日主五行，返回该十神对应的五行。
 *
 * - 比肩/劫财 → 日主五行（self）
 * - 食神/伤官 → 我生者（output）
 * - 偏财/正财 → 我克者（wealth）
 * - 七杀/正官 → 克我者（power）
 * - 偏印/正印 → 生我者（resource）
 */
export function shishenToElement(shishen: string, dayGan: string): string {
  const dayElement = getElement(dayGan) || dayGan;

  switch (shishen) {
    case '比肩': case '劫财':
      return dayElement;
    case '食神': case '伤官':
      return elementIGenerate(dayElement);
    case '偏财': case '正财':
      return elementIOvercome(dayElement);
    case '七杀': case '正官':
      return elementThatOvercomesMe(dayElement);
    case '偏印': case '正印':
      return elementThatGeneratesMe(dayElement);
    default:
      return '';
  }
}

// ═══════════════════════════════════════════
// 五行关系描述（用于合婚等场景）
// ═══════════════════════════════════════════

/**
 * 返回两五行之间的关系描述："比和" / "我生" / "生我" / "我克" / "克我" / "平"
 */
export function elementRelation(el1: string, el2: string): string {
  if (el1 === el2) return "比和";
  if (SHENG_MAP[el1] === el2) return "我生";
  if (SHENG_MAP[el2] === el1) return "生我";
  if (KE_MAP[el1] === el2) return "我克";
  if (KE_MAP[el2] === el1) return "克我";
  return "平";
}
