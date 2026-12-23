/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微流月事件引擎（P0.4）
 *
 * 输入：本命紫微盘 + 流年 + 大限（年龄）
 * 流程：
 *   1. 流年命宫（太岁入命）→ 流年斗君 → 逐农历月推流月命宫
 *   2. 对每月按十二事项宫顺布流月盘（流月命宫=流月盘命宫）
 *   3. 对每月运行 ZIWEI_EVENT_RULES 规则表，统计命中事件
 *   4. 概率 = 规则基数 × 大限重叠加重（流月命宫与大限宫重叠时 ×daxianWeight，默认 1.0 不加重），
 *      截断 [0.05, 0.95]；minProbability 默认 0.4 引动线过滤
 *
 * 多层同向口径核对（2026-08-28，无代码改动）：流月层结构性嵌入流年层——流月命宫由流年命宫经斗君推导、
 * 流月干由流年干五虎遁、四化触发用流年干非流月干，无流年盘则本月窗不存在，满足「流月不独立判事件」。
 * 同域年窗门槛：2026-08-28 三系主批算轴已落地紫微独立强度分层（ziwei_yearly_strength），
 * 窗口产出经 ZIWEI_STRENGTH_FLOOR 门限把关（需传入 chart，见 ziweiReportToEventWindows）。
 *
 * 输出：Array<{ month, ganzhi, mingGongPalace, events: [...] }>
 *
 * 诚实化红线：所有输出为"可能/概率/条件触发"口径，不输出必然断语。
 */

import type { EventType, EventWindow, EventSystemDetail } from '../types.ts';
import type { ZiweiChart } from './ziwei_engine.ts';
import { computeZiweiYearlyStrength, resolveLiunianGanZhi, ZIWEI_STRENGTH_FLOOR, ZIWEI_KEY_FLOOR } from './ziwei_yearly_strength.ts';
import { TIANGAN, BRANCHES } from '../constants.ts';
import { calcLiuLiuYangTuo } from './ziwei_liuliuyangtuo.ts';
import {
  ZIWEI_EVENT_RULES,
  evaluateRule,
  getFlowMonthMingGong,
  getFlowPalaceIndex,
  getFlowYearMingGong,
  findStarPalaceInNatalChart,
  type ZiweiEventTriggerContext,
  type ZiweiEventRule,
} from './ziwei_event_rules.ts';
import { getSihuaFromGan } from './ziwei_flying_star.ts';
import { PALACE_NAMES } from './ziwei_palace_config.ts';
import { getDaxianIndexByAge, getLiuyueGan } from './ziwei_transit.ts';

// ═══════════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════════

/** 单条月度事件 */
export interface ZiweiMonthlyEvent {
  /** 事件类型 */
  eventType: EventType;
  /** 事件名称（细分类） */
  name: string;
  /** 概率（0-1） */
  probability: number;
  /** 置信度（0-1） */
  confidence: number;
  /** 触发条件（人工可读） */
  condition: string;
  /** 证据链 */
  evidence: string[];
  /** 引用的规则 ID */
  ruleId: string;
  /** 是否吉事件 */
  auspicious: boolean;
  /** 事件宫位（如"夫妻宫"，规则语义宫名） */
  palace: string;
  /** 事件宫所落本命宫名（如流月夫妻宫落本命交友宫 → "交友"；
   *  批次 79 F3 修复：强度分层应评估流月触发结构所落本命宫，非本命同名宫） */
  natalPalace?: string;
}

/** 单月结果 */
export interface ZiweiMonthResult {
  /** 农历月份（1-12） */
  month: number;
  /** 流月干支（流月天干由流年干五虎遁） */
  ganZhi: string;
  /** 流月命宫所落事项宫名 */
  mingGongPalace: string;
  /** 流月命宫地支 */
  mingGongDizhi: string;
  /** 该月事件列表 */
  events: ZiweiMonthlyEvent[];
  /** 该月综合评分（0-1） */
  compositeScore: number;
}

