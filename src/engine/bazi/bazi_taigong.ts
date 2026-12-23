/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 胎元 / 命宫 / 身宫推算引擎 (Bazi Taigong — Conception, Life Palace, Body Palace)
 *
 * 一、胎元（又称胎月、受气之月）
 *   天干：月柱天干进一位（如月干甲 → 胎元干乙）
 *   地支：月柱地支进三位（如月支寅 → 胎元支巳）
 *   意义：胎元代表受孕时的干支，反映先天禀赋与母体环境
 *
 * 二、命宫（《三命通会·命宫》）
 *   「先将所生之月从子上起正月……逆行十二位；次将所生之时加于所生之月，
 *    顺行十二位，逢卯即安命宫。」
 *   通式（子=0）：命宫支 = (5 - 月支序 - 时支序) mod 12
 *   原文实例：甲子年三月生人戌时——命坐卯宫（甲年五虎遁为丁卯宫）
 *   天干：五虎遁法（由年干推算命宫地支对应的天干）
 *   意义：命宫为命主精神内核、性格本质与一生趋向
 *
 * 三、身宫（《紫微斗数全书》通行安身宫法）
 *   地支：(月支序 + 时支序) mod 12
 *   【developer_note】子平文献（《三命通会》）无独立身宫安法（其「身宫」
 *   指日主本身）；身宫宫位定义唯一来源为斗数文献，按斗数通行法起宫，
 *   与 ziwei 体系公式一致（tests/ziwei_comprehensive.test.ts 已锁）。
 *   天干：五虎遁法
 *   意义：身宫为命主后天行为模式与外在表现
 */

import {
  type BaziChart,
  getTenGod,
} from './bazi_engine.ts';
import { TIANGAN, BRANCHES as DIZHI } from '../constants.ts';
import { NAYIN_MAP, FIVE_ELEMENTS } from './ganzhi.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface GongData {
  tiangan: string;   // 天干
  dizhi: string;     // 地支
  ganzhi: string;    // 干支组合
  nayin: string;     // 纳音
  element: string;   // 天干五行
}

export interface TaiGongResult {
  /** 胎元 */
  taiyuan: GongData;
  /** 命宫 */
  minggong: GongData;
  /** 身宫 */
  shengong: GongData;
  /** 三宫分析 */
  analysis: TaiGongAnalysis;
}

export interface TaiGongAnalysis {
  /** 胎元天干对日主的十神 */
  taiyuanShishen: string;
  /** 命宫天干对日主的十神 */
  minggongShishen: string;
  /** 身宫天干对日主的十神 */
  shengongShishen: string;
  /** 胎元与日柱的五行关系 */
  taiyuanRelation: '生' | '克' | '比' | '被生' | '被克';
  /** 命宫五行与日主五行关系 */
  minggongRelation: '生' | '克' | '比' | '被生' | '被克';
  /** 身宫五行与日主五行关系 */
  shengongRelation: '生' | '克' | '比' | '被生' | '被克';
  /** 综合分析文本 */
  summary: string;
}

// ═══════════════════════════════════════════
// 五行生克关系判定
// ═══════════════════════════════════════════

/** 五行相生表 */
const SHENG_MAP: Record<string, string> = {
  '木': '火', '火': '土', '土': '金', '金': '水', '水': '木',
};

/**
 * 判断 target 相对于 self 的五行关系
 * - 比：同五行
 * - 生：target 生 self（印星）
 * - 克：target 克 self（官杀）
 * - 被生：self 生 target（食伤）
 * - 被克：self 克 target（财星）
 */
function getWuxingRelation(selfElement: string, targetElement: string): '生' | '克' | '比' | '被生' | '被克' {
  if (selfElement === targetElement) return '比';
  if (SHENG_MAP[targetElement] === selfElement) return '生';    // target生self → 印
  if (SHENG_MAP[selfElement] === targetElement) return '被生';  // self生target → 食伤
  // 克关系
  const KE_MAP: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  if (KE_MAP[targetElement] === selfElement) return '克';       // target克self → 官杀
  return '被克';  // self克target → 财
}

