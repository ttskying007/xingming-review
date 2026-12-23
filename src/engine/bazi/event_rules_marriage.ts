/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字婚姻类事件规则表（P0 第一批）
 *
 * 覆盖细分事件：订婚/结婚、离婚、婚外情（桃花）、姻缘波折。
 * 条件 = 冲合刑害 + 十神 + 神煞 + 用神（依据《三命通会》《渊海子平》《子平真诠》）。
 * 概率口径遵循"诚实化红线"：输出"可能/概率/条件触发"，绝不写必然断语。
 */

import type { BaziEventRule, BaziEventContext } from './event_rule_common.ts';
import {
  isChong, isLiuhe, isLiuHai, isSanXingHetero, isGanHe,
  getBranchRelationText, isTaohuaMonth, isYongShenGan, isJiShenGan,
  getShiShen, isFuYin,
} from './event_rule_common.ts';

// ═══════════════════════════════════════════════════════
// 婚姻类事件规则
// ═══════════════════════════════════════════════════════

/** 男命妻星 = 财；女命夫星 = 官 */
function isSpouseStar(ctx: BaziEventContext, gan: string): boolean {
  const shishen = getShiShen(ctx.dayGan, gan);
  if (ctx.sex === 'male') return shishen === '正财' || shishen === '偏财';
  return shishen === '正官' || shishen === '七杀';
}

/** 是否为婚姻宫（日支）被引动 */
function isMarriagePalaceMoved(ctx: BaziEventContext, zhi: string): boolean {
  const rels = getBranchRelationText(zhi, ctx.dayZhi);
  return rels.includes('六合') || rels.includes('六冲') || rels.includes('伏吟');
}

/** 检查流年是否合日支/婚姻宫 */
function yearHeDayZhi(ctx: BaziEventContext): boolean {
  return isLiuhe(ctx.yearZhi, ctx.dayZhi);
}

/** 检查流年是否冲日支/婚姻宫 */
function yearChongDayZhi(ctx: BaziEventContext): boolean {
  return isChong(ctx.yearZhi, ctx.dayZhi);
}

/** 检查流年天干是否合出配偶星 */
function yearGanHeSpouseStar(ctx: BaziEventContext): boolean {
  return isSpouseStar(ctx, ctx.yearGan) && isGanHe(ctx.yearGan, ctx.dayGan);
}

/** 流年逢红鸾/天喜 */
function hasHongluanTianxi(ctx: BaziEventContext): boolean {
  const hongluanZhi: Record<string, string> = {
    '子': '卯', '丑': '寅', '寅': '丑', '卯': '子', '辰': '亥', '巳': '戌',
    '午': '酉', '未': '申', '申': '未', '酉': '午', '戌': '巳', '亥': '辰',
  };
  const tianxiZhi: Record<string, string> = {
    '子': '酉', '丑': '申', '寅': '未', '卯': '午', '辰': '巳', '巳': '辰',
    '午': '卯', '未': '寅', '申': '丑', '酉': '子', '戌': '亥', '亥': '戌',
  };
  const yearZhi = ctx.yearZhi;
  const hongluan = hongluanZhi[yearZhi];
  const tianxi = tianxiZhi[yearZhi];
  // 若流年地支是日支的红鸾/天喜，或流年地支恰为红鸾天喜
  const dayZhi = ctx.dayZhi;
  const isDayHongluan = hongluanZhi[dayZhi] === ctx.yearZhi;
  const isDayTianxi = tianxiZhi[dayZhi] === ctx.yearZhi;
  return hongluan === ctx.yearZhi || tianxi === ctx.yearZhi || isDayHongluan || isDayTianxi;
}

/** 桃花/咸池引动 */
function hasTaohua(ctx: BaziEventContext): boolean {
  // 日支/年支的桃花位（咸池）
  const taohuaZhi: Record<string, string> = {
    '申': '酉', '子': '酉', '辰': '酉',
    '寅': '卯', '午': '卯', '戌': '卯',
    '巳': '午', '酉': '午', '丑': '午',
    '亥': '子', '卯': '子', '未': '子',
  };
  return taohuaZhi[ctx.dayZhi] === ctx.yearZhi || taohuaZhi[ctx.yearZhi] === ctx.dayZhi;
}

/** 孤辰/寡宿引动（离婚信号） */
function hasGuChenGuaSu(ctx: BaziEventContext): boolean {
  const guChen: Record<string, string> = {
    '子': '寅', '丑': '寅', '寅': '巳', '卯': '巳', '辰': '巳', '巳': '申',
    '午': '申', '未': '申', '申': '亥', '酉': '亥', '戌': '亥', '亥': '寅',
  };
  const guaSu: Record<string, string> = {
    '子': '戌', '丑': '戌', '寅': '丑', '卯': '丑', '辰': '丑', '巳': '辰',
    '午': '辰', '未': '辰', '申': '未', '酉': '未', '戌': '未', '亥': '戌',
  };
  return guChen[ctx.yearZhi] === ctx.dayZhi || guaSu[ctx.yearZhi] === ctx.dayZhi;
}