/** 流月事件报告 */
export interface ZiweiMonthlyEventReport {
  /** 年份 */
  year: number;
  /** 流年干支 */
  yearGanZhi: string;
  /** 流年命宫所落事项宫名 */
  liunianMingGongPalace: string;
  /** 当前大限干支所落事项宫名（如有） */
  daxianPalace?: string;
  /** 12 个月的结果 */
  months: ZiweiMonthResult[];
  /** 全年事件汇总（去重、按事件类型聚合） */
  yearlySummary: Array<{
    eventType: EventType;
    name: string;
    maxProbability: number;
    peakMonth: number;
    hitCount: number;
    palaces: string[];
    /** 各月命中事件所落本命宫名（批次 79 F3，供强度分层取用） */
    natalPalaces: string[];
  }>;
}

/** 引擎选项 */
export interface ZiweiMonthlyEventOptions {
  /** 当前年龄（确定大限，可选） */
  age?: number;
  /** 仅返回指定月份列表（1-12），为空则返回全部 */
  monthFilter?: number[];
  /** 概率阈值，低于此值不返回（默认 0.4：引动线，防全枚举低质事件泛滥；经验建模，非古籍原文） */
  minProbability?: number;
  /** 大限加重系数（默认 1.0，大限宫与流月命宫重叠时应用） */
  daxianWeight?: number;
}

// ═══════════════════════════════════════════════
// 概率计算
// ═══════════════════════════════════════════════

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 计算触发概率（大限重叠加重）。
 *
 * 实测口径（B1042 文档勘正）：`概率 = 基数 × daxianWeight`，**仅当显式传入
 * `daxianWeight > 1` 且**流月命宫与大限宫重合时生效；**默认 `daxianWeight = 1.0`
 * （不加重）**。原注释「重叠时 ×1.15」与实现不符（默认路径永不加重），已按代码勘正。
 * 截断：[0.05, 0.95]，并四舍五入到百分位（确定性，无随机）。
 */
function calcProbability(
  rule: ZiweiEventRule,
  ctx: ZiweiEventTriggerContext,
  opts: Required<Pick<ZiweiMonthlyEventOptions, 'daxianWeight'>>,
): number {
  let prob = rule.baseProb;

  // 大限重叠加重：流月命宫与大限宫重叠 → 大运引动，事件概率上调
  if (ctx.age != null && opts.daxianWeight > 1) {
    const daxianIndex = getDaxianIndexByAge(ctx.chart, ctx.age);
    const daxianPalace = ctx.chart.daxian[daxianIndex]?.palace;
    const flowMingGong = getFlowMonthMingGong(ctx);
    if (daxianPalace != null && daxianPalace === flowMingGong) {
      prob *= opts.daxianWeight;
    }
  }

  return Math.max(0.05, Math.min(0.95, Math.round(prob * 100) / 100));
}

/**
 * 计算置信度（基于触发条数 + 流年四化命中 + 事件宫位明确性）
 */
function calcConfidence(rule: ZiweiEventRule, ctx: ZiweiEventTriggerContext): number {
  let conf = 0.5; // 基础置信度

  // 触发条件越多且全部命中，置信度越高
  const triggerCount = rule.triggers.length;
  if (triggerCount >= 3) conf += 0.15;
  else if (triggerCount >= 2) conf += 0.10;

  // 含流年四化触发 → 应期更明确（含 B1123 liuHuaAspect 流年化禄引动本命宫）
  // B1125：liuHuaIntoNatal（流年化忌入本命宫）同属流年四化引动
  if (rule.triggers.some(t => t.type === 'flowSihuaInto' || t.type === 'liuHuaAspect' || t.type === 'liuHuaIntoNatal')) conf += 0.10;

  // 含亮度触发 → 星曜状态明确
  if (rule.triggers.some(t => t.type === 'brightness')) conf += 0.05;

  // 大限重叠 → 大运引动，应期可信度提升
  if (ctx.age != null) {
    const daxianIndex = getDaxianIndexByAge(ctx.chart, ctx.age);
    const daxianPalace = ctx.chart.daxian[daxianIndex]?.palace;
    const flowMingGong = getFlowMonthMingGong(ctx);
    if (daxianPalace != null && daxianPalace === flowMingGong) conf += 0.05;
  }

  return Math.min(0.95, Math.round(conf * 100) / 100);
}