// ═══════════════════════════════════════════
// 五虎遁法（年干推月柱天干）
// ═══════════════════════════════════════════

/**
 * 根据年干推算某地支对应的天干
 * 五虎遁法：
 *   甲己年：寅月天干为丙（丙寅起月）
 *   乙庚年：寅月天干为戊
 *   丙辛年：寅月天干为庚
 *   丁壬年：寅月天干为壬
 *   戊癸年：寅月天干为甲
 *
 * 月干 = (2 * yearGanIdx + 2 + monthOffset) % 10
 *   其中 monthOffset = (targetZhiIdx - 2 + 12) % 12（寅为起点偏移0）
 */
function getTianganByWuhudun(yearGan: string, targetZhi: string): string {
  const yearGanIdx = TIANGAN.indexOf(yearGan);
  const targetZhiIdx = DIZHI.indexOf(targetZhi);
  if (yearGanIdx === -1 || targetZhiIdx === -1) return '';

  // 月支相对寅的偏移量
  const monthOffset = (targetZhiIdx - 2 + 12) % 12;
  // 寅月天干起始 = (2 * yearGanIdx + 2) % 10
  const yinStartGanIdx = (2 * yearGanIdx + 2) % 10;
  const targetGanIdx = (yinStartGanIdx + monthOffset) % 10;
  return TIANGAN[targetGanIdx];
}

// ═══════════════════════════════════════════
// 核心计算函数
// ═══════════════════════════════════════════

/**
 * 计算胎元
 * 天干：月干 + 1
 * 地支：月支 + 3
 */
function calcTaiyuan(monthGan: string, monthZhi: string): GongData {
  const ganIdx = (TIANGAN.indexOf(monthGan) + 1) % 10;
  const zhiIdx = (DIZHI.indexOf(monthZhi) + 3) % 12;
  const tiangan = TIANGAN[ganIdx];
  const dizhi = DIZHI[zhiIdx];
  const ganzhi = tiangan + dizhi;
  return {
    tiangan,
    dizhi,
    ganzhi,
    nayin: NAYIN_MAP[ganzhi] || '未知',
    element: FIVE_ELEMENTS[tiangan as keyof typeof FIVE_ELEMENTS] || '',
  };
}

/**
 * 计算命宫
 * 《三命通会·命宫》通式：(5 - 月支序 - 时支序) mod 12（子=0）
 * 原文实例：甲子年三月戌时→命坐卯宫；自洽例：寅月子时→卯（卯起正月）
 * 天干：五虎遁法
 */
function calcMinggong(yearGan: string, monthZhi: string, hourZhi: string): GongData {
  const monthZhiIdx = DIZHI.indexOf(monthZhi);
  const hourZhiIdx = DIZHI.indexOf(hourZhi);
  // 命宫地支：《三命通会》通式 (5-月-时)
  const mingZhiIdx = (((5 - monthZhiIdx - hourZhiIdx) % 12) + 12) % 12;
  const dizhi = DIZHI[mingZhiIdx];
  // 天干用五虎遁
  const tiangan = getTianganByWuhudun(yearGan, dizhi);
  const ganzhi = tiangan + dizhi;
  return {
    tiangan,
    dizhi,
    ganzhi,
    nayin: NAYIN_MAP[ganzhi] || '未知',
    element: FIVE_ELEMENTS[tiangan as keyof typeof FIVE_ELEMENTS] || '',
  };
}

/**
 * 计算身宫
 * 地支：《紫微斗数全书》通行安身宫法 (月支序 + 时支序) mod 12
 *   【developer_note】子平文献无独立身宫安法，定义唯一来源为斗数文献
 * 天干：五虎遁法
 */