/** 比劫夺财（男命离婚/婚外情） */
function maleBiJieDuiCai(ctx: BaziEventContext): boolean {
  if (ctx.sex !== 'male') return false;
  const shishen = getShiShen(ctx.dayGan, ctx.yearGan);
  return shishen === '比肩' || shishen === '劫财';
}

/** 伤官见官（女命婚姻不顺） */
function femaleShangGuanJianGuan(ctx: BaziEventContext): boolean {
  if (ctx.sex !== 'female') return false;
  const shishen = getShiShen(ctx.dayGan, ctx.yearGan);
  return shishen === '伤官';
}

/**
 * 三合局组（developer_note：《三命通会》「大运流年三合财乡必主红鸾吉兆」及
 * 「三合遇贵」条三合官局概念；局五行以三合局本体论，不取单支本气）。
 */
const SANHE_GROUPS: Array<{ members: string[]; wang: string; element: string; label: string }> = [
  { members: ['申', '子', '辰'], wang: '子', element: 'water', label: '申子辰水局' },
  { members: ['寅', '午', '戌'], wang: '午', element: 'fire', label: '寅午戌火局' },
  { members: ['巳', '酉', '丑'], wang: '酉', element: 'metal', label: '巳酉丑金局' },
  { members: ['亥', '卯', '未'], wang: '卯', element: 'wood', label: '亥卯未木局' },
];

const GAN_ELEMENT: Record<string, string> = {
  '甲': 'wood', '乙': 'wood', '丙': 'fire', '丁': 'fire', '戊': 'earth',
  '己': 'earth', '庚': 'metal', '辛': 'metal', '壬': 'water', '癸': 'water',
};

/** 我克（财向）映射 */
const WO_KE: Record<string, string> = {
  wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood',
};

/**
 * 配偶星五行：男命财=我克之五行，女命官杀=克我之五行
 * （developer_note：女命官乡对称扩展——男命「三合财乡」为《三命通会》明文，
 * 女命以「官煞财得地夫利也」女命章语推演，诚实标注为推演扩展）
 */
function spouseStarElement(ctx: BaziEventContext): string {
  const dayEl = GAN_ELEMENT[ctx.dayGan];
  if (ctx.sex === 'male') return WO_KE[dayEl];
  for (const [el, ke] of Object.entries(WO_KE)) {
    if (ke === dayEl) return el;
  }
  return dayEl;
}

/**
 * 三合会局配偶星判定：运/岁支为三合局成员、局五行为配偶星、
 * 旺支在场（半合无旺不成局）且成局支数 ≥2（原局+运岁并计）。
 * 命中返回局名，未命中返回 null。
 */
function sanheSpouseStarHit(ctx: BaziEventContext, via: 'year' | 'dayun'): string | null {
  const moving = via === 'year' ? ctx.yearZhi : ctx.dayunZhi;
  if (!moving) return null;
  const natal = [
    ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi, ctx.chart.hour?.zhi,
  ].filter(Boolean) as string[];
  const want = spouseStarElement(ctx);
  for (const g of SANHE_GROUPS) {
    if (!g.members.includes(moving) || g.element !== want) continue;
    const all = [...natal, ctx.yearZhi, ctx.dayunZhi].filter((z) => z && g.members.includes(z));
    const uniq = new Set(all);
    if (!uniq.has(g.wang) || uniq.size < 2) continue;
    return g.label;
  }
  return null;
}

// ═══════════════════════════════════════════════════════
// 规则列表
// ═══════════════════════════════════════════════════════

