/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字健康/风险/官非类事件规则表（P0 第一批）
 *
 * 覆盖细分事件：手术住院、车祸意外、父母健康、官非口舌。
 * 条件 = 十神 + 冲合刑害 + 神煞（病符/五鬼/灾煞/驿马/羊刃）+ 用神。
 * 依据：《渊海子平》《三命通会》《滴天髓》。
 * 概率口径遵循"诚实化红线"：输出"可能/概率/条件触发"，绝不写必然断语。
 */

import type { BaziEventRule, BaziEventContext } from './event_rule_common.ts';
import { getElement } from './bazi_wuxing_utils.ts';
import {
  isChong, isLiuhe, isLiuHai, isSanXing, isGanHe, isGanChong,
  getBranchRelationText, isYiMaMonth, isYongShenGan, isJiShenGan,
  getShiShen, isFuYin, getSeason,
} from './event_rule_common.ts';

// ═══════════════════════════════════════════════════════
// 神煞工具
// ═══════════════════════════════════════════════════════

/** 病符（流年地支三合局后退一位为病符） */
function getBingFu(yearZhi: string): string {
  const sanheOrder = ['申', '子', '辰', '申', '子', '辰'];
  // 简化：按地支顺退一位
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const idx = branches.indexOf(yearZhi);
  return branches[(idx + 11) % 12];
}

/** 五鬼（流年地支顺数五位） */
function getWuGui(yearZhi: string): string {
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const idx = branches.indexOf(yearZhi);
  return branches[(idx + 5) % 12];
}

/** 灾煞（三合局之冲位） */
function getZaiSha(yearZhi: string): string {
  const zaiShaMap: Record<string, string> = {
    '申': '午', '子': '午', '辰': '午',
    '寅': '子', '午': '子', '戌': '子',
    '巳': '酉', '酉': '酉', '丑': '酉',
    '亥': '卯', '卯': '卯', '未': '卯',
  };
  return zaiShaMap[yearZhi] ?? '';
}

/** 血刃 */
function getXueRen(dayGan: string): string {
  const xueRenMap: Record<string, string> = {
    '甲': '卯', '乙': '辰', '丙': '午', '丁': '未', '戊': '午',
    '己': '未', '庚': '酉', '辛': '戌', '壬': '子', '癸': '丑',
  };
  return xueRenMap[dayGan] ?? '';
}

/** 驿马位 */
function getYiMa(zhi: string): string {
  const yiMaMap: Record<string, string> = {
    '申': '寅', '子': '寅', '辰': '寅',
    '寅': '申', '午': '申', '戌': '申',
    '巳': '亥', '酉': '亥', '丑': '亥',
    '亥': '巳', '卯': '巳', '未': '巳',
  };
  return yiMaMap[zhi] ?? '';
}

/** 羊刃位 */
function getYangRen(dayGan: string): string {
  const map: Record<string, string> = {
    '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子',
    '乙': '辰', '丁': '未', '己': '未', '辛': '戌', '癸': '丑',
  };
  return map[dayGan] ?? '';
}

/** 判断流年地支是否犯病符/五鬼/灾煞 */
function hasBingFuWuGuiZaiSha(ctx: BaziEventContext): boolean {
  const bingFu = getBingFu(ctx.yearZhi);
  const wuGui = getWuGui(ctx.yearZhi);
  const zaiSha = getZaiSha(ctx.yearZhi);
  // 与日支/月支（身体宫）关联
  const dayZhi = ctx.dayZhi;
  const monthZhi = ctx.chart.month.zhi;
  return [bingFu, wuGui, zaiSha].includes(dayZhi) || [bingFu, wuGui, zaiSha].includes(monthZhi);
}

/** 判断流年是否犯血刃 */
function hasXueRen(ctx: BaziEventContext): boolean {
  const xueRen = getXueRen(ctx.dayGan);
  return ctx.yearZhi === xueRen;
}

/** 用神受伤（日主被克泄交加） */
function yongShenShouShang(ctx: BaziEventContext): boolean {
  const ys = getShiShen(ctx.dayGan, ctx.yearGan);
  const monthYs = ctx.monthGan ? getShiShen(ctx.dayGan, ctx.monthGan) : '';
  const isKe = ys === '七杀' || ys === '正官';
  const isXie = monthYs === '伤官' || monthYs === '食神';
  const isJi = isJiShenGan(ctx.yearGan, ctx.yongshen);
  return isKe && isXie && isJi;
}

