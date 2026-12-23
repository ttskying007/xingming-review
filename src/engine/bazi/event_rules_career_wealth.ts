/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字事业/财富类事件规则表（P0 第一批）
 *
 * 覆盖细分事件：职位晋升、跳槽/创业、职场受阻、正财进益、大破财。
 * 条件 = 十神 + 冲合刑害 + 神煞 + 用神（依据《子平真诠》《滴天髓》《三命通会》）。
 * 概率口径遵循"诚实化红线"：输出"可能/概率/条件触发"，绝不写必然断语。
 */

import type { BaziEventRule, BaziEventContext } from './event_rule_common.ts';
import { ZHI_MAIN_ELEMENT } from './event_rule_common.ts';
import { ZHI_CANG_GAN } from './bazi_engine.ts';
import {
  isChong, isLiuhe, isLiuHai, isSanXing, isGanHe, isGanChong,
  getBranchRelationText, isYiMaMonth, isYongShenGan, isJiShenGan,
  getShiShen, isFuYin, getSeason, wuheHuaSuccess, WUHE_HUASHEN,
} from './event_rule_common.ts';
import { getElement } from './bazi_wuxing_utils.ts';

/**
 * 日主五行 vs 财星五行力量（B188/B191 共用，零新阈值相对比较）。
 * 我克者为财：木克土、火克金、土克水、金克木、水克火。
 * wuxingStrength 缺失时回退 null（调用方自定回退方向）。
 */
function dayVsCaiStrength(ctx: BaziEventContext): { dayEl: string; caiEl: string; day: number; cai: number } | null {
  const ws = ctx.wuxingStrength;
  if (!ws) return null;
  const dayEl = getElement(ctx.dayGan);
  const caiMap: Record<string, string> = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };
  const caiEl = caiMap[dayEl] ?? '';
  if (!dayEl || !caiEl) return null;
  return { dayEl, caiEl, day: ws[dayEl] ?? 0, cai: ws[caiEl] ?? 0 };
}

/**
 * B188 古籍本命门：身旺财少（《三命通会·逐马条》「财少遇身旺复行劫财运谓之逐马」）。
 * 判据（零新阈值，相对比较）：日主五行力量 > 财星五行力量（computeWuxingStrength
 * 月支加权归一化 0-100，B63 基础设施）。身弱者比劫帮身不夺财，不判破财。
 * wuxingStrength 缺失时回退 true（保持原触发面，不因基础设施失败而静默丢窗）。
 */
function isBodyStrongCaiShao(ctx: BaziEventContext): boolean {
  const cmp = dayVsCaiStrength(ctx);
  if (!cmp) return true;
  return cmp.day > cmp.cai;
}

/**
 * B191 帮身担财门（逐马条对偶义）：身弱财旺者，比劫帮身方任财——
 * 《子平真诠》「财生官而身轻，而运助身」皆美运（财旺身轻行帮身为美）。
 * 判据：日主五行力量 ≤ 财星五行力量（与 isBodyStrongCaiShao 恰为对偶）。
 * wuxingStrength 缺失时回退 false（比劫年宁缺勿滥，不无据放行 WEALTH_GAIN）。
 */
function isBodyWeakCaiWang(ctx: BaziEventContext): boolean {
  const cmp = dayVsCaiStrength(ctx);
  if (!cmp) return false;
  return cmp.day <= cmp.cai;
}

// ═══════════════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════════════

/** 流年天干十神 */
function yearShiShen(ctx: BaziEventContext): string {
  return getShiShen(ctx.dayGan, ctx.yearGan);
}

/** 官杀逢印化：流年官杀 + 大运/流月印星，主升职 */
function guanShaFengYin(ctx: BaziEventContext): boolean {
  const ys = yearShiShen(ctx);
  const hasOfficial = ys === '正官' || ys === '七杀';
  if (!hasOfficial) return false;
  // 大运或流月有印
  const dayunYs = ctx.dayunGan ? getShiShen(ctx.dayGan, ctx.dayunGan) : '';
  const monthYs = ctx.monthGan ? getShiShen(ctx.dayGan, ctx.monthGan) : '';
  return dayunYs === '正印' || dayunYs === '偏印' || monthYs === '正印' || monthYs === '偏印';
}

