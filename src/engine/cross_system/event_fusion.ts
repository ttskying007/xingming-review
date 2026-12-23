/**
 * 跨体系事件融合引擎（P0 骨架）
 *
 * 目标：将 八字/紫微/七政/铁板/邵子/皇极/大定 各体系产出的
 * EventWindow 合并为「事件级多系印证」综合判断。
 *
 * 融合规则（计划 §8.1）：
 * - 同事件多体系命中（≥2）→ 概率上调（加权）并标注「多系印证」
 * - 单体系命中 → 原概率 + 标注「单系提示」
 * - 冲突（同事件多体系概率方向相反）→ 取均值 + 标注「体系相抵」
 */
import type {
  EventWindow, FusedEventWindow, EventFilter, EventType,
} from '../types.ts';
import { lunarToSolarAccurate, getLeapMonth, getLeapMonthDays } from '../utils/lunar_calendar.ts';
import { findSolarLongitudeEpochUtc } from '../astro_ephemeris.ts';

/** 体系权重（置信度加权，可调） */
/** B5349：事件互证文案里的体系 id / 事件码 → 中文（与 B5333 同口径） */
export const SYSTEM_LABELS: Record<string, string> = {
  bazi: '八字', ziwei: '紫微', qizheng: '七政', tieban: '铁板', shaozi: '邵子', huangji: '皇极', dading: '大定',
};
const SYS_CN = SYSTEM_LABELS;
const EVENT_CN: Record<string, string> = {
  MARRIAGE_FORMATION: '婚恋缔结', MARRIAGE_CONFLICT: '婚姻冲突',
  PREGNANCY_SIGNAL: '成孕信号', PREGNANCY_STABILITY: '胎孕稳定', PREGNANCY_LOSS: '胎停流产',
  BIOCHEMICAL_PREGNANCY: '生化妊娠', BIRTH_SIGNAL: '子女出生', CHILD_RISK: '子女风险',
  CAREER_RISE: '事业上升', CAREER_BLOCK: '事业阻滞', WEALTH_GAIN: '进财', WEALTH_LOSS: '破财',
  PROPERTY_EVENT: '田宅置业', HEALTH_EVENT: '健康事件', MIGRATION_EVENT: '迁移',
  LEGAL_CONFLICT: '官非', EXAM_CERTIFICATION: '考证', REPUTATION_EVENT: '荣誉',
};
const sysCn = (s: string) => SYS_CN[s] ?? s;
const evCn = (t: string) => EVENT_CN[t] ?? '相关事件';

const SYSTEM_WEIGHTS: Record<EventWindow['sourceSystems'][number], number> = {
  bazi: 1.0,
  ziwei: 1.0,
  qizheng: 0.8,
  tieban: 0.7,
  shaozi: 0.7,
  huangji: 0.7,
  dading: 0.6,
};

/** 三主系（八字/紫微/七政）：独立本盘推演体系，互证优先级高于神数 derived 窗的验证（2026-08-28 三系主批算轴） */
const PRIMARY_SYSTEMS: ReadonlySet<string> = new Set(['bazi', 'ziwei', 'qizheng']);

/** 时间窗口对齐容差（月） */
const MONTH_TOLERANCE = 2;

