/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微事件规则表（P0.4：婚/财/官/病/迁/讼 六域 × 宫位-星曜-四化组合）
 *
 * 依据《紫微斗数全书》《紫微斗数全集》等经典归纳的事件触发组合。
 * B353 出处诚实化：各规则 basis 原以「《紫微斗数全书》：XX」冒号直陈体冒充原文，
 * 经全量对拍 docs/gj/txt/ 语料零逐字锚定，统一改为「据《紫微斗数全书》归纳
 * （非逐字引文）」体例；唯一逐字真引为《全书》第二十一「男女俱从逆转」
 * （锚 ziwei_quanshu_mingpan_jichu.txt），保留原样。
 * 与八字侧 `bazi_event_rules.ts` 同构：触发条件谓词 + 概率基数 + 条件说明 + 理论依据，
 * 供 `ziwei_monthly_event.ts` 逐流月评估。
 *
 * ★B364 结构性缺陷审计（全量扫频 22 盘 × 39 年 × 12 流月，hit 口径）：
 * 1. trigger 数据源分层：`flowSihuaInto`（4 条 yearAnchored 规则）消费流年干四化（真动态）；
 *    `palaceStar/palaceZihua/palaceSha/brightness` 消费 **本命静态盘**（palace.sihua/
 *    brightness/星曜表按出生年干与安星一次性落盘，不随流月/流年更新）——
 *    「流月X宫化忌」运行时实义 = 本命化忌宫被流月命宫旋转扫过，属本命质地的应期化越权
 *    （B173 婚 002 结论的泛化：非婚域孤例，为 palace* trigger 家族共性）。
 * 2. 量化后果（年干支取案例 expected.bazi 精确值后的真实基线）：
 *    - zw-career-002 结构性恒真（22/22 盘 39/39 年活跃）：紫微天府必居一宫且亮度多庙旺，
 *      B372 处置：career-002/marriage-002/wealth-002/study-002 四条加 staticChartBasis=true
 *      诚实化标记+文案改「质地」并注明非流月独立事件（慢性双峰产出降格为本命质地应期化
 *      呈现；古籍无流月/大限应期直文不臆造改 trigger，保留融合层消费）；
 *      B374 扩展：其余 17 条非年锚规则全部补齐 staticChartBasis=true+同构质地化文案
 *      （B374 扫频实锤 21 条非年锚规则全部呈「0 或 39×12」静态恒真双峰，家族性根因一致；
 *      至此 staticChartBasis ⇔ !yearAnchored 全表等价，与月度引擎家族推导口径对齐）；
 *      B375 年锚动态性审计定案（ziwei_b375_year_anchor_dynamism 锁）：flowSihuaInto 4 条
 *      稀疏=机制忠实（流月命宫旋转每年至多 1 匹配月，实测 3-16/39）；diebing-001 活跃年
 *      内 12/12 月恒真=流羊流陀全年盘踞（《全书》「流年遇羊陀为迭并」年粒度事件月渲染），
 *      年层区分真实（4/22 盘活跃、无盘 39/39 恒真）——年锚规则无慢性双峰
 *      流月官禄旋转每年必扫到；
 *    - zw-marriage-002（21/22 盘慢性）/ zw-wealth-002（17/22）/ zw-study-002（11/22）
 *      呈「0 或 39」双峰：本命结构依赖，命中即全寿程每年同月复燃（对单盘零区分度）；
 *    - zw-migrate-002 / zw-legal-001 / zw-parent-001 修复前全库零触发：化忌宫与羊陀宫非
 *      同宫时 palaceZihua+palaceSha AND 永假（22 标准盘实测 0 命中）——召回缺口，
 *      ★B367 已修复：语证《全书》「会羊陀」=交会语义（L1932 等 6 处+事宫凶会 L51/L52/
 *      L150/L82），三规则改用 palaceShaSanfang（三方四正会煞），死盘 22/22→14/22（余为
 *      本命结构真实分布），见 ziwei_b367_sanfang_recall_fix.test.ts。
 *  ★B368 流年流曜接入：B116 的 calcLiuLiuYangTuo（流羊/流陀）此前零消费，本批按
 *  《全书》「羊陀迭并」真条文（L1990-1994 论+诗曰、L2297 定义）新增 liuShaDiebing
 *  trigger 与 zw-diebing-001 年锚规则——紫微事件引擎首个纯年层真锚凶断规则。
 * 3. 处置：按 B173 先例不臆造古籍流月应期条文（库内《全书》《道藏》无流月应期直文），
 *    本表规则保留供展示与融合层消费，但结构性局限以此注释为准；
 *    区分度矩阵回流锁 tests/engine/ziwei_b364_rule_discrimination_audit.test.ts 固化，
 *    后续引入真流月四化/流曜时须有意识更新该锁。
 *
 * 触发维度（紫微特有）：
 * - 事件宫位（命/兄弟/夫妻/子女/财帛/疾厄/迁移/交友/官禄/田宅/福德/父母）
 * - 星曜（主星/辅星/煞星/杂曜）
 * - 四化（化禄/化权/化科/化忌，含本命四化与流年四化）
 * - 亮度（庙/旺/利/陷）
 *
 * 诚实化红线：所有输出仅为「可能/概率/条件触发」口径，绝不输出必然断语。
 */

import type { EventType } from '../types.ts';
import { findStarPalaceIndex } from './ziwei_chart_query.ts';
import type { ZiweiChart } from './ziwei_engine.ts';
import { PALACE_NAMES, PALACE_INDEX, getSanFangSiZheng } from './ziwei_palace_config.ts';
import { calcLiunianMingGong, calcLiuyueMingGong, getLiuyueGan } from './ziwei_transit.ts';
import { getSihuaFromGan } from './ziwei_flying_star.ts';
import { calcLiuLiuYangTuo } from './ziwei_liuliuyangtuo.ts';

// ═══════════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════════

/** 事件领域（六域 + 学业） */
export type ZiweiEventDomain = 'marriage' | 'wealth' | 'career' | 'health' | 'migration' | 'legal' | 'study';

/** 四化类型（中文，与 palace.sihua 一致） */
export type ZiHuaName = '化禄' | '化权' | '化科' | '化忌';

/** 四化简码（用于流年四化查表） */
export type ZiHuaCode = 'lu' | 'quan' | 'ke' | 'ji';

/** 亮度等级（紫微 7 级亮度） */
export type BrightnessLevel = '庙' | '旺' | '得' | '利' | '平' | '不' | '陷';

/**
 * 触发条件谓词（判别联合）
 * - palaceStar   ：流月盘事件宫位含指定星曜（主/辅/煞/杂任一）
 * - palaceZihua  ：流月盘事件宫位含指定本命四化
 * - palaceSha    ：流月盘事件宫位含指定煞星
 * - brightness   ：流月盘事件宫位亮度命中（庙/旺/利/陷）
 * - flowSihuaInto：流年四化星落流月盘事件宫位
 */
