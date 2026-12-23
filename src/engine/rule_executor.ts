import { AstroChart, RuleDefinition, EvidenceNode, TimingPeriod, AnnualTransitChart, TenGanHuaYao, ConditionSchemaObject, RuleVerificationStatus } from "./types.ts";
import { MANSION_CONFIG } from "./mansion_config.ts";
import { calculatePillarShensha, getTwelveChangsheng, getTenGod } from "./bazi/bazi_engine.ts";
import { BRANCHES, CLASH_MAP, TIANGAN } from "./constants.ts";
import { calculateTenGanHuaYao } from "./processor.ts";
import { getEnnYongChouNanModifier } from "./star_conjunction.ts";
// ══ B1564: 领域词→宫名归一化 ══
// 背景：annual_trigger/house_domain 类规则的 conditionSchema.domain 存在领域词写法
// （财运/财富/健康/婚姻/官运/事业/家庭/父母），而 chart.palaces 键为宫名
// （财帛/疾厄/夫妻/官禄/田宅/相貌），旧内联归一只处理「子女→男女」，
// 导致别名域词规则结构性永假（B1564 实测 46+ 条零命中）。
// 映射依据（古籍原文核实，见 docs/古籍对拍报告_B1564_20261008.md）：
// - 家庭→田宅：XMSY_VER_123/124/125/153/160 原文均为田宅宫语义
// - 父母→相貌：果老相貌宫主父母荫庇（star_palace_rules 相貌断语「得父辈荫庇/得母庇佑」）
export const DOMAIN_ALIAS: Record<string, string> = {
  "子女": "男女",   // 既有映射（十二宫体系男女宫主子女）
  "财运": "财帛",
  "财富": "财帛",
  "健康": "疾厄",
  "婚姻": "夫妻",
  "官运": "官禄",
  "事业": "官禄",
  "家庭": "田宅",
  "父母": "相貌",
};

export function normalizeDomainPalace(d: string | undefined | null): string {
  if (!d) return "";
  return d.split("|").map(p => DOMAIN_ALIAS[p] ?? p).join("|");
}


export interface RuleContext {
  chart: AstroChart;
  layer: "natal" | "limit" | "annual" | "monthly";
  year?: number;               // 目标计算流年年份
  activeLimit?: TimingPeriod;   // 当前大限
  taiSui?: string;             // 流年太岁地支 (子丑寅卯等)
  annualStars?: Record<string, { longitude: number; branchPalace: string }>; // 流年七政
  transitChart?: AnnualTransitChart; // 流曜物理行限星盘
  monthlyMonth?: number;       // 当前计算 of 流月月份 (1-12)
}

/**
 * 规则校勘标注映射：将 sourceVerification 转换为三级来源等级
 * - verified_original → verified_original（已验证原典）
 * - verified_paraphrase → traditional（传统流传）
 * - developer_note → modern_interpretation（现代解读）
 * - unverified → traditional（默认按传统流传处理）
 */
function resolveVerificationStatus(
  sourceVerification: RuleDefinition["sourceVerification"]
): RuleVerificationStatus {
  switch (sourceVerification) {
    case "verified_original":
      return "verified_original";
    case "verified_paraphrase":
      return "traditional";
    case "developer_note":
      return "modern_interpretation";
    case "unverified":
    default:
      return "traditional";
  }
}

// 星曜垣局（本垣）
const RULER_PALACE_MAP: Record<string, string[]> = {
  "太阳": ["午"],
  "太阴": ["未"],
  "火星": ["卯", "戌"],
  "水星": ["巳", "申"],
  "木星": ["寅", "亥"],
  "金星": ["辰", "酉"],
  "土星": ["子", "丑"]
};

