import { AstroChart, AnnualEvidence, EvidenceNode, SystemVersionConfig, TimingPeriod, AnnualTransitChart, SCORABLE_VERIFICATIONS } from "./types.ts";
import { ALL_SCORABLE_RULES } from "./rule_base.ts";
import { executeRule } from "./rule_executor.ts";
import { calculateAnnualTransitChart, calculateTenGanHuaYao } from "./processor.ts";
import { getTwelveChangsheng, getTenGod, calculatePillarShensha, ZHI_CANG_GAN } from "./bazi/bazi_engine.ts";
import { BRANCHES, TIANGAN } from "./constants.ts";

/**
 * 构建流年多层证据链
 * 
 * P0-3 修正：加入 config 参数，每年调用 calculateAnnualTransitChart() 获取
 * 真实流年七政四余行度，并将 transitChart/annualStars 写入执行上下文，
 * 确保 executeRule() 中的 annual_trigger 逻辑能真正使用流年星位而非仅依赖太岁地支。
 */
export function buildAnnualEvidence(
  chart: AstroChart,
  limitTimeline: TimingPeriod[],
  targetYears: number[],
  config?: SystemVersionConfig
): AnnualEvidence[] {
  return targetYears.map(year => {
    const yearLimit = limitTimeline?.find((t: TimingPeriod) => year >= t.startAge + (new Date(chart.birthTime).getFullYear()) && year < t.endAge + (new Date(chart.birthTime).getFullYear()) + 1);
    const isSimulated =
      !yearLimit ||
      yearLimit.timelineType === "SIMULATED_PLACEHOLDER" ||
      yearLimit.timelineType === "XMSY_LIMIT_V1_EXPERIMENTAL" ||
      yearLimit.usableForHighConfidencePrediction === false;

    // 1. 计算流年太岁地支 (1984年为甲子年)
    const baseYear = 1984;
    const diff = (year - baseYear) % 12 + (year < baseYear ? 12 : 0);
    const taiSuiBranch = BRANCHES[(diff % 12 + 12) % 12];

    // 2. 计算流年七政四余行度（P0-3 新增）
    // NOTE: 此处真正接入星历计算，让 annual_trigger 规则能使用流年星位
    let transitChart: AnnualTransitChart | null = null;
    try {
      transitChart = calculateAnnualTransitChart(year, chart, config);
    } catch (err) {
      // 星历计算失败时降级，仍可输出太岁地支证据
      console.warn(`[annual_evidence_engine] Failed to calculate transit chart for year ${year}:`, err);
    }

    const ctx = {
      chart,
      layer: "annual" as const,
      year,
      taiSui: taiSuiBranch,
      activeLimit: yearLimit,
      // P0-3 新增：流年七政四余星位（transitChart 失败时为 undefined）
      transitChart: transitChart ?? undefined,
      annualStars: transitChart?.transitStars ?? undefined
    };

    // 3. 遍历规则库中属于流年的触发规则并运行
    const annualEvNodes: EvidenceNode[] = [];
    for (const rule of ALL_SCORABLE_RULES) {
      if (rule.canScore && SCORABLE_VERIFICATIONS.has(rule.sourceVerification) && typeof rule.conditionSchema !== "string" && rule.conditionSchema?.type === "annual_trigger") {
        const node = executeRule(rule, ctx);
        if (node) {
          annualEvNodes.push(node);
        }
      }
    }

    // 4. 计算大限证据 (仅当非实验模型时输出)
    const limitEvidence: EvidenceNode[] = isSimulated ? [] : [{
      ruleId: "XMSY_LIMIT_REAL_001",
      layer: "limit",
      computedFacts: [`大限行至 [${yearLimit.palaceName}] 宫限`],
      usable: true,
      scoreDelta: (yearLimit.timing_trigger?.score_delta ?? 5) / 100,
      confidence: yearLimit.timing_trigger?.confidence || 0.8
    }];

    // 5. 合并本命相关证据
    const natalEvidence = ((chart.fertility?.miscarriageRiskSignal ?? 0) > 40) ? [{
      ruleId: "XMSY_VER_006_NATAL",
      layer: "natal" as const,
      computedFacts: ["本命身命受刑克，子女胎气存在本命预警"],
      usable: true,
      scoreDelta: -0.1,
      confidence: 0.8
    }] : [];

    // 6. 整合计算评分与方向
    let supportScore = 0;
    let riskScore = 0;

    for (const node of annualEvNodes) {
      if (node.scoreDelta > 0) {
        supportScore += node.scoreDelta;
      } else {
        riskScore += Math.abs(node.scoreDelta);
      }
    }

    let finalDirection: "吉" | "凶" | "动而不稳" | "不可断" = "不可断";
    let combinedConf = 0;

    if (annualEvNodes.length > 0) {
      const netScore = supportScore - riskScore;
      if (netScore > 0.05) {
        finalDirection = "吉";
      } else if (netScore < -0.05) {
        if (annualEvNodes.some(n => n.ruleId === "XMSY_VER_011" || n.ruleId === "XMSY_VER_015")) {
          finalDirection = "动而不稳";
        } else {
          finalDirection = "凶";
        }
      } else {
        finalDirection = "动而不稳";
      }
      combinedConf = annualEvNodes.reduce((sum: number, n) => sum + n.confidence, 0) / annualEvNodes.length;
    } else {
      finalDirection = "不可断";
      combinedConf = 0;
    }

    const yearIndex = (year - 4) % 60;
    const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
    const transZhi = BRANCHES[(yearIndex % 12 + 12) % 12];

    let annualTenDeity = "比肩";
    let annualTwelveChangsheng = "平";
    let annualShensha: string[] = [];
    let annualHuaYao = calculateTenGanHuaYao(transGan);

    const bz = chart.bazi;
    if (bz) {
      const dayGan = bz.day.gan;
      const yearZhi = bz.year.zhi;
      const dayZhi = bz.day.zhi;
      const yearGan = bz.year.gan;
      const monthZhi = bz.month.zhi;

      annualTenDeity = getTenGod(dayGan, transGan);
      annualTwelveChangsheng = getTwelveChangsheng(dayGan, transZhi);
      annualShensha = calculatePillarShensha(transZhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi);
    }

    const fourLimits: string[] = [];
    const eycn = chart.ennYongChouNan;
    if (eycn) {
      const checkRuler = (stars: string[]) => {
        return stars.map(s => {
          if (eycn.enStars.includes(s)) return `${s}(恩星吉)`;
          if (eycn.nanStars.includes(s)) return `${s}(难星凶)`;
          if (eycn.yongStars.includes(s)) return `${s}(用星平)`;
          if (eycn.chouStars.includes(s)) return `${s}(仇星克)`;
          return s;
        }).join('/');
      };
      fourLimits.push(`春季限 (立春起)：${checkRuler(["木星", "紫气"])}执权`);
      fourLimits.push(`夏季限 (立夏起)：${checkRuler(["火星", "罗睺"])}执权`);
      fourLimits.push(`秋季限 (立秋起)：${checkRuler(["金星"])}执权`);
      fourLimits.push(`冬季限 (立冬起)：${checkRuler(["水星", "月孛"])}执权`);
    } else {
      fourLimits.push("春季限 (立春起)：木星/紫气执权");
      fourLimits.push("夏季限 (立夏起)：火星/罗睺执权");
      fourLimits.push("秋季限 (立秋起)：金星执权");
      fourLimits.push("冬季限 (立冬起)：水星/月孛执权");
    }

    let monthlyLimitPalace = "无";
    if (bz) {
      const birthMonthNum = (BRANCHES.indexOf(bz.month.zhi) - 2 + 12) % 12 + 1;
      const taiSuiIdx = BRANCHES.indexOf(taiSuiBranch);
      const janIdx = (taiSuiIdx - (birthMonthNum - 1) + 12) % 12;
      const janBranch = BRANCHES[janIdx];
      monthlyLimitPalace = `起于流年太岁宫[${taiSuiBranch}]，正月落入[${janBranch}]宫，逐月顺行。`;
    }

    const natalSun = chart.stars["太阳"];
    const dailyMansion = natalSun 
      ? `流日限随太阳每日行度运转。本年太阳于生辰月日返驾本命躔度，落入[${natalSun.mansionName}宿] ${natalSun.mansionDegreeIn宿.toFixed(2)}度。`
      : "流日限随太阳每日行度步进。";

    return {
      year,
      eventType: finalDirection === "凶" ? "HEALTH_EVENT" : (finalDirection === "吉" ? "CAREER_RISE" : "GENERAL"),
      domain: "综合",
      natalEvidence,
      limitEvidence,
      annualEvidence: annualEvNodes,
      monthlyEvidence: [],
      supportScore: Number(supportScore.toFixed(2)),
      riskScore: Number(riskScore.toFixed(2)),
      finalDirection,
      confidence: Number(combinedConf.toFixed(2)),
      annualTenDeity,
      annualTwelveChangsheng,
      annualShensha,
      annualHuaYao,
      fourLimits,
      monthlyLimitPalace,
      dailyMansion
    };
  });
}