/** 财星旺动：流年/流月为财且用神得生 */
function caiXingWang(ctx: BaziEventContext): boolean {
  const ys = yearShiShen(ctx);
  // B191 收窄：月干判据删除——月干由年干五虎遁唯一决定，零盘面个性（判据退化同
  // wealth_02 戊己年常数），且流月仅作应期定位（设计原则）不构成年吉凶判据。
  const isCai = ys === '正财' || ys === '偏财';
  const yongShenOk = isYongShenGan(ctx.yearGan, ctx.yongshen);
  const biJie = ys === '比肩' || ys === '劫财';
  if (yongShenOk) return true;
  // B191 对偶门：身旺者财透方任财进益（身弱财透为财重耗身，不判进益）
  if (isCai && isBodyStrongCaiShao(ctx)) return true;
  // B191 对偶门：身弱财旺者比劫帮身担财进益（身旺比劫年归 wealth_02 夺财破耗）
  if (biJie && isBodyWeakCaiWang(ctx)) return true;
  return false;
}

/** 比劫夺财：流年为比劫且财星逢冲，主破财 */
function biJieDuiCai(ctx: BaziEventContext): boolean {
  const ys = yearShiShen(ctx);
  if (ys !== '比肩' && ys !== '劫财') return false;
  // 财星 = 日主所克之五行（男命妻星外），此处简化判断流月财星被冲
  const monthYs = ctx.monthGan ? getShiShen(ctx.dayGan, ctx.monthGan) : '';
  const monthIsCai = monthYs === '正财' || monthYs === '偏财';
  return monthIsCai;
}

/** 羊刃/劫财会合：羊刃逢合冲 */
function yangRenHui(ctx: BaziEventContext): boolean {
  const yangRen: Record<string, string> = {
    '甲': '卯', '丙': '午', '戊': '午', '庚': '酉', '壬': '子',
    '乙': '辰', '丁': '未', '己': '未', '辛': '戌', '癸': '丑',
  };
  const yrZhi = yangRen[ctx.dayGan];
  if (!yrZhi) return false;
  const rel = getBranchRelationText(ctx.yearZhi, yrZhi);
  return rel.includes('六冲') || rel.includes('六合') || rel.includes('伏吟');
}

/** 禄神引动（升职/得财） */
function luShenYin(ctx: BaziEventContext): boolean {
  const luShen: Record<string, string> = {
    '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
    '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
  };
  return luShen[ctx.dayGan] === ctx.yearZhi;
}

/** 官星被合绊或食伤制官（职场受阻） */
function shiShangZhiGuan(ctx: BaziEventContext): boolean {
  const ys = yearShiShen(ctx);
  const monthYs = ctx.monthGan ? getShiShen(ctx.dayGan, ctx.monthGan) : '';
  if (ys === '正官' || ys === '七杀') {
    // 官星被食伤克合
    return monthYs === '伤官' || monthYs === '食神' || isGanChong(ctx.yearGan, ctx.monthGan ?? '');
  }
  // 或流年本身为伤官（伤官见官之局）
  return ys === '伤官';
}

/** 官星受冲（职场变动/离岗） */
function guanXingChong(ctx: BaziEventContext): boolean {
  const ys = yearShiShen(ctx);
  // 路径一：流年干为官杀且冲年/月支（原口径）
  if (ys === '正官' || ys === '七杀') {
    const yz = getBranchRelationText(ctx.yearZhi, ctx.chart.year.zhi);
    const mz = getBranchRelationText(ctx.yearZhi, ctx.chart.month.zhi);
    if (yz.includes('六冲') || mz.includes('六冲')) return true;
  }
  // 路径二（B122 补全）：流年冲时支，且时干为印/官（庇护/职位星居时柱被冲
  // → 岗位动摇）。case A 2007 丁亥年亥巳冲时支（丁巳时，丁=正印庇护星）。
  const hz = getBranchRelationText(ctx.yearZhi, ctx.chart.hour?.zhi ?? '');
  if (hz.includes('六冲')) {
    const hs = ctx.chart.hour?.gan ? getShiShen(ctx.dayGan, ctx.chart.hour.gan) : '';
    if (hs === '正印' || hs === '偏印' || hs === '正官' || hs === '七杀') return true;
  }
  return false;
}

/** 驿马月引动（跳槽/变动） */
function yiMaYinDong(ctx: BaziEventContext): boolean {
  if (!ctx.monthZhi) return false;
  return isYiMaMonth(ctx.monthZhi, ctx.yearZhi) || isYiMaMonth(ctx.monthZhi, ctx.chart.year.zhi);
}

// ═══════════════════════════════════════════════════════
// 规则列表
// ═══════════════════════════════════════════════════════

