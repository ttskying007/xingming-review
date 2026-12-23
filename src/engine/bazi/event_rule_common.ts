/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字事件规则通用类型与工具
 *
 * 为 event_rules_*.ts 提供共享类型定义、上下文结构和辅助函数。
 * 规则条件复用现有引擎（冲/合/刑/害 + 十神 + 神煞 + 用神）。
 */

import { SANXING_GROUPS, ZIXING_BRANCHES } from '../constants.ts'; // B742 三刑单源收口
import type { BaziChart } from './bazi_engine.ts';
import type { YongShenAnalysis } from './bazi_yongshen.ts';
import type { YearComposite } from './bazi_year_composite.ts';
import type { EventType } from '../types.ts';
import { CLASH_MAP, TIANGAN, BRANCHES } from '../constants.ts';
import { getElement, generates, overcomes } from './bazi_wuxing_utils.ts';
import { getTenGod } from './bazi_engine.ts';

/** 兼容导出：YongShenAnalysis 类型 */
export type { YongShenAnalysis };

// ═══════════════════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════════════════

/** 事件规则评估上下文（年/月两级共用） */
export interface BaziEventContext {
  chart: BaziChart;
  birthYear: number;
  age: number;
  year: number;
  /** 流年天干 */
  yearGan: string;
  /** 流年地支 */
  yearZhi: string;
  /** 流年干支 */
  yearGanZhi: string;
  /** 日主天干 */
  dayGan: string;
  /** 日主地支 */
  dayZhi: string;
  /** 性别 */
  sex: 'male' | 'female';
  /** 用神分析（可选） */
  yongshen?: YongShenAnalysis | null;
  /** 本命五行力量（B188，引擎每次调用算一次，try/catch 降级 undefined）：
   *  computeWuxingStrength(chart, scoring) 归一化 0-100（B63 基础设施，月支加权+十神分值）。
   *  供规则落古籍本命格局门（如《三命通会》逐马条「财少遇身旺复行劫财运」的身旺/财少判定） */
  wuxingStrength?: Record<string, number> | null;
  /**
   * 命格×大运×流年三层复合（B63 补全：事件链接入格局传导，
   * 杜绝只看表面干支而忽略原局结构/大运成败）
   */
  yearComposite?: YearComposite | null;
  /** 当前大运干支（可选） */
  dayunGanZhi?: string;
  dayunGan?: string;
  dayunZhi?: string;

  // ── 月级字段（月度引擎填充） ──
  month?: number;
  monthGanZhi?: string;
  monthGan?: string;
  monthZhi?: string;
}

/** 事件规则定义 */
export interface BaziEventRule {
  /** 规则 ID（用于证据链回溯） */
  id: string;
  /** 事件类型（与 EventType 对齐） */
  eventType: EventType;
  /** 事件标题（中文，可细分，如 "订婚/结婚"、"离婚"、"婚外情"） */
  title: string;
  /** 概率基数（0-1，命中后以此为基准） */
  baseProbability: number;
  /** 经典出处 */
  source: string;
  /** 条件说明 */
  description: string;
  /** 检查是否触发 */
  check: (ctx: BaziEventContext) => boolean;
  /** 生成证据链文字 */
  getEvidence: (ctx: BaziEventContext) => string[];
  /** 命中后概率加权（默认 1.0，可向上微调） */
  /**
   * 婚恋窗口分级（B82a「通道年 vs 应期年」）：
   * - 'key'（应期年）：流年多重引动聚齐（如流年合日支+配偶星透+红鸾），
   *   组合触发高峰，对应 EventWindow.tier='key'（UI 徽标「关键」）
   * - 'manifestation'（通道年）：单重弱引动或运级通道（如大运三合财官乡、
   *   流年孤逢红鸾），婚恋通道活跃但应期未至，对应 tier='manifestation'
   */
  tier?: 'key' | 'manifestation';
  weight?: number;
}

/** 规则评估结果 */
export interface BaziEventMatch {
  rule: BaziEventRule;
  matched: boolean;
  probability: number;
  evidence: string[];
  /** 婚恋窗口分级（透传自规则，见 BaziEventRule.tier） */
  tier?: 'key' | 'manifestation';
}

// ═══════════════════════════════════════════════════════
// 地支关系常量
// ═══════════════════════════════════════════════════════

/** 六合表 */
export const LIUHE: ReadonlyArray<[string, string, string]> = [
  ['子', '丑', '土'],
  ['寅', '亥', '木'],
  ['卯', '戌', '火'],
  ['辰', '酉', '金'],
  ['巳', '申', '水'],
  ['午', '未', '火'],
];

/** 六害表 */
export const LIUHAI: ReadonlyArray<[string, string]> = [
  ['子', '未'],
  ['丑', '午'],
  ['寅', '巳'],
  ['卯', '辰'],
  ['申', '亥'],
  ['酉', '戌'],
];

