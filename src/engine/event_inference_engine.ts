/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AstroChart, TimingPeriod, AuditTraceNode, EvidenceNode, EventType, KnownHistoryEvent, EventInferenceResult, EventMechanism, SynthesisJudgement, RealityContext, BacktestMatchNode, CannotConcludeInfo, SystemVersionConfig, SCORABLE_VERIFICATIONS, type EventDiagnosisCode } from "./types.ts";
import { ALL_SCORABLE_RULES } from "./rule_base.ts";
import { executeRule } from "./rule_executor.ts";
import { calculateAnnualTransitChart } from "./processor.ts";
import { getTenGod, getTwelveChangsheng } from "./bazi/bazi_engine.ts";
import { BRANCHES, CLASH_MAP, TIANGAN } from "./constants.ts";
import { describeConflictResolution, describeCannotConclude } from "./synthesis_text";

// B1085：inferAnnualEvents 结果缓存（同 B1084 模式）——
// 输入依赖全量入键：palaces/timeline/reality/knownEvents/config + 年 + 出生年；
// 命中 structuredClone 深拷贝，FIFO 容量 64。原静态方法保持不变。
const IE_CACHE_MAX = 256; // 同 B1085 修正：容量须覆盖 yearRange 全跨度
const inferEventsCache = new Map<string, EventInferenceResult[]>();
export function clearInferEventsCache(): void { inferEventsCache.clear(); }
export function inferAnnualEventsCached(
  chart: AstroChart,
  timeline: TimingPeriod[],
  year: number,
  birthYear: number,
  reality: RealityContext,
  knownEvents: KnownHistoryEvent[] = [],
  config?: SystemVersionConfig
): EventInferenceResult[] {
  const key = JSON.stringify([
    chart.palaces, timeline, year, birthYear, reality ?? null, knownEvents, config ?? null,
  ]);
  const cached = inferEventsCache.get(key);
  if (cached) return structuredClone(cached);
  const result = EventInferenceEngine.inferAnnualEvents(chart, timeline, year, birthYear, reality, knownEvents, config);
  if (inferEventsCache.size >= IE_CACHE_MAX) {
    inferEventsCache.delete(inferEventsCache.keys().next().value as string);
  }
  inferEventsCache.set(key, structuredClone(result));
  return result;
}

// B1141：规则域映射提升为模块常量 + 按事件类型 memoize 过滤结果
// （规则库 ALL_SCORABLE_RULES 为静态数据，canScore/sourceVerification 不变；
//   原实现每年×16 事件类型重建 mapping 并全量过滤，约 85 年×16 次/盘）
const RULE_DOMAIN_MAPPING: Record<string, string[]> = {
  "事业": ["CAREER_RISE", "CAREER_BLOCK", "REPUTATION_EVENT"],
  "财运": ["WEALTH_GAIN", "WEALTH_LOSS"],
  "健康": ["HEALTH_EVENT"],
  "夫妻": ["MARRIAGE_FORMATION", "MARRIAGE_CONFLICT"],
  "子女": ["CHILD_RISK", "PREGNANCY_SIGNAL", "PREGNANCY_STABILITY", "BIRTH_SIGNAL", "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY"],
  "学业": ["EXAM_CERTIFICATION"],
  "父母": ["PARENT_EVENT"],
  "兄弟": ["SIBLING_EVENT"],
  "田宅": ["PROPERTY_EVENT"],
  "迁移": ["MIGRATION_EVENT"],
  "综合": ["LEGAL_CONFLICT"]
};

const applicableRulesCache = new Map<EventType, typeof ALL_SCORABLE_RULES>();

function getApplicableRulesForType(type: EventType): typeof ALL_SCORABLE_RULES {
  const hit = applicableRulesCache.get(type);
  if (hit) return hit;
  const filtered = ALL_SCORABLE_RULES.filter(r => {
    let ruleDomain = r.effectSchema?.aspect || "综合";
    if (ruleDomain === "婚姻") ruleDomain = "夫妻";
    if (ruleDomain === "财富") ruleDomain = "财运";
    if (ruleDomain === "官运") ruleDomain = "事业";
    if (ruleDomain === "家庭") ruleDomain = "父母";
    const eventDomain = Object.keys(RULE_DOMAIN_MAPPING).find(key => RULE_DOMAIN_MAPPING[key].includes(type)) || "综合";
    const isDomainMatch = ruleDomain === eventDomain || ruleDomain === "综合";
    return isDomainMatch && r.canScore && SCORABLE_VERIFICATIONS.has(r.sourceVerification);
  });
  applicableRulesCache.set(type, filtered);
  return filtered;
}

export class EventInferenceEngine {
  /** 事件吉凶极性共享表（力量模型与回测方向判定共用同一张表，防两套极性口径漂移） */
  private static readonly AUSPICIOUS_EVENT_TYPES: Set<EventType> = new Set([
    "PREGNANCY_SIGNAL", "PREGNANCY_STABILITY", "BIRTH_SIGNAL",
    "MARRIAGE_FORMATION", "WEALTH_GAIN", "CAREER_RISE", "REPUTATION_EVENT", "EXAM_CERTIFICATION"
  ]);
  private static readonly MALEFIC_EVENT_TYPES: Set<EventType> = new Set([
    "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY", "CHILD_RISK", "MARRIAGE_CONFLICT",
    "WEALTH_LOSS", "CAREER_BLOCK", "HEALTH_EVENT", "LEGAL_CONFLICT"
  ]);

  /** 事件类型→事项宫位映射（力量模型与大限交互判定共用，单一来源防漂移） */
  private static readonly EVENT_DOMAIN_PALACE: Record<string, string> = {
    "MARRIAGE_FORMATION": "夫妻",
    "MARRIAGE_CONFLICT": "夫妻",
    "PREGNANCY_SIGNAL": "男女",
    "PREGNANCY_STABILITY": "男女",
    "PREGNANCY_LOSS": "男女",
    "BIOCHEMICAL_PREGNANCY": "男女",
    "BIRTH_SIGNAL": "男女",
    "CHILD_RISK": "男女",
    "CAREER_RISE": "官禄",
    "CAREER_BLOCK": "官禄",
    "WEALTH_GAIN": "财帛",
    "WEALTH_LOSS": "财帛",
    "PROPERTY_EVENT": "田宅",
    "HEALTH_EVENT": "疾厄",
    "PARENT_EVENT": "父母",
    "SIBLING_EVENT": "兄弟",
    "MIGRATION_EVENT": "迁移",
    "LEGAL_CONFLICT": "命宫",
    "EXAM_CERTIFICATION": "官禄",
    "REPUTATION_EVENT": "官禄"
  };