export const CAREER_WEALTH_EVENT_RULES: BaziEventRule[] = [
  // ── 事业 ──
  {
    id: 'bazi_career_01',
    eventType: 'CAREER_RISE',
    title: '职位晋升',
    baseProbability: 0.65,
    source: '《子平真诠》·论官杀',
    description: '流年官杀逢印化（官印相生），且大运/流月印星引动，主职务晋升。',
    check: (ctx) => guanShaFengYin(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearGan}】为${yearShiShen(ctx)}，官杀透出`);
      if (ctx.dayunGan) ev.push(`大运【${ctx.dayunGan}】为${getShiShen(ctx.dayGan, ctx.dayunGan)}，官印相生`);
      if (ctx.monthGan) ev.push(`流月【${ctx.monthGan}】为${getShiShen(ctx.dayGan, ctx.monthGan)}，引动印星`);
      return ev;
    },
  },
  {
    id: 'bazi_career_02',
    eventType: 'CAREER_RISE',
    title: '职权提升（禄神引动）',
    baseProbability: 0.52,
    source: '《渊海子平》·论禄',
    description: '流年地支临日主禄神，主得禄进财、职权提升。',
    check: (ctx) => luShenYin(ctx),
    getEvidence: (ctx) => {
      return [`流年地支【${ctx.yearZhi}】为日主禄神，禄临岁君`];
    },
  },
  {
    id: 'bazi_career_03',
    eventType: 'CAREER_BLOCK',
    title: '职场受阻',
    baseProbability: 0.58,
    source: '《滴天髓》·论官杀混杂',
    description: '流年为伤官见官，或官星被食伤制合，主职场掣肘、晋升受阻。',
    check: (ctx) => shiShangZhiGuan(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearGan}】为${yearShiShen(ctx)}`);
      if (ctx.monthGan) ev.push(`流月【${ctx.monthGan}】为${getShiShen(ctx.dayGan, ctx.monthGan)}，伤官制官`);
      return ev;
    },
  },
  {
    id: 'bazi_career_04',
    eventType: 'CAREER_BLOCK',
    title: '岗位变动/离岗风险',
    baseProbability: 0.5,
    source: '《三命通会》·论官',
    description: '官星所居之柱被流年冲克，主职位动摇、岗位变动。',
    check: (ctx) => guanXingChong(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const yz = getBranchRelationText(ctx.yearZhi, ctx.chart.year.zhi);
      const mz = getBranchRelationText(ctx.yearZhi, ctx.chart.month.zhi);
      if (yz.includes('六冲')) ev.push(`流年【${ctx.yearZhi}】冲年支【${ctx.chart.year.zhi}】`);
      if (mz.includes('六冲')) ev.push(`流年【${ctx.yearZhi}】冲月支【${ctx.chart.month.zhi}】`);
      return ev;
    },
  },
  {
    id: 'bazi_career_10',
    eventType: 'CAREER_RISE',
    title: '大运成格·格局得地（命格×大运传导）',
    baseProbability: 0.58,
    source: '《子平真诠》·论格局：格局得运而发，运扶格局则成',
    description: '本命格局在大运中得地成格（gejuAction=成格/引动），命格×大运同向，主该大运期内事业格局升格、发力可期。',
    check: (ctx) => {
      const action = ctx.yearComposite?.dayunGejuLayer?.gejuAction;
      return action === '成格' || action === '引动';
    },
    getEvidence: (ctx) => {
      const l = ctx.yearComposite?.dayunGejuLayer;
      return [`本命格局【${ctx.yearComposite?.mingjuLayer?.patternName ?? '未明'}】在大运【${l?.dayunGanZhi ?? ''}】${l?.gejuActionDesc ?? '得运而发'}，格局得地（《子平真诠》论格局）`];
    },
  },
  {
    id: 'bazi_career_11',
    eventType: 'CAREER_BLOCK',
    title: '大运破格·格局受制（命格×大运传导）',
    baseProbability: 0.5,
    source: '《子平真诠》·论格局：格局逢运而坏则破，主事业阻滞',
    description: '本命格局在大运中破格/变格（gejuAction=破格/变格），命格×大运相逆，主该大运期内事业起伏、原格局发力受制。',
    check: (ctx) => {
      const action = ctx.yearComposite?.dayunGejuLayer?.gejuAction;
      return action === '破格' || action === '变格';
    },
    getEvidence: (ctx) => {
      const l = ctx.yearComposite?.dayunGejuLayer;
      return [`本命格局【${ctx.yearComposite?.mingjuLayer?.patternName ?? '未明'}】在大运【${l?.dayunGanZhi ?? ''}】${l?.gejuActionDesc ?? '格局受制'}，破格之象（《子平真诠》论格局）`];
    },
  },
  {
    id: 'bazi_career_09',
    eventType: 'CAREER_RISE',
    title: '流年合化升格（天干五合化神得地）',
    baseProbability: 0.6,
    source: '《三命通会》·论合化：天干五合化气，化神得地则从化成功',
    description: '流年天干与日主/月干五合，且化神五行在流年或流月地支得地，主事业合化升格、事态聚合向成。',
    check: (ctx) => {
      // 流年干与日主或月干五合
      const heDay = isGanHe(ctx.yearGan, ctx.dayGan);
      const heMonth = ctx.monthGan ? isGanHe(ctx.yearGan, ctx.monthGan) : false;
      if (!heDay && !heMonth) return false;
      // 化神得地：流年支或流月支本气为化神五行
      const huaOk = wuheHuaSuccess(ctx.yearGan, ctx.dayGan, ctx.yearZhi)
        || (ctx.monthGan ? wuheHuaSuccess(ctx.yearGan, ctx.monthGan, ctx.yearZhi) : false);
      return huaOk;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (isGanHe(ctx.yearGan, ctx.dayGan)) ev.push(`流年干【${ctx.yearGan}】与日主【${ctx.dayGan}】天干五合`);
      if (ctx.monthGan && isGanHe(ctx.yearGan, ctx.monthGan)) ev.push(`流年干【${ctx.yearGan}】与月干【${ctx.monthGan}】天干五合`);
      ev.push(`化神【${WUHE_HUASHEN[ctx.yearGan] ?? ''}】在流年地支【${ctx.yearZhi}】得地，合化成立（《三命通会·论合化》）`);
      return ev;
    },
  },
  {
    id: 'bazi_career_05',
    eventType: 'CAREER_BLOCK',
    title: '跳槽/创业变动',
    baseProbability: 0.48,
    source: '《渊海子平》·论驿马',
    description: '流月逢驿马且流年官杀受冲或偏财旺动，主跳槽/创业/环境变动。',
    check: (ctx) => {
      const ys = yearShiShen(ctx);
      const hasMove = ys === '偏财' || ys === '七杀';
      return yiMaYinDong(ctx) && hasMove;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流月【${ctx.monthZhi ?? ''}】逢驿马`);
      ev.push(`流年【${ctx.yearGan}】为${yearShiShen(ctx)}，变动之象`);
      return ev;
    },
  },

  // ── 财富 ──
  {
    id: 'bazi_wealth_01',
    eventType: 'WEALTH_GAIN',
    title: '财源进益',
    baseProbability: 0.62,
    source: '《子平真诠》·论财',
    description: '流年财星透出且身旺任财，或流年喜用，或身弱财旺流年比劫帮身担财，主财源进益。B191 收窄：删月干判据（五虎遁常数零盘面个性），增本命格局对偶门（身旺任财/身弱帮身，与 wealth_02 逐马门互补）。',
    check: (ctx) => caiXingWang(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const ys = yearShiShen(ctx);
      if (ys === '正财' || ys === '偏财') {
        ev.push(`流年【${ctx.yearGan}】为${ys}，财星透出`);
        if (isBodyStrongCaiShao(ctx)) ev.push('本命身旺任财，财透方得进益');
      }
      if (isYongShenGan(ctx.yearGan, ctx.yongshen)) ev.push(`流年【${ctx.yearGan}】为喜用神，得气有源`);
      if ((ys === '比肩' || ys === '劫财') && isBodyWeakCaiWang(ctx)) ev.push(`流年【${ctx.yearGan}】比劫帮身担财（身弱财旺），《子平真诠》身轻行帮身为美运`);
      return ev;
    },
  },
  {
    id: 'bazi_wealth_02',
    eventType: 'WEALTH_LOSS',
    title: '破财耗损',
    baseProbability: 0.6,
    source: '《三命通会》·论劫财',
    description: '流年为比劫，且流月财星被劫（比劫夺财），主破财耗损。B188 补本命格局门：身旺财少方应（《三命通会》「财少遇身旺复行劫财运谓之逐马」；《子平真诠》「财不透食，而运行劫」）。',
    check: (ctx) => isBodyStrongCaiShao(ctx) && biJieDuiCai(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearGan}】为${yearShiShen(ctx)}，比劫透出`);
      if (isBodyStrongCaiShao(ctx)) {
        const cmp = dayVsCaiStrength(ctx);
        if (cmp) ev.push(`本命身旺财少（日主 ${cmp.dayEl}${cmp.day} > 财星 ${cmp.caiEl}${cmp.cai}），劫财夺财方应逐马条`);
      }
      if (ctx.monthGan) ev.push(`流月【${ctx.monthGan}】为${getShiShen(ctx.dayGan, ctx.monthGan)}，财星被劫`);
      return ev;
    },
  },
  {
    id: 'bazi_wealth_03',
    eventType: 'WEALTH_LOSS',
    title: '大破财（羊刃会合）',
    baseProbability: 0.58,
    source: '《滴天髓》·论羊刃',
    description: '流年地支与日主羊刃相冲合会，叠加劫财，主大额破财。',
    check: (ctx) => {
      return yangRenHui(ctx) && (yearShiShen(ctx) === '劫财' || yearShiShen(ctx) === '比肩');
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearZhi}】冲合日主羊刃`);
      ev.push(`流年【${ctx.yearGan}】为${yearShiShen(ctx)}，劫财夺财`);
      return ev;
    },
  },
  {
    id: 'bazi_wealth_04',
    eventType: 'WEALTH_LOSS',
    title: '投资失利/破耗（忌神当令）',
    baseProbability: 0.45,
    source: '《子平真诠》·论忌神',
    description: '流年为忌神且冲克财星或日主，主投资失利、耗财。',
    check: (ctx) => {
      if (!isJiShenGan(ctx.yearGan, ctx.yongshen)) return false;
      const ys = yearShiShen(ctx);
      return ys === '伤官' || ys === '七杀' || ys === '劫财';
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年【${ctx.yearGan}】为日主忌神`);
      ev.push(`流年【${ctx.yearGan}】为${yearShiShen(ctx)}`);
      return ev;
    },
  },
  {
    id: 'bazi_wealth_05',
    eventType: 'WEALTH_LOSS',
    title: '力不任财（身弱财旺流年再见财）',
    baseProbability: 0.5,
    // B1323：case A 2007 丁亥（跳槽后几乎无经济来源）FN 修复判据。
    source: '《渊海子平》·论正财',
    description: '身弱财旺，流年地支本气再见财星（「反喜财，又有见财，谓之财多」），力不任财，主破耗入不敷出。流年干为比劫时归帮身担财门（wealth_01）不另判破财。',
    check: (ctx) => {
      if (!isBodyWeakCaiWang(ctx)) return false;
      const ys = yearShiShen(ctx);
      if (ys === '比肩' || ys === '劫财') return false;
      const cmp = dayVsCaiStrength(ctx);
      if (!cmp) return false;
      return ZHI_MAIN_ELEMENT[ctx.yearZhi] === cmp.caiEl;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const cmp = dayVsCaiStrength(ctx);
      if (cmp) ev.push(`本命身弱财旺（日主 ${cmp.dayEl}${cmp.day} ≤ 财星 ${cmp.caiEl}${cmp.cai}）`);
      ev.push(`流年地支【${ctx.yearZhi}】本气${ZHI_MAIN_ELEMENT[ctx.yearZhi] ?? ''}再见财星，《渊海子平·论正财》「力不任财，祸患百出」`);
      return ev;
    },
  },
  {
    id: 'bazi_wealth_06',
    eventType: 'WEALTH_LOSS',
    title: '伤官见官·身弱不任财官',
    baseProbability: 0.46,
    // B1432：case A 2005 乙酉（借宿别人处、无生活来源、靠借钱度日）FN 修复判据。
    // 乙正官透干为忌神 + 酉本气辛伤官截脚 = 伤官见官。
    source: '《渊海子平》·论伤官',
    description: '流年天干正官透出且为忌神，流年地支本气伤官截脚（「伤官见官，为祸百端」），身弱不任财官，主财源断续、入不敷出。仅限忌神门：正官为喜用之年不判破财。',
    check: (ctx) => {
      if (yearShiShen(ctx) !== '正官') return false;
      if (!isJiShenGan(ctx.yearGan, ctx.yongshen)) return false;
      const cang = ZHI_CANG_GAN[ctx.yearZhi]?.[0];
      if (!cang) return false;
      return getShiShen(ctx.dayGan, cang) === '伤官';
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年天干【${ctx.yearGan}】正官透出且为忌神`);
      const cang = ZHI_CANG_GAN[ctx.yearZhi]?.[0] ?? '';
      ev.push(`流年地支【${ctx.yearZhi}】本气【${cang}】伤官截脚，伤官见官（《渊海子平·论伤官》「伤官见官，为祸百端」）`);
      ev.push('身弱不任财官，财源断续，主入不敷出');
      return ev;
    },
  },
];