function calcShengong(yearGan: string, monthZhi: string, hourZhi: string): GongData {
  const monthZhiIdx = DIZHI.indexOf(monthZhi);
  const hourZhiIdx = DIZHI.indexOf(hourZhi);
  // 身宫地支：《紫微斗数全书》通行法 (月+时)，developer_note 见文件头
  const shenZhiIdx = (((monthZhiIdx + hourZhiIdx) % 12) + 12) % 12;
  const dizhi = DIZHI[shenZhiIdx];
  // 天干用五虎遁
  const tiangan = getTianganByWuhudun(yearGan, dizhi);
  const ganzhi = tiangan + dizhi;
  return {
    tiangan,
    dizhi,
    ganzhi,
    nayin: NAYIN_MAP[ganzhi] || '未知',
    element: FIVE_ELEMENTS[tiangan as keyof typeof FIVE_ELEMENTS] || '',
  };
}

// ═══════════════════════════════════════════
// 三宫综合分析
// ═══════════════════════════════════════════

/**
 * 生成三宫分析
 */
function buildAnalysis(
  dayGan: string,
  taiyuan: GongData,
  minggong: GongData,
  shengong: GongData,
): TaiGongAnalysis {
  const dayElement = FIVE_ELEMENTS[dayGan as keyof typeof FIVE_ELEMENTS] || '';

  const taiyuanShishen = getTenGod(dayGan, taiyuan.tiangan);
  const minggongShishen = getTenGod(dayGan, minggong.tiangan);
  const shengongShishen = getTenGod(dayGan, shengong.tiangan);

  const taiyuanRelation = getWuxingRelation(dayElement, taiyuan.element);
  const minggongRelation = getWuxingRelation(dayElement, minggong.element);
  const shengongRelation = getWuxingRelation(dayElement, shengong.element);

  // 综合分析文本
  const parts: string[] = [];
  parts.push(`胎元${taiyuan.ganzhi}(${taiyuan.nayin})，纳音${taiyuan.nayin}，对日主为${taiyuanShishen}，五行${taiyuanRelation}日主`);
  parts.push(`命宫${minggong.ganzhi}(${minggong.nayin})，对日主为${minggongShishen}，五行${minggongRelation}日主`);
  parts.push(`身宫${shengong.ganzhi}(${shengong.nayin})，对日主为${shengongShishen}，五行${shengongRelation}日主`);

  // 命宫与胎元关系
  if (minggong.dizhi === taiyuan.dizhi) {
    parts.push('命宫与胎元同支，先天禀赋与命格高度一致');
  }
  if (minggong.dizhi === shengong.dizhi) {
    parts.push('命宫与身宫同支（命身同宫），表里如一');
  }

  return {
    taiyuanShishen,
    minggongShishen,
    shengongShishen,
    taiyuanRelation,
    minggongRelation,
    shengongRelation,
    summary: parts.join('；'),
  };
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 计算胎元、命宫、身宫
 * @param chart BaziChart 八字排盘
 * @returns TaiGongResult
 */
export function calculateTaiGong(chart: BaziChart): TaiGongResult {
  const yearGan = chart.year.gan;
  const monthGan = chart.month.gan;
  const monthZhi = chart.month.zhi;
  const hourZhi = chart.hour.zhi;
  const dayGan = chart.day.gan;

  const taiyuan = calcTaiyuan(monthGan, monthZhi);
  const minggong = calcMinggong(yearGan, monthZhi, hourZhi);
  const shengong = calcShengong(yearGan, monthZhi, hourZhi);
  const analysis = buildAnalysis(dayGan, taiyuan, minggong, shengong);

  return {
    taiyuan,
    minggong,
    shengong,
    analysis,
  };
}

/**
 * 生成胎元命宫身宫摘要文本（供前端显示）
 */
/**
 * 把太公奇门结果格式化成一段摘要文本。
 *
 * @unwired 已知未接线（B4848）：太公奇门的摘要由面板/导出各自拼装（不走这条 format）；保留为纯格式化工具。
 */
export function formatTaiGongSummary(result: TaiGongResult): string {
  const parts: string[] = [];
  parts.push(`胎元：${result.taiyuan.ganzhi}（${result.taiyuan.nayin}）`);
  parts.push(`命宫：${result.minggong.ganzhi}（${result.minggong.nayin}）`);
  parts.push(`身宫：${result.shengong.ganzhi}（${result.shengong.nayin}）`);
  parts.push(`分析：${result.analysis.summary}`);
  return parts.join('\n');
}