/** 三刑表 */
// B742：SANXING 由 constants.ts SANXING_GROUPS+ZIXING_BRANCHES 单源派生
// （组内两两互刑+二支互刑+自刑；派生序与原表逐位一致已验证；B640/B716 延伸）
export const SANXING: ReadonlyMap<string, string[]> = new Map<string, string[]>(
  (() => {
    const entries: [string, string[]][] = [];
    for (const [a, b, c] of SANXING_GROUPS) {
      if (a === c) {
        entries.push([a, [b]]);
        entries.push([b, [a]]);
      } else {
        entries.push([a, [b, c]]);
        entries.push([b, [c, a]]);
        entries.push([c, [a, b]]);
      }
    }
    for (const z of ZIXING_BRANCHES) entries.push([z, [z]]);
    return entries;
  })()
);

/** 三合表 */
export const SANHE: ReadonlyArray<[string, string, string, string]> = [
  ['申', '子', '辰', '水'],
  ['巳', '酉', '丑', '金'],
  ['寅', '午', '戌', '火'],
  ['亥', '卯', '未', '木'],
];

/** 六破表 */
// B743：LIUPO 收敛 constants.ts 单源（import 供本模块消费 + re-export 保持接口）
import { LIU_PO as LIUPO } from '../constants.ts';
export { LIUPO };

// ═══════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════

/** 检测地支是否相冲 */
export function isChong(a: string, b: string): boolean {
  return CLASH_MAP[a] === b;
}