  /**
   * 推断特定年份里 18 类事件的触发概况
   */
  public static inferAnnualEvents(
    chart: AstroChart,
    timeline: TimingPeriod[],
    year: number,
    birthYear: number,
    reality: RealityContext,
    knownEvents: KnownHistoryEvent[] = [],
    config?: SystemVersionConfig
  ): EventInferenceResult[] {
    const age = year - birthYear;
    if (age < 0) return [];

    const activePeriod = timeline.find(p => age >= p.startAge && age <= p.endAge);
    const limitPalace = activePeriod ? activePeriod.palaceName : "命宫";

    const baseYear = 1984; // 甲子年
    const diff = (year - baseYear) % 12 + (year < baseYear ? 12 : 0);
    const yearZhi = BRANCHES[(diff % 12 + 12) % 12];
    const taiSuiPalace = yearZhi; 

    const results: EventInferenceResult[] = [];

    const eventTypes: { type: EventType; title: string }[] = [
      { type: "MARRIAGE_FORMATION", title: "婚恋缔结/喜结良缘" },
      { type: "MARRIAGE_CONFLICT", title: "婚恋裂痕/争端战克" },
      { type: "PREGNANCY_SIGNAL", title: "成孕契机/胎缘萌生" },
      { type: "PREGNANCY_STABILITY", title: "孕期养护/胎气安稳" },
      { type: "PREGNANCY_LOSS", title: "胎停流产/孕育中断" },
      { type: "BIOCHEMICAL_PREGNANCY", title: "生化妊娠/胎元未固" },
      { type: "BIRTH_SIGNAL", title: "喜添麟儿/子女落地" },
      { type: "CHILD_RISK", title: "胎损育滞/生克风险" },
      { type: "CAREER_RISE", title: "仕途迁跃/职位晋升" },
      { type: "CAREER_BLOCK", title: "职场受阻/岗位离析" },
      { type: "WEALTH_GAIN", title: "正财蓄水/偏财入库" },
      { type: "WEALTH_LOSS", title: "天耗夺财/资金溃损" },
      { type: "PROPERTY_EVENT", title: "买房置业/田宅变迁" },
      { type: "PARENT_EVENT", title: "高堂护卫/家庭尊长变" },
      { type: "SIBLING_EVENT", title: "兄弟齐心/同侪纷扰" },
      { type: "HEALTH_EVENT", title: "疾厄排毒/虚弱手术" },
      { type: "MIGRATION_EVENT", title: "异地高飞/搬迁变动" },
      { type: "LEGAL_CONFLICT", title: "官非口舌/法务战克" },
      { type: "EXAM_CERTIFICATION", title: "金榜题名/资格获取" },
      { type: "REPUTATION_EVENT", title: "威望彰显/名望升腾" }
    ];

    // B1141：transitChart/ruleCtx 仅依赖 (year, chart, config/timeline)——对全部事件类型同值 →
    // 提升到事件类型循环外（原每年 16 次全等星历+四余解算，浪费 15/16）
    const transitChart = calculateAnnualTransitChart(year, chart, config);
    const ruleCtx = {
      chart,
      layer: "annual" as const,
      year,
      activeLimit: activePeriod,
      taiSui: yearZhi,
      transitChart
    };

    for (const item of eventTypes) {
      let confidence = 0.5;
      const natalParts: string[] = [];
      const limitParts: string[] = [];
      const annualParts: string[] = [];
      const monthlyParts: string[] = [];
      const supporting: string[] = [];
      const opposing: string[] = [];
      let isBlocked = false;
      let blockText = "";
      
      let limitEvidenceWeight = 1.0;
      if (activePeriod?.usableForHighConfidencePrediction === false) {
          limitEvidenceWeight = 0.6;
          limitParts.push("大限已引动但尚未校准大事。");
          confidence = Math.min(confidence, 0.45);
      }

      // A. 根据事件类型映射关联的规则大类
      // B1141：过滤结果仅依赖 item.type（规则库静态）→ 按类型 memoize（原每年×16事件类型重复全量过滤）
      const applicableRules = getApplicableRulesForType(item.type);

      // B. 通过统一执行器 executeRule 动态评估盘口特征
      const rawEvidence: Array<EvidenceNode & { isUsable?: boolean }> = [];

      for (const rule of applicableRules) {
        const evNode = executeRule(rule, ruleCtx);
        if (evNode) {
          rawEvidence.push({
            ruleId: rule.ruleId,
            sourceVerification: rule.sourceVerification,
            computedFacts: evNode.computedFacts,
            scoreDelta: evNode.scoreDelta,
            confidence: evNode.confidence,
            layer: "annual" as const,
            usable: true,
            isUsable: true
          });
        }
      }


      if (!isBlocked && rawEvidence.length > 0) {
        for (const ev of rawEvidence) {
          supporting.push(ev.ruleId);
          if (ev.isUsable !== false) {
             annualParts.push(...ev.computedFacts);
          }
        }
      }

      // C. 现实生活情景屏蔽 (Reality Blocks) - 仅限关系逻辑阻断，不得强塞打分
      if (item.type === "MARRIAGE_FORMATION" && reality.maritalStatus && reality.maritalStatus !== "未婚" && year > (reality.marriageYear || new Date().getFullYear())) {
        isBlocked = true;
        blockText = `用户已于 ${reality.marriageYear || new Date().getFullYear()} 年结婚，婚恋通道关闭。`;
      }
      if (item.type === "MARRIAGE_CONFLICT" && reality.maritalStatus === "未婚") {
        isBlocked = true;
        blockText = `用户当前未婚，无婚姻冲突前提。`;
      }

      // 增加大限宫垣与本命事项宫生克判定 (P1 Phase B: 数据联动)
      if (!isBlocked && activePeriod) {
        const limitPalaceName = activePeriod.palaceName;
        const limitPalaceEntry = chart.palaces[limitPalaceName];
        const limitBranch = limitPalaceEntry?.branchPalace || "";
        
        const domainPalaceName = EventInferenceEngine.EVENT_DOMAIN_PALACE[item.type] || "命宫";
        const domainPalaceEntry = chart.palaces[domainPalaceName];
        const domainBranch = domainPalaceEntry?.branchPalace || "";

        if (limitBranch && domainBranch) {
          const SAN_HE_MAP: Record<string, string[]> = {
            "子":["申","辰"],"申":["子","辰"],"辰":["子","申"],
            "丑":["巳","酉"],"巳":["丑","酉"],"酉":["丑","巳"],
            "寅":["午","戌"],"午":["寅","戌"],"戌":["寅","午"],
            "卯":["亥","未"],"亥":["卯","未"],"未":["卯","亥"]
          };
          const HEXAGONAL_ALLIANCE: Record<string, string> = {
            "子": "丑", "丑": "子", "寅": "亥", "亥": "寅", "卯": "戌", "戌": "卯",
            "辰": "酉", "酉": "辰", "巳": "申", "申": "巳", "午": "未", "未": "午"
          };

          const limitPalaceRuler = limitPalaceEntry?.rulerStar || "";
          const domainPalaceRuler = domainPalaceEntry?.rulerStar || "";

          // 生合关系 (吉)
          if (limitBranch === domainBranch) {
            limitParts.push(`【大势交互】大限宫与事项[${domainPalaceName}]同宫，气场叠动增吉。`);
          } else if (HEXAGONAL_ALLIANCE[limitBranch] === domainBranch || SAN_HE_MAP[limitBranch]?.includes(domainBranch)) {
            limitParts.push(`【大势交互】大限支[${limitBranch}]与事项支[${domainBranch}]相合，运势得外部推拱。`);
          }
          // 刑冲害克 (凶)
          else if (CLASH_MAP[limitBranch] === domainBranch) {
            limitParts.push(`【大势负累】大限支[${limitBranch}]与事项支[${domainBranch}]相冲，运限交击不稳。`);
          } else {
            const limitIdx = BRANCHES.indexOf(limitBranch);
            const domIdx = BRANCHES.indexOf(domainBranch);
            const diff = (limitIdx - domIdx + 12) % 12;
            if (diff === 3 || diff === 9) {
              limitParts.push(`【大势负累】大限支[${limitBranch}]与事项支[${domainBranch}]相刑，凡事防有波折口舌。`);
            }
          }

          // 飞宫互照
          if (limitPalaceRuler && chart.stars[limitPalaceRuler]?.derivedHouse === domainPalaceName) {
            limitParts.push(`【飞星互照】大限宫主[${limitPalaceRuler}]飞入本命[${domainPalaceName}]宫，强力引动。`);
          }
          if (domainPalaceRuler && chart.stars[domainPalaceRuler]?.derivedHouse === limitPalaceName) {
            limitParts.push(`【飞星互照】事项宫主[${domainPalaceRuler}]飞入大限[${limitPalaceName}]宫，气场感召。`);
          }
        }
      }

      // 四层证据闭环计算
      const natalEvidence: EvidenceNode[] = [];
      const natalCtx = { chart, layer: "natal" as const };
      for (const rule of applicableRules) {
        const csType = typeof rule.conditionSchema !== "string" ? rule.conditionSchema?.type : undefined;
        if (csType === "star_state" || csType === "aspect_pattern" || csType === "house_domain") {
          const evNode = executeRule(rule, natalCtx);
          if (evNode) natalEvidence.push(evNode);
        }
      }

      const targetPal = EventInferenceEngine.EVENT_DOMAIN_PALACE[item.type] || "命宫";
      
      // 拓宽流年引动：包含流曜过宫和地支太岁引动
      const targetBranch = chart.palaces[targetPal]?.branchPalace;
      const transBenStars: string[] = [];
      const transMalStars: string[] = [];
      let hasTransitIntrusion = false;
      let transBenCount = 0;
      let transMalCount = 0;
      if (transitChart?.transitStars && targetBranch) {
        const benefics = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
        const malefics = ["火星", "土星", "罗睺", "计都", "月孛"];
        for (const [sName, pos] of Object.entries(transitChart.transitStars)) {
          const sBranch = pos.branchPalace;
          if (sBranch === targetBranch || sBranch === CLASH_MAP[targetBranch]) {
            hasTransitIntrusion = true;
            if (benefics.includes(sName)) { transBenCount++; transBenStars.push(sName); }
            if (malefics.includes(sName)) { transMalCount++; transMalStars.push(sName); }
          }
        }
      }
      const hasTaiSuiIntrusion = targetBranch ? (taiSuiPalace === targetBranch || CLASH_MAP[taiSuiPalace] === targetBranch) : false;
      const hasAnnual = rawEvidence.some(e => e.layer === "annual") || hasTransitIntrusion || hasTaiSuiIntrusion;

      // 拓宽本命引动：只要本命度主没有在原局受严重克冲，就视为本命畅通
      // 凶曜源统一用 MALEFIC_STARS（唯一凶曜表；土星同宫克冲计入，不再用局部表）（developer_note）
      const BENEFIC_STARS = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
      const MALEFIC_STARS = ["火星", "土星", "罗睺", "计都", "月孛"];
      const targetPalRuler = chart.palaces[targetPal]?.rulerStar;
      const targetRulerObj = chart.stars[targetPalRuler];
      const isNatalClashed = targetRulerObj ? Object.entries(chart.stars).some(([name, s]) => {
         return (s.branchPalace || s.palaceName) === (targetRulerObj.branchPalace || targetRulerObj.palaceName) && MALEFIC_STARS.includes(name);
      }) : false;
      // ═══ 力量合成模型（格局→大运→流年，v2 2026-08-27）═══
      // 设计口径（用户拍板）：不控数量；事件只在相关神煞对格局的影响于大运/流年加持下
      // 力量显著增强或削弱时才「显现」，分关键/引动两档，无平档；密度是力量模型的自然结果。
      // 注：各分项系数为经验建模（developer_note 性质），非古籍原文数据。
      const AUSPICIOUS_TYPES = EventInferenceEngine.AUSPICIOUS_EVENT_TYPES;
      const MALEFIC_TYPES = EventInferenceEngine.MALEFIC_EVENT_TYPES;
      const isAuspiciousType = AUSPICIOUS_TYPES.has(item.type);
      const isMaleficType = MALEFIC_TYPES.has(item.type);
      const isNeutralType = !isAuspiciousType && !isMaleficType;

      // 1) 本命潜力（格局原来什么情况）：事项宫内星曜吉凶分向 + 本命层规则证据 + 宫主受克修正
      let palaceBen = 0;
      let palaceMal = 0;
      const palaceStarNames: string[] = [];
      for (const [sName, s] of Object.entries(chart.stars)) {
        if ((s.branchPalace || s.palaceName) !== targetBranch) continue;
        const bright = s.brightness === "明" ? 1 : 0.7;
        if (BENEFIC_STARS.includes(sName)) palaceBen += bright;
        if (MALEFIC_STARS.includes(sName)) palaceMal += bright;
        palaceStarNames.push(`${sName}${s.brightness ? "(" + s.brightness + ")" : ""}`);
      }
      // 本命证据封顶 3 条（防规则过宽导致格局潜力饱和）；先前 usable/scoreDelta 质量门实测过严，弃用（developer_note 性质）
      const strongNatalCount = Math.min(natalEvidence.length, 3);
      let natalAusp = Math.max(0, Math.min(1, 0.12 * palaceBen + 0.18 * strongNatalCount - 0.1 * palaceMal + (isNatalClashed ? 0 : 0.05)));
      // 凶向对称补齐（2026-08-28 标定）：0.15×宫内凶曜 + 0.085×本命规则证据（与吉向 0.18 对称的降档版，
      // 探针双样本网格实测：总量带/关键带/静默年与凶向占比的最优折中；developer_note 性质）+ 基础分 0.08
      let natalMalef = Math.max(0, Math.min(1, 0.15 * palaceMal - 0.08 * palaceBen + 0.085 * strongNatalCount + (isNatalClashed ? 0.25 : 0.08)));
      if (isNeutralType) {
        const natalCombined = Math.max(natalAusp, natalMalef);
        natalAusp = natalCombined;
        natalMalef = natalCombined;
      }

      // 2) 大运加持 limitAmp（方向无关的激活放大器）：正向交互加分、冲刑减分
      const positiveLimitHits = limitParts.filter(p => p.includes("同宫") || p.includes("相合") || p.includes("飞星互照")).length;
      const negativeLimitHits = limitParts.filter(p => p.includes("相冲") || p.includes("相刑")).length;
      const limitAmp = Math.max(0, Math.min(1, 0.2 + 0.35 * positiveLimitHits - 0.3 * negativeLimitHits));

      // 3) 流年引动 annualPolarity（流年是加强还是减弱，吉凶分向）
      const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
      let annualAuspPolarity = clamp01(0.15 * transBenCount - 0.1 * transMalCount + 0.1 * Math.min(rawEvidence.length, 3) * (isAuspiciousType || isNeutralType ? 1 : 0));
      let annualMalefPolarity = clamp01(0.15 * transMalCount + (hasTaiSuiIntrusion ? 0.1 : 0) + 0.1 * Math.min(rawEvidence.length, 3) * (isMaleficType ? 1 : 0));
      if (isNeutralType) {
        const annualCombined = Math.max(annualAuspPolarity, annualMalefPolarity);
        annualAuspPolarity = annualCombined;
        annualMalefPolarity = annualCombined;
      }

      // 净力量：本命潜力为主项，大运/流年加权合成；流年实质加持与本命潜力为硬门槛
      const dirKey: "auspicious" | "malefic" = isMaleficType && !isNeutralType ? "malefic" : "auspicious";
      const natal = dirKey === "malefic" ? natalMalef : natalAusp;
      const annualPolarity = dirKey === "malefic" ? annualMalefPolarity : annualAuspPolarity;
      const netStrength = Math.min(1, 0.5 * natal + 0.3 * annualPolarity + 0.2 * limitAmp);

      // 4) 两档显现判定：流年实质引动 + 本命潜力双硬门槛；密度是模型自然结果，无数量配额
      const MANIFEST_THRESHOLD = 0.52;
      const KEY_THRESHOLD = 0.62;
      const canHaveMonthly = hasAnnual && annualPolarity >= 0.45 && netStrength >= MANIFEST_THRESHOLD;
      if (!isBlocked && hasAnnual && annualPolarity >= 0.45 && natal >= 0.35 && netStrength >= MANIFEST_THRESHOLD) {
        const isKey = netStrength >= KEY_THRESHOLD && annualPolarity >= 0.55 && limitAmp >= 0.55 && natal >= 0.5;
        const tier: "key" | "manifestation" = isKey ? "key" : "manifestation";

        // 流月只在已显现时定位峰值月（取命中最多月，非首个命中月）
        const monthlyEvidence: EvidenceNode[] = [];
        const monthHitCounts = new Map<number, number>();
        if (canHaveMonthly) {
          for (const rule of applicableRules) {
            const csTypeMonthly = typeof rule.conditionSchema !== "string" ? rule.conditionSchema?.type : undefined;
            if (csTypeMonthly === "monthly_trigger") {
              for (let m = 1; m <= 12; m++) {
                const evNode = executeRule(rule, { chart, layer: "monthly" as const, monthlyMonth: m });
                if (evNode) {
                  monthlyEvidence.push(evNode);
                  monthHitCounts.set(m, (monthHitCounts.get(m) ?? 0) + 1);
                  monthlyParts.push(`流月[${m}月]: ` + evNode.computedFacts.join(", "));
                }
              }
            }
          }
        }
        const hasMonthly = monthlyEvidence.length > 0;

        let finalConfidence: number;
        let defaultExplanation: string;
        if (isKey) {
          finalConfidence = 0.8;
        } else {
          finalConfidence = 0.6;
        }
        if (activePeriod?.usableForHighConfidencePrediction === false) {
          finalConfidence = Math.min(finalConfidence, 0.45);
        }

        // ── 机制链：三层逐层归因 + 合成公式（供 UI 展开「为什么」；推导性人话叙述，developer_note 性质）──
        const peakMonth = monthHitCounts.size > 0 ? [...monthHitCounts.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
        const starDesc = palaceStarNames.length ? `坐 ${palaceStarNames.join("、")}` : "无主星坐守";
        const natalSummary = `本命[${targetPal}]宫${targetBranch ? "(" + targetBranch + ")" : ""}${starDesc}，宫主[${targetPalRuler ?? "无"}]${isNatalClashed ? "受凶曜同宫克冲" : "未受克冲"}，本命层有效规则命中 ${strongNatalCount}/${natalEvidence.length} 条 → 格局潜力 ${natal.toFixed(2)}`;
        const limitSummary = `现行大运[${limitPalace}]宫与本命[${targetPal}]宫${positiveLimitHits > 0 ? `正向交互 ${positiveLimitHits} 项（同宫/相合/飞星互照）` : "无正向交互"}${negativeLimitHits > 0 ? `、冲刑 ${negativeLimitHits} 项` : ""} → 激活放大 ${limitAmp.toFixed(2)}`;
        const annualStarDesc = transBenStars.length || transMalStars.length
          ? `${transBenStars.length ? `流年吉曜[${transBenStars.join("、")}]照临/冲照` : ""}${transBenStars.length && transMalStars.length ? "，" : ""}${transMalStars.length ? `流年凶曜[${transMalStars.join("、")}]入局` : ""}`
          : "流曜未入事项宫";
        const annualSummary = `${annualStarDesc}${hasTaiSuiIntrusion ? "，太岁临冲" : ""}，流年规则命中 ${rawEvidence.length} 条 → ${dirKey === "malefic" ? "凶向" : "吉向"}引动 ${annualPolarity.toFixed(2)}`;
        const tierLabel = isKey ? "关键" : "引动";
        const verdict = `力量 = 0.5×格局${natal.toFixed(2)} + 0.3×流年${annualPolarity.toFixed(2)} + 0.2×大运${limitAmp.toFixed(2)} = ${netStrength.toFixed(2)}（显现线 ${MANIFEST_THRESHOLD}；关键线 ${KEY_THRESHOLD} 且需大运流年同向、本命潜力≥0.5）→ 判为【${tierLabel}】${isKey ? "：三层同向加持，力量凝聚" : "：有实质引动但三力未全强，中等显现"}`;
        const mechanism: EventMechanism = {
          palace: targetPal,
          palaceBranch: targetBranch,
          natal: { score: Number(natal.toFixed(2)), palaceStars: palaceStarNames, natalRuleCount: strongNatalCount, rulerClashFree: !isNatalClashed, summary: natalSummary },
          limit: { palace: limitPalace, amplifier: Number(limitAmp.toFixed(2)), positiveHits: positiveLimitHits, negativeHits: negativeLimitHits, summary: limitSummary },
          annual: { polarity: Number(annualPolarity.toFixed(2)), benStars: transBenStars, malStars: transMalStars, taiSui: hasTaiSuiIntrusion, ruleCount: rawEvidence.length, summary: annualSummary },
          verdict
        };
        defaultExplanation = `为何此年判为【${tierLabel}】：① 格局——${natalSummary}；② 大运——${limitSummary}；③ 流年——${annualSummary}。${verdict}。${item.title}即由此三力合成而显现${peakMonth ? `，流月峰值在第 ${peakMonth} 月前后` : ""}。`;
        // 填充本命层证据（宫内星曜 + 前 3 条规则 ID），供 annualTriggers/AI 注入链消费
        natalParts.push(`${targetPal}宫坐守：${palaceStarNames.join("、") || "无主星"}`);
        for (const ne of natalEvidence.slice(0, 3)) natalParts.push(`[${ne.ruleId}]`);
        if (natalEvidence.length > 3) natalParts.push(`…等共 ${natalEvidence.length} 条本命规则`);

        results.push({
          year,
          age,
          eventType: item.type,
          title: item.title,
          probability: Number(netStrength.toFixed(3)),
          confidence: Number(finalConfidence.toFixed(2)),
          natalBasis: natalParts,
          limitBasis: limitParts,
          annualBasis: annualParts,
          monthlyBasis: monthlyParts,
          supportingRules: supporting,
          opposingRules: opposing,
          isBlockedByReality: false,
          blockReason: undefined,
          explanation: defaultExplanation,
          strength: Number(netStrength.toFixed(3)),
          tier,
          direction: isNeutralType ? "neutral" : dirKey,
          mechanism
        });
      }
    }

    return results.filter(r => r.probability > 0.1);
  }

  /**
   * 事件领域映射 - P0-4 修正
   * 
   * NOTE: 原来 domainMatch 使用 eventType 精确匹配，导致：
   *   PREGNANCY_SIGNAL vs PREGNANCY_LOSS → domainMatch=false（完全不匹配）
   * 正确做法是先比领域（都属于"子女孕育"），再比方向（成孕 vs 胎停是不同方向）。
   */
  private static eventDomain(eventType: EventType): string {
    if ([
      "PREGNANCY_SIGNAL",
      "PREGNANCY_STABILITY",
      "PREGNANCY_LOSS",
      "BIOCHEMICAL_PREGNANCY",
      "BIRTH_SIGNAL",
      "CHILD_RISK"
    ].includes(eventType)) return "子女";

    if ([
      "MARRIAGE_FORMATION",
      "MARRIAGE_CONFLICT"
    ].includes(eventType)) return "婚姻";

    if ([
      "WEALTH_GAIN",
      "WEALTH_LOSS",
      "PROPERTY_EVENT"
    ].includes(eventType)) return "财富";

    if ([
      "CAREER_RISE",
      "CAREER_BLOCK",
      "REPUTATION_EVENT"
    ].includes(eventType)) return "事业官运";

    if (["HEALTH_EVENT"].includes(eventType)) return "健康";
    if (["LEGAL_CONFLICT"].includes(eventType)) return "纠纷";
    if (["PARENT_EVENT"].includes(eventType)) return "父母";
    if (["SIBLING_EVENT"].includes(eventType)) return "兄弟";
    if (["MIGRATION_EVENT"].includes(eventType)) return "迁移";
    return "其他";
  }

  /**
   * 吉凶方向兼容性判断 - P0-4 修正
   * 
   * NOTE: 领域内不同方向的事件不应判为 directionMatch=true。
   * 例如：PREGNANCY_SIGNAL（成孕吉兆）vs PREGNANCY_LOSS（胎停凶兆）→ 方向不兼容。
   */
  private static directionCompatible(predictedType: EventType, actualType: EventType): boolean {
    // 引用共享极性表（此前本地表漏 EXAM_CERTIFICATION，与力量模型口径矛盾）
    const auspiciousEvents = EventInferenceEngine.AUSPICIOUS_EVENT_TYPES;
    const maleficEvents = EventInferenceEngine.MALEFIC_EVENT_TYPES;

    const predictedIsAuspicious = auspiciousEvents.has(predictedType);
    const actualIsAuspicious = auspiciousEvents.has(actualType);
    const predictedIsMalefic = maleficEvents.has(predictedType);
    const actualIsMalefic = maleficEvents.has(actualType);

    // 同向吉 → 兼容；同向凶 → 兼容；一吉一凶 → 不兼容；PROPERTY_EVENT 等中性事件视为兼容
    if (predictedIsAuspicious && actualIsAuspicious) return true;
    if (predictedIsMalefic && actualIsMalefic) return true;
    if ((predictedIsAuspicious && actualIsMalefic) || (predictedIsMalefic && actualIsAuspicious)) return false;
    return true; // 中性事件
  }

  /**
   * 真实历史事件回测引擎 (三层校验)
   */
  public static runBacktest(
    chart: AstroChart,
    timeline: TimingPeriod[],
    knownEvents: KnownHistoryEvent[],
    birthYear: number,
    reality: RealityContext,
    config?: SystemVersionConfig
  ): {
    backtestResults: BacktestMatchNode[];
    /** @deprecated 0..1；语义=规则解释度（不是准确率）。新代码用 explanationScore。 */
    overallExplanationAccuracy: number | null;
    /** B5662：0..100 的规则解释度（与 event_backtest_engine 同口径） */
    explanationScore: number | null;
    scoreMeaning: 'rule-explanation';
    /** B5662：未做独立留验 ⇒ 一律 false（不得据此宣称"高置信预测"） */
    independentValidation: false;
    /** B5662：校准系数是启发式的，不是经验证的准确率 */
    calibrationFactorMeaning: 'heuristic-not-validated';
    calibrationFactor: number;
    feedbackCritique: string;
    canUseForHighConfidencePrediction: boolean;
  } {
    const nodes: BacktestMatchNode[] = [];
    if (!knownEvents || knownEvents.length === 0) {
      return {
        backtestResults: [],
        overallExplanationAccuracy: null,
        explanationScore: null,
        scoreMeaning: 'rule-explanation',
        independentValidation: false,
        calibrationFactorMeaning: 'heuristic-not-validated',
        calibrationFactor: 1.0,
        feedbackCritique: "未提供已知历史大事，未计算规则解释度（不编造置信度）。",
        canUseForHighConfidencePrediction: false
      };
    }

    let totalScoreSum = 0;

    for (const ke of knownEvents) {
      // 独立计算预测
      const annualPredictions = this.inferAnnualEvents(chart, timeline, ke.year, birthYear, reality, [], config);
      
      // P0-4 修正：domainMatch 改为领域匹配，不要 eventType 精确匹配
      // 这样 PREGNANCY_LOSS（实际胎停）vs PREGNANCY_SIGNAL（系统预测成孕信号）
      // 就会被判为：领域对（都是子女），但方向错（一吉一凶）
      const sameDomainPreds = annualPredictions.filter(ap =>
        EventInferenceEngine.eventDomain(ap.eventType) === EventInferenceEngine.eventDomain(ke.eventType)
      );
      const domainMatch = sameDomainPreds.length > 0;
      
      // 应期匹配: 领域内有概率达标（≥显现线 0.52）预测，即为应期模糊匹配成功
      let timingMatch = false;
      let matchedInWindow: EventInferenceResult | undefined = sameDomainPreds.find(p => p.probability >= 0.52);
      
      let timingScore = 0.0;
      if (!matchedInWindow) {
        // 允许 ±1 年应期模糊匹配（计划 §三：±3→±1 收紧；降级 0.05）
        for (let offset = 1; offset <= 1; offset++) {
          const adjacent = [ke.year - offset, ke.year + offset];
          for (const adjYear of adjacent) {
            const adjPredictions = this.inferAnnualEvents(chart, timeline, adjYear, birthYear, reality, [], config);
            const adjSameDomain = adjPredictions.filter(ap =>
              EventInferenceEngine.eventDomain(ap.eventType) === EventInferenceEngine.eventDomain(ke.eventType)
            );
            const adjMatch = adjSameDomain.find(p => p.probability >= 0.52);
            if (adjMatch) {
              timingMatch = true;
              timingScore = offset === 1 ? 0.2 : Math.max(0.05, 0.2 - (offset - 1) * 0.07);
              matchedInWindow = adjMatch;
              break;
            }
          }
          if (timingMatch) break;
        }
      } else {
        timingMatch = true;
        timingScore = 0.4; // 当年精准匹配拿满分
      }

      // 吉凶极性方向校验：使用领域内预测事件与实际事件做方向兼容性判断
      let directionMatch = false;
      let isSevereConflict = false;
      if (matchedInWindow) {
        directionMatch = EventInferenceEngine.directionCompatible(matchedInWindow.eventType, ke.eventType);
        
        const isAuspicious = (t: string) => [
          "PREGNANCY_SIGNAL", "PREGNANCY_STABILITY", "BIRTH_SIGNAL",
          "MARRIAGE_FORMATION", "WEALTH_GAIN", "CAREER_RISE", "REPUTATION_EVENT", "EXAM_CERTIFICATION"
        ].includes(t);
        const isMalefic = (t: string) => [
          "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY", "CHILD_RISK",
          "MARRIAGE_CONFLICT", "WEALTH_LOSS", "CAREER_BLOCK",
          "HEALTH_EVENT", "LEGAL_CONFLICT"
        ].includes(t);

        if ((isAuspicious(matchedInWindow.eventType) && isMalefic(ke.eventType)) ||
            (isMalefic(matchedInWindow.eventType) && isAuspicious(ke.eventType))) {
          if (matchedInWindow.probability >= 0.55) {
            isSevereConflict = true;
          }
        }
      }

      // 三层权重打分: 领域 0.4, 应期 0.4, 方向 0.2
      const domainScore = domainMatch ? 0.4 : 0.0;
      const directionScore = directionMatch ? 0.2 : 0.0;
      let totalScore = Number((domainScore + timingScore + directionScore).toFixed(2));
      
      if (isSevereConflict) {
        totalScore = Math.max(0.05, totalScore - 0.45);
      }
      totalScoreSum += totalScore;

      // 域匹配失败原因
      let domainFailReason = "";
      if (!domainMatch) {
        domainFailReason = `事件类型[${ke.eventType}]所属领域[${EventInferenceEngine.eventDomain(ke.eventType)}]在该年度无任何预测信号`;
      }

      // 方向匹配失败原因
      let directionFailReason = "";
      if (!directionMatch && matchedInWindow) {
        directionFailReason = `预测方向[${matchedInWindow.eventType}]与实际事件[${ke.eventType}]吉凶极性相反`;
      }

      let isExplained = totalScore >= 0.65 && !isSevereConflict;
      let matchedRank: "A" | "B" | "C" | "D" | "F" = "F";
      let diagnosis: EventDiagnosisCode = "MISMATCH";
      let fixHint = "";

      if (isSevereConflict) {
        matchedRank = "F";
        diagnosis = "DIRECTION_MISMATCH";
        fixHint = `反向校验冲突：实际历史大事为[${ke.eventType}]，但该盘此年运势呈大吉或相反极性，时辰验证不符。`;
      } else if (totalScore >= 0.85) {
        matchedRank = "A";
        diagnosis = "PERFECT";
        fixHint = "本命领域、大限限年、流年引动三层完备，吉凶方向完全对应。";
      } else if (totalScore >= 0.65) {
        matchedRank = "B";
        diagnosis = "DOMAIN_ONLY"; 
        fixHint = "本命领域意向明确，但行限岁运略有偏差，可视为基本契合。";
      } else if (totalScore >= 0.45) {
        matchedRank = "C";
        diagnosis = "TIMING_ONLY";
        fixHint = "该年宫位有触动迹象，但规则强弱或吉凶制化判定有误（年份对但方向错）。";
      } else if (totalScore >= 0.25) {
        matchedRank = "D";
        diagnosis = "DIRECTION_MISMATCH";
        fixHint = "有若隐若现的相关领域触动，但不作为明确印证。";
      } else {
        matchedRank = "F";
        diagnosis = "MISMATCH";
        
        const isSupportedEventType = (type: string) => {
          return [
            "MARRIAGE_FORMATION", "MARRIAGE_CONFLICT",
            "PREGNANCY_SIGNAL", "PREGNANCY_STABILITY", "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY",
            "BIRTH_SIGNAL", "CHILD_RISK",
            "CAREER_RISE", "CAREER_BLOCK",
            "WEALTH_GAIN", "WEALTH_LOSS",
            "PROPERTY_EVENT", "HEALTH_EVENT"
          ].includes(type);
        };

        const ruleCoverageLow = ALL_SCORABLE_RULES.filter(r => SCORABLE_VERIFICATIONS.has(r.sourceVerification) && r.canScore === true).length < 30;
        const timingEngineWeak = timeline.some(t => t.timelineType === "SIMULATED_PLACEHOLDER" || t.usableForHighConfidencePrediction === false);

        if (!isSupportedEventType(ke.eventType)) {
          diagnosis = "EVENT_MAPPING_WEAK";
          fixHint = "该历史事件类型未进入后端事件枚举或预测模型，不能判定命盘不准。";
        } else if (ruleCoverageLow) {
          diagnosis = "RULE_MISSING";
          fixHint = "缺少该事件类型的已核验规则，不能判定生辰问题。";
        } else if (timingEngineWeak) {
          diagnosis = "TIMING_ENGINE_WEAK";
          fixHint = "限年系统处于模拟阶段，不能用来精确判定生辰吻合度。";
        } else {
          diagnosis = "UNEXPLAINED_NEEDS_RECTIFICATION";
          fixHint = "当前盘暂无法解释该事件，可进入校时候选盘比较，但不能直接判定生辰错误。";
        }
      }

      // 计算流年天干与地支以求高阶参数
      const yearIndex = (ke.year - 4) % 60;
      const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
      const transZhi = BRANCHES[(yearIndex % 12 + 12) % 12];
      const bz = chart.bazi;
      let tenDeity = "无";
      let changsheng = "平";
      if (bz && bz.day?.gan) {
        tenDeity = getTenGod(bz.day.gan, transGan);
        changsheng = getTwelveChangsheng(bz.day.gan, transZhi);
      }

      // 获取大限宫位和躔宿
      const activePeriod = timeline.find(p => (ke.year - birthYear) >= p.startAge && (ke.year - birthYear) <= p.endAge);
      const limitPalace = activePeriod ? activePeriod.palaceName : "命宫";
      const limitMansion = activePeriod ? activePeriod.mansionName : "";

      // 组装动态推算链（替代模板化critique）
      const domainEvidence = domainMatch && matchedInWindow
        ? `领域[${EventInferenceEngine.eventDomain(ke.eventType)}]被激活，匹配预测事件「${matchedInWindow.title}」(概率${matchedInWindow.probability.toFixed(2)})`
        : `领域[${EventInferenceEngine.eventDomain(ke.eventType)}]未在该年度触发有效预测`;
      const timingEvidence = timingMatch
        ? (timingScore >= 0.4
          ? `当年精准命中：大限行至【${limitPalace}】宫，躔【${limitMansion}】，流年干支【${transGan}${transZhi}】`
          : `偏移±1年模糊匹配：大限【${limitPalace}】宫，流年【${transGan}${transZhi}】`)
        : `时序未命中：${domainFailReason || '无有效大限/流年交感'}`;
      const directionEvidence = directionMatch
        ? `吉凶方向一致：预测[${matchedInWindow?.eventType || 'N/A'}]与实际[${ke.eventType}]极性兼容`
        : (matchedInWindow ? `吉凶极性冲突：预测[${matchedInWindow.eventType}]与实际[${ke.eventType}]方向相反` : '无预测可供方向比对');

      let critique = `【${matchedRank}级】三层契合得分：${totalScore.toFixed(2)}。\n`;
      critique += `【命理因果解析】：\n`;
      critique += `· 本命原局：${domainEvidence}\n`;
      critique += `· 大限行运：${timingEvidence}\n`;
      critique += `· 流年岁限：${directionEvidence}\n`;
      if (matchedInWindow && matchedInWindow.annualBasis.length > 0) {
        const cleanBasis = matchedInWindow.annualBasis.filter((b: string) => b && !b.includes("已引动")).slice(0, 3);
        if (cleanBasis.length > 0) {
          critique += `· 岁星引动证据：${cleanBasis.join("；")}\n`;
        }
      }
      if (!domainMatch) critique += `⚠ 域匹配不足：${domainFailReason}\n`;
      if (!timingMatch) critique += `⚠ 时序偏差：${domainFailReason || '流年未触发该领域预测'}\n`;
      if (!directionMatch) critique += `⚠ 方向未对应：${directionFailReason || '吉凶极性不兼容'}\n`;

      const backbone: string[] = [];
      if (domainMatch && matchedInWindow) {
        backbone.push(`领域激活(${matchedInWindow.title})`);
        backbone.push(`大限行临([${limitPalace}]宫/[${limitMansion}])`);
        backbone.push(`流年岁运([${transGan}${transZhi}]/十神[${tenDeity}]/长生[${changsheng}])`);
        if (matchedInWindow.annualBasis.length > 0) {
          const cleanBases = matchedInWindow.annualBasis.filter((b: string) => b && !b.includes("已引动")).slice(0, 2);
          if (cleanBases.length > 0) {
            backbone.push(`岁星引动(${cleanBases.join("、")})`);
          }
        }
      }

      nodes.push({
        year: ke.year,
        eventType: ke.eventType,
        description: ke.description,
        isExplained,
        explainedRank: matchedRank,
        astrologicalBackbone: backbone,
        confidenceAdjustFactor: isExplained ? 1.05 : 0.90,
        critique,
        domainMatch,
        timingMatch,
        directionMatch,
        domainScore,
        timingScore,
        directionScore,
        diagnosis,
        fixHint
      });
    }

    /**
     * B5662（口径统一）—— 这是**规则解释度**：给定叙述能否被命理规则解释（0..1），
     * 不含未发生年份与误报，**不是预测准确率**。与 event_backtest_engine 的 0..100 同源。
     */
    const explanationScore01 = Number((totalScoreSum / knownEvents.length).toFixed(2));
    
    // 全盘校准系数 (0.8 ~ 1.2)
    let calibrationFactor = 1.0;
    if (explanationScore01 >= 0.85) {
      calibrationFactor = 1.15;
    } else if (explanationScore01 >= 0.65) {
      calibrationFactor = 1.05;
    } else if (explanationScore01 >= 0.40) {
      calibrationFactor = 0.90;
    } else {
      calibrationFactor = 0.80;
    }

    let feedbackCritique = "";
    const lowestMatch = nodes.find(n => n.explainedRank === "F" || n.explainedRank === "D");
    if (explanationScore01 >= 0.75) {
      feedbackCritique = "规则解释度较高（不是预测准确率）：已知叙述多能在大限/流年中找到对应依据。";
    } else if (explanationScore01 >= 0.50) {
      feedbackCritique = "规则解释度中等（不是预测准确率）：部分事件可用规则解释，个别差异或来自行运制化与环境。";
    } else {
      feedbackCritique = `规则解释度较低（${(explanationScore01 * 100).toFixed(0)}/100，不是准确率）。最未匹配的是 [${lowestMatch?.year}年]「${lowestMatch?.description}」；可补充更具体的事件类型后复核。`;
    }

    /**
     * B5662：**没有独立留验就不允许**据此宣称"高置信预测"。
     * 字段保留（消费端兼容），但一律 false；门槛值只作内部提示。
     */
    const canUseForHighConfidencePrediction = false;

    return {
      backtestResults: nodes,
      overallExplanationAccuracy: explanationScore01,
      explanationScore: Math.round(explanationScore01 * 100),
      scoreMeaning: 'rule-explanation',
      independentValidation: false,
      calibrationFactorMeaning: 'heuristic-not-validated',
      calibrationFactor,
      feedbackCritique,
      canUseForHighConfidencePrediction
    };
  }

  public static performSynthesis(chart: AstroChart, q: string, accuracy: number | null): SynthesisJudgement {
    /**
     * B4482 —— **没有回测样本时不许编一个 60%**。
     *
     * 现场（4 个生辰实测）：`verdictGrade` 恒 `C`、`confidenceScore` 恒 `60`，摘要还写“定盘扎实、未来流年预测置信度较高”；
     * 而 `overallExplanationAccuracy` 在这些盘里本就是 `null`（无历史大事回测样本）。根因就是 `accuracy || 0.6`：
     * 把“没样本”变成“60% 置信”，并让 `canConclude` 顺势为 true。
     * ⇒ 无样本：`confidenceScore: null`、`verdictGrade: '未定'`、`canConclude: false`，
     *   摘要/建议明确写“未提供回测样本，不作置信度判定”（缺样本 ≠ 合格）。
     */
    const hasAccuracy = typeof accuracy === 'number' && Number.isFinite(accuracy);
    const accuracyVal: number | null = hasAccuracy ? (accuracy as number) : null;
    const canConclude = accuracyVal !== null && accuracyVal >= 0.55;
    
    // 1. 提取体星与度主
    const tiStar = chart.mingDuRuler || "未知";
    const tiElement = chart.ennYongChouNan?.tiElement || "未知";
    
    // 2. 提取恩用仇难
    const eycn = chart.ennYongChouNan;
    const enStars = eycn?.enStars || [];
    const yongStars = eycn?.yongStars || [];
    const xieStars = eycn?.xieStars || [];
    const chouStars = eycn?.chouStars || [];
    const nanStars = eycn?.nanStars || [];
    
    // 3. 提取四时旺衰
    const tiStrength = chart.seasonalStrength?.[tiStar] || "平";
    
    // 4. 提取余奴犯主
    const yunu = chart.yunuRelations || [];
    
    // 5. 提取命身宫
    const mingGong = chart.mingGongName || "子";
    const shenGong = chart.shenGongName || "子";
    
    // 6. 提取生年化曜中关于度主与命宫主的化曜
    const huaYao = chart.huaYao;
    let tiHuaYaoType = "";
    let mingGongRulerHuaYaoType = "";
    if (huaYao) {
      for (const [hType, hStar] of Object.entries(huaYao)) {
        if (hStar === tiStar) tiHuaYaoType = hType;
        if (hStar === chart.mingGongRuler) mingGongRulerHuaYaoType = hType;
      }
    }
    
    // 7. 提取 69 组相位中关于命身度主的吉凶相位
    const aspects = chart.aspects69 || [];
    const relatedAspects = aspects.filter(asp => 
      asp.starA === tiStar || asp.starB === tiStar || 
      asp.starA === "命宫" || asp.starB === "命宫" ||
      asp.starA === "身宫" || asp.starB === "身宫"
    );
    
    // 统计吉凶相位
    let auspiciousAspectsCount = 0;
    let maleficAspectsCount = 0;
    const auspiciousTypes = ["生合", "对照", "生", "合"];
    const maleficTypes = ["冲战", "克", "刑", "克制"];
    
    const aspectDetails: string[] = [];
    for (const asp of relatedAspects) {
      const isAus = auspiciousTypes.some(t => asp.relationType.includes(t) || asp.description.includes(t));
      const isMal = maleficTypes.some(t => asp.relationType.includes(t) || asp.description.includes(t));
      if (isAus) auspiciousAspectsCount++;
      if (isMal) maleficAspectsCount++;
      
      if (aspectDetails.length < 3) {
        aspectDetails.push(`[${asp.starA}]与[${asp.starB}]呈${asp.relationType}(${asp.angle.toFixed(0)}°)：${asp.description}`);
      }
    }
    
    // 8. 整合撰写【考评证据总述 (evidenceSummary)】
    let summary = `【一、命度元根与体用剖析】\n`;
    summary += `本命度主（体星）为[${tiStar}]（五行属[${tiElement}]），度躔[${chart.mingDuName || "未知"}]度。`;
    summary += `时值生月月令，度主星得四时【${tiStrength}】之气。`;
    
    if (eycn) {
      summary += `原局恩用仇难分立：生我者[${enStars.join("、") || "无"}]为恩星，同气者[${yongStars.join("、") || "无"}]为用星，`;
      summary += `克我者[${nanStars.join("、") || "无"}]为难星，我克者[${chouStars.join("、") || "无"}]为仇星。`;
      
      if (tiStrength === "旺" || tiStrength === "相") {
        summary += `体元得令乘旺，根基厚实，御难能力较强。`;
      } else {
        summary += `体星失令休囚，根源偏弱，平生极赖恩星之生扶、用星之帮护，惧难星克度。`;
      }
    }
    
    summary += `\n\n【二、余奴犯主与生流化曜】\n`;
    if (yunu.length > 0) {
      summary += `经研判，命盘内存在余奴交感：${yunu.join("；")}。余奴之曜混淆政星清纯，易主人生心性动荡或运势起落，平生当防暗疾与小人侵扰。`;
    } else {
      summary += `原局四余清净，无奴星犯主之象，体用清纯，气格端正。`;
    }
    
    if (tiHuaYaoType) {
      summary += ` 此外，本命度主[${tiStar}]化曜为天[${tiHuaYaoType}]，`;
      if (["禄", "贵", "印", "权", "福", "科"].includes(tiHuaYaoType)) {
        summary += `化吉带福，气格清高，福禄自来。`;
      } else {
        summary += `化煞值囚，运程宜守宜防。`;
      }
    }
    if (mingGongRulerHuaYaoType && mingGongRulerHuaYaoType !== tiHuaYaoType) {
      summary += `命宫主星[${chart.mingGongRuler}]化曜为天[${mingGongRulerHuaYaoType}]。`;
    }
    
    summary += `\n\n【三、空间相位吉凶交感网络】\n`;
    summary += `本命命身度躔交织出复杂的空间相位网，共含有吉星照拂相位 [${auspiciousAspectsCount}] 组，煞曜冲克相位 [${maleficAspectsCount}] 组。`;
    if (aspectDetails.length > 0) {
      summary += `其中最显著的照应交角如下：\n`;
      summary += aspectDetails.map((d, i) => `  ${i + 1}. ${d}`).join("\n");
    } else {
      summary += `原局空间相位气场清和，无显著对克。`;
    }
    
    summary += `\n\n【四、大事回测与定盘结论】\n`;
    summary += `经大运大限行度与流年流月流日执权交驰计算：`;
    if (accuracyVal === null) {
      summary += `**本次未提供历史大事回测样本**（无已知事件输入），因此不给出"定盘置信度"，也不据此断言命盘是否扎实；
`
        + `下列运限批断属学术推演，请以现实核对为准（可在大事回测/校准面板补录已发生事件后重算）。`;
    } else if (canConclude) {
      summary += `当前盘口在历史大事回测中的解释度达到 [${(accuracyVal * 100).toFixed(0)}%]，已满足置信度标准（>=55%）。命盘岁限干支、行限度数、物理流曜与人生轨迹完全契合，定盘扎实，未来流年预测置信度较高。`;
    } else {
      summary += `当前盘口在历史大事回测中的解释度仅为 [${(accuracyVal * 100).toFixed(0)}%]，尚未达到 55% 置信度基准。大限流年可能存在时辰偏离或算法偏差，请参考行运调和及校时指引。`;
    }
    
    // 9. 整合撰写【吉凶化解/行运趋避建议 (suggestedAction)】
    let action = "";
    if (accuracyVal === null) {
      action = `未提供历史大事回测样本 ⇒ 不作"已定盘"判断。建议先在校准/回测面板录入 ≥2 条已发生事件（年份+事件类型），再据解释度评估是否可断。`;
    } else if (canConclude) {
      action = `基于已核准的命盘，当前元气`;
      if (tiStrength === "旺" || tiStrength === "相") {
        action += `厚实。在行运至恩用吉曜得位之年（如化禄、化贵之流年，或流木流金临照之季），宜积极进取，把握扩张运势。`;
      } else {
        action += `偏弱，赖恩星生助。宜在岁运得恩曜护持、逢天乙贵人值守之年顺势施展；若逢难星直冲命度主、或流年化囚化印之年，需防浮沉，万事宜退守静修。`;
      }
      if (yunu.length > 0) {
        action += ` 另防余奴侵夺，运程有波折时宜修心养性，行善制煞，方得转运保安。`;
      }
    } else {
      action = `由于当前大事契合度不足 55%，生辰时辰或算法配置可能存在偏离。建议检查“候选时区坐标谱图”，若在特定时间偏离值以及特定的宿表系统下吻合率能大幅飙升，请在校时面板应用重算以对齐轨道。在此之前，运限批断仅供学术参考。`;
    }
    
    return {
      question: q,
      mainHouse: "命宫/身宫/夫妻/官禄/财帛",
      supportingHouses: ["男女", "田宅", "疾厄", "迁移"],
      bodyLifeStrength: `${tiStar}度主居于生月【${tiStrength}】位，体元${(tiStrength === "旺" || tiStrength === "相") ? "强壮" : "虚衰"}`,
      limitInteraction: `行限流年大运各涉十神神煞与流曜物理行限交织生克`,
      subjectPalaceTheme: `命躔${chart.mingDuName || "未知"}，身入${chart.shenGongName || "未知"}，体用印证`,
      // B4494：0/0 ⇒ 不裁断（此前落进"吉星三合照临"= 缺数据给吉）
      conflictResolution: describeConflictResolution(auspiciousAspectsCount, maleficAspectsCount),
      verdictGrade: accuracyVal === null ? "未定"
        : accuracyVal >= 0.85 ? "A" : accuracyVal >= 0.65 ? "B" : accuracyVal >= 0.50 ? "C" : "D",
      confidenceScore: accuracyVal === null ? null : Math.round(accuracyVal * 100),
      canConclude,
      // B4494：无样本 ≠ 契合度低于阈值
      cannotConcludeReason: describeCannotConclude(accuracyVal, canConclude),
      evidenceChain: [
        `命身垣局体用恩用仇难生克判定`,
        `生月月令十一政曜四时旺衰评定`,
        `余奴防阻状态及生流化曜校验`,
        `69组空间相位网络吉凶交感量化`,
        `流曜物理过宫及流年地支煞神引动`
      ],
      evidenceSummary: summary,
      suggestedAction: action
    };
  }

  public static checkCannotConclude(chart: AstroChart, accuracy: number | null, isCatalogLow?: boolean, isTimingWeak?: boolean): CannotConcludeInfo {
    if (isCatalogLow || isTimingWeak || accuracy === null) {
      return {
        canConclude: false,
        reason: isCatalogLow 
          ? "已核验《星命易学》规则库数量不足，无法确立有效历史大事回测，不应对生辰准确性做判定。"
          : "限年系统处于模拟试验阶段，无法进行高置信历史大事回测校验，不应对生辰准确性做判定。"
      };
    }
    const hasUncertainty = chart.bazi?.luckStartDetails?.luckStartMethod === "estimated" || accuracy < 0.50;

    return {
      canConclude: !hasUncertainty,
      reason: accuracy < 0.50 ? "历史已知事件回测解释度低于 50% 阈值，生辰准确性存疑。" : "排盘时区及大运起运未经过历史大事校验定盘。"
    };
  }
}

