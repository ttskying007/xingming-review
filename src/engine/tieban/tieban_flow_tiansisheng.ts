/**
 * 铁板神数流年通道：天四声·字母·条文（B214 实装）
 *
 * 权威来源：三神数推演交付包 tieban.js（依据《陈抟神数秘旨》第一章算法 + 附表 14-11~14-14，
 * 验证锚点：实例一 80 年逐年表〔先天11/后天4/甲子男/初刻〕16 项吻合）。
 * 公式链：先天命数(月+3-时) → 五音命数 → 日命数/时运数 → 考刻 → 本命数
 *   → 后天命数=(先天+本命)%8 → 天四声(运限表 12 年轮) → 流年标记(14-12) → 流年字母(14-13)
 *   → 条文秘数 lnTiaoWen[岁][字母]=A+B → 条文（五级查询：书内 > 补录 > 库）。
 *
 * 背景（B214 审计）：tieban_engine.getTiebanYearly 现行「太玄总数×7+流年×13…」目标 ID
 * 为臆造哈希（流年干支太玄数仅 10 相位 → 全寿程 10 条文循环、近乎人无关），违反红线 4；
 * 本模块以交付包权威路线为主源，接线于 runner → aggregator（B208 模式：新通道优先，旧通道回退）。
 */
import type { EventWindow, EventSystemDetail, EventType } from "../types.ts";
import { noteUnregisteredEventType, unregisteredEventTypeSkips } from '../common/event_weight_registry.ts'; // B3973：未登记事件权重跳过登记
import { lookupClauseEvents } from "../cross_system/clause_event_lookup.ts";
import { tagClauseText } from "../common/event_keyword_rules.ts";
import { toDirectionalProbability } from "../common/event_engine_shared.ts";
import { NAYIN_MAP } from "../bazi/ganzhi.ts";
import {
  xianTianMing, wuYinMing, riMing, shiYun, kaoKe, tiebanBenMingShu,
  flowYearsTB,
  type FlowYearsResult,
  type TiebanTableData,
} from "../dading/dading_tieban.ts";
import { DADING_TIEBAN_DEFAULT_TB } from "../dading/dading_tieban_data.ts";

const CN_MONTHS = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"];

/** 农历月号（1-12）→ 中文月名（闰月带「闰」前缀，xianTianMing 内部按下月计） */
function lunarMonthName(month: number, isLeap?: boolean): string {
  const name = CN_MONTHS[Math.min(12, Math.max(1, month)) - 1];
  return isLeap ? `闰${name}` : name;
}

/** 流年条文秘数基础权重（与 tieban_yearly_events 同口径） */
const EVENT_BASE_WEIGHT: Partial<Record<EventType, number>> = {
  MARRIAGE_FORMATION: 0.5, MARRIAGE_CONFLICT: 0.42,
  PREGNANCY_SIGNAL: 0.45, BIRTH_SIGNAL: 0.42,
  CAREER_RISE: 0.46, CAREER_BLOCK: 0.4,
  WEALTH_GAIN: 0.48, WEALTH_LOSS: 0.4,
  PROPERTY_EVENT: 0.38, PARENT_EVENT: 0.35,
  SIBLING_EVENT: 0.32, HEALTH_EVENT: 0.36,
  MIGRATION_EVENT: 0.34, LEGAL_CONFLICT: 0.3,
  EXAM_CERTIFICATION: 0.38, REPUTATION_EVENT: 0.3,
};

export interface TiebanFlowInput {
  yearGan: string; yearZhi: string;
  dayGan: string; dayZhi: string;
  hourGan: string; hourZhi: string;
  /** 农历月号 1-12 */
  lunarMonth: number;
  /** 是否闰月（闰月按下月计入月命数，交付包口径） */
  isLeapMonth?: boolean;
  /** 农历日（1-30） */
  lunarDay: number;
  gender: "male" | "female";
}

/**
 * 计算天四声·字母·条文流年序列（交付包权威路线）
 * @returns FlowYearsResult；输入不全（缺月日/时支等）返回 null
 */
