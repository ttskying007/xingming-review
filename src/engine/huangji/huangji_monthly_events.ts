/**
 * 皇极经世值月卦事件引擎（P1）
 *
 * 输入值月卦历（YearlyHexagramCalendar），将月度卦解读文本/领域字段打标为
 * 月级 EventWindow[]。
 *
 * 概率口径（诚实化）：卦气分（0-100 归一）× 体用关系（如有）× 事件域权重，
 * 凶向事件在低卦气年放大、吉向事件在高卦气年放大；启发式估计非必然断语。
 */
import type { EventWindow, EventSystemDetail, EventType } from "../types.ts";
import { noteUnregisteredEventType, unregisteredEventTypeSkips } from '../common/event_weight_registry.ts'; // B3973：未登记事件权重跳过登记
import { tagClauseText } from "../common/event_keyword_rules.ts";
import { NEGATIVE_EVENTS, clampEventProbability, buildEventSystemDetail, toDirectionalProbability } from "../common/event_engine_shared.ts";
import type { YearlyHexagramCalendar } from "./huangji_monthly.ts";

const EVENT_BASE_WEIGHT: Partial<Record<EventType, number>> = {
  MARRIAGE_FORMATION: 0.44, MARRIAGE_CONFLICT: 0.38,
  PREGNANCY_SIGNAL: 0.4,
  CAREER_RISE: 0.46, CAREER_BLOCK: 0.4,
  WEALTH_GAIN: 0.48, WEALTH_LOSS: 0.4,
  PROPERTY_EVENT: 0.36, HEALTH_EVENT: 0.36,
  MIGRATION_EVENT: 0.34, EXAM_CERTIFICATION: 0.38,
  REPUTATION_EVENT: 0.3, LEGAL_CONFLICT: 0.3,
};


/**
 * 六值月卦序 → 公历月映射（依节气常规定义）
 * 冬至起每卦约管两月：冬至(~12/21)、立春(~2/4)、清明(~4/5)、芒种(~6/6)、立秋(~8/7)、寒露(~10/8)
 * 对应公历月对：(12,1),(2,3),(4,5),(6,7),(8,9),(10,11)——每卦起点月
 */
const SIX_MONTH_STARTS = [12, 2, 4, 6, 8, 10] as const;

/**
 * 皇极流年事项域 → 事件域族（多层同向支撑用）
 * 流年域无吉凶方向，命中同族任一方向即视为支撑。
 * B163（2026-09-03）：补 学业/宅产/名誉 三域族（原 8 域缺漏，对应 tagClauseText 全集对齐）。
 */
const HUANGJI_DOMAIN_EVENT_FAMILIES: Record<string, EventType[]> = {
  婚姻: ["MARRIAGE_FORMATION", "MARRIAGE_CONFLICT"],
  财运: ["WEALTH_GAIN", "WEALTH_LOSS"],
  事业: ["CAREER_RISE", "CAREER_BLOCK"],
  健康: ["HEALTH_EVENT"],
  子女: ["PREGNANCY_SIGNAL", "PREGNANCY_STABILITY", "PREGNANCY_LOSS", "BIRTH_SIGNAL", "CHILD_RISK", "BIOCHEMICAL_PREGNANCY"],
  六亲: ["SIBLING_EVENT", "PARENT_EVENT"],
  迁移: ["MIGRATION_EVENT"],
  官非: ["LEGAL_CONFLICT"],
  学业: ["EXAM_CERTIFICATION"],
  宅产: ["PROPERTY_EVENT"],
  名誉: ["REPUTATION_EVENT"],
};

/**
 * 由 yearlyScores 构建流年层支撑索引：year → 支撑的事件域族集合（多层同向口径，2026-08-28）
 * B163（2026-09-03）语义升级：年层有记录但域无族映射（如「综合」）→ 记空支撑集
 * （下游据此剪除该年全部月窗——年层无方向证据，月窗放行即假阳性）；
 * 年层无记录（年份缺失/域 null）→ 无索引项 → 下游不剪枝（数据缺失保护，向后兼容）。
 */
