/**
 * 从 FullXMSYReport 聚合各体系事件窗（跨体系同窗印证输入）
 *
 * 覆盖范围（三系主批算轴，2026-08-28；八字 A 线 2026-08-30 换源）：八字 A 线
 * （analyzeBaziMonthlyEvents 纯子平事件窗，废除七政 EventInferenceEngine 贴牌）、
 * 七政（astrometricData 流月过宫重算）、紫微（ziweiReportToEventWindows，传盘启用独立强度分层）、
 * 铁板、邵子、皇极、大定。八字/紫微/七政三主系 sourceQuality='authored'（本盘推演非条文），
 * 可与神数 derived 窗在融合层区分；三主系同年同域互证为最高优先级印证。
 */
import type { EventWindow, FullXMSYReport, EventType } from "../types.ts";
import logger from '../../utils/logger';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from "../ziwei/ziwei_monthly_event.ts";
import { getBaziEventWindows } from "../bazi/bazi_monthly_event_engine.ts";
import { calculateBaziScoring } from "../bazi/bazi_scoring.ts";
import { analyzeYongShen, type YongShenAnalysis } from "../bazi/bazi_yongshen.ts";
import { tiebanYearlyToEventWindows } from "../tieban/tieban_yearly_events.ts";
import { tiebanTiansishengToEventWindows } from "../tieban/tieban_flow_tiansisheng.ts";
import { shaoziYearlyToEventWindows, shaoziShenshaLiunianToEventWindows } from "../shaozi/shaozi_yearly_events.ts";
import { huangjiResultToEventWindows, huangjiYearlyScoresToEventWindows } from "../huangji/huangji_monthly_events.ts";
import { dadingFlowToEventWindows } from "../dading/dading_yearly_events.ts";
import { getQizhengMonthlyEventWindowsRange, rollupQizhengYearlyWindows } from "../qizheng/qizheng_monthly_transit.ts";

/**
 * 八字 A 线：真实子平派事件窗（五虎遁月干支 → 十神/神煞/用神/大运引动，纯子平批法）。
 *
 * 2026-08-30 修复（用户反馈「八字用了七政的内容」）：此前 A 线取 report.eventInference
 * ——那是 EventInferenceEngine 在七政 AstroChart + 果老星宗规则库（ALL_SCORABLE_RULES）
 * 上跑出的星盘批算，贴「bazi」标签参与三主系互证，等于同一引擎数两遍 → 假印证、事件失真。
 * 现改为 analyzeBaziMonthlyEvents 纯子平事件窗（本盘推演，sourceQuality='authored'，
 * 与紫微/七政同语义参与融合层互证与升档）。
 *
 * 2026-09-03 B186 修复（用神接线缺口）：此前用神参数硬传 null，导致 4 条用神依赖规则
 * （bazi_wealth_01/wealth_04/study_01/property_01）在主轴路径失效——其中 wealth_04
 * （忌神当令破耗）恒假，Case A 真值 2004/2024 WEALTH_LOSS 丢失。现按 analyzeYongShen
 * （喜用忌四维用神，与事件规则期望类型一致）接线，计算失败降级 null（仅损失用神分支）。
 */
export function baziEventWindowsFromChart(
  chart: FullXMSYReport['baziChart'],
  birthYear: number,
  fromYear: number,
  toYear: number,
  sex: 'male' | 'female',
): EventWindow[] {
  if (!chart) return [];
  // B186 用神接线：喜用忌四维用神分析（事件规则 isYongShenGan/isJiShenGan 依赖）。
  // 传入规则引擎的 YongShenAnalysis.primaryYongShen/jiShen 为五行（如 '土'/'木'）。
  let yongshen: YongShenAnalysis | null = null;
  try {
    yongshen = analyzeYongShen(chart, calculateBaziScoring(chart));
  } catch (e) {
    logger.warn("aggregator", "[aggregator] 八字用神分析失败，事件窗降级为无用神口径:", e);
  }
  const events: EventWindow[] = [];
  for (let y = fromYear; y <= toYear; y++) {
    // 该流年所在大运干支（未起运前 undefined → 仅本命+流年规则）
    const luck = (chart.majorLucks ?? []).find((l) => y >= l.startYear && y < l.startYear + 10);
    events.push(...getBaziEventWindows(chart, birthYear, y, luck?.ganzhi, yongshen, sex));
  }
  for (const w of events) w.sourceQuality = 'authored';
  return events;
}