/**
 * 三主系月序→真实公历时段区间。
 *
 * 三主系月序语义各异：
 *   八字 EventWindow.month = 节气月序（1=寅月立春起，月以十二节换）；
 *   紫微 month = 农历月序（1=正月初一，农历年轴）；
 *   七政 month = 公历月。
 * 旧融合层直接比月序数字（|a.month-b.month|≤2）：寅月(1) 与公历一月被同桶互证
 * （真实时段无重叠、系统性假印证）；而八字丑月(12,≈公历次年1月) 与七政次年 1 月窗
 * 因年槽严格相等永不互证（结构性漏印证）。
 *
 * 区间语义：
 *   八字：节气月序 m → [该节时刻, 下一节时刻)（findSolarLongitudeEpochUtc 精确求历，
 *   分析太阳公式 6 轮收敛 <1e-5°，成本可忽略且按 (system,year,month) 记忆化）；
 *   丑月(12)=[小寒(Y+1), 立春(Y+1)) 跨年槽自动正确；
 *   紫微：[农历 m 月初一, 下月初一)（lunarToSolarAccurate 查表，腊月跨年自动正确。
 *   B309 闰月年：流月无第 13 盘（斗君诀只言正月..十二月），闰月段按本命同源默认
 *   中州派 split 策略归属相邻月序（上半归本月、下半归下月；developer_note——
 *   古籍无流月闰月明文）：月序 m==leap 止于闰m初一+上半天数、m==leap+1 起于该切点，
 *   保证十二个月序区间并集覆盖全农历年无缺口；next 策略用户近似误差 ≤ 半月）；
 *   七政：[Y-m-01, 下月一日) 公历直读。
 * 其他体系/无月序/查表失败返回 null（回退年槽严格相等+数字容差旧路径）。
 */
interface MonthInterval { startMs: number; endMs: number }

const monthIntervalCache = new Map<string, MonthInterval | null>();

/** 节气月序→节气黄经与近似日期（十二节：立春 315° 起寅月；小寒在次年 1 月） */
const JIEQI_TARGETS: Array<{ deg: number; approxMonth: number; day: number }> = [
  { deg: 315, approxMonth: 1, day: 4 },   // 立春（寅月起）
  { deg: 345, approxMonth: 2, day: 6 },   // 惊蛰（卯月起）
  { deg: 15, approxMonth: 3, day: 5 },    // 清明（辰月起）
  { deg: 45, approxMonth: 4, day: 6 },    // 立夏（巳月起）
  { deg: 75, approxMonth: 5, day: 6 },    // 芒种（午月起）
  { deg: 105, approxMonth: 6, day: 7 },   // 小暑（未月起）
  { deg: 135, approxMonth: 7, day: 8 },   // 立秋（申月起）
  { deg: 165, approxMonth: 8, day: 8 },   // 白露（酉月起）
  { deg: 195, approxMonth: 9, day: 8 },   // 寒露（戌月起）
  { deg: 225, approxMonth: 10, day: 7 },  // 立冬（亥月起）
  { deg: 255, approxMonth: 11, day: 7 },  // 大雪（子月起）
  { deg: 285, approxMonth: 0, day: 6 },   // 小寒（丑月起，次年 1 月）
];

function jieEpochMs(year: number, jieIdx: number): number {
  const t = JIEQI_TARGETS[jieIdx];
  const approx = new Date(Date.UTC(t.approxMonth === 0 ? year + 1 : year, t.approxMonth, t.day, 12));
  return findSolarLongitudeEpochUtc(t.deg, approx).getTime();
}

