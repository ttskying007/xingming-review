/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字学业/迁移/置业类事件规则表（P0 第一批）
 *
 * 覆盖细分事件：考试晋升/金榜题名、升学/资质获取、迁居变动、置业买房。
 * 条件 = 十神 + 冲合刑害 + 神煞（文昌/驿马/华盖）+ 用神。
 * 依据：《渊海子平》《三命通会》。
 * 概率口径遵循"诚实化红线"：输出"可能/概率/条件触发"，绝不写必然断语。
 *
 * B383 语证收口（2026-09-11，零行为改动）：古籍无「学业终局/毕业」独立应期概念——
 * docs/gj/txt 全库 93 文件「毕业」仅《千里命稿》民国叙事 2 hits（传主履历叙述非流年
 * 条文），「辍学/黜革/出贡」0 hits；古典教育应期以入泮/登科为节点。A2002 职高毕业以
 * EXAM_CERTIFICATION（bazi_study_01/02 文昌学堂印星通道）为最佳映射，勿再另立毕业 trigger。
 */

import type { BaziEventRule, BaziEventContext } from './event_rule_common.ts';
import { SANHE } from './event_rule_common.ts';
import { ELEMENT_MAP } from './bazi_engine.ts';
import { evaluateSishiWangxiang } from './bazi_sishi_wangxiang.ts';
import {
  isChong, isLiuhe, isLiuHai, isSanXing, isGanHe, isGanChong,
  getBranchRelationText, isYiMaMonth, isYongShenGan, isJiShenGan,
  getShiShen, isFuYin, getSeason, ZHI_MAIN_ELEMENT,
} from './event_rule_common.ts';

// ═══════════════════════════════════════════════════════
// 神煞工具
// ═══════════════════════════════════════════════════════

/** 文昌位（按日干） */
function getWenChang(dayGan: string): string {
  const map: Record<string, string> = {
    '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申',
    '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯',
  };
  return map[dayGan] ?? '';
}

/** 学堂位（按日干） */
function getXueTang(dayGan: string): string {
  const map: Record<string, string> = {
    '甲': '亥', '乙': '午', '丙': '寅', '丁': '酉', '戊': '寅',
    '己': '酉', '庚': '巳', '辛': '子', '壬': '申', '癸': '卯',
  };
  return map[dayGan] ?? '';
}

/** 天乙贵人（按日干） */
function getTianYi(dayGan: string): string[] {
  const map: Record<string, string[]> = {
    '甲': ['丑', '未'], '戊': ['丑', '未'], '庚': ['丑', '未'],
    '乙': ['子', '申'], '己': ['子', '申'],
    '丙': ['亥', '酉'], '丁': ['亥', '酉'],
    '壬': ['卯', '巳'], '癸': ['卯', '巳'],
    '辛': ['午', '寅'],
  };
  return map[dayGan] ?? [];
}

/** 印星透出（学业/文书）
 * B170：仅流年干印星透出（原实现含流月干——流月十神轮转十干印月年年必现，
 * 致 study_02「流年单重引动」23/23 年全火零区分度；规则声明语义即「流年」） */
function yinXingTou(ctx: BaziEventContext): boolean {
  const ys = getShiShen(ctx.dayGan, ctx.yearGan);
  return ys === '正印' || ys === '偏印';
}

/** B1408：日主五行 → 生我者（印）五行 */
const DAY_YIN_ELEMENT: Record<string, string> = {
  '木': '水', '火': '木', '土': '火', '金': '土', '水': '金',
};
const GAN_ELEMENT: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};

/** B1408：命局天干透印（年/月/时干，不含流年干——流年干归官杀位） */
function ganYinInChart(ctx: BaziEventContext): boolean {
  const gans = [ctx.chart.year?.gan, ctx.chart.month?.gan, ctx.chart.hour?.gan].filter(Boolean) as string[];
  return gans.some((g) => {
    const ys = getShiShen(ctx.dayGan, g);
    return ys === '正印' || ys === '偏印';
  });
}