/** 从出生日期字符串提取出生年（设无法解析则返回 undefined，由调用方降级为 0） */
function parseBirthYear(birthDateTime?: string): number | undefined {
  if (!birthDateTime) return undefined;
  const m = birthDateTime.match(/^(\d{4})/);
  return m ? parseInt(m[1], 10) : undefined;
}

/**
 * 三系主批算轴默认年份窗长（developer_note：对齐 dading maxDadingYears=40 既有模式与
 * 主批算轴 41 年窗口口径——qizheng/ziwei 曾硬编码 nowYear±1 仅 3 年，导致 41 年轴上
 * qizheng 覆盖 2/41 年、ziwei 3/41 年，用户侧表现为「有些流年事件太多有些太少」）
 */
const DEFAULT_AXIS_WINDOW_YEARS = 40;

/**
 * 主轴年份窗默认终年（developer_note，用户拍板 2026-08-29：80 年全寿程——原 nowYear+1
 * 只覆盖出生..明年，未来几十年无窗；实测 80 年窗重算仅 301ms（星历冷算后有缓存），
 * 成本可忽略）。无出生年时回退 nowYear+1 旧行为。
 */
export const DEFAULT_LIFESPAN_YEARS = 80;

/**
 * 域-年龄常识门控（developer_note：常识性年龄下限，工程标定，非古籍条文）。
 * 动机：融合层实测出现 MARRIAGE_FORMATION 0 岁、PREGNANCY_LOSS 1 岁、
 * LEGAL_CONFLICT 5 岁等违背常识的伪事件（流年引擎只看干支与本命盘不校验年龄）。
 * 年龄口径：周岁 = 事件年 − 出生年。未列出的域不设限。
 */
export const DOMAIN_MIN_AGE: Partial<Record<EventType, number>> = {
  // 婚恋域族 ≥16
  MARRIAGE_FORMATION: 16,
  MARRIAGE_CONFLICT: 16,
  // 生育/子女域族 ≥18
  PREGNANCY_SIGNAL: 18,
  PREGNANCY_STABILITY: 18,
  PREGNANCY_LOSS: 18,
  BIOCHEMICAL_PREGNANCY: 18,
  BIRTH_SIGNAL: 18,
  CHILD_RISK: 18,
  // 置业/房产 ≥18
  PROPERTY_EVENT: 18,
  // 诉讼/法律 ≥14
  LEGAL_CONFLICT: 14,
  // 职业/事业 ≥16
  CAREER_RISE: 16,
  CAREER_BLOCK: 16,
};

/** 主轴年份窗选项：windowYears 与显式 fromYear/toYear 二选一，显式区间优先 */
export interface CollectEventWindowsOptions {
  /** 主轴窗长（年），默认 DEFAULT_AXIS_WINDOW_YEARS */
  windowYears?: number;
  /** 显式起始年（含） */
  fromYear?: number;
  /** 显式结束年（含） */
  toYear?: number;
}

export interface ReportEventSystemEntry {
  system: string;
  events: EventWindow[];
}

/**
 * 聚合报告可得的 5 体系事件窗
 * @param report FullXMSYReport
 * @param maxDadingYears 大定全周期 84 年过长，默认只取最近 40 年
 * @param options 主轴年份窗（qizheng/ziwei 流月重算区间），默认 40 年主轴窗
 */