export function monthIntervalOf(w: EventWindow): MonthInterval | null {
  if (w.month == null) return null;
  const sys = w.sourceSystems[0];
  // B963：缓存键须含**闰月策略**（原键仅 sys|year|month → 同月不同策略会命中彼此的结果）
  const key = `${sys}|${w.year}|${w.month}|${w.leapStrategy ?? 'split'}`;
  if (monthIntervalCache.has(key)) return monthIntervalCache.get(key)!;
  let iv: MonthInterval | null = null;
  if (sys === 'qizheng') {
    iv = { startMs: Date.UTC(w.year, w.month - 1, 1), endMs: Date.UTC(w.year, w.month, 1) };
  } else if (sys === 'bazi') {
    // 节气月序 m（1=寅）：起=JIEQI_TARGETS[m-1]，止=下一节（丑月止于次年立春 idx 0）
    const jieIdx = w.month - 1; // 寅=0 … 子=10、丑=11
    const endJieIdx = (jieIdx + 1) % 12;
    const endYear = jieIdx === 11 ? w.year + 1 : w.year;
    iv = { startMs: jieEpochMs(w.year, jieIdx), endMs: jieEpochMs(endYear, endJieIdx) };
  } else if (sys === 'ziwei') {
    let start = lunarToSolarAccurate(w.year, w.month, 1);
    let next = w.month < 12
      ? lunarToSolarAccurate(w.year, w.month + 1, 1)
      : lunarToSolarAccurate(w.year + 1, 1, 1);
    // B309 闰月切分；B963 起**按窗携带的策略**切分（原硬编码 split，`next`/`solar_term`
    // 用户闰月段错位）：
    //   · split（中州派）/ solar_term（飞星派）：15 日界——切点 = 闰月初一 + ceil(闰月天数/2)
    //   · next（三合派/通行本：整月归下月）：闰月整段并入**下月**槽——本月窗止于闰月初一，
    //     下月窗起于闰月初一
    // 缺省仍为 'split'（存量行为不变）。
    const leapStrategy = w.leapStrategy ?? 'split';
    const leap = getLeapMonth(w.year);
    if (leap > 0 && start && next) {
      const leapStart = lunarToSolarAccurate(w.year, leap, 1, true);
      if (leapStart) {
        const cutMs = leapStrategy === 'next'
          ? leapStart.getTime()
          : leapStart.getTime() + Math.ceil(getLeapMonthDays(w.year) / 2) * 86400000;
        if (w.month === leap) next = new Date(cutMs);
        else if (w.month === leap + 1) start = new Date(cutMs);
      }
    }
    if (start && next) iv = { startMs: start.getTime(), endMs: next.getTime() };
  }
  monthIntervalCache.set(key, iv);
  return iv;
}

/** 三主系月序人读标签 */
export function describeWindowMonth(w: EventWindow): string | null {
  if (w.month == null) return null;
  const sys = w.sourceSystems[0];
  if (sys === 'qizheng') return `${w.month}月（公历）`;
  if (sys === 'bazi') {
    const branches = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];
    return `${branches[w.month - 1]}月（节气）`;
  }
  if (sys === 'ziwei') {
    // B309：闰月年月序真实时段含闰月段（split 切分），标签诚实化
    const leap = getLeapMonth(w.year);
    if (leap > 0 && w.month === leap) return `农历${w.month}月（含闰${w.month}月上半）`;
    if (leap > 0 && w.month === leap + 1) return `农历${w.month}月（含闰${leap}月下半）`;
    return `农历${w.month}月`;
  }
  return `${w.month}月`;
}

/** 真实区间多数重叠判定：重叠 ≥ 短区间的 50% ——
 *  两系指向同一时段才互证；边缘接触（寅月末与 3 月首 4 日）不足以构成印证 */
const INTERVAL_OVERLAP_RATIO = 0.5;

/** 是否同一事件（类型相同 + 时间可容忍）
 *  B196：年份改严格相等——原 ±1 容差在贪婪链式聚簇下把相邻年窗连成巨簇
 *  （大运带规则逐年连窗尤甚），簇年取输入序首个致应期年语义漂移
 *  （实测：2024 真值窗 bazi 0.58 被 2023 噪声窗吞并、概率被跨系冲突收敛）；
 *  年层窗的应期语义是年，跨年确认价值小于年精度损失。
 *  B308：三主系窗改真实区间多数重叠（monthIntervalOf），修正旧月序数字容差把
 *  「寅月↔公历一月」假印证、「八字丑月↔七政次年1月」漏印证；年槽约束由区间编码的
 *  真实时间承载（丑月区间跨年与七政次年 1 月自然重叠合并）；区间不可用时
 *  （其他体系/无月序）保持 B196 年槽严格相等旧路径。 */
function isSameEvent(a: EventWindow, b: EventWindow): boolean {
  if (a.eventType !== b.eventType) return false;
  const ia = monthIntervalOf(a);
  const ib = monthIntervalOf(b);
  if (ia && ib) {
    const overlap = Math.min(ia.endMs, ib.endMs) - Math.max(ia.startMs, ib.startMs);
    if (overlap <= 0) return false;
    const shorter = Math.min(ia.endMs - ia.startMs, ib.endMs - ib.startMs);
    return overlap >= shorter * INTERVAL_OVERLAP_RATIO;
  }
  if (a.year !== b.year) return false;
  if (a.month != null && b.month != null && Math.abs(a.month - b.month) > MONTH_TOLERANCE) return false;
  return true;
}