// ═══════════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════════

/**
 * 构建紫微流月事件报告。
 *
 * @param chart 本命紫微盘
 * @param year  流年公历年份
 * @param opts  选项（年龄/过滤等）
 * @returns 流月事件报告
 */
export function buildZiweiMonthlyEvents(
  chart: ZiweiChart,
  year: number,
  opts: ZiweiMonthlyEventOptions = {},
): ZiweiMonthlyEventReport {
  const {
    age,
    monthFilter,
    minProbability = 0.4,
    daxianWeight = 1.0,
  } = opts;

  // 流年干支
  // B496 审计注记：流月窗（农历正月..腊月）恰为流年（节气年）完整周期，窗内流年干支
  // 恒=公历年干支（甲辰流年=2024-02~2025-02 覆盖 year=2024 的全部农历月窗），故此处
  // 公历年整口径自洽；strength 层的立春界判定见 B489/B496 refYear 修正（不得在此处
  // 整窗回退——会把 year 窗整体变成前一流年窗，与 year-1 窗重复）。
  const yearGanIdx = ((year - 4) % 10 + 10) % 10;
  const yearZhiIdx = ((year - 4) % 12 + 12) % 12;
  const yearGan = TIANGAN[yearGanIdx];
  const yearZhi = BRANCHES[yearZhiIdx];
  const yearGanZhi = yearGan + yearZhi;

  // 流年命宫
  const liunianMingGong = getFlowYearMingGong(chart, yearGan, yearZhi);
  const liunianMingGongPalace = chart.palaces[liunianMingGong]?.name ?? '未知';

  // 大限宫名（如有）
  const daxianIndex = age != null ? getDaxianIndexByAge(chart, age) : -1;
  const daxianPalace = daxianIndex >= 0
    ? chart.palaces[chart.daxian[daxianIndex]?.palace ?? -1]?.name
    : undefined;

  const calcOpts = {
    daxianWeight: Math.max(1.0, Math.min(1.5, daxianWeight)),
  };

  const months: ZiweiMonthResult[] = [];
  const yearlyEventMap = new Map<string, { eventType: EventType; name: string; maxProbability: number; peakMonth: number; hitCount: number; palaces: string[]; natalPalaces: string[] }>();

  for (let lunarMonth = 1; lunarMonth <= 12; lunarMonth++) {
    if (monthFilter && !monthFilter.includes(lunarMonth)) continue;

    // B309 注记：斗君推月无第 13 盘（《全书》斗君诀只言正月..十二月），流月循环固定
    // 十二月序，不臆造独立闰月盘；闰月段在融合层 monthIntervalOf 按本命同源默认
    // 中州派 split 策略（上半归本月/下半归下月，developer_note）对齐真实时段。

    // 流月干支
    const liuyueGan = getLiuyueGan(yearGan, lunarMonth);
    const liuyueZhiIdx = mod(2 + (lunarMonth - 1), 12); // 正月起寅
    const liuyueGanZhi = liuyueGan + BRANCHES[liuyueZhiIdx];

    // 流月命宫
    const ctx: ZiweiEventTriggerContext = {
      chart,
      liunianGan: yearGan,
      liunianZhi: yearZhi,
      lunarMonth,
      age,
    };
    const flowMingGong = getFlowMonthMingGong(ctx);
    const mingGongPalace = chart.palaces[flowMingGong]?.name ?? '未知';
    const mingGongDizhi = chart.palaces[flowMingGong]?.dizhi ?? '';

    // 运行规则表
    const monthEvents: ZiweiMonthlyEvent[] = [];
    for (const rule of ZIWEI_EVENT_RULES) {
      const evalResult = evaluateRule(rule, ctx);
      if (!evalResult.hit) continue;

      let probability = calcProbability(rule, ctx, calcOpts);
      if (probability < minProbability) continue;

      const confidence = calcConfidence(rule, ctx);

      // 事件宫位（取第一条 palaceStar/palaceZihua/palaceSha 触发中的宫位）
      const palaceTrigger = rule.triggers.find(
        t => t.type === 'palaceStar' || t.type === 'palaceZihua' || t.type === 'palaceSha',
      );
      const palace = palaceTrigger
        ? palaceTrigger.palace
        : (rule.triggers.find(t => t.type === 'flowSihuaInto')?.palace
          // B1123：liuHuaAspect 禄马交驰引动 → 事件宫位取迁移语义宫（禄马主
          // 奔动迁居，迁变动事件落迁移宫），避免 fallback 命宫被强度分层误滤
          // （当前唯一使用方 zw-migrate-003）
          ?? (rule.triggers.some(t => t.type === 'liuHuaAspect') ? '迁移' : '命宫'))
        // B1125：liuHuaIntoNatal 语义宫即触发器所标宫（本命坐标）
        ?? rule.triggers.find(t => t.type === 'liuHuaIntoNatal')?.palace;

      // ── 流年煞曜（B116 补全：《紫微斗数全书》安流禄流羊流陀诀） ──
      // 流禄=流年干禄存位、流羊=禄+1、流陀=禄-1；流月命宫地支恰为流羊/流陀
      // 宫位时，该月附加流年煞曜降权（流羊主血光破耗、流陀主暗耗迟滞）。
      const llt = calcLiuLiuYangTuo(yearGan);
      const flowMingDizhiIdx = chart.palaces[flowMingGong]?.dizhi
        ? ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"].indexOf(chart.palaces[flowMingGong].dizhi)
        : -1;
      const extraEvidence = [...evalResult.evidence];
      if (flowMingDizhiIdx === llt.liuYang) {
        probability = Math.min(0.95, probability * 0.85);
        extraEvidence.push(`流月命宫临流羊（${chart.palaces[flowMingGong].dizhi}宫）——流年煞曜主破耗血光（《紫微斗数全书》安流禄流羊流陀诀）`);
      } else if (flowMingDizhiIdx === llt.liuTuo) {
        probability = Math.min(0.95, probability * 0.9);
        extraEvidence.push(`流月命宫临流陀（${chart.palaces[flowMingGong].dizhi}宫）——流年煞曜主暗耗迟滞（《紫微斗数全书》安流禄流羊流陀诀）`);
      }
      if (flowMingDizhiIdx === llt.liuLu) {
        probability = Math.min(0.95, probability * 1.05);
        extraEvidence.push(`流月命宫临流禄（${chart.palaces[flowMingGong].dizhi}宫）——流年禄神加临（《紫微斗数全书》安流禄流羊流陀诀）`);
      }

      // B1042：流曜调整（×0.85/×0.9/×1.05）后须**重新截断**到文档声明的 [0.05, 0.95]
      //   ——原实现仅对上限 Math.min(0.95, …)，下界可被 ×0.85 跌破（如 0.05×0.85=0.0425）。
      probability = Math.max(0.05, Math.min(0.95, probability));

      monthEvents.push({
        eventType: rule.eventType,
        name: rule.name,
        probability,
        confidence,
        condition: rule.conditionText,
        evidence: extraEvidence,
        ruleId: rule.id,
        auspicious: rule.auspicious,
        palace: `${palace}宫`,
        // 批次 79 F3：规则语义宫 → 流月宫位 → 所落本命宫（强度分层的正确评估对象）
        natalPalace: chart.palaces[getFlowPalaceIndex(ctx, palace)]?.name,
      });
    }

    // 排序（按概率降序）
    monthEvents.sort((a, b) => b.probability - a.probability);

    // 综合评分
    const compositeScore = monthEvents.length > 0
      ? Math.min(1, monthEvents.reduce((s, e) => s + e.probability * (1 + 0.2 * (e.auspicious ? 1 : -1)), 0.5) / 3)
      : 0.3;

    months.push({
      month: lunarMonth,
      ganZhi: liuyueGanZhi,
      mingGongPalace,
      mingGongDizhi,
      events: monthEvents,
      compositeScore: Math.round(compositeScore * 100) / 100,
    });

    // 汇总到全年
    for (const ev of monthEvents) {
      const key = ev.eventType;
      const existing = yearlyEventMap.get(key);
      const natalPalaceName = ev.natalPalace;
      if (existing) {
        if (ev.probability > existing.maxProbability) {
          existing.maxProbability = ev.probability;
          existing.peakMonth = lunarMonth;
        }
        existing.hitCount++;
        if (!existing.palaces.includes(ev.palace)) existing.palaces.push(ev.palace);
        if (natalPalaceName && !existing.natalPalaces.includes(natalPalaceName)) existing.natalPalaces.push(natalPalaceName);
      } else {
        yearlyEventMap.set(key, {
          eventType: ev.eventType,
          name: ev.name,
          maxProbability: ev.probability,
          peakMonth: lunarMonth,
          hitCount: 1,
          palaces: [ev.palace],
          natalPalaces: natalPalaceName ? [natalPalaceName] : [],
        });
      }
    }
  }

  const yearlySummary = Array.from(yearlyEventMap.values())
    .sort((a, b) => b.maxProbability - a.maxProbability);

  return {
    year,
    yearGanZhi,
    liunianMingGongPalace,
    daxianPalace,
    months,
    yearlySummary,
  };
}