export type ZiweiEventTrigger =
  | { type: 'palaceStar'; palace: string; stars: string[] }
  | { type: 'palaceZihua'; palace: string; zihua: ZiHuaName[] }
  | { type: 'palaceSha'; palace: string; sha: string[] }
  /** B367：三方四正会煞（《全书》「会羊陀」=交会非同宫：L1932「三方又会羊陀火铃空劫」、
   *  L1288/1383/1443/2104 同型语证；L51「凶星會於父母遷移」、L52/L150 官禄迁移凶会）。
   *  palaceSha 同宫语义过窄致 migrate-002/legal-001/parent-001 全库零触发（B364 登记召回缺口）。 */
  | { type: 'palaceShaSanfang'; palace: string; sha: string[] }
  | { type: 'brightness'; palace: string; levels: BrightnessLevel[] }
  | { type: 'flowSihuaInto'; palace: string; hua: ZiHuaCode[] }
  /** B1123：星曜组合同守一宫（禄马交驰等盘面级组合）。stars 全部同守
   *  本命某一宫（mainStars+auxStars 并集），宫位随盘面而定故不指名。 */
  | { type: 'starCombo'; stars: string[] }
  /** B1123：流年化禄星飞入或冲照 stars 同守之宫（禄马交驰引动）。
   *  流年四化引动本命格局宫位（B368 迭并同型：流年星再临本命宫）。 */
  | { type: 'liuHuaAspect'; stars: string[] }
  /** B1125：流年化轭星落本命语义宫（非流月宫）——如化忌入本命父母宫
   *  主尊长刑伤（《全书》流年四化引动本命宫通则，归纳体例非逐字）。
   *  应期月收敛（B1110 防长驻）：流月命宫行至该宫为应期月。 */
  | { type: 'liuHuaIntoNatal'; palace: string; hua: ZiHuaCode[] }
  /** B368：羊陀迭并（《全书》「守命宫有羊陀。流年遇羊陀，为迭并」逐字；诗曰
   *  「羊陀迭并命难逃…十生九死不坚牢」）——本命 palaces 内有 sha 煞星，且流年
   *  流羊/流陀（安流禄流羊流陀诀）再临该宫或冲照，真年锚（随流年干变化）。 */
  | { type: 'liuShaDiebing'; palaces: string[]; sha: string[] }
  // B1167：流年羊陀坐本命宫（凶星会父母宫之应，无本命煞前提）
  | { type: 'liuShaIntoNatal'; palaces: string[] }
  /** B1218：本命语义宫四化核对（叠忌判定）——宫位以本命盘语义宫名为坐标
   *  （chart.palaces.name 直配，非流月转宫）。三合派通行断法归纳：流月/流年
   *  单忌仅主波动，叠本命忌方主实破（developer_note 建模，非古籍逐字）——
   *  126a 单宫忌判凶与案例 A 2019 加薪真值冲突的精化口径。 */
  | { type: 'natalPalaceZihua'; palace: string; zihua: ZiHuaName[] }
  /** B1419：本命语义宫三方四正化曜齐拱（静态格局）——《全书·诸星问答论/格局》逐字
   *  L1584「科权禄拱，定为扳桂之高人；空劫羊铃，作九流之术士」——命宫三方四正
   *  （命+财帛+官禄+迁移）会齐化禄/化权/化科三吉化，主科甲高第。全命中判定
   *  （齐拱语义，非任一命中）；宫位以本命盘语义宫名为坐标（natalPalaceZihua 同体例）。 */
  | { type: 'natalSanfangSihuaGather'; palace: string; zihua: ZiHuaName[] }
  /** B1242：流年斗君坐本命语义宫（年层锚）——《全书》安斗君诀逐字（L725-726
   *  「于流年太岁宫起正月逆至本生月，又从本生月起子顺数至本生时安斗君」，
   *  与 ziwei_transit 批次63 口径同源：斗君 = 太岁宫-(本命月-1)+本命时辰）。
   *  子女章逐字 L1684「斗君在子女宫过度，逢吉子女昌盛，逢凶刑克或子破家」。
   *  逢吉判定（工程化 developer_note）：坐宫首主星庙/旺或六吉禄存坐守，且无煞无本命忌。 */
  | { type: 'douJunInNatal'; palace: string }
  /** B1415：流年太岁宫坐本命指定星（年层锚）——《全书·文昌入限吉凶诀》逐字
   *  「若遇太岁与二限，士人值此占科名」（注解明言大小限流年遇文昌）——
   *  流年太岁宫行至本命文昌/文曲所在宫（限遇文昌）主科名。应期月收敛
   *  （B1110 防长驻）：流月命宫行至该宫为应期月。 */
  | { type: 'taiSuiOnNatalStar'; stars: string[] };

/** 事件规则条目 */
export interface ZiweiEventRule {
  /** 规则 ID（如 zw-marriage-001） */
  id: string;
  /** 事件类型（对齐系统 EventType） */
  eventType: EventType;
  /** 领域 */
  domain: ZiweiEventDomain;
  /** 事件名称（细分类） */
  name: string;
  /** 概率基数（0-1） */
  baseProb: number;
  /** 触发条件（全部命中才触发；同条件组内为 AND） */
  triggers: ZiweiEventTrigger[];
  /** 条件说明（人工文案） */
  conditionText: string;
  /** 理论依据（经典出处） */
  basis: string;
  /** 是否吉事件（用于方向判断/前端色阶） */
  auspicious: boolean;
  /** 年层锚定（B175）：triggers 含 flowSihuaInto（流年四化入宫，随流年干变化）→ true。
   *  纯流月规则（palaceStar/palaceZihua/palaceSha/brightness 全经流月转宫）置 false/
   *  省略：流月命宫随月线性扫 12 宫，满足宫存在则年年必中（B173/B174 量化：
   *  zw-marriage-002 Case A 23/23 年全火），年层窗不携带年层区分信号。
   *  年层过滤待命例库标定（B173/B174 登记），当前仅作年层审计标注。 */
  yearAnchored?: boolean;
  /** B372 静态质地标记：triggers 全部消费本命静态盘（palaceStar/palaceZihua/palaceSha/
   *  brightness 经流月转宫扫描，星情按出生年干一次性落盘不随流月流年更新——B364 根因
   *  实锤）。置 true 的规则产出为「本命质地应期化呈现」，非年层独立事件信号；
   *  与 yearAnchored（真流年依赖）互斥使用。 */
  staticChartBasis?: boolean;
}

/** 触发评估上下文 */
export interface ZiweiEventTriggerContext {
  /** 本命盘 */
  chart: ZiweiChart;
  /** 流年天干 */
  liunianGan: string;
  /** 流年地支 */
  liunianZhi: string;
  /** 农历月（1-12） */
  lunarMonth: number;
  /** 当前年龄（用于确定大限，可选） */
  age?: number;
}

/** 单条触发评估结果 */
export interface TriggerEval {
  hit: boolean;
  evidence: string[];
}

// ═══════════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════════

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** 流年命宫索引 */
export function getFlowYearMingGong(chart: ZiweiChart, liunianGan: string, liunianZhi: string): number {
  return calcLiunianMingGong(chart, liunianGan, liunianZhi).mingGong;
}

/** 流月命宫索引（流年斗君 + 流月偏移） */
export function getFlowMonthMingGong(ctx: ZiweiEventTriggerContext): number {
  return calcLiuyueMingGong(
    ctx.chart,
    getFlowYearMingGong(ctx.chart, ctx.liunianGan, ctx.liunianZhi),
    ctx.lunarMonth,
    ctx.liunianGan,
  ).mingGong;
}

/**
 * 流月盘事件宫位索引。
 * 流月命宫所在 = 流月盘命宫；其余事项宫按十二宫逆转布（B229 同步修正：与本命盘
 * 同一布向——《全书》第二十一「男女俱从逆转」，兄弟=流月命-1）。
 */
/**
 * B3985：宫名 → 宫序（唯一入口）。
 *
 * 规则数据里用的是**缩写**（`命`/`财`/`官`/`田`…），而 `PALACE_INDEX` 的键是**全名**（`命宫`/`财帛`…）。
 * 旧写法 `PALACE_INDEX[name] ?? 0` 的 0 恰好等于“命宫”，于是缩写在“看起来能跑”的同时
 * **把所有未列出的缩写都当命宫**（B3902「位置也是结论」同族）。
 * 处置：显式做缩写→全名归一化（补「宫」/映射常见简称），仍查不到就报错。
 */
const PALACE_SHORT_ALIAS: Record<string, string> = {
  命: '命宫', 兄: '兄弟', 夫: '夫妻', 子: '子女', 财: '财帛', 疾: '疾厄',
  迁: '迁移', 奴: '交友', 官: '官禄', 田: '田宅', 福: '福德', 父: '父母',
  友: '交友', 禄: '官禄', 身: '命宫', 仆: '交友',
};

function palaceIndexOrThrow(palaceName: string): number {
  const direct = PALACE_INDEX[palaceName];
  if (direct !== undefined) return direct;
  const alias = PALACE_SHORT_ALIAS[palaceName] ?? `${palaceName}宫`;
  const norm = PALACE_INDEX[alias];
  if (norm === undefined) throw new Error(`宫名「${String(palaceName)}」不在十二宫表内（含缩写归一化）`);
  return norm;
}