/** 按事件类型+年份聚类 */
function clusterEvents(events: EventWindow[]): EventWindow[][] {
  const clusters: EventWindow[][] = [];
  const used = new Set<number>();
  for (let i = 0; i < events.length; i++) {
    if (used.has(i)) continue;
    const cluster = [events[i]];
    used.add(i);
    for (let j = i + 1; j < events.length; j++) {
      if (used.has(j)) continue;
      if (isSameEvent(events[i], events[j])) {
        cluster.push(events[j]);
        used.add(j);
      }
    }
    clusters.push(cluster);
  }
  return clusters;
}

/** 单事件融合计算 */
function fuseCluster(cluster: EventWindow[]): FusedEventWindow | null {
  if (cluster.length === 0) return null;
  // B196 主窗确定性选择：概率最高优先（同分保持输入序），防年语义随输入序漂移
  let primary = cluster[0];
  for (const e of cluster) if (e.probability > primary.probability) primary = e;

  // 加权概率（按体系权重 + 置信度）
  let weightSum = 0;
  let probSum = 0;
  let confSum = 0;
  for (const ev of cluster) {
    const w = SYSTEM_WEIGHTS[ev.sourceSystems[0] ?? 'bazi'] ?? 0.7;
    const effProb = ev.probability;
    weightSum += w;
    probSum += effProb * w;
    confSum += ev.confidence * w;
  }
  const weightedProb = probSum / (weightSum || 1);

  // 方向一致性判断（0.5 为中性，多体系同向则加权，异向则相抵）
  // 边界处理：恰为 0.5（中性）时 Math.sign(0)=0，会与任意方向误判为同向/异向
  // 故将中性视为「无方向」，冲突判定只比较实际非中性成员的方向符号
  const directions = cluster.map(e => e.probability - 0.5);
  const signed = directions.filter(d => d !== 0);
  const baseSign = signed.length > 0 ? Math.sign(signed[0]) : 0;
  const sameDirCount = signed.filter(d => Math.sign(d) === baseSign).length;
  const isConflict = signed.length > 0 && sameDirCount < signed.length;

  let fusedProbability = Math.max(0, Math.min(1, weightedProb));
  let crossValidation: FusedEventWindow['crossValidation'] = 'single';
  let validationNote: string | undefined;

  // 显现档位：默认用源窗 tier（旧数据无 tier 则不定）；多系同向确认可升格关键（经验建模，developer_note 性质）
  const sourceTiers = cluster.map(e => e.tier).filter((t): t is NonNullable<EventWindow['tier']> => !!t);
  let tier: NonNullable<EventWindow['tier']> | undefined = sourceTiers[0];

  if (cluster.length >= 2) {
    if (isConflict) {
      // 体系相抵：向中性收敛
      fusedProbability = 0.5 + (fusedProbability - 0.5) * 0.5;
      crossValidation = 'conflict';
      validationNote = `体系相抵：${cluster.map(e => e.sourceSystems.map(sysCn).join('/')).join(' vs ')} 方向不一致，建议人工复核`;
    } else {
      // 多系印证：概率适度上调；仅当簇内最小概率已达融合出口线（≥0.45）且为真正多系（≥2 个不同体系，防同系重复窗自我确认）才生效
      const distinctSystems = new Set(cluster.flatMap(e => e.sourceSystems)).size;
      // B216 已婚语境调制：簇内全部为婚恋发动类 MF 窗（marriedContextTrigger）时，
      // 不作缔结互证升格（不升 primary/不抬升概率）——已婚后红鸾/通道/质地类
      // 发动信号应事为婚姻动态（语料：ziwei_dayun_report「已婚者感情升温」）
      const allMarriedCtxTrigger = cluster.every(e => e.systemDetails?.some(d => d.marriedContextTrigger));
      const minProb = Math.min(...cluster.map(e => e.probability));
      const boostEligible = minProb >= 0.45 && distinctSystems >= 2 && !allMarriedCtxTrigger;
      if (boostEligible) {
        fusedProbability = Math.min(0.9, fusedProbability + 0.04 * (cluster.length - 1));
      }
      if (distinctSystems >= 2 && !allMarriedCtxTrigger) {
        // 主系互证：三主系（八字/紫微/七政）中 ≥2 独立本盘推演同年同域，印证优先级最高
        const primaryHit = new Set(cluster.flatMap(e => e.sourceSystems).filter(s => PRIMARY_SYSTEMS.has(s)));
        if (primaryHit.size >= 2) {
          crossValidation = 'primary';
          validationNote = boostEligible
            ? `主系互证：${cluster.map(e => `${e.sourceSystems.map(sysCn).join('/')}(${(e.probability * 100).toFixed(0)}%)`).join(' + ')}（独立本盘推演同向，优先级最高）`
            : `主系互证（概率低于融合出口线，不作抬升）：${[...primaryHit].join(' + ')}`;
        } else {
          crossValidation = 'multiple';
          validationNote = boostEligible
            ? `多系印证：${cluster.map(e => `${e.sourceSystems.map(sysCn).join('/')}(${(e.probability * 100).toFixed(0)}%)`).join(' + ')}`
            : `多系提示：${cluster.map(e => e.sourceSystems.map(sysCn).join('/')).join(' + ')} 概率均低于融合出口线，不作抬升`;
        }
      } else if (distinctSystems >= 2 && allMarriedCtxTrigger) {
        crossValidation = 'multiple';
        validationNote = `多系提示（已婚语境调制）：婚恋发动类窗不作缔结互证升格（已婚后应事为婚姻动态，非缔结）`;
      } else {
        validationNote = `同系重复命中（${cluster.map(e => e.sourceSystems.map(sysCn).join('/')).join(' + ')}），无跨体系确认，不抬升不升档`;
      }
      // 升格关键：各系 ≥0.45 且年份完全相同（不用 ±1 容差）且至少两系，且簇内至少一系为真实条文级证据（模板/关键词打标不升关键）
      const hasAuthoredEvidence = cluster.some(e => e.sourceQuality === 'authored' || e.tier === 'key');
      const sameExactYear = cluster.every(e => e.year === cluster[0].year);
      if (boostEligible && sameExactYear && cluster.length >= 2 && hasAuthoredEvidence) {
        tier = 'key';
      }
    }
  } else {
    validationNote = `单系提示：仅 ${primary.sourceSystems.map(sysCn).join('/')} 命中，建议参考其他体系`;
  }

  // B194 本底标注透出（非破坏透明化）：年层标注（B187 annualRecurrenceBackground /
  // B192 dayunBandBackground / B175 紫微纯流月通道）标记的窗不携带年区分信号，
  // 跨系互证时若不透出会误导为强证据。
  // ⚠字段语义：yearAnchoredTrigger=true 表示紫微年锚窗（有区分信号，不警示）；
  // ===false 才是纯流月通道窗。
  // 仅在 validationNote 追加说明，不改概率/档位/不过滤（行为过滤待命例库标定，
  // B175/B185 决策不变）
  const backgroundFlags: string[] = [];
  if (cluster.some(e => e.systemDetails?.some(d => d.dayunBandBackground))) backgroundFlags.push('八字大运带本底');
  if (cluster.some(e => e.systemDetails?.some(d => d.annualRecurrenceBackground))) backgroundFlags.push('七政年回归本底');
  if (cluster.some(e => e.systemDetails?.some(d => d.system === 'ziwei' && d.yearAnchoredTrigger === false))) backgroundFlags.push('紫微纯流月通道');
  if (backgroundFlags.length > 0) {
    validationNote = `${validationNote ?? ''}；⚠本底标注：${backgroundFlags.join('、')}窗年层区分信号弱，互证强度有限`;
  }

  // 构造融合后的 EventWindow（保留全部证据）
  const fusedEventWindow: EventWindow = {
    ...primary,
    probability: Math.round(fusedProbability * 100) / 100,
    confidence: Math.round((confSum / (weightSum || 1)) * 100) / 100,
    sourceSystems: Array.from(new Set(cluster.flatMap(e => e.sourceSystems))),
    systemDetails: cluster.flatMap(e => e.systemDetails),
    evidence: cluster.flatMap(e => e.evidence),
    tier,
  };

  return {
    eventWindow: fusedEventWindow,
    fusedProbability: fusedEventWindow.probability,
    fusedConfidence: fusedEventWindow.confidence,
    crossValidation,
    validationNote,
  };
}