/** 父母宫（年柱）被冲克 */
function parentPalaceChong(ctx: BaziEventContext): boolean {
  const yearZhi = ctx.chart.year.zhi;
  const rel = getBranchRelationText(ctx.yearZhi, yearZhi);
  if (!rel.includes('六冲') && !rel.includes('六害') && !rel.includes('三刑')) return false;
  // 年干为印星（母）/ 或年柱为父母宫被冲
  const yearGan = ctx.chart.year.gan;
  const ys = getShiShen(ctx.dayGan, yearGan);
  return ys === '正印' || ys === '偏印' || ys === '正财';
}

/** 官非：流年官杀克身 + 伤官 + 三刑/六害引动 */
function hasGuanFei(ctx: BaziEventContext): boolean {
  const ys = getShiShen(ctx.dayGan, ctx.yearGan);
  const isGuanSha = ys === '七杀' || ys === '正官';
  if (!isGuanSha) return false;
  // 与日支相刑害
  const rel = getBranchRelationText(ctx.yearZhi, ctx.dayZhi);
  return rel.includes('三刑') || rel.includes('六害') || rel.includes('六冲');
}

/** 驿马全动（寅申巳亥）+ 血刃/灾煞，主车祸意外 */
function hasCheHuo(ctx: BaziEventContext): boolean {
  const yiMa = getYiMa(ctx.yearZhi);
  const siXiang = ['寅', '申', '巳', '亥'];
  if (!siXiang.includes(ctx.yearZhi)) return false;
  const xueRen = getXueRen(ctx.dayGan);
  const zaiSha = getZaiSha(ctx.yearZhi);
  const chong = ctx.yearZhi === getYiMa(ctx.chart.year.zhi) || ctx.yearZhi === getYiMa(ctx.dayZhi);
  return (xueRen === ctx.yearZhi || zaiSha === ctx.yearZhi || chong) && yiMa !== '';
}

// ═══════════════════════════════════════════════════════
// 规则列表
// ═══════════════════════════════════════════════════════