export function getFlowPalaceIndex(ctx: ZiweiEventTriggerContext, palaceName: string): number {
  const mingGong = getFlowMonthMingGong(ctx);
  // B3985：宫名缺表 ⇒ 报错（旧写法兜 0：事件会挂到“命宫”上）
  const offset = palaceIndexOrThrow(palaceName);
  return mod(mingGong - offset, 12);
}

/** 取流月盘事件宫位 */
function getFlowPalace(ctx: ZiweiEventTriggerContext, palaceName: string) {
  const idx = getFlowPalaceIndex(ctx, palaceName);
  return ctx.chart.palaces[idx];
}

/** 星曜是否在宫位内（主/辅/煞/杂全查） */
function palaceHasStar(palace: { mainStars: string[]; auxStars: string[]; shaStars: string[]; miscStars: string[] }, star: string): boolean {
  return (
    palace.mainStars.includes(star) ||
    palace.auxStars.includes(star) ||
    palace.shaStars.includes(star) ||
    palace.miscStars.includes(star)
  );
}

/** 查找某星曜所在的本命宫位索引（-1 未找到） */
// B1019：原为「星→宫」查询的又一份副本（共 6 份/4 名）⇒ 统一改用共享实现。
export function findStarPalaceInNatalChart(chart: ZiweiChart, starName: string): number {
  return findStarPalaceIndex(chart as never, starName);
}

/** 四化简码 → 四化名 */
const HUA_CODE_TO_NAME: Record<ZiHuaCode, ZiHuaName> = {
  lu: '化禄', quan: '化权', ke: '化科', ji: '化忌',
};

/** 四化简码 → 四化星（流年四化表取星） */
const HUA_CODE_TO_KEY: Record<ZiHuaCode, 'lu' | 'quan' | 'ke' | 'ji'> = {
  lu: 'lu', quan: 'quan', ke: 'ke', ji: 'ji',
};

// ═══════════════════════════════════════════════
// 触发评估器
// ═══════════════════════════════════════════════

/**
 * 评估单个触发条件是否命中。
 * @param trigger 触发条件谓词
 * @param ctx 触发上下文
 * @returns 命中结果 + 证据文案
 */