/**
 * 事件类型 → 域族映射（导出常量，developer_note：展示/融合语义分组，工程标定）
 * 用于 B2 域族冷却：同族窗口间隔过近时交替补位（如婚恋族 41 年 ~40 窗交替）
 * 造成「一两年一次婚恋」的密度失真，节流后仅保留每簇最强窗。
 */
export const DOMAIN_FAMILY: Record<EventType, string> = {
  MARRIAGE_FORMATION: 'marriage',
  MARRIAGE_CONFLICT: 'marriage',
  PREGNANCY_SIGNAL: 'children',
  PREGNANCY_STABILITY: 'children',
  PREGNANCY_LOSS: 'children',
  BIOCHEMICAL_PREGNANCY: 'children',
  BIRTH_SIGNAL: 'children',
  CHILD_RISK: 'children',
  CAREER_RISE: 'career',
  CAREER_BLOCK: 'career',
  WEALTH_GAIN: 'wealth',
  WEALTH_LOSS: 'wealth',
  PROPERTY_EVENT: 'property',
  PARENT_EVENT: 'family',
  SIBLING_EVENT: 'family',
  HEALTH_EVENT: 'health',
  MIGRATION_EVENT: 'migration',
  LEGAL_CONFLICT: 'legal',
  EXAM_CERTIFICATION: 'exam',
  REPUTATION_EVENT: 'reputation',
  OTHER_EVENT: 'other',
};