/** B1408：月/日支本气为印（地支藏印不透干亦算得位——1666 庚辰造印在辰未支无干透的语证形态） */
function yinZhiBenQi(ctx: BaziEventContext): boolean {
  const dayElem = GAN_ELEMENT[ctx.dayGan];
  const yinElem = DAY_YIN_ELEMENT[dayElem];
  if (!yinElem) return false;
  const zhis = [ctx.chart.month?.zhi, ctx.dayZhi].filter(Boolean) as string[];
  return zhis.some((z) => ZHI_MAIN_ELEMENT[z] === yinElem);
}

/** B1575：流年支冲/六合去命局财星支（被作用支本气=日主所克五行），返回命局支与作用类型 */
function biJieChongHeCaiXing(ctx: BaziEventContext): Array<{ zhi: string; relation: string; chartZhi: string }> {
  const dayElem = GAN_ELEMENT[ctx.dayGan];
  // 我克者为财：木克土、土克水、水克火、火克金、金克木
  const caiElem: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  const cai = caiElem[dayElem];
  if (!cai) return [];
  const chartZhis = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
  const hits: Array<{ zhi: string; relation: string; chartZhi: string }> = [];
  for (const cz of chartZhis) {
    if (ZHI_MAIN_ELEMENT[cz] !== cai) continue;
    if (isChong(ctx.yearZhi, cz)) hits.push({ zhi: ctx.yearZhi, relation: '冲', chartZhi: cz });
    else if (isLiuhe(ctx.yearZhi, cz)) hits.push({ zhi: ctx.yearZhi, relation: '合', chartZhi: cz });
  }
  return hits;
}

/** 流年逢文昌/学堂/贵人 */
function hasWenChangXueTang(ctx: BaziEventContext): boolean {
  const wc = getWenChang(ctx.dayGan);
  const xt = getXueTang(ctx.dayGan);
  const tianyi = getTianYi(ctx.dayGan);
  return ctx.yearZhi === wc || ctx.yearZhi === xt || tianyi.includes(ctx.yearZhi);
}

/** 华盖（日支/年支）引动，主艺术/学术/独处 */
function hasHuaGai(ctx: BaziEventContext): boolean {
  const map: Record<string, string> = {
    '申': '辰', '子': '辰', '辰': '辰',
    '寅': '戌', '午': '戌', '戌': '戌',
    '巳': '丑', '酉': '丑', '丑': '丑',
    '亥': '未', '卯': '未', '未': '未',
  };
  return map[ctx.dayZhi] === ctx.yearZhi || map[ctx.chart.year.zhi] === ctx.yearZhi;
}

/** 驿马引动（迁居/变动） */
function yiMaNian(ctx: BaziEventContext): boolean {
  const map: Record<string, string> = {
    '申': '寅', '子': '寅', '辰': '寅',
    '寅': '申', '午': '申', '戌': '申',
    '巳': '亥', '酉': '亥', '丑': '亥',
    '亥': '巳', '卯': '巳', '未': '巳',
  };
  const dayYiMa = map[ctx.dayZhi];
  const yearYiMa = map[ctx.chart.year.zhi];
  return ctx.yearZhi === dayYiMa || ctx.yearZhi === yearYiMa;
}

/** 大运驿马（B122 补全）：大运支为驿马，该运内流年冲动命局支 → 迁移动象 */
function dayunYiMaChong(ctx: BaziEventContext): boolean {
  if (!ctx.dayunZhi) return false;
  const map: Record<string, string> = {
    '申': '寅', '子': '寅', '辰': '寅', '寅': '申', '午': '申', '戌': '申',
    '巳': '亥', '酉': '亥', '丑': '亥', '亥': '巳', '卯': '巳', '未': '巳',
  };
  const dayYiMa = map[ctx.dayZhi];
  const yearYiMa = map[ctx.chart.year.zhi];
  if (ctx.dayunZhi !== dayYiMa && ctx.dayunZhi !== yearYiMa) return false;
  // B122 放宽：驿马运内（大运支为命局驿马），流年对命局支任一动象
  // （六冲/六合/六害/三刑）即主迁移动象（《三命通会》「驿马逢冲必动」，
  // 冲/合/害均属动象；case A 戊寅运 2006/2009 换地方即此）。
  // B1323 修复：原先子串检查 '相刑' 漏 '三刑'（getBranchRelationText 子卯返
  // 「三刑」）——2011 辛卯（驿马运内流年卯刑命局年支子）迁移窗丢失，实录缺陷。
  const zhis = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi].filter(Boolean) as string[];
  for (const z of zhis) {
    const rel = getBranchRelationText(ctx.yearZhi, z);
    if (rel.includes('六冲') || rel.includes('六合') || rel.includes('六害') || rel.includes('刑')) return true;
  }
  return false;
}