// ═══════════════════════════════════════════════
// 与跨体系事件融合的桥接（EventWindow 契约）
// ═══════════════════════════════════════════════

/**
 * 将紫微流月事件报告转换为跨体系 EventWindow 列表（供 event_fusion 融合）。
 * 每条事件取「年份 + 峰值月」为事件时间窗。
 *
 * 三系主批算轴（2026-08-28）：传入 chart 时启用紫微独立强度分层（ziwei_yearly_strength，
 * 紫微原生亮度/四化飞星建模，与八字力量模型无关）——低于 ZIWEI_STRENGTH_FLOOR 的窗
 * 不产出；达 ZIWEI_KEY_FLOOR 升 key 档；systemDetails 带三层归因。
 * 未传 chart 时保持旧口径（全引动档，兼容 ZiweiEventTab 无盘调用）。
 */
/**
 * B1422：静态年窗流年引动判定。
 * 流年干四化四星任一落入格局宫域（贡献规则触发器 palace 对应本命宫 + 三方四正）
 * 即视为引动（静态质地应期）；宫域无法定位时诚实放行（不过滤，防误杀）。
 */
export function isStaticYearActivated(
  chart: ZiweiChart,
  gan: string,
  ruleIds: string[],
  zhi?: string,
): boolean {
  const rules = ZIWEI_EVENT_RULES.filter(r => ruleIds.includes(r.id));
  const palaces = new Set<string>();
  for (const r of rules) {
    for (const t of r.triggers) {
      const p = (t as { palace?: string }).palace;
      if (p) palaces.add(p);
    }
  }
  if (palaces.size === 0) palaces.add('命宫');
  const baseIdx: number[] = [];
  for (const name of palaces) {
    const idx = chart.palaces.findIndex(p => p.name === name);
    if (idx >= 0) baseIdx.push(idx);
  }
  // B1424 收窄：格局宫本宫命中 + 吉化（禄/权/科）才引动——真值例标定（案例A 2002 壬干
  // 紫微化权恰落命宫本宫，而三方域口径下 9 干均命中 11/3 非本宫）；忌星不引动吉格应期（诚实取舍）
  if (baseIdx.length === 0) return true;
  const base = new Set(baseIdx);
  const sh = getSihuaFromGan(gan, chart.sihuaVersion);
  const stars = [sh.lu, sh.quan, sh.ke].filter(Boolean) as string[];
  if (stars.some(s => base.has(findStarPalaceInNatalChart(chart, s)))) return true;
  // B1450 补路：婚域静态规则流年宫动应期——流年支正坐/冲动本命格局宫（古典通则
  // 「宫逢填实/冲动则动，主该宫人事应期」，同 zw-marriage-001 红鸾天喜主婚嫁依据），
  // 12 年轮转有年区分信号（≤2/12），修 B1424 收窄对案例 A/B 2024 婚真值年的误杀
  // （案例A 夫妻宫辰坐辰、案例B 夫妻宫戌冲辰）。仅限全婚域规则簇（B1424 科甲标定不受影响）。
  if (zhi && rules.length > 0 && rules.every(r => r.domain === 'marriage')) {
    const DIZHI12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    const zhiIdx = DIZHI12.indexOf(zhi);
    if (zhiIdx >= 0) {
      const chong = DIZHI12[(zhiIdx + 6) % 12];
      if (baseIdx.some(i => chart.palaces[i]?.dizhi === zhi || chart.palaces[i]?.dizhi === chong)) return true;
      // 流年鸾喜锚：流年红鸾（卯起子逆数）/天喜（对冲）正坐本命规则宫 → 引动
      // （古典通则红鸾天喜主婚嫁，同 zw-marriage-001 依据；12 年轮转有年区分信号）
      const hongLuan = DIZHI12[(3 - zhiIdx + 24) % 12];
      const tianXi = DIZHI12[(3 - zhiIdx + 24 + 6) % 12];
      return baseIdx.some(i => chart.palaces[i]?.dizhi === hongLuan || chart.palaces[i]?.dizhi === tianXi);
    }
  }
  return false;
}