/** 域族冷却间隔（年）：同族窗口间隔 < 3 年时只留最强窗（developer_note，工程标定） */
export const FAMILY_COOLDOWN_YEARS = 3;

/**
 * 域族冷却（B2，2026-08-29）：展示/融合语义节流，不改各系引擎逐流年打分输出。
 * 同族窗口间隔 < FAMILY_COOLDOWN_YEARS 时保留 fusedProbability 最高者
 * （概率同级时保留先遇者——输入已按概率降序、同年内序稳定，确定性可预期）。
 * 被冷却挤出的窗不进入本函数输出，故不参与下游互证统计
 * （如 OverviewPanel primaryHits 由冷却后列表过滤）。
 *
 * B1267 跨体系互证窗双向免疫（真值对拍驱动，Case A FN 复扫）：冷却前
 * 2007/career(0.75,七政+紫微) 与 2011/career(0.75,七政+紫微) 均在场且跨体系
 * 互证，却被近邻强窗（2005/0.81、2009/0.83）单族冷却挤出——节流目的本是
 * 单系杂音降噪，跨体系互证窗是融合层核心信号不应误伤。语义：
 * ① 跨体系窗（sourceSystems ≥2）不被冷却挤出（免疫被挤）；
 * ② 跨体系窗也不参与对单系窗的 clash 判定（免疫挤人）——否则弱跨体系窗
 *    会反挤强单系真值窗（Case B 倒挂：2023/children(0.71 跨) 挤掉
 *    2024/children(0.73 单系·真值生子年)）。
 * ③ 单系窗之间的现行语义完全不变（Case B 2024/children 基线保持）。
 * ④ marriage 族整族排除豁免（B1267 首版实测：豁免后 Case A 婚域 2000-2064
 *    65 年全窗——七政+紫微背景婚窗年年都有，冷却曾是婚域唯一去噪器，
 *    F6 已登记单系婚窗精度 ≈0.17-0.20 依赖互证融合去噪）。2024 MF 被挤
 *    （b369 登记钉）待婚域专用机制另批修复，不走冷却豁免路径。
 *    B1450 复扫评估：婚域专用豁免两案（≥3 系 / ≥3 系+含神数系）实测均致
 *    窗集大幅膨胀（18→37/26），背景婚窗（补路后主三系组合）与互证窗无
 *    稳定判别特征，改动面与召回收益不成比例——维持 ④ 现状；真值年 2023
 *    融合层冷却 FN 在 b376/b215 诚实登记（raw 层三系共振在列）。
 */