export const HEALTH_RISK_EVENT_RULES: BaziEventRule[] = [
  {
    id: 'bazi_health_01',
    eventType: 'HEALTH_EVENT',
    title: '住院/手术风险',
    baseProbability: 0.58,
    source: '《三命通会》·论疾厄',
    description: '流年犯病符/五鬼/灾煞，叠加用神受伤（日主克泄交加），主住院手术风险。',
    check: (ctx) => {
      const sha = hasBingFuWuGuiZaiSha(ctx);
      const injury = yongShenShouShang(ctx);
      return sha && injury;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const bingFu = getBingFu(ctx.yearZhi);
      const wuGui = getWuGui(ctx.yearZhi);
      const zaiSha = getZaiSha(ctx.yearZhi);
      const hit = [bingFu, wuGui, zaiSha].filter(s => s === ctx.dayZhi || s === ctx.chart.month.zhi);
      ev.push(`流年犯${hit.join('/')}，临日支/月支身体宫`);
      ev.push(`流年【${ctx.yearGan}】克泄交加，用神受伤`);
      return ev;
    },
  },
  {
    id: 'bazi_health_02',
    eventType: 'HEALTH_EVENT',
    title: '手术/血光（血刃引动）',
    baseProbability: 0.52,
    source: '《渊海子平》·论血刃',
    description: '流年逢血刃或犯灾煞，且日支逢冲，主手术血光。',
    check: (ctx) => {
      const xueRen = hasXueRen(ctx);
      const zaiSha = ctx.yearZhi === getZaiSha(ctx.yearZhi) && getZaiSha(ctx.yearZhi) !== '';
      const chong = getBranchRelationText(ctx.yearZhi, ctx.dayZhi).includes('六冲');
      return xueRen && chong;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearZhi}】逢血刃`);
      if (getBranchRelationText(ctx.yearZhi, ctx.dayZhi).includes('六冲')) ev.push(`流年冲日支【${ctx.dayZhi}】`);
      return ev;
    },
  },
  {
    id: 'bazi_health_03',
    eventType: 'HEALTH_EVENT',
    title: '车祸/意外（驿马+血刃灾煞）',
    baseProbability: 0.5,
    source: '《三命通会》·论驿马',
    description: '流年逢驿马四动且叠血刃/灾煞，主出行意外风险。',
    check: (ctx) => hasCheHuo(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearZhi}】为驿马动之岁`);
      if (getXueRen(ctx.dayGan) === ctx.yearZhi) ev.push(`流年逢血刃`);
      if (getZaiSha(ctx.yearZhi) === ctx.yearZhi || ctx.yearZhi === getZaiSha(ctx.yearZhi)) ev.push(`流年犯灾煞`);
      ev.push('出行宜慎，防意外血光');
      return ev;
    },
  },
  {
    id: 'bazi_health_04',
    eventType: 'PARENT_EVENT',
    title: '父母健康/尊长事件',
    baseProbability: 0.55,
    source: '《渊海子平》·论父母',
    description: '年柱（父母宫）被流年冲害刑，且年干为印星/财星（父母星），主父母尊长健康事件。',
    check: (ctx) => parentPalaceChong(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearZhi}】冲害刑父母宫【${ctx.chart.year.zhi}】`);
      ev.push(`年柱天干【${ctx.chart.year.gan}】为${getShiShen(ctx.dayGan, ctx.chart.year.gan)}，父母星受动`);
      return ev;
    },
  },
  {
    id: 'bazi_health_05',
    eventType: 'LEGAL_CONFLICT',
    title: '官非口舌',
    baseProbability: 0.52,
    source: '《三命通会》·论官讼',
    description: '流年官杀克身且与日支相刑害，主官非口舌、诉讼纠纷。',
    check: (ctx) => hasGuanFei(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearGan}】为${getShiShen(ctx.dayGan, ctx.yearGan)}，官杀克身`);
      ev.push(`流年【${ctx.yearZhi}】与日支【${ctx.dayZhi}】${getBranchRelationText(ctx.yearZhi, ctx.dayZhi)}`);
      return ev;
    },
  },
  {
    id: 'bazi_health_06',
    eventType: 'LEGAL_CONFLICT',
    title: '口舌是非（伤官+劫财）',
    baseProbability: 0.42,
    source: '《滴天髓》·论伤官',
    description: '流年为伤官逢劫财，主口舌是非、小人是非。',
    check: (ctx) => {
      const ys = getShiShen(ctx.dayGan, ctx.yearGan);
      if (ys !== '伤官') return false;
      const monthYs = ctx.monthGan ? getShiShen(ctx.dayGan, ctx.monthGan) : '';
      return monthYs === '劫财' || monthYs === '比肩';
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearGan}】为伤官`);
      if (ctx.monthGan) ev.push(`流月【${ctx.monthGan}】为${getShiShen(ctx.dayGan, ctx.monthGan)}，比劫助伤`);
      return ev;
    },
  },
  {
    id: 'bazi_health_07',
    eventType: 'HEALTH_EVENT',
    title: '岁运双忌（忌神结党）',
    baseProbability: 0.38,
    source: '《滴天髓阐微》·何知章任注：岁运又党助忌神，伤我喜神，辗转相攻，凶祸多端（docs/gj/txt/ditiansui_chanwei.txt L3053）',
    description: '流年干或支五行=忌神，且大运干或支同党（同=忌神），岁运结党助忌，主健康受损/凶祸之年（B1177 标定 15 例 2.8×富集；B1180 复标定 25 例 2.15×；B1181 复标定 40 例卒年 27.5% vs 全期 15.5% = 1.78×——富集随真值扩充单调衰减已跌破 2× 阈值，降档 0.42→0.38 并标注，方向仍正向维持弱信号；单忌年无判别力不采）。',
    check: (ctx) => {
      const ji = ctx.yongshen?.jiShen;
      if (!ji) return false;
      const yearJi = getElement(ctx.yearGan) === ji || getElement(ctx.yearZhi) === ji;
      if (!yearJi) return false;
      const dg = ctx.dayunGan, dz = ctx.dayunZhi;
      if (!dg && !dz) return false;
      const dayunJi = (dg ? getElement(dg) === ji : false) || (dz ? getElement(dz) === ji : false);
      return dayunJi;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const ji = ctx.yongshen?.jiShen ?? '';
      const yParts: string[] = [];
      if (getElement(ctx.yearGan) === ji) yParts.push(`干【${ctx.yearGan}】`);
      if (getElement(ctx.yearZhi) === ji) yParts.push(`支【${ctx.yearZhi}】`);
      ev.push(`流年【${ctx.yearGanZhi}】${yParts.join('')}属忌神【${ji}】`);
      ev.push(`大运【${ctx.dayunGan ?? ''}${ctx.dayunZhi ?? ''}】同党助忌，岁运结党`);
      ev.push('忌神得势辗转相攻，防健康受损/凶祸');
      return ev;
    },
  },
];