export function buildHuangjiYearlySupport(
  yearlyScores: Array<{ year: number; domain?: string }> | undefined,
): Map<number, Set<EventType>> {
  const support = new Map<number, Set<EventType>>();
  for (const y of yearlyScores ?? []) {
    if (y.domain == null) continue;
    const fam = HUANGJI_DOMAIN_EVENT_FAMILIES[y.domain];
    let set = support.get(y.year);
    if (!set) { set = new Set(); support.set(y.year, set); }
    for (const et of fam ?? []) set.add(et);
  }
  return support;
}

/**
 * 单年值月卦历 → 月级 EventWindow[]
 * @param yearlySupport 可选流年层支撑索引（多层同向口径，2026-08-28）：提供时同年同域无流年支撑的月窗不产出
 *   （流月不独立判事件，只作流年应期定位）；不传则维持原全量出窗（向后兼容）
 */
export function huangjiCalendarToEventWindows(
  calendar: YearlyHexagramCalendar,
  birthYear?: number,
  yearlySupport?: Map<number, Set<EventType>>,
): EventWindow[] {
  const windows: EventWindow[] = [];
  for (const m of calendar.months ?? []) {
    // 合并打标文本：解读 + 四域描述
    const textPool = [
      m.interpretation ?? "",
      m.domains?.career ?? "",
      m.domains?.wealth ?? "",
      m.domains?.marriage ?? "",
      m.domains?.health ?? "",
    ];
    windows.push(...buildMonthWindows(calendar.year, m.month, m.hexagram, m.changingYao, m.score, m.tiyongScore, textPool.filter(t => t), birthYear, yearlySupport?.get(calendar.year)));
  }
return windows;
}

/**
 * 多年批量：calculateMultiYearMonthly 输出 → EventWindow[]
 */
export function huangjiMultiYearToEventWindows(
  calendars: YearlyHexagramCalendar[],
  birthYear?: number,
  yearlySupport?: Map<number, Set<EventType>>,
): EventWindow[] {
  return calendars.flatMap(c => huangjiCalendarToEventWindows(c, birthYear, yearlySupport));
}

/**
 * 值年卦流年域 → 年级 EventWindow[]（皇极扩程，2026-08-28）
 *
 * 口径（developer_note 标定）：报告 yearlyScores 已含 81 年值年卦全量（卦名/卦气/变爻/
 * 爻辞/事项域/四层加权分），直接映射年窗——皇极的时间框架是元会运世+流年批算，流年层
 * 即其批算主体，年窗不写 month（流月/流日永不独立判事件，只做应期定位）。
 * 方向语义：事项域无吉凶方向，用四层加权分（finalScore）判——≥55 取域族正向事件，
 * ≤40 取域族负向事件（域族内负向以 NEGATIVE_EVENTS 判定），中段取正向（卦气因子自然压低）；
 * 阈值 55/40 为 developer_note 经验阈值（非实测标定，待真实命例集标定后回填）。
 * 无域族映射时回退爻辞关键词打标，仍无则跳年（诚实化：无据不出窗）。
 * 概率复用值月卦公式（卦气因子 × 事件基权，无体用项）。
 */