function applyFamilyCooldown(fused: FusedEventWindow[]): FusedEventWindow[] {
  const isExempt = (f: FusedEventWindow) =>
    DOMAIN_FAMILY[f.eventWindow.eventType] !== 'marriage' &&
    new Set(f.eventWindow.sourceSystems).size >= 2;
  const kept: FusedEventWindow[] = [];
  for (const f of fused) {
    if (isExempt(f)) {
      // B1267：跨体系互证窗（非婚域）双向免疫，直接保留
      kept.push(f);
      continue;
    }
    const fam = DOMAIN_FAMILY[f.eventWindow.eventType];
    const clash = kept.some((k) =>
      !isExempt(k) && // B1267：豁免 kept（跨体系非婚域）不挤单系候选
      DOMAIN_FAMILY[k.eventWindow.eventType] === fam &&
      // 同年（Δ=0）不挤：跨体系同族同年异型对（如财进/破财对冲、婚成/婚变同年）
      // 是融合层 conflict 标记的信号，冷却单边化会丢对冲信息（复评 P2）
      (k.eventWindow.year === f.eventWindow.year ? false :
        Math.abs(k.eventWindow.year - f.eventWindow.year) < FAMILY_COOLDOWN_YEARS),
    );
    if (!clash) kept.push(f);
  }
  return kept;
}

/**
 * 跨体系事件融合主入口
 * @param events 各体系产出的事件窗集合
 * @param opts.minProbability 融合出口最低概率门槛（默认 0.45，融合出口线；与 eventRiskLevel 的风险分档线 0.55/0.75 是两个概念；经验建模阈值，非古籍原文）
 * @param opts.familyCooldown 域族冷却开关（默认开）：同族窗口间隔 <3 年只留最强窗（展示节流）
 * @param opts.symmetricExit B540 实验口径开关（默认 false=旧行为）：出口线改按强度对称判定
 *   （0.45 ⟺ |p−0.5|≥0.05，强凶向单系窗不再被单侧过滤）；行为变更类，待真值敏感性实验决策后
 *   B215 真值敏感性实验（2026-09-28，Case A/B 全真值表对拍）：召回零增益（精确 6/20、
 *   广义 18/20 两口径均不变），假阳性 +29~33 窗/例 → 决策不转正，保留实验旗标。
 * @returns 融合后的事件窗（按概率降序）
 */
export function fuseEvents(events: EventWindow[], opts?: { minProbability?: number; familyCooldown?: boolean; symmetricExit?: boolean }): FusedEventWindow[] {
  const minProbability = opts?.minProbability ?? 0.45;
  const clusters = clusterEvents(events);
  const fused = clusters.map(fuseCluster).filter((f): f is FusedEventWindow => f !== null);
  // B215 同年同域双向对冲标注：同一域族同年出现吉/凶向双簇时（如婚成 vs 婚变、
  // 财进 vs 破财），对幸存窗标注 conflict——方向竞争是融合层的重要诚实信号，
  // 单侧出口线下弱向簇被过滤后信息不应丢失。仅标注，不改概率/窗数。
  for (const f of fused) {
    const fam = DOMAIN_FAMILY[f.eventWindow.eventType] ?? f.eventWindow.eventType;
    const sign = Math.sign(f.fusedProbability - 0.5);
    if (!sign) continue;
    const opp = fused.find((o) => o !== f
      && o.eventWindow.year === f.eventWindow.year
      && (DOMAIN_FAMILY[o.eventWindow.eventType] ?? o.eventWindow.eventType) === fam
      && Math.sign(o.fusedProbability - 0.5) === -sign
      // B215b 收紧：反向簇须为跨体系（≥2 独立体系）真方向竞争；
      // 单系杂音窗不构成对冲（否则 conflict 标注泛滥，B531 防线 31.3%>30% 实证）
      && new Set(o.eventWindow.sourceSystems).size >= 2);
    if (opp && f.crossValidation !== 'conflict') {
      f.crossValidation = 'conflict';
      f.validationNote = `同年同域对冲：与「${evCn(opp.eventWindow.eventType)}」(${Math.round(opp.fusedProbability * 100)}%) 方向相反，建议人工复核`;
    }
  }
  const filtered = fused
    .filter(f => opts?.symmetricExit
      ? Math.abs(f.fusedProbability - 0.5) >= 0.5 - minProbability // B540 对称出口线
      : f.fusedProbability >= minProbability)
    .sort((a, b) => b.fusedProbability - a.fusedProbability);
  return opts?.familyCooldown === false ? filtered : applyFamilyCooldown(filtered);
}