export const MARRIAGE_EVENT_RULES: BaziEventRule[] = [
  // ── 婚恋缔结 / 结婚 ──
  {
    id: 'bazi_marriage_01',
    eventType: 'MARRIAGE_FORMATION',
    title: '订婚/结婚',
    baseProbability: 0.72,
    source: '《三命通会》·论婚姻',
    description: '流年地支合日支（婚姻宫），且流年天干合出配偶星（男财女官），为成婚高概率组合。',
    check: (ctx) => {
      const heDay = yearHeDayZhi(ctx);
      const spouse = yearGanHeSpouseStar(ctx);
      const hongluan = hasHongluanTianxi(ctx);
      // 至少满足两重
      const triggers = [heDay, spouse, hongluan].filter(Boolean).length;
      return triggers >= 2;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (yearHeDayZhi(ctx)) ev.push(`流年地支【${ctx.yearZhi}】六合日支【${ctx.dayZhi}】，婚姻宫得合引动`);
      if (yearGanHeSpouseStar(ctx)) ev.push(`流年天干【${ctx.yearGan}】为配偶星并与日主天合，姻缘星透出逢合`);
      if (hasHongluanTianxi(ctx)) ev.push(`流年逢红鸾/天喜，婚庆之神照临`);
      return ev;
    },
    // 应期年：多重引动聚齐（合日支+配偶星+红鸾 ≥2 重）
    tier: 'key',
    weight: 1.05,
  },
  {
    id: 'bazi_marriage_02',
    eventType: 'MARRIAGE_FORMATION',
    title: '姻缘缔结（弱引动）',
    baseProbability: 0.45,
    source: '《渊海子平》·论夫妻',
    description: '流年地支合日支或逢红鸾天喜，单重引动，概率偏低但仍在姻缘通道内。',
    check: (ctx) => {
      const heDay = yearHeDayZhi(ctx);
      const hongluan = hasHongluanTianxi(ctx);
      const spouse = yearGanHeSpouseStar(ctx);
      const triggers = [heDay, hongluan, spouse].filter(Boolean).length;
      return triggers === 1 && (heDay || hongluan);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (yearHeDayZhi(ctx)) ev.push(`流年【${ctx.yearZhi}】合日支【${ctx.dayZhi}】`);
      if (hasHongluanTianxi(ctx)) ev.push(`流年逢红鸾/天喜`);
      if (yearGanHeSpouseStar(ctx)) ev.push(`配偶星【${ctx.yearGan}】透出`);
      ev.push('单重引动，缘分有象但力未全聚');
      return ev;
    },
    // 通道年：单重弱引动，通道活跃而应期未至
    tier: 'manifestation',
  },
  {
    id: 'bazi_marriage_07',
    eventType: 'MARRIAGE_FORMATION',
    title: '三合会局配偶星（流年引动）',
    baseProbability: 0.58,
    source: '《三命通会》·论正财：「大运流年三合财乡必主红鸾吉兆」；《新刻星平总会命海全编》卷五·论男女婚娶同句互证（B1291）',
    description: '流年支与原局支成三合局且局五行为配偶星（男财女官，女官系推演扩展），旺支在场（虚拱排除），红鸾吉兆之应。',
    check: (ctx) => sanheSpouseStarHit(ctx, 'year') !== null,
    getEvidence: (ctx) => {
      const label = sanheSpouseStarHit(ctx, 'year');
      if (!label) return [];
      const star = ctx.sex === 'male' ? '妻财' : '夫星';
      return [`流年【${ctx.yearZhi}】与原局会成${label}，${star}星会局，三合${ctx.sex === 'male' ? '财' : '官'}乡红鸾吉兆`];
    },
    // 应期年：流年直接会局引动（古籍明文「必主红鸾吉兆」）
    tier: 'key',
  },
  {
    id: 'bazi_marriage_08',
    eventType: 'MARRIAGE_FORMATION',
    title: '三合会局配偶星（大运引动）',
    baseProbability: 0.42,
    source: '《三命通会》·论正财：「大运流年三合财乡必主红鸾吉兆」（运级弱引动）；《新刻星平总会命海全编》卷五同句互证（B1291）',
    description: '大运支与原局支成三合局且局五行为配偶星，运级婚恋通道（流年未直接引动时）。',
    check: (ctx) =>
      sanheSpouseStarHit(ctx, 'dayun') !== null && sanheSpouseStarHit(ctx, 'year') === null,
    getEvidence: (ctx) => {
      const label = sanheSpouseStarHit(ctx, 'dayun');
      if (!label) return [];
      const star = ctx.sex === 'male' ? '妻财' : '夫星';
      return [`大运【${ctx.dayunZhi}】与原局会成${label}，${star}星会局，运合${ctx.sex === 'male' ? '财' : '官'}乡婚缘有象`];
    },
    // 通道年：运级通道开启，流年未直接引动
    tier: 'manifestation',
  },

  // ── 婚恋裂痕 / 离婚 ──
  {
    id: 'bazi_marriage_03',
    eventType: 'MARRIAGE_CONFLICT',
    title: '离婚/婚姻破裂',
    baseProbability: 0.68,
    source: '《渊海子平》·论克妻克夫',
    description: '流年冲日支（婚姻宫），且流年天干为比劫（男）或伤官（女），冲克婚姻宫叠加夺配偶星。',
    check: (ctx) => {
      const chongDay = yearChongDayZhi(ctx);
      const biJie = maleBiJieDuiCai(ctx);
      const shangGuan = femaleShangGuanJianGuan(ctx);
      const guChen = hasGuChenGuaSu(ctx);
      const triggers = [chongDay, biJie || shangGuan, guChen].filter(Boolean).length;
      return triggers >= 2;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (yearChongDayZhi(ctx)) ev.push(`流年地支【${ctx.yearZhi}】六冲日支【${ctx.dayZhi}】，婚姻宫被冲`);
      if (maleBiJieDuiCai(ctx)) ev.push(`男命流年【${ctx.yearGan}】为比劫，劫夺妻星（财）`);
      if (femaleShangGuanJianGuan(ctx)) ev.push(`女命流年【${ctx.yearGan}】为伤官，伤官克官夫星受制`);
      if (hasGuChenGuaSu(ctx)) ev.push(`流年引动孤辰/寡宿，姻缘孤清之象`);
      return ev;
    },
    // 应期年：多重冲克叠加，破裂应期
    tier: 'key',
    weight: 1.05,
  },
  {
    id: 'bazi_marriage_04',
    eventType: 'MARRIAGE_CONFLICT',
    title: '婚姻口舌/裂痕',
    baseProbability: 0.42,
    source: '《三命通会》·论婚姻',
    description: '流年地支与日支相害或相刑，或逢孤辰寡宿，主婚姻关系摩擦。',
    check: (ctx) => {
      // B122 补全：刑害扩展至流年支 vs 命局四柱支（原仅日支，
      // 漏年/月/时支刑害——case A 2023 子卯刑卯 vs 年支子）
      const zhis = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
      const hai = zhis.some(z => isLiuHai(ctx.yearZhi, z));
      const xing = zhis.some(z => isSanXingHetero(ctx.yearZhi, z));
      const guChen = hasGuChenGuaSu(ctx);
      return (hai || xing) || guChen;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (isLiuHai(ctx.yearZhi, ctx.dayZhi)) ev.push(`流年【${ctx.yearZhi}】与日支【${ctx.dayZhi}】六害，婚姻宫被穿`);
      const zhis = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
      const xingZhi = zhis.find(z => isSanXingHetero(ctx.yearZhi, z));
      if (xingZhi) ev.push(`流年【${ctx.yearZhi}】与命局【${xingZhi}】支相刑`);
      if (hasGuChenGuaSu(ctx)) ev.push(`流年引动孤辰/寡宿`);
      return ev;
    },
    // 通道年：摩擦弱信号
    tier: 'manifestation',
  },

  // ── 婚外情 / 桃花 ──
  {
    id: 'bazi_marriage_05',
    eventType: 'MARRIAGE_CONFLICT',
    title: '桃花/婚外情信号',
    baseProbability: 0.5,
    source: '《渊海子平》·论桃花',
    description: '流年逢桃花/咸池，且男命偏财或女命七杀透出（暗合桃花），易生桃花情缘。',
    check: (ctx) => {
      const taohua = hasTaohua(ctx);
      if (!taohua) return false;
      const shishen = getShiShen(ctx.dayGan, ctx.yearGan);
      if (ctx.sex === 'male') return shishen === '偏财';
      return shishen === '七杀';
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年逢桃花/咸池【${ctx.yearZhi}】`);
      const shishen = getShiShen(ctx.dayGan, ctx.yearGan);
      ev.push(`${ctx.sex === 'male' ? '男命' : '女命'}流年【${ctx.yearGan}】为${shishen}，暗合桃花`);
      return ev;
    },
    // 通道年：桃花情缘信号
    tier: 'manifestation',
  },
  {
    id: 'bazi_marriage_06',
    eventType: 'MARRIAGE_CONFLICT',
    title: '桃花月动（婚外情窗口）',
    baseProbability: 0.38,
    source: '《三命通会》·论桃花',
    description: '流月逢桃花位，且流年婚姻宫被冲且配偶星受制（比劫夺财/伤官见官），当月易有感情纠葛。',
    check: (ctx) => {
      if (!ctx.monthZhi) return false;
      const taohuaMonth = isTaohuaMonth(ctx.monthZhi, ctx.yearZhi) || isTaohuaMonth(ctx.monthZhi, ctx.dayZhi);
      if (!taohuaMonth) return false;
      // B89 修正：仅冲婚姻宫不足以判冲突（辰戌冲可为动婚引动）；
      // 需叠加配偶星受制（男命比劫夺财 / 女命伤官见官）才判感情纠葛窗口
      if (!yearChongDayZhi(ctx)) return false;
      return maleBiJieDuiCai(ctx) || femaleShangGuanJianGuan(ctx);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流月【${ctx.monthZhi}】为桃花月`);
      if (yearChongDayZhi(ctx)) ev.push(`流年冲婚姻宫【${ctx.dayZhi}】`);
      if (maleBiJieDuiCai(ctx)) ev.push('男命流年比劫夺财，妻星受制');
      if (femaleShangGuanJianGuan(ctx)) ev.push('女命流年伤官见官，夫星受制');
      return ev;
    },
    // 通道年：桃花月窗口（配偶星受制时才触发）
    tier: 'manifestation',
  },
];