export function collectReportEventWindows(
  report: FullXMSYReport,
  maxDadingYears = 40,
  options: CollectEventWindowsOptions = {},
): ReportEventSystemEntry[] {
  const out: ReportEventSystemEntry[] = [];
  // 出生年（用于正确标注年龄，避免聚合器事件 age 恒为 0）
  const birthYear = parseBirthYear(report.inputData?.birthDateTime);
  const nowYear = new Date().getFullYear();
  const axisFrom = options.fromYear ?? (nowYear - (options.windowYears ?? DEFAULT_AXIS_WINDOW_YEARS) + 1);
  // 全寿程（2026-08-29）：默认终年 = 出生年 + 80（用户拍板）；显式 toYear 优先，无出生年回退 nowYear+1；
  // ≥81 岁命主保底取 nowYear+1 防当前年窗被静默截断（复评 P2）
  const axisTo = options.toYear ?? (birthYear != null
    ? Math.max(birthYear + DEFAULT_LIFESPAN_YEARS, nowYear + 1)
    : nowYear + 1);
  // 出生年夹逼：宽主轴窗对 40 岁以下用户会覆盖出生年前，流年引擎（紫微/七政）
  // 只看流年干支与本命盘不校验年份，不夹会产出出生年前伪事件（P1 修复，daa84db 评审发现）
  let clampedFrom = birthYear != null ? Math.max(axisFrom, birthYear) : axisFrom;
  // B1329 寿程上界夹逼：历史命例（寿程终点早于近40年窗起点）会把近40年窗整体落到
  // 寿程之外，产出「未来年伪事件」（如 1730 年生人得 1987-2027 窗，对应年龄 257+，
  // 并把真实生平 1740-1986 全部丢窗）。回退为寿程末 40 年窗，终年不得越过寿程上界。
  // 对在世命主（寿程上界 ≥ nowYear+1）行为完全不变。
  const lifespanEnd = birthYear != null ? birthYear + DEFAULT_LIFESPAN_YEARS : null;
  if (lifespanEnd != null && lifespanEnd < clampedFrom) {
    clampedFrom = Math.max(birthYear!, lifespanEnd - (options.windowYears ?? DEFAULT_AXIS_WINDOW_YEARS) + 1);
  }
  const clampedTo = Math.max(clampedFrom, birthYear != null && lifespanEnd != null
    ? Math.min(axisTo, lifespanEnd)
    : axisTo);

  // 八字 A 线（真实子平派，2026-08-30 修复：废除七政 EventInferenceEngine 贴牌，见 baziEventWindowsFromChart）
  if (report.baziChart && birthYear != null) {
    try {
      const g = report.astrometricData?.gender ?? '';
      const sex: 'male' | 'female' = g === '女' || g === 'female' ? 'female' : 'male';
      const events = baziEventWindowsFromChart(report.baziChart, birthYear, clampedFrom, clampedTo, sex);
      out.push({ system: "bazi", events });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] 八字（子平）事件窗构建失败，该体系本轮不参与互证:", e);
    }
  }
  // 七政（流月过宫重算，独立强度分层门限在引擎内）
  if (report.astrometricData) {
    try {
      // 单次区间调用（逐年拼接会让跨年同质复现衰减 streak 永远 <3 而失效）；
      // 区间走主轴窗（默认 41 年），曾硬编码 nowYear±1 致 39/41 年全空；
      // 流月窗归并为年窗（流月/流日永不独立判事件，只做应期定位——主轴与融合层只消费年窗）
      const events: EventWindow[] = rollupQizhengYearlyWindows(
        getQizhengMonthlyEventWindowsRange(report.astrometricData, birthYear ?? 0, clampedFrom, clampedTo),
      );
      out.push({ system: "qizheng", events });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] qizheng 流年窗口重算失败，该体系本轮不参与互证:", e);
    }
  }
  if (report.ziweiChart) {
    try {
      // 主轴窗逐年重算（默认 41 年），曾硬编码 [nowYear-1..nowYear+1] 仅 3 年
      const events: EventWindow[] = [];
      for (let y = clampedFrom; y <= clampedTo; y++) {
        events.push(...ziweiReportToEventWindows(buildZiweiMonthlyEvents(report.ziweiChart, y), birthYear, report.ziweiChart));
      }
      out.push({ system: "ziwei", events });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] ziwei 流年窗口重算失败，该体系本轮不参与互证:", e);
    }
  }
  if (report.tiebanResult) {
    try {
      // B214：天四声·字母·条文通道为铁板流年主源（交付包权威路线）；
      // 非空优先，缺省（无农历/无打标命中）回退旧 yearlyClauses 窗（B208 模式）
      const tsWins = tiebanTiansishengToEventWindows(
        report.tiebanResult.flowTiansisheng ?? { houTianMing: 0, tianSiSheng: null, years: [] },
        report.tiebanResult.birthYear,
      );
      const events = tsWins.length > 0
        ? tsWins
        : tiebanYearlyToEventWindows(report.tiebanResult);
      // B1329 寿程夹逼：铁板天四声轴以序号绝对年外推，对历史命例可越出寿程上界
      // （如 1730 年生人出窗至 2035，年龄 305+）。与 P1 出生年下夹逼同型，
      // 仅限出生年可解析时生效；在世命主轴（≤出生年+80）不受影响。
      const tbEvents = birthYear != null && lifespanEnd != null
        ? events.filter((w) => w.year >= birthYear && w.year <= lifespanEnd)
        : events;
      out.push({ system: "tieban", events: tbEvents });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] tieban 条文窗映射失败，该体系本轮不参与互证:", e);
    }
  }
  if (report.shaoziResult) {
    try {
      // B208：邵子流年事件窗主源换为神煞流年通道（B1216，交付包权威应期条文，一年一断）；
      // rows 缺失/全无引擎域条文时回退 yearlyClauses 通道（B207 审计：后者主源为六亲本命事实条文，产窗属伪事件）
      const ssEvents = shaoziShenshaLiunianToEventWindows(report.shaoziResult, birthYear ?? undefined);
      const events = ssEvents.length > 0
        ? ssEvents
        : shaoziYearlyToEventWindows(report.shaoziResult);
      out.push({ system: "shaozi", events });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] shaozi 条文窗映射失败，该体系本轮不参与互证:", e);
    }
  }
  if (report.huangjiResult) {
    try {
      // 皇极扩程（2026-08-28）：yearlyScores 含 81 年值年卦全量 → 直接映射主轴区间年窗
      //（曾只消费单年 sixMonthlyCalendar 致 41 年轴 11 窗挤 1 年）；无 yearlyScores 的旧
      // 报告回退单年值月卦历路径（向后兼容）
      const hr = report.huangjiResult;
      const huangjiEvents = hr.yearlyScores?.length
        ? huangjiYearlyScoresToEventWindows(hr.yearlyScores, birthYear, clampedFrom, clampedTo)
        : huangjiResultToEventWindows({ ...hr, birthYear });
      out.push({ system: "huangji", events: huangjiEvents });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] huangji 条文窗映射失败，该体系本轮不参与互证:", e);
    }
  }
  if (report.dadingResult?.flow?.length) {
    try {
      const flow = report.dadingResult.flow;
      // 全寿程（2026-08-29）：有出生年时从出生年起取全周期（84 段全量），
      // 与主轴 birth..birth+80 对齐；无出生年回退最近 maxDadingYears 年旧行为
      const fromYear = birthYear ?? (new Date().getFullYear() - maxDadingYears);
      out.push({ system: "dading", events: dadingFlowToEventWindows(flow, fromYear) });
    } catch (e) {
      logger.warn("aggregator", "[aggregator] dading 运限窗映射失败，该体系本轮不参与互证:", e);
    }
  }
  // 域-年龄常识门控（B1，2026-08-29）：聚合器出窗后统一过滤（融合前），
  // 使融合互证统计也基于过滤后窗；无出生年时不设限（向后兼容测试/旧报告）
  if (birthYear != null) {
    for (const entry of out) {
      entry.events = entry.events.filter((w) => {
        const minAge = DOMAIN_MIN_AGE[w.eventType];
        if (minAge == null) return true;
        return w.year - birthYear >= minAge; // 周岁口径
      });
    }
  }
  // B172 修复：显式传 options.fromYear/toYear 时，铁板/邵子/大定与 bazi/qizheng/
  // ziwei/皇极同契约遵守年窗（此前三系无视 options 返回全寿程窗，致 e2e「2024
  // 结婚多系命中」被铁板 2007/2018 旧窗满足的假阳性）；默认不传 options 的
  // UI 全寿程路径不受影响（两消费方均无 options）
  if (options.fromYear != null || options.toYear != null) {
    for (const entry of out) {
      entry.events = entry.events.filter((w) => {
        if (w.year == null) return true;
        return w.year >= clampedFrom && w.year <= clampedTo;
      });
    }
  }
  // B216 已婚语境婚恋发动标注（非破坏，对齐 B192 先例）：婚姻状态知情条件下，
  // 「婚恋发动类」MF 窗（红鸾/天喜/通道年/静态质地等 tier≠key 的非应期级证据）
  // 在已婚后为婚姻动态信号而非缔结证据（典据：紫微大限读断「未婚者有喜结良缘
  // 之机，已婚者感情升温」；咸池「已婚防感情纠葛」）。仅标注，不改概率/窗数；
  // 应期年（tier=key）窗保留缔结互证资格（再婚/复合场景）。
  const realityCtx = report.reality;
  if (realityCtx && (realityCtx.maritalStatus === '已婚' || realityCtx.maritalStatus === '再婚') && realityCtx.marriageYear) {
    const mYear = Number(realityCtx.marriageYear);
    for (const entry of out) {
      for (const w of entry.events) {
        if (w.eventType !== 'MARRIAGE_FORMATION' || w.tier === 'key') continue;
        if (w.year == null || w.year <= mYear) continue;
        w.systemDetails = (w.systemDetails ?? []).map((d) => ({
          ...d,
          marriedContextTrigger: true,
          detail: `${d.detail}；⚠ 已婚语境标注：本窗为婚恋发动类证据（tier=${w.tier ?? '未标'}），已婚后应事为婚姻动态（红鸾天喜：已婚者感情升温），不作缔结证据`,
        }));
      }
    }
  }
  return out;
}