/** 按筛选条件过滤事件 */
export function filterEvents(events: EventWindow[], filter: EventFilter): EventWindow[] {
  return events.filter(e => {
    if (filter.systems && !e.sourceSystems.some((s: EventWindow['sourceSystems'][number]) => filter.systems!.includes(s))) return false;
    if (filter.eventTypes && !filter.eventTypes.includes(e.eventType)) return false;
    if (filter.yearRange && (e.year < filter.yearRange[0] || e.year > filter.yearRange[1])) return false;
    if (filter.minProbability != null && e.probability < filter.minProbability) return false;
    return true;
  });
}

/** 事件类型中文名映射 */
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  MARRIAGE_FORMATION: '婚恋缔结',
  MARRIAGE_CONFLICT: '婚恋裂痕',
  PREGNANCY_SIGNAL: '成孕契机',
  PREGNANCY_STABILITY: '孕期养护',
  PREGNANCY_LOSS: '胎停流产',
  BIOCHEMICAL_PREGNANCY: '生化妊娠',
  BIRTH_SIGNAL: '子女落地',
  CHILD_RISK: '胎损育滞',
  CAREER_RISE: '职位晋升',
  CAREER_BLOCK: '职场受阻',
  WEALTH_GAIN: '财源进益',
  WEALTH_LOSS: '破财耗损',
  PROPERTY_EVENT: '置业搬迁',
  PARENT_EVENT: '父母尊长事件',
  SIBLING_EVENT: '兄弟同侪事件',
  HEALTH_EVENT: '疾厄健康',
  MIGRATION_EVENT: '迁居变动',
  LEGAL_CONFLICT: '官非口舌',
  EXAM_CERTIFICATION: '考试资质',
  REPUTATION_EVENT: '名望提升',
  OTHER_EVENT: '其他',
};

/**
 * 事件强度：融合出口概率语义为「方向轴」
 * （>0.5 吉向/<0.5 凶向，偏离 0.5 的幅度=强度），前端过滤/分档应按强度对称计算，
 * 不再单侧读 p（旧口径下凶向强信号 p≤0.45 被系统性判为低风险/被过滤）。
 */
export function eventStrength(probability: number): number {
  return Math.abs(probability - 0.5);
}

/**
 * 事件风险/强度等级（前端配色/文案用）；对称分档线（忠实翻译旧单侧口径）：强度 ≥0.25
 * （p≥0.75 或 p≤0.25）高、≥0.05（p≥0.55 或 p≤0.45）中、其余低。正向侧（p≥0.5）与旧
 * 单侧口径完全一致；负向侧（p<0.5）修正为按强度分档——凶向强信号不再误标为「低」
 * （developer_note 经验建模）。注：与融合出口线 0.45/力量模型引动线 0.52 是不同概念。
 */
export function eventRiskLevel(probability: number): 'high' | 'medium' | 'low' {
  const s = eventStrength(probability);
  const EPS = 1e-9; // 浮点边界容差：保证声明边界（0.25/0.05）精确成立（如 0.45−0.5=0.0499…）
  if (s >= 0.25 - EPS) return 'high';
  if (s >= 0.05 - EPS) return 'medium';
  return 'low';
}