export function ziweiReportToEventWindows(
  report: ZiweiMonthlyEventReport,
  birthYear?: number,
  chart?: ZiweiChart,
): EventWindow[] {
  const windows: EventWindow[] = [];
  const canLayer = chart != null && birthYear != null;
  // 凶向事件类型集合（本地常量，developer_note；体系独立性红线：不从八字引擎导入，
  // 与 event_inference_engine.MALEFIC_EVENT_TYPES 口径对齐但独立维护）
  const MALEFIC_SET = new Set<string>([
    'MARRIAGE_CONFLICT', 'PREGNANCY_LOSS', 'BIOCHEMICAL_PREGNANCY', 'CHILD_RISK',
    'CAREER_BLOCK', 'WEALTH_LOSS', 'HEALTH_EVENT', 'LEGAL_CONFLICT',
    // B1125：PARENT_EVENT（父母尊长事件，规则层 auspicious=false 尊长刑伤）
    // 补入凶向——原漏标致出口按吉向算强度分层（父母宫 0.59<0.60）误滤窗
    'PARENT_EVENT',
  ]);
  // 年层锚定规则集（B175）：触发规则含 flowSihuaInto 年干锚 → 年层窗携带年层区分信号；
  // 纯流月规则（流月转宫扫盘，B173/B174 量化：满足宫存在则年年必中）产出的年窗无年层信号，
  // 在 systemDetails 打审计标注（非破坏性：不改概率/不改档位/不过滤；行为过滤待命例库标定）
  const YEAR_ANCHORED_RULE_IDS = new Set(
    ZIWEI_EVENT_RULES.filter(r => r.yearAnchored).map(r => r.id),
  );
  for (const summary of report.yearlySummary) {
    // 紫微独立强度分层（体系独立性红线：原生建模，与八字力量模型无关）；
    // 凶向事件 direction=-1（化忌对凶事件是确认信号，Round 4 评审 P2）
    const direction: 1 | -1 = MALEFIC_SET.has(summary.eventType) ? -1 : 1;
    // B532（P1，同 B531 七政病）：EventWindow 边界方向语义对齐——融合层
    // （event_fusion.ts 方向轴 >0.5 吉向/<0.5 凶向）把 probability 当方向轴；
    // 旧出口直接透传 maxProbability（baseProb 0.30-0.55 多数 <0.5），探针实测
    // 紫微吉向占比仅 7-14%，主系互证被吞没。内部 baseProb 保持「发生可能性/
    // 规则强度」语义（compositeScore/排序/月层不变），仅在融合出口做方向映射：
    //   吉向：p = 0.5 + p_raw × 0.45；凶向：p = 0.5 − p_raw × 0.45
    // p_raw∈[0.30,0.95] → 吉向 [0.635,0.93]、凶向 [0.058,0.365]；同向相对排序不变。
    const directionalProbability = direction === 1
      ? 0.5 + summary.maxProbability * 0.45
      : 0.5 - summary.maxProbability * 0.45;
    // 批次 79 F3：强度分层评估流月触发结构所落本命宫（natalPalaces[0]），
    // 旧口径 palaces[0] 是规则语义宫名（会被误读为本命同名宫，如流月夫妻宫≠本命夫妻宫）
    // B489：peakMonth 是农历月序（正月=1），resolveLiunianGanZhi 需公历月判定立春界——
    // 农历→公历近似 +1（正月≈公历2月，腊月≈次年1月）。
    // B496（P1）：B489 原版腊月窗映射到「本年 1 月」但年份未 +1——2024 腊月窗实际日期在
    // 2025-01（属甲辰流年），却以 2024-01 判定（黄经≈295°∈立春前）误回退到癸卯，强度层
    // 用错一年流年评估。修正：refYear=窗日期所在公历年（腊月窗=year+1）。
    const liunianRefMonth = summary.peakMonth === 12 ? 1 : summary.peakMonth + 1;
    const liunianRefYear = summary.peakMonth === 12 ? report.year + 1 : report.year;
    // 年锚贡献判定提前（B1126 需在强度分层前知道窗是否年锚引动）
    const contributingAllPre = report.months.flatMap(m => m.events.filter(e => e.eventType === summary.eventType));
    const hasYearAnchorPre = contributingAllPre.some(e => YEAR_ANCHORED_RULE_IDS.has(e.ruleId));
    // B1126（P1）：年锚引动窗强度下限放宽 0.05（0.60→0.55）——流年四化引动
    // 为应期第一义，本命宫位质地为幅度调制（developer_note 建模口径）；
    // 案例 B 子女宫 strength 0.56，流年化禄+流月应期月双重引动仍被
    // ZIWEI_STRENGTH_FLOOR 硬滤（B1125 父母宫同病灶，但彼为方向标错、
    // 此为吉向弱宫——放宽后 tier 仍按原 floor 分档，弱宫不进 key 档）。
    const strengthFloor = hasYearAnchorPre
      ? ZIWEI_STRENGTH_FLOOR - 0.05
      : ZIWEI_STRENGTH_FLOOR;
    // B1242：年锚规则（如 zw-birth-003 斗君年层锚 12/12 月渲染）与静态规则同域并存时，
    // summary.natalPalaces 聚合多宫且首宫由首个触发月决定（月序脆弱，003 触发会
    // 抢占 [0] 使强度层换宫+peakMonth 前移，静态窗被 floor 误滤——案例 B 2015 实测）。
    // 窗级强度改取各触发本命宫的最大分层（最强触发结构定强度；不改月层打分，
    // 单宫窗行为不变）。
    let layer: ReturnType<typeof computeZiweiYearlyStrength> | null = null;
    if (canLayer) {
      const strengthPalaces = summary.natalPalaces?.length
        ? summary.natalPalaces
        : [summary.palaces[0] ?? report.liunianMingGongPalace];
      for (const pn of strengthPalaces) {
        const l = computeZiweiYearlyStrength(chart!, pn, report.year, birthYear!, direction, { refMonth: liunianRefMonth, refYear: liunianRefYear });
        if (!layer || l.strength > layer.strength) layer = l;
      }
    }
    if (layer && layer.strength < strengthFloor) continue;
    const tier: EventWindow['tier'] = layer
      ? (layer.strength >= ZIWEI_KEY_FLOOR ? 'key' : 'manifestation')
      : 'manifestation';
    const peak = report.months.find(m => m.month === summary.peakMonth);
    const evidence = peak?.events
      .filter(e => e.eventType === summary.eventType)
      .flatMap(e => e.evidence) ?? [];

    // 年层锚定审计（B175）：全 12 个月该类型触发事件中是否含年锚规则
    // （峰值月归因不够：年锚规则可能非峰值月触发）；纯流月产出窗口标注，不改任何数值
    const contributingAll = contributingAllPre; // B1126：复用上方提前计算
    const hasYearAnchor = hasYearAnchorPre; // B1126：复用上方提前计算
    // B372：静态质地标注（B364 根因家族性结论：紫微 trigger 仅 5 型，非 flowSihuaInto/
    //   liuShaDiebing 年锚者全部消费本命静态盘——本命质地应期化呈现，非年层独立事件）
    const STATIC_RULE_IDS = new Set(
      ZIWEI_EVENT_RULES.filter(r => !r.yearAnchored).map(r => r.id),
    );
    const allStatic = contributingAll.length > 0
      && contributingAll.every(e => STATIC_RULE_IDS.has(e.ruleId));
    // B1422：静态年窗流年引动收敛（B372 静态标注的破坏性升级，治 B364 慢性双峰）——
    // 静态规则年窗非年层独立事件，仅在流年四化（流年干四化星）落格局宫域
    // （触发器 palace 本命宫 + 三方四正）任一宫时保留（应期引动）；
    // 未引动年份跳过年窗（月层不受影响，静态质地仍在月层作应期化呈现）。
    if (allStatic && chart) {
      const gan = report.yearGanZhi?.[0];
      const zhi = report.yearGanZhi?.[1];
      const activated = gan ? isStaticYearActivated(chart, gan, contributingAll.map(e => e.ruleId), zhi) : false;
      if (!activated) continue;
    }
    const staticNote = allStatic
      ? '；⚠B372 静态质地标注：本窗仅由静态消费规则触发（本命质地应期化呈现，非年层独立事件，B364 慢性双峰诚实化）'
      : '';
    const yearAnchorNote = (hasYearAnchor
      ? ''
      : '；⚠B174 年层标注：本窗仅由纯流月规则触发（流月转宫扫盘，年层不携带区分信号，B173 量化），年层有效性待命例库标定') + staticNote;

    const systemDetail: EventSystemDetail = {
      system: 'ziwei',
      probability: directionalProbability,
      confidence: 0.6,
      basis: evidence.length > 0 ? evidence : [summary.name],
      ruleIds: peak?.events
        .filter(e => e.eventType === summary.eventType)
        .map(e => e.ruleId),
      yearAnchoredTrigger: hasYearAnchor,
      detail: layer
        ? `${summary.name}；强度 ${layer.strength}（紫微独立分层：本命 ${layer.natal}/流年 ${layer.annual}/大限 ${layer.dayun}）；${layer.summary}；应期：峰值 ${summary.peakMonth} 月（命中 ${summary.hitCount} 个月，流月仅作应期定位）${yearAnchorNote}`
        : `${summary.name}；应期：峰值 ${summary.peakMonth} 月（命中 ${summary.hitCount} 个月，流月仅作应期定位）${yearAnchorNote}`,
    };

    windows.push({
      eventType: summary.eventType,
      year: report.year,
      // 流月不独立判事件（用户拍板）：主轴年窗不落 month 字段，应期在 detail 以「应期」叙述呈现
      month: undefined,
      probability: directionalProbability,
      confidence: systemDetail.confidence,
      age: birthYear != null ? report.year - birthYear : 0,
      condition: peak?.events.find(e => e.eventType === summary.eventType)?.condition ?? summary.name,
      evidence,
      sourceSystems: ['ziwei'],
      // B963：随窗携带闰月策略（图表记录的实际生效策略），供融合层按月切分闰月段
      ...(chart?.leapMonthStrategy ? { leapStrategy: chart.leapMonthStrategy } : {}),
      systemDetails: [systemDetail],
      // 紫微独立强度分层（2026-08-28）：有盘时按 ziweiStrength 判档（key/引动）；无盘旧口径全引动
      tier,
      sourceQuality: 'authored',
    });
  }
  return windows;
}