/** 三合局动象（B122 补全）：流年支与原局两支成三合局 → 会局变动
 *  例：原局含寅午，流年戌 → 寅午戌火局（会局变动）。注意 case A（子子寅巳）
 *  原局无午，2006 戌年不成局——B1272 复核原注释示例有误已更正 */
function sanheDongXiang(ctx: BaziEventContext): boolean {
  const yz = ctx.yearZhi;
  const zhis = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
  const groups: Array<[string, string, string]> = [
    ['申', '子', '辰'], ['寅', '午', '戌'], ['巳', '酉', '丑'], ['亥', '卯', '未'],
  ];
  for (const [a, b, c] of groups) {
    const members = [a, b, c];
    if (!members.includes(yz)) continue;
    const rest = members.filter(m => m !== yz);
    if (rest.every(r => zhis.includes(r))) return true;
  }
  return false;
}

/** 印星（房宅）受冲 → 迁居/置业 */
function yinXingShouChong(ctx: BaziEventContext): boolean {
  // 印星 = 生我者，其地支在年/月柱
  const yearZhi = ctx.chart.year.zhi;
  const monthZhi = ctx.chart.month.zhi;
  const yearGan = ctx.chart.year.gan;
  const monthGan = ctx.chart.month.gan;
  const isYinYear = getShiShen(ctx.dayGan, yearGan) === '正印' || getShiShen(ctx.dayGan, yearGan) === '偏印';
  const isYinMonth = getShiShen(ctx.dayGan, monthGan) === '正印' || getShiShen(ctx.dayGan, monthGan) === '偏印';
  const yzRel = getBranchRelationText(ctx.yearZhi, yearZhi);
  const mzRel = getBranchRelationText(ctx.yearZhi, monthZhi);
  const zhiChong = (isYinYear && yzRel.includes('六冲')) || (isYinMonth && mzRel.includes('六冲'));
  return zhiChong;
}

/** 正财引动（置业） */
function zhengCaiYinDong(ctx: BaziEventContext): boolean {
  const ys = getShiShen(ctx.dayGan, ctx.yearGan);
  const monthYs = ctx.monthGan ? getShiShen(ctx.dayGan, ctx.monthGan) : '';
  return ys === '正财' || monthYs === '正财';
}

// ═══════════════════════════════════════════════════════
// 规则列表
// ═══════════════════════════════════════════════════════

/**
 * B1426：流年支与命局支会印局（印星三合局科甲通道）。
 * 典据双源（滴天髓任氏注，ditiansui_chanwei_clean.txt）：
 *  ① L2899「然喜支拱印局，巧借栽培，流通水势，官星有理会……己未支全印局，干透食神，云程直上，仕至尚书」
 *    （全合印局→功名直上；对照句「生杀坏印，偃蹇功名」反证无印局则功名蹉跎）；
 *  ② L6226「丙日午提，刃强当令……至甲寅年，会火焗，疏厚土，恩科发榜」（月令午+流年寅=半合火局而登科——
 *    半合含中神即可成局语证）。
 * 判据：流年支与命局（年/月/日/时支）同属一三合局且局五行=日主之印（生我者）；
 * 两支半合须含局中神（旺支），三支全合不要求。诚实边界：乙 6226 为「刃旺会局」语义（火为丙日比劫非印），
 * 本通道取其「岁运会局发科」的机制同构，印局直取 ① 语证；tier='manifestation'（对齐 study_02/04，
 * presence-only，B1357 裁定维持）。
 * 案例A 标定：2002 壬午，流年午+日支寅=半合火局（含中神午），火=戊土之印 → 命中（七政/紫微均✓、八字 FN 补齐）。
 */