/** 检测地支是否六合 */
export function isLiuhe(a: string, b: string): boolean {
  return LIUHE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

/** 检测地支是否六害 */
export function isLiuHai(a: string, b: string): boolean {
  return LIUHAI.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

/** 检测地支是否三刑 */
export function isSanXing(a: string, b: string): boolean {
  return (SANXING.get(a) ?? []).includes(b);
}

/**
 * 仅异支三刑（排除自刑）。
 * 《三命通会》三刑与自刑分列：三刑（寅巳申/丑戌未/子卯）主刑害冲突，
 * 自刑（辰午酉亥）义弱，不应单独作为婚姻/事件冲突触发（B88 回验修正）。
 */
export function isSanXingHetero(a: string, b: string): boolean {
  if (a === b) return false;
  return isSanXing(a, b);
}

/** 检测地支是否六破 */
export function isPo(a: string, b: string): boolean {
  return LIUPO.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

/** 检测地支是否相同（伏吟） */
export function isFuYin(a: string, b: string): boolean {
  return a === b;
}

/** 检测地支是否三合局成员 */
/**
 * 某地支是否属于指定三合局。
 *
 * @unwired 已知未接线（B4848）：主链按「三支是否同属一局」**遍历 SANHE 表**判断（如
 * `bazi_scoring.calcHechongxinghaiScore`）；本函数的「单支 + 组名」反查形式无读者。
 */
export function isSanheMember(zhi: string, group: string): boolean {
  return SANHE.some(([a, b, c]) => {
    if (group === '' || group === a || group === b || group === c) {
      return zhi === a || zhi === b || zhi === c;
    }
    return false;
  });
}

/** 获取地支关系描述 */
export function getBranchRelation(a: string, b: string): string[] {
  const rels: string[] = [];
  if (isFuYin(a, b)) rels.push('伏吟');
  if (isLiuhe(a, b)) rels.push('六合');
  if (isChong(a, b)) rels.push('六冲');
  if (isLiuHai(a, b)) rels.push('六害');
  if (isSanXing(a, b)) rels.push('三刑');
  if (isPo(a, b)) rels.push('六破');
  return rels;
}

/** 获取地支关系描述字符串 */
export function getBranchRelationText(a: string, b: string): string {
  const rels = getBranchRelation(a, b);
  return rels.length > 0 ? rels.join('·') : '无特殊';
}

/** 判断天干是否为日主的喜用神 */
export function isYongShenGan(gan: string, yongshen?: YongShenAnalysis | null): boolean {
  if (!yongshen?.primaryYongShen) return false;
  const ganEl = getElement(gan);
  return ganEl === yongshen.primaryYongShen;
}

/** 判断天干是否为日主的忌神 */
export function isJiShenGan(gan: string, yongshen?: YongShenAnalysis | null): boolean {
  if (!yongshen?.jiShen) return false;
  const ganEl = getElement(gan);
  return ganEl === yongshen.jiShen;
}

/** 判断当月是否处于某个季节 */
export function getSeason(monthZhi: string): string {
  const seasonMap: Record<string, string> = {
    '寅': '春', '卯': '春', '辰': '春',
    '巳': '夏', '午': '夏', '未': '夏',
    '申': '秋', '酉': '秋', '戌': '秋',
    '亥': '冬', '子': '冬', '丑': '冬',
  };
  // B4001：月支缺表 ⇒ 空串（旧写法兜「平」——「平」不是季节，下游 `season === '春'` 全落空，
  // 却看起来“有值”；同 B3865 口径：缺表返回“没有值”）
  return seasonMap[monthZhi] ?? '';
}

/** 判断是否特殊月份（桃花月/驿马月等） */
export function isTaohuaMonth(monthZhi: string, yearZhi: string): boolean {
  const taohuaZhi: Record<string, string> = {
    '申': '酉', '子': '酉', '辰': '酉',
    '寅': '卯', '午': '卯', '戌': '卯',
    '巳': '午', '酉': '午', '丑': '午',
    '亥': '子', '卯': '子', '未': '子',
  };
  return taohuaZhi[yearZhi] === monthZhi;
}

export function isYiMaMonth(monthZhi: string, yearZhi: string): boolean {
  const yiMaZhi: Record<string, string> = {
    '申': '寅', '子': '寅', '辰': '寅',
    '寅': '申', '午': '申', '戌': '申',
    '巳': '亥', '酉': '亥', '丑': '亥',
    '亥': '巳', '卯': '巳', '未': '巳',
  };
  return yiMaZhi[yearZhi] === monthZhi;
}

/** 获取日主对某天干的十神 */
export function getShiShen(dayGan: string, targetGan: string): string {
  return getTenGod(dayGan, targetGan);
}

/** 检查天干关系（冲合） */
export const GAN_HE: Record<string, string> = {
  '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
  '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
};

export const GAN_CHONG: Record<string, string> = {
  '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲',
  '庚': '甲', '辛': '乙', '壬': '丙', '癸': '丁',
};

export function isGanHe(a: string, b: string): boolean {
  return GAN_HE[a] === b;
}

/** 天干五合表（化神五行）：甲己土 / 乙庚金 / 丙辛水 / 丁壬木 / 戊癸火 */
export const WUHE_HUASHEN: Record<string, string> = {
  "甲": "土", "己": "土",
  "乙": "金", "庚": "金",
  "丙": "水", "辛": "水",
  "丁": "木", "壬": "木",
  "戊": "火", "癸": "火",
};

/** 地支本气五行（化神得地支时用）。
 * B1323 导出单源：事件层「流年支本气为财星」判定复用，勿在规则文件另立映射。 */
export const ZHI_MAIN_ELEMENT: Record<string, string> = {
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水",
};

/**
 * 天干五合化神判定（B62 补全：流年事件链接入合化，杜绝只看表面干支）。
 * 化神成功的宽松条件：化神五行在流年/流月地支本气得地，或化神所生五行透出。
 * 注意：此为事件推演的简化化神口径，严谨化神判定仍以 bazi_hehua.ts（得月令+引化）为准。
 */
export function wuheHuaSuccess(gan1: string, gan2: string, groundZhi?: string): boolean {
  const hua = WUHE_HUASHEN[gan1];
  if (!hua || !isGanHe(gan1, gan2)) return false;
  if (groundZhi && ZHI_MAIN_ELEMENT[groundZhi] === hua) return true;
  return false;
}

export function isGanChong(a: string, b: string): boolean {
  return GAN_CHONG[a] === b;
}

/** 五虎遁月：计算年干对应的正月天干索引 */
export function getStartMonthGanIndex(yearGanIdx: number): number {
  return (2 * yearGanIdx + 2) % 10;
}

/** 五虎遁月：获取某月干支 */
export function getMonthGanZhi(yearGan: string, month: number): string {
  const yearGanIdx = TIANGAN.indexOf(yearGan);
  const startIdx = getStartMonthGanIndex(yearGanIdx);
  const monthGanIdx = (startIdx + month - 1) % 10;
  const monthGan = TIANGAN[monthGanIdx];
  const monthZhi = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'][month - 1];
  return monthGan + monthZhi;
}

/** 评估规则列表（年/月通用） */
export function evaluateRules(
  rules: BaziEventRule[],
  ctx: BaziEventContext,
  existingEvents?: Set<string>,
): BaziEventMatch[] {
  const results: BaziEventMatch[] = [];
  for (const rule of rules) {
    // 去重：同一事件类型同一规则只触发一次
    if (existingEvents?.has(rule.eventType + ':' + rule.id)) continue;
    const matched = rule.check(ctx);
    if (!matched) continue;
    const evidence = rule.getEvidence(ctx);
    const weight = rule.weight ?? 1.0;
    const probability = Math.min(1, rule.baseProbability * weight);
    results.push({ rule, matched, probability, evidence, tier: rule.tier });
    existingEvents?.add(rule.eventType + ':' + rule.id);
  }
  return results;
}