export function evaluateTrigger(trigger: ZiweiEventTrigger, ctx: ZiweiEventTriggerContext): TriggerEval {
  const { chart, liunianGan } = ctx;

  switch (trigger.type) {
    case 'palaceStar': {
      const palace = getFlowPalace(ctx, trigger.palace);
      if (!palace) return { hit: false, evidence: [] };
      const hitList = trigger.stars.filter(s => palaceHasStar(palace, s));
      return {
        hit: hitList.length > 0,
        evidence: hitList.length > 0
          ? [`流月${trigger.palace}宫含【${hitList.join('、')}】`]
          : [],
      };
    }
    case 'starCombo': {
      // B1123：stars 全部同守本命某一宫（禄存+天马=禄马交驰等盘面级组合）。
      const hitPalaces: string[] = [];
      for (const p of ctx.chart.palaces) {
        const all = [...p.mainStars, ...p.auxStars];
        if (trigger.stars.every(s => all.includes(s))) {
          hitPalaces.push(`${p.name}(${p.dizhi})`);
        }
      }
      return {
        hit: hitPalaces.length > 0,
        evidence: hitPalaces.map(h => `本命【${trigger.stars.join('+')}】同守${h}宫`),
      };
    }
    case 'liuHuaAspect': {
      // B1123：流年化禄星落宫与本命 stars 同守宫同宫或冲照（禄马交驰引动）。
      // 应期月收敛（B1110 防长驻）：流月命宫行至禄马宫或化禄落宫之月为应期
      // （流月命宫走到引动宫为应期月，斗数通行断法）。
      const lumaPalaces: number[] = [];
      for (let i = 0; i < ctx.chart.palaces.length; i++) {
        const p = ctx.chart.palaces[i];
        const all = [...p.mainStars, ...p.auxStars];
        if (trigger.stars.every(st => all.includes(st))) lumaPalaces.push(i);
      }
      if (lumaPalaces.length === 0) return { hit: false, evidence: [] };
      const sihua = getSihuaFromGan(liunianGan, ctx.chart.sihuaVersion);
      const luStar = sihua.lu;
      if (!luStar) return { hit: false, evidence: [] };
      const luIdx = findStarPalaceInNatalChart(chart, luStar);
      if (luIdx < 0) return { hit: false, evidence: [] };
      const hits: string[] = [];
      for (const pi of lumaPalaces) {
        const pal = ctx.chart.palaces[pi];
        if (luIdx === pi || (luIdx + 6) % 12 === pi) {
          const relation = luIdx === pi ? '飞入' : '冲照';
          const flowMing = getFlowMonthMingGong(ctx);
          if (flowMing !== pi && flowMing !== luIdx) continue;
          const flowPal = ctx.chart.palaces[flowMing];
          hits.push(
            `流年化禄星【${luStar}】${relation}本命【${trigger.stars.join('+')}】同守之${pal.name}(${pal.dizhi})宫，流月命宫行至${flowPal.name}(${flowPal.dizhi})为应期月`,
          );
        }
      }
      return { hit: hits.length > 0, evidence: hits };
    }
    case 'liuHuaIntoNatal': {
      // B1125：流年化轭星（忌/禄/权/科）落本命语义宫——宫位以本命盘为
      // 坐标（非 flowSihuaInto 的流月坐标）。应期月收敛（B1110 防长驻）：
      // 流月命宫行至该宫之月为应期月。
      const sihua = getSihuaFromGan(liunianGan, ctx.chart.sihuaVersion);
      const flowMing = getFlowMonthMingGong(ctx);
      const hits: string[] = [];
      for (const code of trigger.hua) {
        const star = sihua[HUA_CODE_TO_KEY[code]];
        if (!star) continue;
        const starIdx = findStarPalaceInNatalChart(chart, star);
        if (starIdx < 0) continue;
        const natalPal = ctx.chart.palaces[starIdx];
        if (natalPal?.name !== trigger.palace) continue;
        if (flowMing !== starIdx) continue;
        const flowPal = ctx.chart.palaces[flowMing];
        hits.push(`流年${HUA_CODE_TO_NAME[code]}星【${star}】入本命${trigger.palace}宫，流月命宫行至${flowPal.name}(${flowPal.dizhi})为应期月`);
      }
      return { hit: hits.length > 0, evidence: hits };
    }
    case 'natalPalaceZihua': {
      // B1218：本命语义宫坐标（chart.palaces.name 直配），非流月转宫——叠忌核对
      const natal = ctx.chart.palaces.find(p => p.name === trigger.palace);
      if (!natal) return { hit: false, evidence: [] };
      const natalHit = trigger.zihua.filter(z => natal.sihua.includes(z));
      return {
        hit: natalHit.length > 0,
        evidence: natalHit.length > 0
          ? [`本命${trigger.palace}宫临【${natalHit.join('、')}】（叠忌）`]
          : [],
      };
    }
    case 'natalSanfangSihuaGather': {
      // B1419：本命语义宫三方四正化曜齐拱（科权禄拱，静态格局）——齐拱语义：
      // trigger.zihua 全部在三方四正（本宫+三合+对宫）各宫 sihua 中出现方命中
      const base = ctx.chart.palaces.findIndex(p => p.name === trigger.palace);
      if (base < 0) return { hit: false, evidence: [] };
      const idxs = getSanFangSiZheng(base);
      const gathered = new Set<string>();
      for (const i of idxs) {
        const p = ctx.chart.palaces[i];
        if (!p) continue;
        for (const z of p.sihua) gathered.add(z);
      }
      const missing = trigger.zihua.filter(z => !gathered.has(z));
      return {
        hit: missing.length === 0,
        evidence: missing.length === 0
          ? [`本命${trigger.palace}三方四正会齐【${trigger.zihua.join('、')}】（齐拱）`]
          : [],
      };
    }
    case 'palaceZihua': {
      const palace = getFlowPalace(ctx, trigger.palace);
      if (!palace) return { hit: false, evidence: [] };
      const hitList = trigger.zihua.filter(z => palace.sihua.includes(z));
      return {
        hit: hitList.length > 0,
        evidence: hitList.length > 0
          ? [`流月${trigger.palace}宫临【${hitList.join('、')}】`]
          : [],
      };
    }
    case 'palaceSha': {
      const palace = getFlowPalace(ctx, trigger.palace);
      if (!palace) return { hit: false, evidence: [] };
      const hitList = trigger.sha.filter(s => palace.shaStars.includes(s));
      return {
        hit: hitList.length > 0,
        evidence: hitList.length > 0
          ? [`流月${trigger.palace}宫会【${hitList.join('、')}】煞星`]
          : [],
      };
    }
    case 'palaceShaSanfang': {
      // B367：三方四正会煞（《全书》「会」=交会语义，含本宫/三合/对宫）
      const idx = getFlowPalaceIndex(ctx, trigger.palace);
      const sanfangIdx = getSanFangSiZheng(idx);
      const hitList: string[] = [];
      for (const i of sanfangIdx) {
        const p = ctx.chart.palaces[i];
        if (!p) continue;
        for (const s of trigger.sha) {
          if (p.shaStars.includes(s) && !hitList.includes(s)) hitList.push(s);
        }
      }
      return {
        hit: hitList.length > 0,
        evidence: hitList.length > 0
          ? [`流月${trigger.palace}宫三方四正会【${hitList.join('、')}】煞星`]
          : [],
      };
    }
    case 'brightness': {
      const palace = getFlowPalace(ctx, trigger.palace);
      if (!palace) return { hit: false, evidence: [] };
      const hit = trigger.levels.includes(palace.brightness as BrightnessLevel);
      return {
        hit,
        evidence: hit ? [`流月${trigger.palace}宫主星【${palace.brightness}】`] : [],
      };
    }
    case 'liuShaDiebing': {
      // B368：羊陀迭并（年层真锚）。本命宫（chart.mingGong - offset 逆转布）有本命羊/陀，
      // 流年流羊/流陀同宫或对宫冲照即迭并。
      const { liuYang, liuTuo } = calcLiuLiuYangTuo(ctx.liunianGan);
      const diebingHits: string[] = [];
      for (const name of trigger.palaces) {
        const natalIdx = mod(ctx.chart.mingGong - palaceIndexOrThrow(name), 12); // B3985
        const natalPalace = ctx.chart.palaces[natalIdx];
        if (!natalPalace) continue;
        const natalSha = trigger.sha.filter(s => natalPalace.shaStars.includes(s));
        if (natalSha.length === 0) continue;
        const opp = (natalIdx + 6) % 12;
        const liuHit: string[] = [];
        if (liuYang === natalIdx || liuYang === opp) liuHit.push('流擎羊');
        if (liuTuo === natalIdx || liuTuo === opp) liuHit.push('流陀罗');
        if (liuHit.length > 0) {
          diebingHits.push(`${name}宫本命【${natalSha.join('、')}】岁逢【${liuHit.join('、')}】迭并`);
        }
      }
      return {
        hit: diebingHits.length > 0,
        evidence: diebingHits.map(h => `流年${h}（《全书》「守命宫有羊陀，流年遇羊陀为迭并」）`),
      };
    }
    case 'liuShaIntoNatal': {
      // B1167：流年羊陀坐本命宫（年层锚）。本命宫序 = mingGong - PALACE_INDEX 逆转布（同 liuShaDiebing），
      // 流年流羊/流陀恰坐该宫即触发——不要求本命宫带煞（凶星会父母宫之应）。
      {
        const { liuYang, liuTuo } = calcLiuLiuYangTuo(ctx.liunianGan);
        const hits: string[] = [];
        for (const name of trigger.palaces) {
          const natalIdx = mod(ctx.chart.mingGong - palaceIndexOrThrow(name), 12); // B3985
          const natalPalace = ctx.chart.palaces[natalIdx];
          if (!natalPalace) continue;
          if (liuYang === natalIdx) hits.push(`流年擎羊坐本命${name}宫（${natalPalace.dizhi}宫）`);
          if (liuTuo === natalIdx) hits.push(`流年陀罗坐本命${name}宫（${natalPalace.dizhi}宫）`);
        }
        return {
          hit: hits.length > 0,
          evidence: hits.length > 0
            ? hits.map(h => `${h}（《全书》「凶星会于父母迁移，刑伤产室」归纳：流年凶星会六亲宫主刑伤）`)
            : [],
        };
      }
    }
    case 'douJunInNatal': {
      // B1242：流年斗君坐本命语义宫（年层锚，不随流月变——月层 12/12 渲染
      // 同 diebing-001 年粒度事件月渲染先例）。斗君口径与 ziwei_transit 批次63
      // 同源：太岁宫（B463 太岁法 = calcLiunianMingGong 返回的流年支宫）
      // -（本命月-1）+本命时辰。逢吉判定：宫首主星庙/旺或六吉禄存坐守，
      // 且无煞星无本命化忌（L1684「逢凶刑克」向不触发生育喜）。
      const taiSui = calcLiunianMingGong(chart, ctx.liunianGan, ctx.liunianZhi).mingGong;
      const birthMonth = chart.birthLunarMonth ?? 1;
      const birthHour = chart.birthHourIdx ?? 0;
      const douJun = mod(taiSui - (birthMonth - 1) + birthHour, 12);
      const natalIdx = mod(chart.mingGong - palaceIndexOrThrow(trigger.palace), 12); // B3985
      if (douJun !== natalIdx) return { hit: false, evidence: [] };
      const douPalace = chart.palaces[douJun];
      if (!douPalace) return { hit: false, evidence: [] };
      const LIU_JI = ['天魁', '天钺', '左辅', '右弼', '文昌', '文曲', '禄存'];
      const brightJi = douPalace.brightness === '庙' || douPalace.brightness === '旺';
      const auxJi = douPalace.auxStars.some(s => LIU_JI.includes(s));
      const malefic = douPalace.shaStars.length > 0 || douPalace.sihua.includes('化忌');
      if ((!brightJi && !auxJi) || malefic) return { hit: false, evidence: [] };
      const jiDesc = [
        brightJi ? `首主星${douPalace.brightness}` : '',
        ...douPalace.auxStars.filter(s => LIU_JI.includes(s)),
      ].filter(Boolean).join('、');
      return {
        hit: true,
        evidence: [`流年斗君坐本命${trigger.palace}宫（${douPalace.dizhi}），宫会${jiDesc}（《全书》「斗君在${trigger.palace}宫过度，逢吉子女昌盛」）`],
      };
    }
    case 'taiSuiOnNatalStar': {
      // B1415：流年太岁宫坐本命星（文昌入限吉凶诀「若遇太岁与二限，士人值此占科名」）。
      // 太岁宫 = calcLiunianMingGong 返回的流年支宫（B463/B1242 同口径）；
      // 限遇文昌 = 本命昌/曲所在宫，流年太岁行至即触。应期月：流月命宫行至该宫
      // （B1110 同款收敛，防 12 年周期长驻双峰）。
      const taiSui = calcLiunianMingGong(chart, ctx.liunianGan, ctx.liunianZhi).mingGong;
      const flowMing = getFlowMonthMingGong(ctx);
      const hits: string[] = [];
      for (const star of trigger.stars) {
        const starIdx = findStarPalaceInNatalChart(chart, star);
        if (starIdx < 0) continue;
        if (taiSui !== starIdx) continue;
        if (flowMing !== starIdx) continue;
        const pal = ctx.chart.palaces[starIdx];
        hits.push(`流年太岁（${pal.dizhi}宫）坐本命【${star}】（限遇文昌），流月命宫行至${pal.name}为应期月`);
      }
      return { hit: hits.length > 0, evidence: hits };
    }
    case 'flowSihuaInto': {
      // 流年四化星落位 → 相对流月命宫的宫位 → 事件宫位
      const sihua = getSihuaFromGan(liunianGan, ctx.chart.sihuaVersion);
      const mingGong = getFlowMonthMingGong(ctx);
      const hits: string[] = [];
      for (const code of trigger.hua) {
        const star = sihua[HUA_CODE_TO_KEY[code]];
        if (!star) continue;
        const starPalaceIdx = findStarPalaceInNatalChart(chart, star);
        if (starPalaceIdx < 0) continue;
        const matter = PALACE_NAMES[mod(mingGong - starPalaceIdx, 12)];
        if (matter === trigger.palace) {
          hits.push(`流年${HUA_CODE_TO_NAME[code]}星【${star}】入${trigger.palace}宫`);
        }
      }
      return {
        hit: hits.length > 0,
        evidence: hits,
      };
    }
    default:
      return { hit: false, evidence: [] };
  }
}