function yinJuHuiJu(ctx: BaziEventContext): { hit: boolean; detail: string } {
  const dayEl = ELEMENT_MAP[ctx.dayGan];
  if (!dayEl) return { hit: false, detail: '' };
  const chartZhis = [ctx.chart.year?.zhi, ctx.chart.month?.zhi, ctx.dayZhi, ctx.chart.hour?.zhi].filter(Boolean) as string[];
  // 印五行 = 生 dayEl 者（正印/偏印五行）
  const YIN_ELEMENT: Record<string, string> = { '木': '水', '火': '木', '土': '火', '金': '土', '水': '金' };
  const yinEl = YIN_ELEMENT[dayEl];
  if (!yinEl) return { hit: false, detail: '' };
  for (const [a, b, c, el] of SANHE) {
    if (el !== yinEl) continue;
    const members = [a, b, c];
    const core = members[0]; // 三合局生支（长生位：寅/亥/巳/申）
    const wangZhi = members[1]; // 中神/旺支（子/卯/午/酉）
    const nianZai = members.includes(ctx.yearZhi);
    const juZhi = chartZhis.filter(z => members.includes(z));
    if (!nianZai || juZhi.length === 0) continue;
    const total = juZhi.length + (nianZai ? 1 : 0);
    // 全合（三支含流年）或半合（仅认「长生+中神」生旺半合，语证 L6226 寅+午；
    // 旺+墓（如午+戌）弱半合无语证不认——B1426 回归 b1411 负对照 1778 戊戌 FP 收紧依据）
    const isFull = total === 3;
    const isHalf = total === 2
      && (ctx.yearZhi === wangZhi || juZhi.includes(wangZhi))
      && (members.includes(ctx.yearZhi) && ctx.yearZhi !== wangZhi ? ctx.yearZhi === core : juZhi.some(z => z === core));
    if (isFull || isHalf) {
      const mode = isFull ? '三合印局全合' : '半合印局（含中神）';
      return { hit: true, detail: `流年【${ctx.yearZhi}】与命局【${juZhi.join('、')}】${mode}（${el}局，${el}为日主之印）` };
    }
  }
  return { hit: false, detail: '' };
}