/** 扁平化事件窗条目（roundtable 引擎应期注入载荷，§12 P2） */
export interface EngineEventWindowEntry {
  system: string;
  eventType: string;
  year: number;
  month?: number;
  probability: number;
  confidence: number;
  condition: string;
  /** B1114：长驻星月层重复标注透传（B1111 recurringStar——AI 上下文需辨析流年驻宫月度采样 vs 独立月度引动） */
  recurringStar?: boolean;
}

/**
 * 聚合全部体系事件窗并扁平化为单列表（按概率降序、去重、截断 maxWindows 条）
 * 供 roundtable 请求注入专家上下文（AI 批命事件窗口上下文，major-event-audit §9 P2.12）
 */
export function flattenEngineEventWindows(
  report: FullXMSYReport,
  maxWindows = 200,
): EngineEventWindowEntry[] {
  const seen = new Set<string>();
  const flat: EngineEventWindowEntry[] = [];
  for (const { system, events } of collectReportEventWindows(report)) {
    for (const w of events) {
      // 非有限概率/置信不可渲染且破坏排序（sort 比较器返 NaN 顺序未定义），直接跳过
      if (!Number.isFinite(w.probability) || !Number.isFinite(w.confidence)) continue;
      const key = `${system}|${w.eventType}|${w.year}|${w.month ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      flat.push({
        system,
        eventType: w.eventType,
        year: w.year,
        ...(w.month !== undefined ? { month: w.month } : {}),
        probability: Math.round(w.probability * 100) / 100,
        confidence: Math.round(w.confidence * 100) / 100,
        condition: (w.condition ?? '').slice(0, 120),
        ...(w.recurringStar ? { recurringStar: true } : {}),
      });
    }
  }
  flat.sort((a, b) => b.probability - a.probability);
  return flat.slice(0, maxWindows);
}