export function huangjiYearlyScoresToEventWindows(
  yearlyScores: Array<{
    year: number; gua: string; energy: number; bianYao?: number;
    phrase?: string; finalScore: number; domain: string; formula?: string;
  }>,
  birthYear?: number,
  fromYear?: number,
  toYear?: number,
): EventWindow[] {
  const out: EventWindow[] = [];
  for (const y of yearlyScores) {
    if (fromYear != null && y.year < fromYear) continue;
    if (toYear != null && y.year > toYear) continue;
    let candidates: EventType[] = [];
    const family = HUANGJI_DOMAIN_EVENT_FAMILIES[y.domain];
    if (family?.length) {
      const negative = family.filter(et => NEGATIVE_EVENTS.has(et));
      if (y.finalScore >= 55) candidates = [family[0]];
      else if (y.finalScore <= 40 && negative.length) candidates = [negative[0]];
      else candidates = [family[0]];
    } else if (y.phrase) {
      candidates = [...tagClauseText(y.phrase)];
    }
    if (candidates.length === 0) continue;
    const qiFactor = 0.5 + (Math.max(0, Math.min(100, y.finalScore)) / 100) * 0.5;
    for (const et of candidates) {
      // B3973：**未登记的事件类型不再给默认概率**（旧写法 `?? 0.26` 会让漏登记的类型照样产出事件窗，
      // 而 0.26 是“中等偏高”的概率，读者看不出这条没有依据）。跳过并登记。
      const base = EVENT_BASE_WEIGHT[et];
      if (base === undefined) {
        if (!unregisteredEventTypeSkips('huangji').includes(et)) noteUnregisteredEventType('huangji', et);
        continue;
      }
      const factor = NEGATIVE_EVENTS.has(et) ? (2 - qiFactor) : qiFactor;
      // B533：融合出口方向语义映射（见 event_engine_shared.toDirectionalProbability）
      const probability = toDirectionalProbability(et, clampEventProbability(base * factor));
      const evidence: string[] = [
        `值年卦「${y.gua}」${y.bianYao != null ? `变爻 ${y.bianYao} · ` : ""}卦气 ${y.energy}（${y.domain}域）`,
        ...(y.formula ? [y.formula] : []),
        ...(y.phrase ? [y.phrase] : []),
      ];
      const detail = buildEventSystemDetail({
        system: "huangji",
        probability,
        confidence: 0.55,
        basis: evidence,
        detail: `皇极值年卦流年（${y.year} 年，${y.domain}域）`,
      });
      out.push({
        eventType: et,
        year: y.year,
        age: birthYear != null ? Math.max(0, y.year - birthYear) : 0,
        probability,
        confidence: detail.confidence,
        condition: `${y.year} 年值年卦「${y.gua}」（四层加权 ${y.finalScore}，${y.domain}域）${family ? "域族映射" : "爻辞关键词"}至该事件域`,
        evidence,
        sourceSystems: ["huangji"],
        systemDetails: [detail],
        // 模板文本在人工条文映射补齐前一律引动档（不升关键）
        tier: "manifestation",
        sourceQuality: "derived",
      });
    }
  }
  return out;
}

/**
 * HuangjiResult 直通入口：正统 6 值月卦（每卦管两月）优先，12 月历回退。
 * 注意：monthlyCalendar 仅含 targetYear 单年。
 */
export function huangjiResultToEventWindows(result: {
  sixMonthlyCalendar?: { year: number; months: { hexagram: string; changingYao: number; score: number; interpretation: string; startSolarTerm: string; endSolarTerm: string }[] };
  monthlyCalendar?: YearlyHexagramCalendar;
  birthYear?: number;
  /** 流年层（值年卦域标签）：提供时启用多层同向过滤（同年同域无流年支撑的月窗不产出） */
  yearlyScores?: Array<{ year: number; domain?: string }>;
}): EventWindow[] {
  const support = buildHuangjiYearlySupport(result.yearlyScores);
  const six = result.sixMonthlyCalendar;
  if (six?.months?.length) {
    const windows: EventWindow[] = [];
    for (let i = 0; i < six.months.length && i < 6; i++) {
      const m = six.months[i];
      const startMonth = SIX_MONTH_STARTS[i];
      const pairText = `${m.startSolarTerm}–${m.endSolarTerm}`;
      // 每卦管两月：start 与 start+1；startMonth=12 时次序月为次年 1 月，年份记 six.year+1（跨年归属修正）
      const months = [startMonth, startMonth === 12 ? 1 : startMonth + 1].filter(mo => mo >= 1 && mo <= 12);
      const textPool = [m.interpretation ?? "", `节令 ${pairText}`];
      for (const mo of months) {
        const wy = startMonth === 12 && mo === 1 ? six.year + 1 : six.year;
        windows.push(...buildMonthWindows(wy, mo, m.hexagram, m.changingYao, m.score, undefined, textPool, (result as { birthYear?: number }).birthYear, support?.get(wy)));
      }
    }
    return windows;
  }
  return result.monthlyCalendar ? huangjiCalendarToEventWindows(result.monthlyCalendar, result.birthYear, support) : [];
}