export const STUDY_MIGRATION_EVENT_RULES: BaziEventRule[] = [
  {
    id: 'bazi_study_01',
    eventType: 'EXAM_CERTIFICATION',
    title: '金榜题名/考试晋升',
    baseProbability: 0.62,
    source: '《渊海子平》·论文昌',
    description: '流年逢文昌/学堂/天乙贵人，且印星透出，主考试顺利、资质获取。',
    check: (ctx) => {
      const wc = hasWenChangXueTang(ctx);
      const yin = yinXingTou(ctx);
      const yong = isYongShenGan(ctx.yearGan, ctx.yongshen);
      return (wc && yin) || (wc && yong);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const wc = getWenChang(ctx.dayGan);
      const xt = getXueTang(ctx.dayGan);
      const tianyi = getTianYi(ctx.dayGan);
      if (ctx.yearZhi === wc) ev.push(`流年地支【${ctx.yearZhi}】临日主文昌`);
      if (ctx.yearZhi === xt) ev.push(`流年地支【${ctx.yearZhi}】临学堂`);
      if (tianyi.includes(ctx.yearZhi)) ev.push(`流年逢天乙贵人【${ctx.yearZhi}】`);
      if (yinXingTou(ctx)) ev.push(`流年干印星透出，文书有气`);
      return ev;
    },
  },
  {
    id: 'bazi_study_02',
    eventType: 'EXAM_CERTIFICATION',
    title: '资质获取（弱引动）',
    baseProbability: 0.42,
    // B193 通道年标注（对齐 B82a 婚域先例）：单重弱引动=学业/资质通道活跃而应期未至，
    // 与 study_01 强引动（应期）分级；UI/融合层按 tier 辨析年区分信号
    tier: 'manifestation',
    source: '《三命通会》·论学堂',
    description: '流年单重引动文昌或印星，主考试顺遂但竞争存在。',
    check: (ctx) => {
      const wc = hasWenChangXueTang(ctx);
      const yin = yinXingTou(ctx);
      return (wc || yin) && !(wc && yin);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (hasWenChangXueTang(ctx)) ev.push(`流年逢文昌/学堂/贵人`);
      if (yinXingTou(ctx)) ev.push(`流年干印星透出`);
      return ev;
    },
  },
  {
    // B1408 实装：科甲域年级 FN 池翻转第 1 例（B1360 庚辰造 1666 丙午「中乡榜」）。
    // 典据双源：①《渊海子平·论官星》「大率官星须得印綬、身旺则发；……必待印綬、官星旺运可发，必得官」；
    // ②滴天髓任氏注庚辰造语证「辰运午年，财、印皆有生扶，中乡榜」（ditiansui_chanwei_clean.txt @14200 区段）。
    // 判据（窄口径）：流年干正官/七杀透出（官星值年）＋印绶得位（命局天干透印，或月/日支本气为印）。
    // tier='manifestation'（弱引动，对齐 study_02）：官杀/印绶同帧=科甲通道活跃，非登科应期判别器
    // （B1357 presence-only 裁定维持）；不要求用神/身旺，避免无据收紧。
    id: 'bazi_study_04',
    eventType: 'EXAM_CERTIFICATION',
    title: '官杀值年印绶得位（科甲通道）',
    baseProbability: 0.45,
    tier: 'manifestation',
    source: '《渊海子平》·论官星（官星须得印綬则发）+ 滴天髓任氏注庚辰造语证（B1408）',
    description: '流年官杀透干且印绶得位（官印/杀印相生），主科名通道活跃。',
    check: (ctx) => {
      const ys = getShiShen(ctx.dayGan, ctx.yearGan);
      if (ys !== '正官' && ys !== '七杀') return false;
      return ganYinInChart(ctx) || yinZhiBenQi(ctx);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const ys = getShiShen(ctx.dayGan, ctx.yearGan);
      ev.push(`流年干【${ctx.yearGan}】${ys}透出，官星值年`);
      if (ganYinInChart(ctx)) ev.push(`命局天干透印绶`);
      if (yinZhiBenQi(ctx)) ev.push(`月/日支本气印绶得位`);
      return ev;
    },
  },
  {
    id: 'bazi_study_05',
    eventType: 'EXAM_CERTIFICATION',
    title: '岁运会印局（科甲通道）',
    baseProbability: 0.45,
    tier: 'manifestation',
    source: '《滴天髓》任氏注：「支拱印局……云程直上，仕至尚书」+「甲寅年会火焗……恩科发榜」（B1426）',
    description: '流年支与命局支会印星三合局（半合含中神），主科名通道活跃。',
    check: (ctx) => yinJuHuiJu(ctx).hit,
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const d = yinJuHuiJu(ctx);
      if (d.hit) ev.push(d.detail, '《滴天髓》任氏注「支拱印局，云程直上」——印局主科名');
      return ev;
    },
  },
  {
    // B1575 实装：科甲域年级 FN 翻转第 2 批（滴天髓任注「杀重用印」造 己亥/丙寅/戊子/甲寅，
    // 戊午 1798 中乡榜、己丑 1829 中进士——ditiansui_chanwei.txt L1656-1658）。
    // 任注语证：「兼之运走西北，戊午年中乡榜，己丑中进士，此两年比劫帮身，冲去财星之妙也。」
    // 机理：日主土衰木盛（杀重身弱），流年干比劫（戊/己）帮身 + 流年支午冲子/丑合子
    // （子水财星被冲/合去，财星坏印之患解）——n=2 双例同一注文语证，比照 B1408（n=1 双源）实装。
    // 判据（窄口径，全条件与）：①流年干为比肩/劫财；②日主偏弱（B188 wuxingStrength 中点半区
    // <50，定性档位非案例拟合；引擎降级无值时 fail-closed 不触发）；③流年支冲/六合命局本气
    // 财星支。tier='manifestation'（对齐 study_02/04/05 弱引动）：科名通道活跃判据，非登科应期判别器。
    id: 'bazi_study_06',
    eventType: 'EXAM_CERTIFICATION',
    title: '比劫帮身冲合财星（科甲通道）',
    baseProbability: 0.45,
    tier: 'manifestation',
    source: '《滴天髓阐微》任氏注：「此两年比劫帮身，冲去财星之妙也」（B1575，n=2 同注语证：戊午乡榜/己丑进士）',
    description: '身弱杀重之局，流年比劫帮身且流年支冲合去财星，解财星坏印之患，主科名通道活跃。',
    check: (ctx) => {
      const ys = getShiShen(ctx.dayGan, ctx.yearGan);
      if (ys !== '比肩' && ys !== '劫财') return false;
      // 月令失令门（古籍口径）：日主在月支季候处囚/死为「身衰」，取代 B188 全局加权分
      // （B1575 审计：本造戊土 B188=83 偏旺 vs 任注「土衰」——两口径语义不同，取月令）
      const dmLevel = evaluateSishiWangxiang(ctx.chart).dayMasterLevel;
      if (dmLevel !== '囚' && dmLevel !== '死') return false;
      return biJieChongHeCaiXing(ctx).length > 0;
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      const ys = getShiShen(ctx.dayGan, ctx.yearGan);
      ev.push(`流年干【${ctx.yearGan}】${ys}透出帮身`);
      for (const h of biJieChongHeCaiXing(ctx)) {
        ev.push(`流年支【${h.zhi}】${h.relation}命局财星支【${h.chartZhi}】，财星被去`);
      }
      ev.push('《滴天髓》任氏注「比劫帮身，冲去财星之妙」——身弱杀重局科甲机枢');
      return ev;
    },
  },
  {
    id: 'bazi_study_03',
    eventType: 'REPUTATION_EVENT',
    title: '名望提升（华盖+印星）',
    baseProbability: 0.5,
    source: '《渊海子平》·论华盖',
    description: '流年逢华盖且印星透出，主学术/艺术名望提升、作品问世。',
    check: (ctx) => hasHuaGai(ctx) && yinXingTou(ctx),
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流年逢华盖【${ctx.yearZhi}】`);
      if (yinXingTou(ctx)) ev.push(`流年干印星透出，文书/学术有气`);
      return ev;
    },
  },
  {
    id: 'bazi_migrate_01',
    eventType: 'MIGRATION_EVENT',
    title: '迁居/异地变动',
    baseProbability: 0.55,
    source: '《三命通会》·论驿马',
    description: '流年逢驿马，或印星（房宅）受冲，主搬迁、异地发展。',
    check: (ctx) => {
      return yiMaNian(ctx) || yinXingShouChong(ctx) || dayunYiMaChong(ctx) || sanheDongXiang(ctx);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (yiMaNian(ctx)) ev.push(`流年【${ctx.yearZhi}】逢驿马，动象显明`);
      if (yinXingShouChong(ctx)) ev.push(`印星（房宅）受冲，居所变动`);
      if (dayunYiMaChong(ctx)) ev.push(`大运【${ctx.dayunZhi}】为驿马，流年冲动命局支，迁变动象（《三命通会》论驿马）`);
      return ev;
    },
  },
  {
    id: 'bazi_migrate_02',
    eventType: 'MIGRATION_EVENT',
    title: '驿马月迁动',
    baseProbability: 0.45,
    source: '《渊海子平》·论驿马',
    description: '流月逢驿马，且流年有驿马/印星引动，主当月搬迁变动。',
    check: (ctx) => {
      if (!ctx.monthZhi) return false;
      return isYiMaMonth(ctx.monthZhi, ctx.yearZhi) && yiMaNian(ctx);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      ev.push(`流月【${ctx.monthZhi}】逢驿马`);
      ev.push(`流年【${ctx.yearZhi}】亦有驿马引动，双马交驰`);
      return ev;
    },
  },
  {
    id: 'bazi_property_01',
    eventType: 'PROPERTY_EVENT',
    title: '置业买房',
    baseProbability: 0.52,
    source: '《子平真诠》·论财星',
    description: '流年正财透出且为喜用，或印星旺动（房宅星），主置业买房。',
    check: (ctx) => {
      const zc = zhengCaiYinDong(ctx);
      const yong = isYongShenGan(ctx.yearGan, ctx.yongshen);
      return (zc && yong) || yinXingShouChong(ctx);
    },
    getEvidence: (ctx) => {
      const ev: string[] = [];
      if (zhengCaiYinDong(ctx)) ev.push(`流年/流月正财透出，购置之财有象`);
      if (isYongShenGan(ctx.yearGan, ctx.yongshen)) ev.push(`流年【${ctx.yearGan}】为喜用神`);
      if (yinXingShouChong(ctx)) ev.push(`印星受冲，房宅星动`);
      return ev;
    },
  },
];