/**
 * 评估一条规则的触发命中数（triggers 全部命中即触发）。
 * @returns 命中时为 true + 全部证据；未命中返回 false
 */
export function evaluateRule(rule: ZiweiEventRule, ctx: ZiweiEventTriggerContext): { hit: boolean; evidence: string[] } {
  const evals = rule.triggers.map(t => evaluateTrigger(t, ctx));
  const allHit = evals.every(e => e.hit);
  return {
    hit: allHit,
    evidence: allHit ? evals.flatMap(e => e.evidence) : [],
  };
}

// ═══════════════════════════════════════════════
// 规则表（婚/财/官/病/迁/讼 + 学业 第一批）
// ═══════════════════════════════════════════════

export const ZIWEI_EVENT_RULES: ZiweiEventRule[] = [
  // ── 婚姻域 ──────────────────────────────────────
  {
    id: 'zw-marriage-001',
    eventType: 'MARRIAGE_FORMATION',
    domain: 'marriage',
    name: '婚恋缔结（红鸾天喜 + 流年化禄入夫妻）',
    baseProb: 0.55,
    triggers: [
      { type: 'palaceStar', palace: '夫妻', stars: ['红鸾', '天喜'] },
      { type: 'flowSihuaInto', palace: '夫妻', hua: ['lu'] },
    ],
    conditionText: '流月夫妻宫有红鸾/天喜吉曜，且流年化禄入夫妻宫，主婚恋缔结之机。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：红鸾天喜主婚嫁，夫妻宫化禄则姻缘成就。',
    auspicious: true,
    yearAnchored: true,
  },
  {
    id: 'zw-marriage-002',
    eventType: 'MARRIAGE_FORMATION',
    domain: 'marriage',
    name: '婚缘质地（桃花主星庙旺）',
    baseProb: 0.50,
    triggers: [
      { type: 'palaceStar', palace: '夫妻', stars: ['廉贞', '贪狼', '天相'] },
      { type: 'brightness', palace: '夫妻', levels: ['庙', '旺'] },
    ],
    conditionText: '本命夫妻宫主星为廉贞/贪狼/天相等情缘星且庙旺（静态质地，非流月独立事件），主姻缘质地和合；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：廉贞贪狼为桃花主星，庙旺主婚恋顺遂。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-marriage-003',
    eventType: 'MARRIAGE_CONFLICT',
    domain: 'marriage',
    name: '婚恋裂痕（夫妻宫化忌 + 煞星）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceZihua', palace: '夫妻', zihua: ['化忌'] },
      { type: 'palaceSha', palace: '夫妻', sha: ['擎羊', '陀罗', '火星', '铃星'] },
    ],
    conditionText: '本命夫妻宫化忌且会擎羊陀罗火星铃星煞星（静态质地，非流月独立事件），主婚缘质地带争端裂痕倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：夫妻宫化忌主婚姻不利，煞星加会更甚。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-marriage-004',
    eventType: 'MARRIAGE_CONFLICT',
    domain: 'marriage',
    name: '婚恋裂痕（孤辰寡宿引动）',
    baseProb: 0.40,
    triggers: [
      { type: 'palaceStar', palace: '夫妻', stars: ['孤辰', '寡宿'] },
      { type: 'palaceZihua', palace: '夫妻', zihua: ['化忌'] },
    ],
    conditionText: '本命夫妻宫有孤辰寡宿且临化忌（静态质地，非流月独立事件），主情缘质地冷淡波折倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：孤辰寡宿主孤克，夫妻宫见之婚姻不利。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-marriage-005',
    eventType: 'MARRIAGE_CONFLICT',
    domain: 'marriage',
    name: '婚外情暗动（桃花星 + 流年化科）',
    // 注意：baseProb 0.30 低于引动线 minProbability 0.4，默认调用（daxianWeight=1）下不产出事件窗，仅 daxianWeight>1.18 时可达
    baseProb: 0.30,
    triggers: [
      { type: 'palaceStar', palace: '夫妻', stars: ['廉贞', '贪狼', '天姚'] },
      { type: 'flowSihuaInto', palace: '夫妻', hua: ['ke'] },
    ],
    conditionText: '流月夫妻宫有廉贞/贪狼/天姚等桃花星，且流年化科引动，主婚外情暗动之嫌。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：桃花星坐夫妻宫暗合，化科引动则情缘外溢。',
    auspicious: false,
    yearAnchored: true,
  },

  // ── 财运域 ──────────────────────────────────────
  {
    id: 'zw-wealth-001',
    eventType: 'WEALTH_GAIN',
    domain: 'wealth',
    name: '财源进益（财帛宫化禄 + 禄存天马）',
    baseProb: 0.55,
    triggers: [
      { type: 'palaceZihua', palace: '财帛', zihua: ['化禄'] },
      { type: 'palaceStar', palace: '财帛', stars: ['禄存', '天马'] },
    ],
    conditionText: '本命财帛宫化禄且会禄存天马（静态质地，非流月独立事件），主财源质地充盈；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：财帛宫化禄主财运亨通，禄马交驰更佳。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-wealth-002',
    eventType: 'WEALTH_GAIN',
    domain: 'wealth',
    name: '财帛质地（武曲太阴庙旺）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceStar', palace: '财帛', stars: ['武曲', '太阴'] },
      { type: 'brightness', palace: '财帛', levels: ['庙', '旺'] },
    ],
    conditionText: '本命财帛宫有武曲/太阴等财星且庙旺（静态质地，非流月独立事件），主财帛格局丰盈；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：武曲为财星、太阴主田财，庙旺则财旺。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-wealth-003',
    eventType: 'WEALTH_LOSS',
    domain: 'wealth',
    name: '破财耗损（流月财帛忌煞 + 本命财帛叠忌）',
    baseProb: 0.55,
    triggers: [
      { type: 'palaceZihua', palace: '财帛', zihua: ['化忌'] },
      { type: 'palaceSha', palace: '财帛', sha: ['火星', '铃星', '擎羊', '陀罗', '地空', '地劫'] },
      // B1218：叠忌核对——本命财帛宫亦临化忌方构成实破（126a 精化）
      { type: 'natalPalaceZihua', palace: '财帛', zihua: ['化忌'] },
    ],
    conditionText: '财帛宫化忌且会火铃羊陀地空地劫煞星（静态质地，非流月独立事件；B364 慢性双峰诚实化，流月转宫复现仅作应期化呈现），且本命财帛宫亦临化忌（叠忌）方主破财耗损实伤（B1218/126a 精化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：财帛宫化忌主破财，火铃羊陀空劫会照更甚；「叠忌方主实破」为三合派通行断法归纳（developer_note 建模，非古籍逐字）——B1218 按 126a 真值缺口精化：原单宫忌判凶与案例 A 2019 加薪真值冲突。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    // B1218：单忌轻档（126a 精化拆分）——无叠忌时流月财帛忌煞仅主波动/耗，
    // baseProb 0.34 低于月层引动线 0.4（ziwei_monthly_event 默认
    // minProbability），默认不单独成窗，防单宫忌误判年度破财凶窗；调用方
    // 显式下调 minProbability 时仍可见（诚实保留规则记录，非死代码删除）。
    id: 'zw-wealth-005',
    eventType: 'WEALTH_LOSS',
    domain: 'wealth',
    name: '单忌财压（流月财帛忌煞，无叠忌）',
    baseProb: 0.34,
    triggers: [
      { type: 'palaceZihua', palace: '财帛', zihua: ['化忌'] },
      { type: 'palaceSha', palace: '财帛', sha: ['火星', '铃星', '擎羊', '陀罗', '地空', '地劫'] },
    ],
    conditionText: '财帛宫化忌会煞而本命财帛宫无化忌（单忌，静态质地，非流月独立事件；B364 慢性双峰诚实化）：仅主财运波动/小耗，低于引动线默认不出窗，不构成年度破财主信号（B1218/126a 精化）。',
    basis: '三合派通行断法归纳：单忌不主大破财，叠忌方真（developer_note 建模，非古籍逐字；B1218/126a 精化）。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-wealth-004',
    eventType: 'WEALTH_LOSS',
    domain: 'wealth',
    name: '破财耗损（空劫夹财）',
    baseProb: 0.40,
    triggers: [
      { type: 'palaceStar', palace: '财帛', stars: ['地空', '地劫'] },
      { type: 'brightness', palace: '财帛', levels: ['陷', '不'] },
    ],
    conditionText: '本命财帛宫有地空地劫且主星失陷（静态质地，非流月独立事件），主财帛质地难守倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：空劫守财帛宫，财如流水，失陷更甚。',
    staticChartBasis: true,
    auspicious: false,
  },

  // ── 事业域 ──────────────────────────────────────
  {
    id: 'zw-career-001',
    eventType: 'CAREER_RISE',
    domain: 'career',
    name: '职位晋升（官禄宫化权 + 昌曲）',
    baseProb: 0.50,
    triggers: [
      { type: 'palaceZihua', palace: '官禄', zihua: ['化权'] },
      { type: 'palaceStar', palace: '官禄', stars: ['文昌', '文曲'] },
    ],
    conditionText: '本命官禄宫化权且会文昌文曲（静态质地，非流月独立事件），主事业质地权柄倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：官禄宫化权主事业有权，昌曲助力则名位提升。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-career-002',
    eventType: 'CAREER_RISE',
    domain: 'career',
    name: '职位质地（紫微天府庙旺居官禄）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceStar', palace: '官禄', stars: ['紫微', '天府'] },
      { type: 'brightness', palace: '官禄', levels: ['庙', '旺'] },
    ],
    conditionText: '本命官禄宫有紫微/天府等帝星且庙旺（静态质地，非流月独立事件），主事业格局昌隆；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：紫微天府为帝座之星，庙旺居官禄主事业大成。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-career-003',
    eventType: 'CAREER_BLOCK',
    domain: 'career',
    name: '职场受阻（官禄宫化忌 + 煞星）',
    baseProb: 0.50,
    triggers: [
      { type: 'palaceZihua', palace: '官禄', zihua: ['化忌'] },
      { type: 'palaceSha', palace: '官禄', sha: ['擎羊', '陀罗', '火星', '铃星'] },
    ],
    conditionText: '本命官禄宫化忌且会煞星（静态质地，非流月独立事件），主事业质地受阻倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：官禄宫化忌主事业滞碍，煞星加会更甚。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-career-004',
    eventType: 'CAREER_BLOCK',
    domain: 'career',
    name: '职场受阻（羊陀夹官禄）',
    baseProb: 0.40,
    triggers: [
      { type: 'palaceStar', palace: '官禄', stars: ['擎羊', '陀罗'] },
      { type: 'brightness', palace: '官禄', levels: ['陷', '不'] },
    ],
    conditionText: '本命官禄宫有擎羊陀罗且主星失陷（静态质地，非流月独立事件），主事业质地竞争受阻倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：羊陀入官禄主争竞受阻，失陷尤甚。',
    staticChartBasis: true,
    auspicious: false,
  },

  // ── 健康域 ──────────────────────────────────────
  {
    id: 'zw-health-001',
    eventType: 'HEALTH_EVENT',
    domain: 'health',
    name: '疾厄健康（疾厄宫化忌 + 天刑阴煞）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceZihua', palace: '疾厄', zihua: ['化忌'] },
      { type: 'palaceStar', palace: '疾厄', stars: ['天刑', '阴煞'] },
    ],
    conditionText: '本命疾厄宫化忌且有天刑阴煞（静态质地，非流月独立事件），主体质质地疾厄倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：疾厄宫化忌主疾病，天刑阴煞加会则需防手术。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-health-002',
    eventType: 'HEALTH_EVENT',
    domain: 'health',
    name: '疾厄健康（煞星会疾厄）',
    baseProb: 0.40,
    triggers: [
      { type: 'palaceSha', palace: '疾厄', sha: ['擎羊', '陀罗', '火星', '铃星'] },
      { type: 'flowSihuaInto', palace: '疾厄', hua: ['ji'] },
    ],
    conditionText: '流月疾厄宫会煞星，且流年化忌入疾厄宫，主体气亏虚、疾厄显现。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：煞星会疾厄宫主病灾，流年化忌加重。',
    auspicious: false,
    yearAnchored: true,
  },
  {
    id: 'zw-health-003',
    eventType: 'HEALTH_EVENT',
    domain: 'health',
    name: '意外损伤（迁移煞星 + 疾厄化忌）',
    // 注意：baseProb 0.35 低于引动线 minProbability 0.4，默认调用（daxianWeight=1）下不产出事件窗，仅 daxianWeight>1.18 时可达
    baseProb: 0.35,
    triggers: [
      { type: 'palaceSha', palace: '迁移', sha: ['擎羊', '陀罗', '火星'] },
      { type: 'palaceZihua', palace: '疾厄', zihua: ['化忌'] },
    ],
    conditionText: '本命迁移宫会擎羊陀罗火星且疾厄宫化忌（静态质地，非流月独立事件），主出行质地意外倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：迁移宫煞星主外出行险，疾厄化忌则应于健康。',
    staticChartBasis: true,
    auspicious: false,
  },

  // ── 迁移域 ──────────────────────────────────────
  {
    id: 'zw-migrate-001',
    eventType: 'MIGRATION_EVENT',
    domain: 'migration',
    name: '迁居变动（天马 + 化禄）',
    baseProb: 0.55,
    triggers: [
      { type: 'palaceStar', palace: '迁移', stars: ['天马'] },
      { type: 'flowSihuaInto', palace: '迁移', hua: ['lu'] },
    ],
    conditionText: '流月迁移宫有天马，且流年化禄入迁移宫，主迁居、远行、环境变动。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：天马主奔动，化禄入迁移宫主远行得意、动中得财。',
    auspicious: true,
    yearAnchored: true,
  },
  {
    id: 'zw-migrate-002',
    eventType: 'MIGRATION_EVENT',
    domain: 'migration',
    name: '迁居变动（迁移化忌 + 煞星）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceZihua', palace: '迁移', zihua: ['化忌'] },
      { type: 'palaceShaSanfang', palace: '迁移', sha: ['擎羊', '陀罗'] }, // B367：同宫→三方四正会（召回缺口修复）
    ],
    conditionText: '本命迁移宫化忌且会擎羊陀罗（静态质地，非流月独立事件），主迁动质地不顺倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：迁移宫化忌主动中带灾，羊陀加会迁动不宁。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-migrate-003',
    eventType: 'MIGRATION_EVENT',
    domain: 'migration',
    name: '迁居变动（禄马交驰 + 流年化禄入迁移）',
    baseProb: 0.45,
    triggers: [
      { type: 'starCombo', stars: ['禄存', '天马'] },
      { type: 'liuHuaAspect', stars: ['禄存', '天马'] },
    ],
    conditionText: '本命禄存天马同守一宫（禄马交驰盘面），流年化禄星飞入或冲照该宫，且流月命宫行至禄马宫或化禄落宫为应期月，主动中得禄、迁居奔动',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：天马「喜与禄存…同守或会照为佳」（禄马交驰盘面，生平奔动在外求财）；「武曲迁移巨商高贾」主迁移宫与商旅奔波关联；引动方式取流年四化引动本命格局宫位通则（B368 迭并同型：流年星再临本命宫位），流年化禄飞入/冲照禄马宫为动中得禄之应（B1123 案例A 探针：迁移宫子无天马、天马禄存同守疾厄(寅)宫——B1282 更正：初记「财帛寅」系宫名/地支混淆，命宫未布宫下寅=疾厄；zw-migrate-001 双 AND 永不满足致迁移域 5/5 全缺——真值 5 次跳槽/换地仅七政召回）',
    auspicious: true,
    yearAnchored: true,
  },

  // ── 官非域 ──────────────────────────────────────
  {
    id: 'zw-legal-001',
    eventType: 'LEGAL_CONFLICT',
    domain: 'legal',
    name: '官非口舌（官禄化忌 + 羊陀）',
    baseProb: 0.50,
    triggers: [
      { type: 'palaceZihua', palace: '官禄', zihua: ['化忌'] },
      { type: 'palaceShaSanfang', palace: '官禄', sha: ['擎羊', '陀罗'] }, // B367：同宫→三方四正会（召回缺口修复）
    ],
    conditionText: '本命官禄宫化忌且会擎羊陀罗（静态质地，非流月独立事件），主官非质地口舌倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：官禄宫化忌主讼事，羊陀加会则口舌官非。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    id: 'zw-legal-002',
    eventType: 'LEGAL_CONFLICT',
    domain: 'legal',
    name: '官非口舌（命宫化忌 + 煞星）',
    baseProb: 0.40,
    triggers: [
      { type: 'palaceZihua', palace: '命宫', zihua: ['化忌'] },
      { type: 'palaceSha', palace: '命宫', sha: ['擎羊', '陀罗', '火星', '铃星'] },
    ],
    conditionText: '本命命宫化忌且会煞星（静态质地，非流月独立事件），主自身质地是非倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：命宫化忌主自招是非，煞星加会则口舌官讼。',
    staticChartBasis: true,
    auspicious: false,
  },

  // ── 学业域 ──────────────────────────────────────
  {
    // B1271：流年化禄入财帛宫（财富动态召回）——案例 A 复扫：2009 己丑武曲化禄
    // 恰入本命财帛宫（武曲坐财），原财富规则仅静态质地应期化（zw-wealth-001/002）
    // 无流年飞化动态召回 → 2009/wealth 紫微单系全盲。语证：《紫微斗数全书》
    // 「权禄守财福之位，处世荣华」（ziwei_doushu_quanshu.txt 在仓，化禄化权
    // 入守财帛/福德宫主荣华，流年飞化为通行四化应用）；对照标注：流年飞化
    // 语义为通则延伸，非逐字「流年」原文，B1271 登记。
    id: 'zw-wealth-006',
    eventType: 'WEALTH_GAIN',
    domain: 'wealth',
    name: '流年化禄入财帛宫（进财引动）',
    baseProb: 0.52,
    triggers: [
      { type: 'liuHuaIntoNatal', palace: '财帛', hua: ['lu'] },
    ],
    conditionText: '流年化禄星落本命财帛宫，主进财引动（流年四化引动本命宫，非流月旋转；应期月：流月命宫行至财帛宫）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：「权禄守财福之位，处世荣华」（ziwei_doushu_quanshu.txt 在仓逐字锚定，化禄化权入守财帛/福德宫主荣华）；流年四化飞入财帛为通行流年应期应用（B1271 对照标注：飞化语义为通则延伸）。',
    auspicious: true,
    yearAnchored: true,
  },

  // ── 学业域 ────────────────────────────────────────
  {
    id: 'zw-study-001',
    eventType: 'EXAM_CERTIFICATION',
    domain: 'study',
    name: '考试资质（官禄化科 + 昌曲）',
    baseProb: 0.55,
    triggers: [
      { type: 'palaceZihua', palace: '官禄', zihua: ['化科'] },
      { type: 'palaceStar', palace: '官禄', stars: ['文昌', '文曲'] },
    ],
    conditionText: '本命官禄宫化科且会文昌文曲（静态质地，非流月独立事件），主科名质地亨通倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：化科主科甲名声，昌曲会照则考试得利。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-study-002',
    eventType: 'EXAM_CERTIFICATION',
    domain: 'study',
    name: '科名质地（命宫化科 + 昌曲）',
    baseProb: 0.50,
    triggers: [
      { type: 'palaceZihua', palace: '命宫', zihua: ['化科'] },
      { type: 'palaceStar', palace: '命宫', stars: ['文昌', '文曲', '左辅', '右弼'] },
    ],
    conditionText: '本命命宫化科，且会文昌文曲左辅右弼（静态质地，非流月独立事件），主科名格局亨通；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：命宫化科主聪明文秀，辅曜加会有助于考试。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    // B1415：紫微 EXAM 动态通道补缺——蒋邦彦造 1880-1940 六十年 EXAM 事件
    // ziwei 参与 0（探针实测）：zw-study-001/002 均静态质地判（本命化科+昌曲），
    // 该造不满足 → 紫微科甲结构性缺席。语证（逐字）：《紫微斗数全书·文昌入限吉凶诀》
    // 「文昌之宿最为清，斗数之中第二星，若遇太岁与二限，士人值此占科名」
    // （注解明言大小限流年遇文昌主科名）——流年太岁宫行至本命昌曲宫为真年锚通道
    // （B1271 zw-wealth-006 财富动态通道同构先例，yearAnchored 真流年依赖）。
    id: 'zw-study-003',
    eventType: 'EXAM_CERTIFICATION',
    domain: 'study',
    name: '文昌入限（流年太岁坐本命昌曲）',
    baseProb: 0.52,
    triggers: [
      { type: 'taiSuiOnNatalStar', stars: ['文昌', '文曲'] },
    ],
    conditionText: '流年太岁宫行至本命文昌/文曲所在宫（限遇文昌）且流月命宫行至该宫为应期月，主士人占科名（真年锚，随流年支变化）。',
    basis: '《紫微斗数全书·文昌入限吉凶诀》逐字：「文昌之宿最为清，斗数之中第二星，若遇太岁与二限，士人值此占科名」（注解：大小限流年遇文昌主科名知名度）；限遇凶星同段「羊陀火铃忌则官非口舌」反面印证限遇吉曜为正向应期。',
    auspicious: true,
    yearAnchored: true,
  },
  {
    // B1419：紫微科甲静态格局补缺——科权禄拱。语证（逐字）：《紫微斗数全书》
    // L1584「科权禄拱，定为扳桂之高人；空劫羊铃，作九流之术士」——命宫三方
    // 四正会齐禄权科三吉化主科甲高第；zw-study-001/002 仅单一化科+昌曲/辅曜
    // 同宫会，不覆盖三化齐拱格局，故补本静态规则（natalSanfangSihuaGather）。
    id: 'zw-study-004',
    eventType: 'EXAM_CERTIFICATION',
    domain: 'study',
    name: '科权禄拱（命宫三方四正三吉化齐拱）',
    baseProb: 0.56,
    triggers: [
      { type: 'natalSanfangSihuaGather', palace: '命宫', zihua: ['化禄', '化权', '化科'] },
    ],
    conditionText: '本命命宫三方四正（命+财帛+官禄+迁移）会齐化禄/化权/化科（静态质地，非流月独立事件），主扳桂高人科甲亨通；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '《紫微斗数全书》逐字（L1584）：「科权禄拱，定为扳桂之高人；空劫羊铃，作九流之术士」——禄权科齐拱为正向，空劫羊铃同段反面印证（齐拱无煞方作高第论，煞凑则降格）。',
    staticChartBasis: true,
    auspicious: true,
  },

  // ── 父母/田宅/子女域（补充） ──────────────────────
  {
    id: 'zw-parent-001',
    eventType: 'PARENT_EVENT',
    domain: 'health',
    name: '父母尊长事件（父母宫化忌 + 煞星）',
    baseProb: 0.40,
    triggers: [
      { type: 'palaceZihua', palace: '父母', zihua: ['化忌'] },
      { type: 'palaceShaSanfang', palace: '父母', sha: ['擎羊', '陀罗'] }, // B367：同宫→三方四正会（召回缺口修复）
    ],
    conditionText: '本命父母宫化忌且会擎羊陀罗（静态质地，非流月独立事件），主亲缘质地尊长需关注倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：父母宫化忌主尊长不安，羊陀加会加重。',
    staticChartBasis: true,
    auspicious: false,
  },
  {
    // B1125：案例 B（女 1991-07-19）2023 外婆去世召回缺口——癸年贪狼化忌
    // 恰落本命父母宫，但 zw-parent-001 判据为流月宫坐标（hitMonths=0）。
    id: 'zw-parent-002',
    eventType: 'PARENT_EVENT',
    domain: 'health',
    name: '流年化忌入本命父母宫（尊长刑伤）',
    baseProb: 0.42,
    yearAnchored: true,
    triggers: [
      { type: 'liuHuaIntoNatal', palace: '父母', hua: ['ji'] },
    ],
    conditionText: '流年化忌星飞入本命父母宫，且流月命宫行至该宫为应期月，主尊长刑伤忧烦、文书不遂',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：化忌入父母宫主尊长刑伤、文书不遂；流年四化引动本命宫为通行断法（B368 迭并同型）。B1110 防长驻：应期月收敛为流月命宫行至该宫（年带约 4 年/盘）。',
    auspicious: false,
  },
  {
    // B1167：案例 C（毛泽东 1893-12-26）1920 父毛贻昌卒/1930 妻杨开慧卒召回缺口——
    // 庚年流羊坐本命父母宫（酉，天机巨门）；流年化忌（天同在巳子女宫）不入父母宫，
    // zw-parent-002 维度单一。语证：《全书》「凶星会于父母迁移，刑伤产室」归纳。
    id: 'zw-parent-003',
    eventType: 'PARENT_EVENT',
    domain: 'health',
    name: '流年羊陀坐本命父母宫（尊长刑伤）',
    baseProb: 0.42,
    triggers: [
      { type: 'liuShaIntoNatal', palaces: ['父母'] },
    ],
    conditionText: '流年流羊或流陀坐本命父母宫，主尊长刑伤忧烦、文书不遂（流年凶星会父母宫之应）',
    basis: '《紫微斗数全书》归纳（非逐字引文）：「凶星会于父母迁移，刑伤产室」「陀耗囚之星守父母之躔，决然破祖刑伤」——流年煞曜会父母宫主尊长刑伤；流羊陀安法据卷二安流禄流羊流陀诀（B1167 实装，毛例 1920 庚申/1930 庚午真值双命中）',
    auspicious: false,
    yearAnchored: true,
  },
  {
    id: 'zw-property-001',
    eventType: 'PROPERTY_EVENT',
    domain: 'wealth',
    name: '置业搬迁（田宅宫化禄 + 太阴）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceZihua', palace: '田宅', zihua: ['化禄'] },
      { type: 'palaceStar', palace: '田宅', stars: ['太阴', '天府'] },
    ],
    conditionText: '本命田宅宫化禄且会太阴天府（静态质地，非流月独立事件），主家宅质地安泰倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：田宅宫化禄主置产，太阴主田宅，会照则置业有利。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    id: 'zw-birth-001',
    eventType: 'BIRTH_SIGNAL',
    domain: 'marriage',
    name: '子女落地（子女宫化禄 + 红鸾天喜）',
    baseProb: 0.45,
    triggers: [
      { type: 'palaceZihua', palace: '子女', zihua: ['化禄'] },
      { type: 'palaceStar', palace: '子女', stars: ['红鸾', '天喜'] },
    ],
    conditionText: '本命子女宫化禄且会红鸾天喜（静态质地，非流月独立事件），主子息质地添丁倾向；随流月转宫复现仅作应期化呈现（B364 慢性双峰诚实化）。',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：子女宫化禄主子女缘佳，红鸾天喜临之则有喜事。',
    staticChartBasis: true,
    auspicious: true,
  },
  {
    // B368：羊陀迭并年锚规则（《全书》卷四逐字语证，非归纳）
    id: 'zw-diebing-001',
    eventType: 'HEALTH_EVENT',
    domain: 'health',
    name: '羊陀迭并（本命命宫羊陀 + 流年流羊流陀迭临）',
    baseProb: 0.5,
    triggers: [
      { type: 'liuShaDiebing', palaces: ['命'], sha: ['擎羊', '陀罗'] },
    ],
    conditionText: '本命命宫坐擎羊或陀罗，流年流羊/流陀再临命宫或冲照命宫，羊陀迭并，主岁限灾伤血光、意外疾厄需重点防范。',
    basis: '《紫微斗数全书》卷四逐字：「羊陀迭并命难逃，七杀重逢祸必遭，太岁二限临此地，十生九死不坚牢」；「除宫亦忌，守命宫有羊陀。流年遇羊陀，为迭并」；流曜安法据卷二「安流禄流羊流陀诀：假如己丑流年流禄在午、流羊在未、流陀在巳」。',
    auspicious: false,
    yearAnchored: true,
  },
  {
    // B1126：案例 B（女 1991-07-19）2024 生子召回缺口——紫微 zw-birth-001
    // 为静态质地（子女宫化禄+红鸾天喜本命坐守），2021-2025 同值长驻出窗，
    // 融合冷却占位挤出真值年。癸年（2023）破军化禄恰落本命子女宫=成孕应期
    // （孕程语义：化禄入子女成孕之年，落地在次年，广义命中真值 2024）。
    id: 'zw-birth-002',
    eventType: 'BIRTH_SIGNAL',
    domain: 'marriage',
    name: '流年化禄入本命子女宫（生育应期）',
    baseProb: 0.5,
    yearAnchored: true,
    triggers: [
      { type: 'liuHuaIntoNatal', palace: '子女', hua: ['lu'] },
    ],
    conditionText: '流年化禄星飞入本命子女宫，且流月命宫行至该宫为应期月，主生育之喜、添丁成孕之机',
    basis: '据《紫微斗数全书》归纳（非逐字引文）：化禄入子女宫主生育添丁之喜；流年四化引动本命宫为通行断法（与 zw-marriage-001 流年化禄入夫妻宫主婚同型体例）。B1110 防长驻：应期月收敛为流月命宫行至该宫。',
    auspicious: true,
  },
  {
    // B1242：流年斗君坐本命子女宫（生育应期，年层锚）——毛例 1923 癸亥（岸青）
    // 召回缺口：八字侧已召回，紫微侧 001 静态质地/002 丙年化禄均不中亥年。
    // 语证升级为逐字真引（此前 001/002 均为归纳体例）：安斗君诀 L725-726 +
    // 子女章 L1684。逢吉判定为工程化 developer_note（非逐字）。
    id: 'zw-birth-003',
    eventType: 'BIRTH_SIGNAL',
    domain: 'marriage',
    name: '流年斗君坐本命子女宫（逢吉，子女昌盛应期）',
    baseProb: 0.45,
    yearAnchored: true,
    triggers: [
      { type: 'douJunInNatal', palace: '子女' },
    ],
    conditionText: '流年斗君过度行至本命子女宫且宫会吉曜（首主星庙旺或魁钺辅弼昌曲禄存坐守，无煞忌），主是年子女昌盛、添丁之喜应期',
    basis: '《紫微斗数全书》安斗君诀逐字：「于流年太岁宫起正月逆至本生月，又从本生月起子顺数至本生时安斗君」（L725-726，与 ziwei_transit 批次63 口径同源）；子女章逐字：「斗君在子女宫过度，逢吉子女昌盛，逢凶刑克或子破家」（L1684）。逢吉判定（首主星庙旺/六吉禄存坐守、无煞无本命忌）为工程化 developer_note，非逐字。',
    auspicious: true,
  },
];

/** 按领域取规则 */
export function rulesByDomain(domain: ZiweiEventDomain): ZiweiEventRule[] {
  return ZIWEI_EVENT_RULES.filter(r => r.domain === domain);
}

/** 取单条规则 */
export function getZiweiEventRule(id: string): ZiweiEventRule | undefined {
  return ZIWEI_EVENT_RULES.find(r => r.id === id);
}

/** 十二事项宫名常量（供外部引用） */
export { PALACE_NAMES, PALACE_INDEX };

/** 四化名列表常量（供外部引用） */
export const ZIHUA_NAME_LIST: ZiHuaName[] = ['化禄', '化权', '化科', '化忌'];