// 内部共用：单月窗口构造（供 result 直通入口复用）
function buildMonthWindows(
  year: number,
  month: number,
  hexagram: string,
  changingYao: number | undefined,
  score100: number,
  tiyongScore: number | undefined,
  textPool: string[],
  birthYear?: number,
  yearSupport?: Set<EventType>,
): EventWindow[] {
  const tags = new Set<EventType>();
  for (const t of textPool) {
    if (!t) continue;
    for (const et of tagClauseText(t)) tags.add(et);
  }
  if (tags.size === 0) return [];
  // 多层同向口径（2026-08-28，B163 收口 2026-09-03）：有流年层支撑索引即剪——
  // 年层有记录：同域族外月窗不产出（空支撑集=年层无方向证据 → 全剪）；
  // 年层无记录（该年无值年卦域数据）→ 不剪枝，避免部分年份数据缺失导致整年静默
  const filtered = yearSupport
    ? new Set([...tags].filter(et => yearSupport.has(et)))
    : tags;
  if (yearSupport && filtered.size === 0) return [];
  const qiFactor = 0.5 + (Math.max(0, Math.min(100, score100)) / 100) * 0.5;
  const tyFactor = tiyongScore != null
    ? 0.85 + (Math.max(0, Math.min(100, tiyongScore)) / 100) * 0.3
    : 1;
  const out: EventWindow[] = [];
  for (const et of filtered) {
    // B3973：**未登记的事件类型不再给默认概率**（旧写法 `?? 0.26` 会让漏登记的类型照样产出事件窗，
      // 而 0.26 是“中等偏高”的概率，读者看不出这条没有依据）。跳过并登记。
      const base = EVENT_BASE_WEIGHT[et];
      if (base === undefined) {
        if (!unregisteredEventTypeSkips('huangji').includes(et)) noteUnregisteredEventType('huangji', et);
        continue;
      }
    const negative = NEGATIVE_EVENTS.has(et);
    const factor = negative ? (2 - qiFactor) : qiFactor;
    // B533：融合出口方向语义映射（见 event_engine_shared.toDirectionalProbability）
    const probability = toDirectionalProbability(et, clampEventProbability(base * tyFactor * factor));
    const evidence: string[] = [
      `值月卦「${hexagram}」${changingYao != null ? `变爻 ${changingYao} · ` : ""}卦气 ${score100}`,
      ...textPool.filter(t => t),
    ];
    const detail = buildEventSystemDetail({
      system: "huangji",
      probability,
      confidence: 0.55,
      basis: evidence,
      detail: `皇极值月卦应期（${year} 年 ${month} 月）`,
    });
    out.push({
      eventType: et,
      year,
      month,
      age: birthYear != null ? Math.max(0, year - birthYear) : 0,
      probability,
      confidence: detail.confidence,
      condition: `${year} 年 ${month} 月值月卦「${hexagram}」（卦气 ${score100}${tiyongScore != null ? `，体用 ${tiyongScore}` : ""}）关键词映射至该事件域`,
      evidence,
      sourceSystems: ["huangji"],
      systemDetails: [detail],
      // 模板文本在人工条文映射补齐前一律引动档（不升关键）
      tier: "manifestation",
      sourceQuality: "derived",
    });
  }
  return out;
}