// 计算两经度差值（考虑360度环）
function getLongitudeDiff(lon1: number, lon2: number): number {
  const diff = Math.abs(lon1 - lon2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

export function executeRule(rule: RuleDefinition, ctx: RuleContext): EvidenceNode | null {
  if (!rule.conditionSchema || rule.conditionSchema === "true") {
    return null;
  }

  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { type } = cs;
  let isMet = false;
  let facts: string[] = [];
  let scoreDelta = rule.effectSchema.scoreDelta || 0;
  /**
   * B5350 —— `confidenceBase` 有两种量纲：旧规则写 0.5（0–1），XMSY_VER_* 写 50/80/86（百分）。
   * 后续冲突消解（`confidence - 0.2`、`Math.min(1.0, confidence + 0.1)`）与
   * pattern_report（`confidence * 100`）都按 0–1 写 ⇒ 百分值会被放大 100 倍（8600%）或被夹成 1%。
   * 统一在入口归一为 0–1（`PatternMatch.confidence` 的类型注释本来就是 0–1）。
   */
  let confidence = rule.effectSchema.confidenceBase || 0.5;
  if (confidence > 1) confidence = confidence / 100;

  switch (type) {
    case "precision_guard":
      ({ isMet, facts } = executePrecisionGuard(rule, ctx));
      // 精度警示通常降低置信度，不加分
      if (isMet && rule.effectSchema.confidencePenalty) {
         confidence = Math.max(0.1, confidence - rule.effectSchema.confidencePenalty);
      }
      break;
    case "star_state":
      ({ isMet, facts } = executeStarState(rule, ctx));
      break;
    case "aspect_pattern":
      ({ isMet, facts } = executeAspectPattern(rule, ctx));
      break;
    case "house_domain":
      ({ isMet, facts } = executeHouseDomain(rule, ctx));
      break;
    case "annual_trigger":
      if (ctx.layer === "annual") {
        ({ isMet, facts } = executeAnnualTrigger(rule, ctx));
      }
      break;
    case "monthly_trigger":
      if (ctx.layer === "monthly") {
        ({ isMet, facts } = executeMonthlyTrigger(rule, ctx));
      }
      break;

    // ══ 果老星宗卷一·观星要诀 14条核心判定 ══
    case "明暗判定":
    case "升沉判定":
    case "顺逆判定":
    case "衰旺判定":
    case "掩蚀判定":
    case "冲制判定":
    case "失次判定":
    case "入垣判定":
    case "朝拱判定":
    case "夹辅判定":
    case "分会判定":
    case "引从判定":
    case "漏截判定":
    case "守岐判定":
      ({ isMet, facts, scoreDelta } = executeGuolaoAstral(rule, ctx));
      break;

    // ══ 果老星宗卷一·十二事项宫 ══
    case "妻妾宫判定": // B2489：妻妾=夫妻宫别名（果老原文妻妾宫），共用同 case
    case "夫妻宫判定":
    case "男女宫判定":
    case "财帛田宅宫判定":
    case "疾厄迁移宫判定":
    case "相貌宫判定":
    case "奴仆宫判定":
      ({ isMet, facts } = executeTwelveHouseTopic(rule, ctx));
      break;
  }

  if (isMet) {
    // 恩用仇难修正系数：每条规则的最终效果分 = 基础效果分 × 恩用仇难修正系数
    const eycnModifier = getEnnYongChouNanModifier(
      ctx.chart.ennYongChouNan,
      ctx.chart,
      {
        scoreDelta,
        layer: ctx.layer,
        targetPalace: cs.domain as string | undefined,
      }
    );
    const adjustedScoreDelta = Number((scoreDelta * eycnModifier).toFixed(2));

    return {
      ruleId: rule.ruleId,
      layer: ctx.layer,
      computedFacts: facts,
      usable: true,
      scoreDelta: adjustedScoreDelta,
      confidence,
      domain: rule.effectSchema?.aspect || rule.domain?.[0] || "综合",
      sourceVerification: rule.sourceVerification,
      verificationStatus: resolveVerificationStatus(rule.sourceVerification),
      canScore: rule.canScore
    };
  }

  return null;
}

// 1. 精度守护校验
function executePrecisionGuard(rule: RuleDefinition, ctx: RuleContext) {
  const { chart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { checks } = cs;
  let isMet = false;
  const facts: string[] = [];

  for (const check of checks ?? []) {
    if (check === "moonNearBoundary") {
      const moonLong = chart.stars["太阴"].longitude;
      const degInPalace = moonLong % 30;
      const isNearBoundary = degInPalace <= 1.0 || (30 - degInPalace) <= 1.0;
      if (isNearBoundary) {
        isMet = true;
        facts.push(`太阴居于交界敏感点 (当前宿度黄经 ${moonLong.toFixed(2)}°)`);
      }
    }
    if (check === "lifeDegreeNearBoundary") {
      const ascLong = chart.ascendantLongitude;
      const degInPalace = ascLong % 30;
      const isNearBoundary = degInPalace <= 1.0 || (30 - degInPalace) <= 1.0;
      if (isNearBoundary) {
        isMet = true;
        facts.push(`命宫上升点居于交界敏感点 (上升黄经 ${ascLong.toFixed(2)}°)`);
      }
    }
    if (check === "ephemerisFallback") {
      // 简单根据太阳太阴数据做核验
      if (!chart.solarTime) {
        isMet = true;
        facts.push("星历使用低精度平太阳时降级算法");
      }
    }
  }

  return { isMet, facts };
}

// 2. 星体落宫与状态校验
function executeStarState(rule: RuleDefinition, ctx: RuleContext) {
  const { chart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { star, isDaytime, minBrightness, isRetrograde, inPalace, inPhysicalPalaces, inRulerPalace } = cs;
  let isMet = false;
  const facts: string[] = [];

  const checkSingleStar = (starName: string): boolean => {
    const sObj = chart.stars[starName];
    if (!sObj) return false;

    // 昼夜检查
    if (isDaytime !== undefined && chart.isDaytime !== isDaytime) {
      return false;
    }
    // 亮度检查
    if (minBrightness !== undefined) {
      if (minBrightness === "明" && sObj.brightness !== "明") return false;
      if (minBrightness === "暗" && sObj.brightness === "明") return false; 
    }
    // 逆行检查
    if (isRetrograde !== undefined && sObj.isRetrograde !== isRetrograde) {
      return false;
    }
    // 事项宫检查
    if (inPalace !== undefined && sObj.derivedHouse !== inPalace) {
      return false;
    }
    // 地支宫检查
    if (inPhysicalPalaces !== undefined && !inPhysicalPalaces.includes(sObj.branchPalace || sObj.palaceName)) {
      return false;
    }
    // 本垣守护检查
    if (inRulerPalace !== undefined) {
      const allowedBranches = RULER_PALACE_MAP[starName] || [];
      const curBranch = sObj.branchPalace || sObj.palaceName;
      if (!allowedBranches.includes(curBranch)) {
        return false;
      }
    }
    return true;
  };

  if (star === "any_regulator") {
    // 寻找任何入垣星曜
    const matchStars: string[] = [];
    for (const sName of Object.keys(RULER_PALACE_MAP)) {
      if (checkSingleStar(sName)) {
        matchStars.push(sName);
      }
    }
    if (matchStars.length > 0) {
      isMet = true;
      facts.push(`政曜入垣：[${matchStars.join(", ")}] 本垣得位守护`);
    }
  } else {
    // 支持 | 分割多曜
    const starNames = star!.split("|");
    const matched = starNames.filter((s: string) => checkSingleStar(s));
    if (matched.length > 0) {
      isMet = true;
      const sObj = chart.stars[matched[0]];
      facts.push(`${matched[0]}落于[${sObj.branchPalace || sObj.palaceName}]宫(${sObj.derivedHouse})，状态：${sObj.brightness}，逆行：${sObj.isRetrograde ? "是" : "否"}`);
    }
  }

  return { isMet, facts };
}

// 3. 星曜格局（相位/互动）校验
function executeAspectPattern(rule: RuleDefinition, ctx: RuleContext) {
  const { chart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { pattern, target, stars } = cs;
  const safeStars = stars ?? [];
  let isMet = false;
  const facts: string[] = [];

  const getPalaceBranchOfTarget = (tName: string): string => {
    const realName = normalizeDomainPalace(tName);
    if (realName === "命宫") return chart.mingGongName;
    if (realName === "身宫") return chart.shenGongName;
    const p = chart.palaces[realName];
    return p ? (p.branchPalace || BRANCHES[p.index]) : "";
  };

  const getStarBranch = (sName: string): string => {
    if (sName.endsWith("宫主")) {
      const pNameRaw = sName.replace("宫主", "");
      const pName = normalizeDomainPalace(pNameRaw);
      const rStar = chart.palaces[pName]?.rulerStar;
      return rStar ? (chart.stars[rStar]?.branchPalace || chart.stars[rStar]?.palaceName || "") : "";
    }
    return chart.stars[sName]?.branchPalace || chart.stars[sName]?.palaceName || "";
  };

  if (pattern === "conjunction") {
    if (safeStars[0] === "命宫" && safeStars[1] === "身宫") {
      isMet = chart.mingGongName === chart.shenGongName;
      if (isMet) facts.push(`身命同入地支 [${chart.mingGongName}] 宫`);
    } else {
      const b1 = getStarBranch(safeStars[0]);
      const b2 = getStarBranch(safeStars[1]);
      isMet = b1 !== "" && b1 === b2;
      if (isMet) facts.push(`[${safeStars[0]}] 与 [${safeStars[1]}] 同宫于 [${b1}]`);
    }
  } 
  else if (pattern === "sandwich") {
    // 左右夹辅
    const targetBranch = getPalaceBranchOfTarget(target ?? "");
    if (targetBranch) {
      const targetIdx = BRANCHES.indexOf(targetBranch);
      const prevBranch = BRANCHES[(targetIdx - 1 + 12) % 12];
      const nextBranch = BRANCHES[(targetIdx + 1) % 12];

      const b1 = getStarBranch(safeStars[0]);
      const b2 = getStarBranch(safeStars[1]);

      isMet = (b1 === prevBranch && b2 === nextBranch) || (b1 === nextBranch && b2 === prevBranch);
      if (isMet) {
        facts.push(`[${target}] 处于地盘 [${targetBranch}] 宫，得两邻 [${prevBranch}] 与 [${nextBranch}] 的 [${safeStars[0]}/${safeStars[1]}] 夹侍`);
      }
    }
  } 
  else if (pattern === "trine") {
    // 三方对照 (三合)
    const b1 = getStarBranch(safeStars[0]) || getPalaceBranchOfTarget(safeStars[0]);
    const b2 = getStarBranch(safeStars[1]) || getPalaceBranchOfTarget(safeStars[1]);
    const b3 = getStarBranch(safeStars[2]) || getPalaceBranchOfTarget(safeStars[2]);

    if (b1 && b2 && b3) {
      const idx1 = BRANCHES.indexOf(b1);
      const idx2 = BRANCHES.indexOf(b2);
      const idx3 = BRANCHES.indexOf(b3);

      const sorted = [idx1, idx2, idx3].sort((a, b) => a - b);
      isMet = (sorted[1] - sorted[0] === 4) && (sorted[2] - sorted[1] === 4);
      if (isMet) {
        facts.push(`[${safeStars[0]}](${b1})、[${safeStars[1]}](${b2})、[${safeStars[2]}](${b3}) 三合对照，汇聚三方能量格局`);
      }
    }
  } 
  else if (pattern === "eclipse_conjunction") {
    // 蚀相：太阳/太阴 与 罗睺/计都 合相距离<=6度
    const sun = chart.stars["太阳"];
    const moon = chart.stars["太阴"];
    const rahu = chart.stars["罗睺"];
    const ketu = chart.stars["计都"];

    if (sun && moon && rahu && ketu) {
      const diffSunRahu = getLongitudeDiff(sun.longitude, rahu.longitude);
      const diffSunKetu = getLongitudeDiff(sun.longitude, ketu.longitude);
      const diffMoonRahu = getLongitudeDiff(moon.longitude, rahu.longitude);
      const diffMoonKetu = getLongitudeDiff(moon.longitude, ketu.longitude);

      const isSunEclipse = diffSunRahu <= 6.0 || diffSunKetu <= 6.0;
      const isMoonEclipse = diffMoonRahu <= 6.0 || diffMoonKetu <= 6.0;

      isMet = isSunEclipse || isMoonEclipse;
      if (isMet) {
        facts.push(`日月受掩：${isSunEclipse ? "太阳遭遇蚀星侵凌 " : ""}${isMoonEclipse ? "太阴光满遭遇薄蚀" : ""}`);
      }
    }
  } 
  else if (pattern === "clash") {
    const b1 = getStarBranch(safeStars[0]);
    const b2 = getStarBranch(safeStars[1]);
    isMet = b1 !== "" && CLASH_MAP[b1] === b2;
    if (isMet) {
      facts.push(`[${safeStars[0]}](${b1}) 与 [${safeStars[1]}](${b2}) 处于对冲位置，冷热激荡`);
    }
  } 
  else if (pattern === "conjunction_or_clash") {
    const b1 = getStarBranch(safeStars[0]);
    const b2 = getStarBranch(safeStars[1]);
    isMet = b1 !== "" && (b1 === b2 || CLASH_MAP[b1] === b2);
    if (isMet) {
      facts.push(`[${safeStars[0]}] 与 [${safeStars[1]}] 同宫或对冲于 [${b1}/${b2}] 激化磁场`);
    }
  }

  return { isMet, facts };
}

// 4. 事项十二宫状态校验
function executeHouseDomain(rule: RuleDefinition, ctx: RuleContext) {
  const { chart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { domain, check, star } = cs;
  let isMet = false;
  const facts: string[] = [];

  // 事项宫可能支持 | 分割
  const domains = (domain ?? "").split("|");

  for (const dom of domains) {
    const realDom = normalizeDomainPalace(dom);
    const pal = chart.palaces[realDom];
    if (!pal) continue;

    const rulerStar = pal.rulerStar;
    const rulerObj = chart.stars[rulerStar];

    if (check === "ruler_in_domain") {
      isMet = rulerObj && (rulerObj.derivedHouse === realDom || (realDom === "男女" && rulerObj.derivedHouse === "子女"));
      if (isMet) {
        facts.push(`宫位 [${realDom}] 的宫主星 [${rulerStar}] 回到本宫守护`);
        break;
      }
    } 
    else if (check === "star_in_domain" && star) {
      const sObj = chart.stars[star];
      isMet = sObj && (sObj.derivedHouse === realDom || (realDom === "男女" && sObj.derivedHouse === "子女"));
      if (isMet) {
        facts.push(`特定星曜 [${star}] 进入事项宫 [${realDom}]`);
        break;
      }
    } 
    else if (check === "ruler_clashed") {
      // 宫主星落宫受到凶星对冲克泄
      if (rulerObj) {
        const curBranch = rulerObj.branchPalace || rulerObj.palaceName;
        const clashBranch = CLASH_MAP[curBranch];
        // 检查对冲的地支中是否有凶曜 (火星逆行、罗计孛)
        const clashingStars = Object.entries(chart.stars).filter(([name, s]) => {
          const sBranch = s.branchPalace || s.palaceName;
          const isMalefic = name === "罗睺" || name === "计都" || name === "月孛" || (name === "火星" && s.isRetrograde);
          return sBranch === clashBranch && isMalefic;
        }).map(([name]) => name);

        isMet = clashingStars.length > 0;
        if (isMet) {
          facts.push(`[${realDom}]宫主星 [${rulerStar}] 落于 [${curBranch}] 宫受到对冲 [${clashBranch}] 宫的凶曜 [${clashingStars.join(", ")}] 刑克`);
          break;
        }
      }
    }
  }

  return { isMet, facts };
}

// 5. 流年行限触发条件校验
function executeAnnualTrigger(rule: RuleDefinition, ctx: RuleContext) {
  const { chart, taiSui, activeLimit, transitChart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { domain, check } = cs;
  let isMet = false;
  const facts: string[] = [];

  if (!taiSui) return { isMet, facts };

  if (check === "tai_sui_on_life_palace") {
    // 叠本命身命宫
    isMet = (taiSui === chart.mingGongName) || (taiSui === chart.shenGongName);
    if (isMet) {
      facts.push(`流年太岁地支 [${taiSui}] 正好重叠本命${taiSui === chart.mingGongName ? "命宫" : "身宫"}`);
    }
  } 
  else if (check === "tai_sui_clash_natal_body_life") {
    // 六冲命宫或身宫
    const lifeClash = CLASH_MAP[chart.mingGongName];
    const bodyClash = CLASH_MAP[chart.shenGongName];
    isMet = (taiSui === lifeClash) || (taiSui === bodyClash);
    if (isMet) {
      facts.push(`流年太岁地支 [${taiSui}] 对冲本命${taiSui === lifeClash ? "命宫" : "身宫"}`);
    }
  } 
  else if (check === "tai_sui_in_domain" && domain) {
    const realDom = normalizeDomainPalace(domain);
    const palBranch = chart.palaces[realDom]?.branchPalace;
    isMet = taiSui === palBranch;
    if (isMet) {
      facts.push(`流年太岁地支 [${taiSui}] 进入本命 [${realDom}] 宫`);
    }
  } 
  else if (check === "malefic_in_domain" && domain) {
    const realDom = normalizeDomainPalace(domain);
    const targetBranch = chart.palaces[realDom]?.branchPalace;
    if (targetBranch) {
      const hasLimitMalefic = activeLimit && activeLimit.palaceName === realDom && activeLimit.timing_trigger?.score_delta !== undefined && activeLimit.timing_trigger.score_delta < 0;
      
      let hasTransitMalefic = false;
      const malefics = ["火星", "土星", "罗睺", "计都", "月孛"];
      if (transitChart?.transitStars) {
        for (const [name, star] of Object.entries(transitChart.transitStars)) {
          if (malefics.includes(name)) {
            if (star.branchPalace === targetBranch || star.derivedHouseHit === realDom) {
              hasTransitMalefic = true;
              facts.push(`流曜凶星 [${name}] 物理运行叠入本命 [${realDom}] 宫`);
              break;
            }
            if (star.branchPalace === CLASH_MAP[targetBranch]) {
              hasTransitMalefic = true;
              facts.push(`流曜凶星 [${name}] 物理运行对冲本命 [${realDom}] 宫`);
              break;
            }
          }
        }
      }
      isMet = !!hasLimitMalefic || hasTransitMalefic;
    }
  } 
  else if (check === "benefic_in_domain" && domain) {
    const realDom = normalizeDomainPalace(domain);
    const targetBranch = chart.palaces[realDom]?.branchPalace;
    if (targetBranch) {
      let hasTransitBenefic = false;
      const benefics = ["木星", "金星", "太阳", "太阴"];
      if (transitChart?.transitStars) {
        for (const [name, star] of Object.entries(transitChart.transitStars)) {
          if (benefics.includes(name)) {
            if (star.branchPalace === targetBranch || star.derivedHouseHit === realDom) {
              hasTransitBenefic = true;
              facts.push(`流曜吉星 [${name}] 物理运行照临本命 [${realDom}] 宫`);
              break;
            }
          }
        }
      }
      isMet = hasTransitBenefic;
    }
  } 
  else if (check === "limit_in_weak_state") {
    if (activeLimit) {
      const palName = activeLimit.palaceName;
      const ruler = chart.palaces[palName]?.rulerStar;
      const sObj = chart.stars[ruler];
      isMet = sObj && (sObj.brightness === "暗" || sObj.isRetrograde);
      if (isMet) {
        facts.push(`行限至 [${palName}] 宫，该宫主星 [${ruler}] 休囚暗淡或呈逆行退减状态`);
      }
    }
  } 
  else if (check === "limit_in_strong_state") {
    if (activeLimit) {
      const palName = activeLimit.palaceName;
      const ruler = chart.palaces[palName]?.rulerStar;
      const sObj = chart.stars[ruler];
      isMet = sObj && sObj.brightness === "明" && !sObj.isRetrograde;
      if (isMet) {
        facts.push(`行限至 [${palName}] 宫，该宫主星 [${ruler}] 庙旺得位且行度端正`);
      }
    }
  }
  else if (check === "transit_clash_limit_ruler" && activeLimit && transitChart?.transitStars) {
    const mansionName = activeLimit.mansionName;
    const palaceName = activeLimit.palaceName;
    const mNameClean = mansionName ? mansionName.replace("宿", "") : "";
    const mansionItem = MANSION_CONFIG.CLASSICAL_LIMIT.find(m => m.name === mNameClean);
    const limitMansionRuler = mansionItem ? mansionItem.ruler : "";
    const palaceEntry = palaceName ? chart.palaces[palaceName] : null;
    const limitPalaceRuler = palaceEntry ? palaceEntry.rulerStar : "";

    const mRulerObj = chart.stars[limitMansionRuler];
    const pRulerObj = chart.stars[limitPalaceRuler];

    const malefics = ["火星", "土星", "罗睺", "计都", "月孛"];
    const checkPreciseAspect = (lon1: number, lon2: number): "conjunction" | "clash" | null => {
      const diff = Math.abs(lon1 - lon2) % 360;
      const angle = diff > 180 ? 360 - diff : diff;
      const orb = 5.0; // 5度容许度
      if (angle <= orb) return "conjunction";
      if (Math.abs(angle - 180) <= orb) return "clash";
      return null;
    };

    for (const malStar of malefics) {
      const tStar = transitChart.transitStars[malStar];
      if (!tStar) continue;

      if (mRulerObj) {
        const aspect = checkPreciseAspect(tStar.longitude, mRulerObj.longitude);
        if (aspect) {
          isMet = true;
          facts.push(`【流曜克限】流年凶曜 [${malStar}] (${tStar.longitude.toFixed(1)}°) 与大限限度主 [${limitMansionRuler}] (${mRulerObj.longitude.toFixed(1)}°) 呈 ${aspect === "conjunction" ? "相合" : "直冲"} 精确交角`);
          break;
        }
      }
      if (pRulerObj) {
        const aspect = checkPreciseAspect(tStar.longitude, pRulerObj.longitude);
        if (aspect) {
          isMet = true;
          facts.push(`【流曜克限】流年凶曜 [${malStar}] (${tStar.longitude.toFixed(1)}°) 与大限限宫主 [${limitPalaceRuler}] (${pRulerObj.longitude.toFixed(1)}°) 呈 ${aspect === "conjunction" ? "相合" : "直冲"} 精确交角`);
          break;
        }
      }
    }
  }
  else if (check === "transit_trine_limit_ruler" && activeLimit && transitChart?.transitStars) {
    const mansionName = activeLimit.mansionName;
    const palaceName = activeLimit.palaceName;
    const mNameClean = mansionName ? mansionName.replace("宿", "") : "";
    const mansionItem = MANSION_CONFIG.CLASSICAL_LIMIT.find(m => m.name === mNameClean);
    const limitMansionRuler = mansionItem ? mansionItem.ruler : "";
    const palaceEntry = palaceName ? chart.palaces[palaceName] : null;
    const limitPalaceRuler = palaceEntry ? palaceEntry.rulerStar : "";

    const mRulerObj = chart.stars[limitMansionRuler];
    const pRulerObj = chart.stars[limitPalaceRuler];

    const benefics = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
    const checkPreciseAspect = (lon1: number, lon2: number): "conjunction" | "trine" | "clash" | null => {
      const diff = Math.abs(lon1 - lon2) % 360;
      const angle = diff > 180 ? 360 - diff : diff;
      const orb = 5.0;
      if (angle <= orb) return "conjunction";
      if (Math.abs(angle - 120) <= orb) return "trine";
      if (Math.abs(angle - 180) <= orb) return "clash";
      return null;
    };

    for (const benStar of benefics) {
      const tStar = transitChart.transitStars[benStar];
      if (!tStar) continue;

      if (mRulerObj) {
        const aspect = checkPreciseAspect(tStar.longitude, mRulerObj.longitude);
        if (aspect && aspect !== "clash") { // 吉照不含冲
          isMet = true;
          facts.push(`【流曜生限】流年吉曜 [${benStar}] (${tStar.longitude.toFixed(1)}°) 与大限限度主 [${limitMansionRuler}] 呈 ${aspect === "conjunction" ? "同宫合相" : "三合拱照"} 精确交角`);
          break;
        }
      }
      if (pRulerObj) {
        const aspect = checkPreciseAspect(tStar.longitude, pRulerObj.longitude);
        if (aspect && aspect !== "clash") {
          isMet = true;
          facts.push(`【流曜生限】流年吉曜 [${benStar}] (${tStar.longitude.toFixed(1)}°) 与大限限宫主 [${limitPalaceRuler}] 呈 ${aspect === "conjunction" ? "同宫合相" : "三合拱照"} 精确交角`);
          break;
        }
      }
    }
  }
  else if (check === "transit_clash_natal_star" && cs.star && transitChart?.transitStars) {
    let targetStarName = cs.star;
    if (targetStarName === "mingDuRuler") targetStarName = chart.mingDuRuler;
    if (targetStarName === "mingGongRuler") targetStarName = chart.mingGongRuler;
    if (targetStarName.endsWith("宫主")) {
      const pNameRaw = targetStarName.replace("宫主", "");
      const pName = normalizeDomainPalace(pNameRaw);
      const rStar = chart.palaces[pName]?.rulerStar;
      if (rStar) targetStarName = rStar;
    }
    const targetStarObj = chart.stars[targetStarName];
    const malefics = ["火星", "土星", "罗睺", "计都", "月孛"];
    const checkPreciseAspect = (lon1: number, lon2: number): "conjunction" | "clash" | null => {
      const diff = Math.abs(lon1 - lon2) % 360;
      const angle = diff > 180 ? 360 - diff : diff;
      const orb = 5.0;
      if (angle <= orb) return "conjunction";
      if (Math.abs(angle - 180) <= orb) return "clash";
      return null;
    };

    if (targetStarObj) {
      for (const malStar of malefics) {
        const tStar = transitChart.transitStars[malStar];
        if (tStar) {
          const aspect = checkPreciseAspect(tStar.longitude, targetStarObj.longitude);
          if (aspect) {
            isMet = true;
            facts.push(`【流曜克原局】流曜凶星 [${malStar}] (${tStar.longitude.toFixed(1)}°) 与本命 [${targetStarName}] (${targetStarObj.longitude.toFixed(1)}°) 呈 ${aspect === "conjunction" ? "合相犯击" : "直冲对克"} 精确交角`);
            break;
          }
        }
      }
    }
  }
  else if (check === "transit_trine_natal_star" && cs.star && transitChart?.transitStars) {
    let targetStarName = cs.star;
    if (targetStarName === "mingDuRuler") targetStarName = chart.mingDuRuler;
    if (targetStarName === "mingGongRuler") targetStarName = chart.mingGongRuler;
    if (targetStarName.endsWith("宫主")) {
      const pNameRaw = targetStarName.replace("宫主", "");
      const pName = normalizeDomainPalace(pNameRaw);
      const rStar = chart.palaces[pName]?.rulerStar;
      if (rStar) targetStarName = rStar;
    }
    const targetStarObj = chart.stars[targetStarName];
    const benefics = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
    const checkPreciseAspect = (lon1: number, lon2: number): "conjunction" | "trine" | null => {
      const diff = Math.abs(lon1 - lon2) % 360;
      const angle = diff > 180 ? 360 - diff : diff;
      const orb = 5.0;
      if (angle <= orb) return "conjunction";
      if (Math.abs(angle - 120) <= orb) return "trine";
      return null;
    };

    if (targetStarObj) {
      for (const benStar of benefics) {
        const tStar = transitChart.transitStars[benStar];
        if (tStar) {
          const aspect = checkPreciseAspect(tStar.longitude, targetStarObj.longitude);
          if (aspect) {
            isMet = true;
            facts.push(`【流曜照原局】流曜吉星 [${benStar}] (${tStar.longitude.toFixed(1)}°) 与本命 [${targetStarName}] (${targetStarObj.longitude.toFixed(1)}°) 呈 ${aspect === "conjunction" ? "同宫合相" : "三合拱照"} 精确吉照`);
            break;
          }
        }
      }
    }
  }
  else if (check === "transit_shensha") {
    const yearIndex = ((ctx.year || new Date().getFullYear()) - 4) % 60;
    const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
    const transZhi = BRANCHES[(yearIndex % 12 + 12) % 12];
    const bz = chart.bazi;
    if (bz) {
      const dayGan = bz.day.gan;
      const yearZhi = bz.year.zhi;
      const dayZhi = bz.day.zhi;
      const yearGan = bz.year.gan;
      const monthZhi = bz.month.zhi;
      const transitShensha = calculatePillarShensha(transZhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi);
      
      const targetShensha = cs.shensha;
      if (Array.isArray(targetShensha)) {
        isMet = targetShensha.some(s => transitShensha.includes(s));
      } else {
        isMet = transitShensha.includes(targetShensha!);
      }
      if (isMet) {
        facts.push(`流年引动岁星神煞 [${targetShensha}]`);
      }
    }
  }
  else if (check === "transit_huayao" && cs.hua) {
    const yearIndex = ((ctx.year || new Date().getFullYear()) - 4) % 60;
    const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
    const huaTable = calculateTenGanHuaYao(transGan);
    
    let targetStarName = cs.star || "";
    if (targetStarName === "mingDuRuler") targetStarName = chart.mingDuRuler;
    if (targetStarName === "mingGongRuler") targetStarName = chart.mingGongRuler;
    if (targetStarName.endsWith("宫主")) {
      const pNameRaw = targetStarName.replace("宫主", "");
      const pName = normalizeDomainPalace(pNameRaw);
      const rStar = chart.palaces[pName]?.rulerStar;
      if (rStar) targetStarName = rStar;
    }
    
    const targetHua = cs.hua;
    const activeStar = huaTable[targetHua as keyof typeof huaTable];
    isMet = activeStar === targetStarName;
    if (isMet) {
      facts.push(`流年化曜：本命星曜 [${targetStarName}] 化为流年天[${targetHua}]星`);
    }
  }
  else if (check === "transit_aspect" && cs.starA && cs.starB && cs.aspect && transitChart?.transitStars) {
    const starA = cs.starA;
    let starB = cs.starB;
    if (starB === "mingDuRuler") starB = chart.mingDuRuler;
    if (starB === "mingGongRuler") starB = chart.mingGongRuler;
    if (starB.endsWith("宫主")) {
      const pNameRaw = starB.replace("宫主", "");
      const pName = normalizeDomainPalace(pNameRaw);
      const rStar = chart.palaces[pName]?.rulerStar;
      if (rStar) starB = rStar;
    }
    
    const tStarObj = transitChart.transitStars[starA];
    const nStarObj = chart.stars[starB];
    const aspect = cs.aspect;
    
    if (tStarObj && nStarObj) {
      const diff = Math.abs(tStarObj.longitude - nStarObj.longitude) % 360;
      const angle = diff > 180 ? 360 - diff : diff;
      const orb = 5.0;
      
      if (aspect === "conjunction" && angle <= orb) {
        isMet = true;
        facts.push(`流年飞星 [${starA}] 与本命星 [${starB}] 同宫会合`);
      } else if (aspect === "clash" && Math.abs(angle - 180) <= orb) {
        isMet = true;
        facts.push(`流年飞星 [${starA}] 直冲本命星 [${starB}]`);
      } else if (aspect === "trine" && Math.abs(angle - 120) <= orb) {
        isMet = true;
        facts.push(`流年飞星 [${starA}] 拱照本命星 [${starB}]`);
      }
    }
  }
  else if (check === "natal_shensha" && cs.shensha) {
    const bz = chart.bazi;
    const targetDomain = cs.domain;
    const realDom = normalizeDomainPalace(targetDomain);
    const targetBranch = chart.palaces[realDom]?.branchPalace;
    
    if (bz && targetBranch) {
      const dayGan = bz.day.gan;
      const yearZhi = bz.year.zhi;
      const dayZhi = bz.day.zhi;
      const yearGan = bz.year.gan;
      const monthZhi = bz.month.zhi;
      
      const natalShensha = calculatePillarShensha(targetBranch, yearZhi, dayZhi, dayGan, yearGan, monthZhi);
      const targetShensha = cs.shensha;
      if (Array.isArray(targetShensha)) {
        isMet = targetShensha.some(s => natalShensha.includes(s));
      } else {
        isMet = natalShensha.includes(targetShensha);
      }
      if (isMet) {
        facts.push(`本命 [${realDom}] 宫带神煞 [${targetShensha}]`);
      }
    }
  }

  return { isMet, facts };
}

// 6. 流月触发条件校验
function executeMonthlyTrigger(rule: RuleDefinition, ctx: RuleContext) {
  const { chart, monthlyMonth } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { domain, check } = cs;
  let isMet = false;
  const facts: string[] = [];

  if (check === "moon_trigger_fertility" && domain === "子女" && monthlyMonth !== undefined) {
    // 估算流月太阴过本命子女宫
    // 流月太阴在 12 个月内循环运转。我们可以将月度与地支进行简易相交计算：
    // 本命子女宫（地支为 palBranch）。
    const palBranch = chart.palaces["男女"]?.branchPalace || "巳";
    const palIdx = BRANCHES.indexOf(palBranch);
    // 粗略换算：流月对应地支 (流月从正月建寅开始计算，地支依次往后推)
    // 1月(正月)建寅(2), 2月建卯(3) ... 11月建子(0), 12月建丑(1)
    const monthBranchIdx = (monthlyMonth + 1) % 12;
    // 如果流月地支正好是子女宫，或者冲照子女宫，触发敏感度。
    isMet = monthBranchIdx === palIdx || CLASH_MAP[BRANCHES[monthBranchIdx]] === palBranch;
    if (isMet) {
      facts.push(`流月太阴移度至地盘 [${BRANCHES[monthBranchIdx]}] 宫，对照引动本命子女宿度`);
    }
  }

  return { isMet, facts };
}

// ═══════════════════════════════════════════════════════════
// 7. 果老星宗卷一·观星要诀——14条核心天象判定
// ═══════════════════════════════════════════════════════════

const SEVEN_STARS = ["太阳", "太阴", "木星", "火星", "土星", "金星", "水星"];

function executeGuolaoAstral(
  rule: RuleDefinition, ctx: RuleContext
): { isMet: boolean; facts: string[]; scoreDelta: number } {
  const { chart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { type } = cs;
  const baseDelta = rule.effectSchema.scoreDelta || 2;
  let isMet = false;
  const facts: string[] = [];
  let scoreDelta = 0;

  switch (type) {
    // ── 明暗：太阳昼明夜暗、太阴昼暗夜明，余星以不失度为明 ──
    case "明暗判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        let ming = false;
        if (sName === "太阳") ming = chart.isDaytime;
        else if (sName === "太阴") ming = !chart.isDaytime;
        else ming = sObj.brightness === "明";
        if (ming) {
          scoreDelta += Math.abs(baseDelta);
          facts.push(`${sName}呈明，力量充沛`);
        } else {
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}呈暗，力量减弱`);
        }
      }
      isMet = facts.length > 0;
      break;
    }

    // ── 升沉：星行度过午为升，不及午为沉 ──
    case "升沉判定": {
      const ascLon = chart.ascendantLongitude;
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const diff = (sObj.longitude - ascLon + 360) % 360;
        if (diff < 180) {
          scoreDelta += Math.abs(baseDelta);
          facts.push(`${sName}升于天顶方向，力强`);
        } else {
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}沉于地平以下，力弱`);
        }
      }
      isMet = facts.length > 0;
      break;
    }

    // ── 顺逆：星行度顺行为顺，逆行为逆 ──
    case "顺逆判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj || sName === "太阳" || sName === "太阴") continue;
        if (!sObj.isRetrograde) {
          scoreDelta += Math.abs(baseDelta);
          facts.push(`${sName}顺行，星力正向`);
        } else {
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}逆行，星力减退`);
        }
      }
      isMet = facts.length > 0;
      break;
    }

    // ── 衰旺：当令则旺，失时则衰 ──
    case "衰旺判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const isWang = sObj.brightness === "明" && !sObj.isRetrograde;
        if (isWang) {
          scoreDelta += Math.abs(baseDelta);
          facts.push(`${sName}当令旺相，力量充沛`);
        } else if (sObj.brightness === "暗" || sObj.isRetrograde) {
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}失时衰因，力量减弱`);
        }
      }
      isMet = facts.length > 0;
      break;
    }

    // ── 掩蚀：星行度被掩蚀，其光不发 ──
    case "掩蚀判定": {
      const sun = chart.stars["太阳"];
      const moon = chart.stars["太阴"];
      const rahu = chart.stars["罗睺"];
      const ketu = chart.stars["计都"];
      if (sun && rahu && ketu) {
        if (getLongitudeDiff(sun.longitude, rahu.longitude) <= 6 ||
            getLongitudeDiff(sun.longitude, ketu.longitude) <= 6) {
          isMet = true;
          scoreDelta -= Math.abs(baseDelta) * 2;
          facts.push("太阳遭罗睺/计都掩蚀，光辉不发");
        }
      }
      if (moon && rahu && ketu) {
        if (getLongitudeDiff(moon.longitude, rahu.longitude) <= 6 ||
            getLongitudeDiff(moon.longitude, ketu.longitude) <= 6) {
          isMet = true;
          scoreDelta -= Math.abs(baseDelta) * 2;
          facts.push("太阴遭罗睺/计都掩蚀，清辉受损");
        }
      }
      break;
    }

    // ── 冲制：星行度被冲制，则不为用 ──
    case "冲制判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const sBranch = sObj.branchPalace || sObj.palaceName;
        for (const [oName, oObj] of Object.entries(chart.stars)) {
          if (oName === sName) continue;
          const oBranch = oObj.branchPalace || oObj.palaceName;
          if (CLASH_MAP[sBranch] === oBranch) {
            const isMalefic = oName === "火星" || oName === "土星" ||
              oName === "罗睺" || oName === "计都" || oName === "月孛";
            if (isMalefic) {
              isMet = true;
              scoreDelta -= Math.abs(baseDelta);
              facts.push(`${sName}(${sBranch})被${oName}(${oBranch})冲制，星力受限`);
            }
          }
        }
      }
      break;
    }

    // ── 失次：星行度失次，则不居其位 ──
    case "失次判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const allowed = RULER_PALACE_MAP[sName] || [];
        const curBranch = sObj.branchPalace || sObj.palaceName;
        if (allowed.length > 0 && !allowed.includes(curBranch)) {
          isMet = true;
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}失次，不在本垣(${allowed.join("/")})，居于${curBranch}宫`);
        }
      }
      break;
    }

    // ── 入垣：星入本垣，则为得地 ──
    case "入垣判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const allowed = RULER_PALACE_MAP[sName] || [];
        const curBranch = sObj.branchPalace || sObj.palaceName;
        if (allowed.includes(curBranch)) {
          isMet = true;
          scoreDelta += Math.abs(baseDelta) * 2;
          facts.push(`${sName}入垣(${curBranch})，得地力强`);
        }
      }
      break;
    }

    // ── 朝拱：星有朝拱，则为有援 ──
    case "朝拱判定": {
      const sun = chart.stars["太阳"];
      const moon = chart.stars["太阴"];
      if (sun) {
        const chaoStars: string[] = [];
        for (const sName of SEVEN_STARS) {
          if (sName === "太阳") continue;
          const sObj = chart.stars[sName];
          if (!sObj) continue;
          const diff = getLongitudeDiff(sObj.longitude, sun.longitude);
          if (Math.abs(diff - 120) <= 8 || diff <= 8) chaoStars.push(sName);
        }
        if (chaoStars.length >= 2) {
          isMet = true;
          scoreDelta += Math.abs(baseDelta) * 2;
          facts.push(`众星朝拱太阳：[${chaoStars.join("、")}]，太阳得援`);
        }
      }
      if (moon) {
        const gongStars: string[] = [];
        for (const sName of SEVEN_STARS) {
          if (sName === "太阴") continue;
          const sObj = chart.stars[sName];
          if (!sObj) continue;
          const diff = getLongitudeDiff(sObj.longitude, moon.longitude);
          if (Math.abs(diff - 120) <= 8 || diff <= 8) gongStars.push(sName);
        }
        if (gongStars.length >= 2) {
          isMet = true;
          scoreDelta += Math.abs(baseDelta) * 2;
          facts.push(`众星朝拱太阴：[${gongStars.join("、")}]，太阴得援`);
        }
      }
      break;
    }

    // ── 夹辅：星有夹辅，则为有护 ──
    case "夹辅判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const sBranch = sObj.branchPalace || sObj.palaceName;
        const idx = BRANCHES.indexOf(sBranch);
        if (idx < 0) continue;
        const prevBranch = BRANCHES[(idx - 1 + 12) % 12];
        const nextBranch = BRANCHES[(idx + 1) % 12];
        const hasLeft = Object.entries(chart.stars).some(([n, s]) =>
          n !== sName && (s.branchPalace || s.palaceName) === prevBranch);
        const hasRight = Object.entries(chart.stars).some(([n, s]) =>
          n !== sName && (s.branchPalace || s.palaceName) === nextBranch);
        if (hasLeft && hasRight) {
          isMet = true;
          scoreDelta += Math.abs(baseDelta) * 2;
          facts.push(`${sName}(${sBranch})得左右夹辅，受护卫`);
        }
      }
      break;
    }

    // ── 分会：星有分会，则为有应 ──
    case "分会判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const sBranch = sObj.branchPalace || sObj.palaceName;
        const sameBranch = Object.entries(chart.stars).filter(([n, s]) =>
          n !== sName && (s.branchPalace || s.palaceName) === sBranch).map(([n]) => n);
        if (sameBranch.length >= 2) {
          isMet = true;
          scoreDelta += Math.abs(baseDelta);
          facts.push(`${sName}与[${sameBranch.join("、")}]同宫分会，星力汇聚`);
        }
      }
      break;
    }

    // ── 引从：星有引从，则为有从 ──
    case "引从判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const sBranch = sObj.branchPalace || sObj.palaceName;
        const idx = BRANCHES.indexOf(sBranch);
        if (idx < 0) continue;
        const prevBranch = BRANCHES[(idx - 1 + 12) % 12];
        const nextBranch = BRANCHES[(idx + 1) % 12];
        const leadStar = Object.entries(chart.stars).find(([n, s]) =>
          n !== sName && (s.branchPalace || s.palaceName) === nextBranch);
        const followStar = Object.entries(chart.stars).find(([n, s]) =>
          n !== sName && (s.branchPalace || s.palaceName) === prevBranch);
        if (leadStar && followStar) {
          isMet = true;
          scoreDelta += Math.abs(baseDelta) * 2;
          facts.push(`${sName}前引(${leadStar[0]})后从(${followStar[0]})，得随从`);
        }
      }
      break;
    }

    // ── 漏截：星有漏截，则为有漏 ──
    case "漏截判定": {
      const ziQi = chart.stars["紫气"];
      const yueBo = chart.stars["月孛"];
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        if (ziQi && getLongitudeDiff(sObj.longitude, ziQi.longitude) <= 3) {
          isMet = true;
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}被紫气截漏，星力受损`);
        }
        if (yueBo && getLongitudeDiff(sObj.longitude, yueBo.longitude) <= 3) {
          isMet = true;
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}被月孛截漏，星力受干扰`);
        }
      }
      break;
    }

    // ── 守岐：星有守岐，则为有界 ──
    case "守岐判定": {
      for (const sName of SEVEN_STARS) {
        const sObj = chart.stars[sName];
        if (!sObj) continue;
        const degInPalace = sObj.longitude % 30;
        if (degInPalace <= 1.0 || (30 - degInPalace) <= 1.0) {
          isMet = true;
          scoreDelta -= Math.abs(baseDelta);
          facts.push(`${sName}守岐于宫位交界(${sObj.longitude.toFixed(2)}°)，状态敏感摇摆`);
        }
      }
      break;
    }
  }

  return { isMet, facts, scoreDelta };
}

// ═══════════════════════════════════════════════════════════
// 8. 果老星宗卷一·十二事项宫专题判定
// ═══════════════════════════════════════════════════════════

function executeTwelveHouseTopic(rule: RuleDefinition, ctx: RuleContext): { isMet: boolean; facts: string[] } {
  const { chart } = ctx;
  const cs = rule.conditionSchema as ConditionSchemaObject;
  const { type } = cs;

  const HOUSE_MAP: Record<string, string[]> = {
    "妻妾宫判定": ["夫妻"], // B2489：妻妾=夫妻宫别名（果老原文），同一宫位语义
    "夫妻宫判定": ["夫妻"],
    "男女宫判定": ["男女"],
    "财帛田宅宫判定": ["财帛", "田宅"],
    "疾厄迁移宫判定": ["疾厄", "迁移"],
    "相貌宫判定": ["相貌"],
    "奴仆宫判定": ["奴仆"],
  };

  const houseNames = HOUSE_MAP[type ?? ""] || [];
  let isMet = false;
  const facts: string[] = [];

  for (const hName of houseNames) {
    const palace = chart.palaces[hName];
    if (!palace) continue;
    const rulerStar = palace.rulerStar;
    const rulerObj = chart.stars[rulerStar];

    if (rulerObj) {
      const rulerBranch = rulerObj.branchPalace || rulerObj.palaceName;
      const palaceBranch = palace.branchPalace || BRANCHES[palace.index];
      const isRulerInPalace = rulerBranch === palaceBranch;
      const isRulerBright = rulerObj.brightness === "明";
      const isClashed = CLASH_MAP[rulerBranch] !== undefined &&
        Object.entries(chart.stars).some(([n, s]) =>
          (s.branchPalace || s.palaceName) === CLASH_MAP[rulerBranch] &&
          ["火星", "土星", "罗睺", "计都", "月孛"].includes(n));

      if (isRulerInPalace) {
        facts.push(`[${hName}]宫主[${rulerStar}]归位守护于[${rulerBranch}]宫`);
      } else {
        facts.push(`[${hName}]宫主[${rulerStar}]落于[${rulerBranch}]宫`);
      }
      if (isRulerBright) {
        facts.push(`[${hName}]宫主[${rulerStar}]明亮有力`);
      }
      if (isClashed) {
        facts.push(`[${hName}]宫主[${rulerStar}]受到凶曜冲克`);
      }
      isMet = true;
    } else {
      facts.push(`[${hName}]宫主星[${rulerStar}]数据缺失`);
    }
  }

  return { isMet, facts };
}