export function computeTiebanFlowYears(
  input: TiebanFlowInput,
  TB: TiebanTableData = DADING_TIEBAN_DEFAULT_TB,
): FlowYearsResult | null {
  if (!input.lunarMonth || !input.lunarDay || !input.hourZhi || !input.gender) return null;
  const monthName = lunarMonthName(input.lunarMonth, input.isLeapMonth);
  // 日柱纳音五行末字（如「城头土」→「土」）；求测时辰干支默认=出生时柱（交付包 opts.ceHour 默认）
  const dayNayinWx = (NAYIN_MAP[input.dayGan + input.dayZhi] || "").slice(-1);
  const hourNayinWx = (NAYIN_MAP[input.hourGan + input.hourZhi] || "").slice(-1);
  if (!dayNayinWx || !hourNayinWx) return null;

  const xtm = xianTianMing(monthName, input.hourZhi, TB);
  const wy = wuYinMing(xtm.num, input.yearGan, TB);
  const rm = riMing(dayNayinWx, input.hourGan, TB);
  const sy = shiYun(hourNayinWx, TB);
  const sex = input.gender === "male" ? "男" : "女";
  const kk = kaoKe(sex, input.yearGan, rm, sy);
  const bs = tiebanBenMingShu(wy.num, rm, sy, input.lunarDay);
  // lnTiaoWen 覆盖 1-94 虚岁（tieban_data2 TB2.lnTiaoWen 94 岁，交付包注释「更全」）
  return flowYearsTB(input.yearGan + input.yearZhi, sex, xtm.num, bs, kk.ke, 94, TB);
}

/**
 * 天四声流年条文 → 年级 EventWindow[]
 *
 * 仅打标命中（映射优先、关键词回退）的行产窗；秘数为路由直查命中
 * （无近邻/距差概念），confidence 取 authored 口径 0.72（与邵子神煞流年同档）。
 */
export function tiebanTiansishengToEventWindows(
  fy: FlowYearsResult,
  birthYear?: number,
): EventWindow[] {
  if (fy.error || !fy.years?.length) return [];
  const windows: EventWindow[] = [];
  for (const row of fy.years) {
    if (row.num == null) continue;
    const tags = lookupClauseEvents("tieban", row.num);
    const finalTags = tags.length > 0 ? tags
      : row.tiaowen ? tagClauseText(row.tiaowen) : [];
    if (finalTags.length === 0) continue;
    const year = birthYear != null ? birthYear + row.age - 1 : row.age;
    for (const et of finalTags) {
      // B3973：**未登记的事件类型不再给默认概率**（旧写法 `?? 0.28` 会让漏登记的类型照样产出事件窗，
      // 而 0.28 是“中等偏高”的概率，读者看不出这条没有依据）。跳过并登记。
      const base = EVENT_BASE_WEIGHT[et];
      if (base === undefined) {
        if (!unregisteredEventTypeSkips('tieban').includes(et)) noteUnregisteredEventType('tieban', et);
        continue;
      }
      // B533 融合出口方向语义映射；秘数直查 → base×0.85（authored 上限，同邵子神煞流年口径）
      const probability = toDirectionalProbability(et, Math.min(1, base * 0.85));
      const evidence: string[] = [
        `铁板流年条文（天四声·字母·条文） #${row.num}：「${row.tiaowen ?? ""}」（${row.gz}，天四声=${row.sheng}，标记=${row.biaoji ?? "无"}，字母=${row.zimu ?? "?"}，秘数=${row.num}，来源=${row.twSrc ?? "?"}）`,
        `B214 通道：后天命数=${fy.houTianMing}；条文=lnTiaoWen[${row.age}岁][${row.zimu ?? "?"}]A+B 和值`,
      ];
      const detail: EventSystemDetail = {
        system: "tieban",
        probability,
        confidence: 0.72,
        basis: evidence,
        ruleIds: [String(row.num)],
        detail: `铁板天四声流年应期（虚岁 ${row.age}，${year}）`,
      };
      windows.push({
        eventType: et,
        year,
        probability,
        confidence: detail.confidence,
        age: row.age,
        condition: `${row.age} 岁逢铁板天四声流年条文命中（字母 ${row.zimu ?? "?"}，秘数 ${row.num}）`,
        evidence,
        sourceSystems: ["tieban"],
        systemDetails: [detail],
        tier: "manifestation",
        sourceQuality: row.tiaowen ? "authored" : "derived",
      });
    }
  }
  return windows;
}
