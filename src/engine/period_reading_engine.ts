/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Lifespan Orbit Period Reading Engine (一生星轨流转逐运逐年批断引擎)
 */

import { AstroChart, TimingPeriod, FullPeriodReading, LimitPeriodReading, AnnualDomainReading, EvidenceNode, EventType, AnnualTransitChart, KnownHistoryEvent, TenGanHuaYao, LimitPeriodSummary, RealityContext, SystemVersionConfig, RuleDefinition, MansionSystemVal, EventInferenceResult, SCORABLE_VERIFICATIONS } from "./types.ts";
import { ALL_SCORABLE_RULES } from "./rule_base.ts";
import { executeRule } from "./rule_executor.ts";
import { EventInferenceEngine } from "./event_inference_engine.ts";
import { analyzeDomainForYear } from "./domain_specific_engines.ts";
import { calculateTenGanHuaYao } from "./processor.ts";
import { getTenGod, getTwelveChangsheng, calculatePillarShensha } from "./bazi/bazi_engine.ts";
import { MANSION_CONFIG, MansionDetail } from "./mansion_config.ts";
import { BRANCHES, CLASH_MAP, TIANGAN } from "./constants.ts";
import { generateDetailedAnnualReading } from "./annual_detailed_reading.ts";

const BRANCH_ELEMENTS: Record<string, string> = {
  "子": "水", "亥": "水",
  "寅": "木", "卯": "木",
  "巳": "火", "午": "火",
  "申": "金", "酉": "金",
  "辰": "土", "戌": "土", "丑": "土", "未": "土"
};

function getMansionElement(mansionName: string, system: string = "CLASSICAL_LIMIT"): string {
  const name = mansionName.replace("宿", "").trim();
  const list = MANSION_CONFIG[system as MansionSystemVal] || MANSION_CONFIG.CLASSICAL_LIMIT;
  const match = list.find((m: MansionDetail) => m.name === name);
  if (!match) return "";
  const rawElement = match.element;
  if (rawElement === "日") return "火";
  if (rawElement === "月") return "水";
  return rawElement;
}

export function getMansionRuler(mansionName: string, mansionSystem: string = "CLASSICAL_LIMIT"): string {
  const name = mansionName.replace("宿", "");
  const list = MANSION_CONFIG[mansionSystem as MansionSystemVal] || MANSION_CONFIG.CLASSICAL_LIMIT;
  const match = list.find((m: MansionDetail) => m.name === name);
  return match ? match.ruler : "";
}

export function generateLimitPeriodSummary(chart: AstroChart, limit: TimingPeriod, birthYear: number): LimitPeriodSummary {
  const HEXAGONAL_ALLIANCE: Record<string, string> = {
    "子": "丑", "丑": "子", "寅": "亥", "亥": "寅", "卯": "戌", "戌": "卯",
    "辰": "酉", "酉": "辰", "巳": "申", "申": "巳", "午": "未", "未": "午"
  };
  const HARM_MAP: Record<string, string> = {
    "子": "未", "未": "子", "丑": "午", "午": "丑", "寅": "巳", "巳": "寅",
    "卯": "辰", "辰": "卯", "申": "亥", "亥": "申", "酉": "戌", "戌": "酉"
  };

  const palaceEntry = chart.palaces[limit.palaceName];
  const limitBranch = palaceEntry?.branchPalace || "";
  const mingGongBranch = chart.mingGongName || "";
  const rulerStar = palaceEntry?.rulerStar || "";

  // 1. 大限宫位星主庙旺/陷落状态
  let palaceLordsStatus = "";
  if (rulerStar) {
    const rulerStarPos = chart.stars[rulerStar];
    const brightness = rulerStarPos?.brightness || "半";
    const statusText = brightness === "明" 
      ? "庙旺得地，气场强旺，逢凶化吉，能有效提升此大限的运势高度与抗风险能力" 
      : brightness === "暗" 
        ? "陷落低迷，气场暗淡，易受运限环境或外界力量克制压迫，行事宜防缩防守" 
        : "平顺稳健，气场平衡，行运多显守成守静，宜稳步推进";
    palaceLordsStatus = `【${limit.palaceName}主星${rulerStar}】在命盘中处于${brightness === "明" ? "庙旺" : brightness === "暗" ? "陷落" : "平和"}之地（${statusText}）。`;
  } else {
    palaceLordsStatus = `未探测到明确的宫主守护星曜，以大限行度宫垣之本命干支气场为主进行判定。`;
  }

  // 2. 大限宫位与本命命宫的冲合关系
  let clashHarmRelation = "";
  if (limitBranch && mingGongBranch) {
    if (limitBranch === mingGongBranch) {
      clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫重叠（伏吟）。此乃人生轨迹重塑、体悟自我之限运，凡事亲历亲为，责任重大，主运势有深刻的内省与转折意味。`;
    } else if (CLASH_MAP[limitBranch] === mingGongBranch) {
      clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫六冲。冲则动荡不宁，主此大运生活环境、职业方向或思想心性面临震荡与变革，宜以柔克刚，防变故之伤。`;
    } else {
      const limitIdx = BRANCHES.indexOf(limitBranch);
      const mingIdx = BRANCHES.indexOf(mingGongBranch);
      const diff = (limitIdx - mingIdx + 12) % 12;
      
      if (diff === 4 || diff === 8) {
        clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫呈三合拱照之象。运势气场和顺交感，行事易得贵人暗中引路，合作多成，少遇阻隔，为开拓进取之佳运。`;
      } else if (HEXAGONAL_ALLIANCE[limitBranch] === mingGongBranch) {
        clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫暗合。气场融洽，利于在稳定中积累声誉或财富，多有隐秘的福泽与资源相助。`;
      } else if (HARM_MAP[limitBranch] === mingGongBranch) {
        clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫相害。防小人妒忌牵绊、骨肉不和或身体劳损，宜保持警惕，避开无谓的人际纠纷。`;
      } else if (diff === 3 || diff === 9) {
        clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫相刑。刑主口舌、纠纷或规则束缚，运势多有滞碍，忌违法规、忌意气之争。`;
      } else {
        clashHarmRelation = `大限宫垣[${limitBranch}]与本命命宫气场顺行交感，属于常规轨道循序渐进的流转，无剧烈冲害。`;
      }
    }
  } else {
    clashHarmRelation = `命盘命宫地支未探测，无法分析大限与命宫的刑冲化合。`;
  }

  // 3. 总体吉凶方向 (体用生克、恩难判定)
  let overallDirection = "";
  const eycn = chart.ennYongChouNan;
  const mansionRuler = getMansionRuler(limit.mansionName, chart.mansionSystem || "CLASSICAL_LIMIT");

  let lordRoleText = "";
  let mansionRoleText = "";

  if (eycn && rulerStar) {
    if (eycn.enStars.includes(rulerStar)) lordRoleText = "恩星吉庆，主生扶庇佑";
    else if (eycn.nanStars.includes(rulerStar)) lordRoleText = "难星克伐，主阻碍压力";
    else if (eycn.chouStars.includes(rulerStar)) lordRoleText = "仇星牵绊，主小人与滞涩";
    else if (eycn.yongStars.includes(rulerStar)) lordRoleText = "用星平顺，主常规发挥";
    else if (rulerStar === chart.mingDuRuler) lordRoleText = "命度主星，为一身气运关键";
  }

  if (eycn && mansionRuler) {
    if (eycn.enStars.includes(mansionRuler)) mansionRoleText = "恩星执掌度度，步步生莲";
    else if (eycn.nanStars.includes(mansionRuler)) mansionRoleText = "难星执掌度度，步步承压";
    else if (eycn.chouStars.includes(mansionRuler)) mansionRoleText = "仇星暗克度度，需防陷阱";
    else if (eycn.yongStars.includes(mansionRuler)) mansionRoleText = "用星随步，谋事在人";
    else if (mansionRuler === chart.mingDuRuler) mansionRoleText = "命度主执令，运势关乎根本";
  }

  const parts = [];
  if (lordRoleText) parts.push(`【宫垣气场】：大限宫主[${rulerStar}]为本命${lordRoleText}。`);
  if (mansionRoleText) parts.push(`【度数行经】：限度宿主[${mansionRuler}]为本命${mansionRoleText}。`);

  // 二十八宿度宫体用生克判定
  const duElement = getMansionElement(limit.mansionName, chart.mansionSystem || "CLASSICAL_LIMIT");
  const gongElement = BRANCH_ELEMENTS[limitBranch] || "";
  if (duElement && gongElement) {
    let shengKeRelation = "";
    let shengKeCritique = "";
    if (duElement === gongElement) {
      shengKeRelation = "宫度同气";
      shengKeCritique = "宫度同气，行运平稳守常，根基稳固，利于休养生息或在现有基础上稳步守成。";
    } else {
      const sheng: Record<string, string> = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
      const ke: Record<string, string> = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };

      if (sheng[duElement] === gongElement) {
        shengKeRelation = "度生宫为吉";
        shengKeCritique = "度生宫为吉（用生体），外部机遇能契合自身宫垣环境，主得外力生扶，开拓多成，谋望顺利。";
      } else if (sheng[gongElement] === duElement) {
        shengKeRelation = "宫生度为泄";
        shengKeCritique = "宫生度为泄（体生用），自身精力与能量向外宣泄损耗，主劳碌奔波，事务繁重，多劳少得。";
      } else if (ke[duElement] === gongElement) {
        shengKeRelation = "度克宫为煞";
        shengKeCritique = "度克宫为煞（用克体），此乃行限大忌，自身环境遭受外界强烈冲突克伐，防疾病意外、血光之灾或突发变故，凡事宜谨言慎行。";
      } else if (ke[gongElement] === duElement) {
        shengKeRelation = "宫克度为泄";
        shengKeCritique = "宫克度为泄（体克用），行限多显受制受压，外部助力微薄而阻碍重重，容易事倍功半，宜蛰伏蓄势。";
      }
    }
    parts.push(`【度宫生克】：大限躔度[${limit.mansionName}]属${duElement}，落宫[${limit.palaceName}]（${limitBranch}）属${gongElement}，两气交感为【${shengKeRelation}】。${shengKeCritique}`);
  }

  // 八字十神大限运势、十二长生大限强弱判定
  if (limit.limitTenDeity || limit.limitTwelveChangsheng) {
    const deityText = limit.limitTenDeity ? `大限在八字十神上行[${limit.limitTenDeity}]运` : "";
    const changsheng = limit.limitTwelveChangsheng || "";
    let strengthText = "";
    let strengthCritique = "";

    if (["长生", "临官", "帝旺"].includes(changsheng)) {
      strengthText = "强旺";
      strengthCritique = "大运承载力充沛，身心机能与行运能量处于高位，有利于攻坚克难、大刀阔斧开拓事业。";
    } else if (["死", "墓", "绝"].includes(changsheng)) {
      strengthText = "衰微";
      strengthCritique = "大运承载力偏弱，自身气势与抗压能力处于低谷，易感疲惫或力不从心，宜休养防守，防过度透支。";
    } else {
      strengthText = "平顺";
      strengthCritique = "大运承载力中等平和，气势循序渐进，宜顺应环境，在平稳中谋求成长。";
    }

    const baziPart = `【八字大运】：${deityText}${limit.limitTwelveChangsheng ? `${deityText ? '，' : ''}十二长生运临[${changsheng}]之地（气运${strengthText}）` : ""}。${strengthCritique}`;
    parts.push(baziPart);
  }

  if (eycn && rulerStar && mansionRuler) {
    const isLordAuspicious = eycn.enStars.includes(rulerStar) || eycn.yongStars.includes(rulerStar) || rulerStar === chart.mingDuRuler;
    const isMansionAuspicious = eycn.enStars.includes(mansionRuler) || eycn.yongStars.includes(mansionRuler) || mansionRuler === chart.mingDuRuler;
    
    if (isLordAuspicious && isMansionAuspicious) {
      parts.push("【体用总结】：宫度皆吉，此大限总体气场温润上扬，虽有小阻，皆能逢凶化吉，利于事业和家业的积聚。");
    } else if (!isLordAuspicious && !isMansionAuspicious) {
      parts.push("【体用总结】：宫度重叠受克，此大限整体基调较为沉重，防意外波折或财物流损，宜静守韬光，不宜盲目扩张。");
    } else {
      parts.push("【体用总结】：宫度吉凶互见，体用参半，大势多显起伏震荡，虽有机遇亦伴随挑战，利于稳扎稳打。");
    }
  } else {
    parts.push("【体用总结】：本命恩难体用气场未完全识别，以命限五行生克作为吉凶参考基准。");
  }
  overallDirection = parts.join("\n");

  // 4. 重点年份预警
  const warningYears: string[] = [];
  const startYear = birthYear + limit.startAge;
  const endYear = birthYear + limit.endAge;

  for (let year = startYear; year <= endYear; year++) {
    const age = year - birthYear;
    if (age < 0) continue;

    const taiSuiBranch = BRANCHES[((year - 1984) % 12 + 12) % 12];
    
    // 太岁值限宫
    if (taiSuiBranch === limitBranch) {
      warningYears.push(`公元${year}年（${age}岁）：岁君太岁[${taiSuiBranch}]临大限宫。岁限伏吟，主此年面临环境动荡、重组或人生转折性决断，切忌冲动。`);
    }
    // 太岁冲限宫
    if (CLASH_MAP[taiSuiBranch] === limitBranch) {
      warningYears.push(`公元${year}年（${age}岁）：流年太岁[${taiSuiBranch}]对冲大限宫。岁运对冲，主震荡不稳、奔波出外、家宅或工作环境防有变动，宜守静避险。`);
    }

    // 天干化曜凶曜预警
    const yearIndex = (year - 4) % 60;
    const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
    const annualHuaYao = calculateTenGanHuaYao(transGan);

    if (rulerStar && (annualHuaYao.刑 === rulerStar || annualHuaYao.囚 === rulerStar)) {
      warningYears.push(`公元${year}年（${age}岁）：大限宫主星[${rulerStar}]化为流年【${annualHuaYao.刑 === rulerStar ? "刑" : "囚"}】星。需防合约纠纷、财物受阻或官非口舌之扰。`);
    }
    if (mansionRuler && (annualHuaYao.刑 === mansionRuler || annualHuaYao.囚 === mansionRuler)) {
      warningYears.push(`公元${year}年（${age}岁）：大限宿度主[${mansionRuler}]化为流年【${annualHuaYao.刑 === mansionRuler ? "刑" : "囚"}】星。谋事防受挫阻，人际同侪交往防被掣肘。`);
    }
  }

  if (warningYears.length === 0) {
    warningYears.push("此大限内岁曜交感平顺，暂无太岁伏吟对冲或主星化凶之特大变动年份。");
  }

  return {
    palaceLordsStatus,
    clashHarmRelation,
    overallDirection,
    warningYears
  };
}

function getRuleDomains(rule: RuleDefinition): string[] {
  const domains = new Set<string>();
  if (rule.domain && typeof rule.domain === "string") {
    domains.add(rule.domain);
  } else if (rule.domain && Array.isArray(rule.domain)) {
    rule.domain.forEach((d: string) => domains.add(d));
  }
  if (rule.effectSchema?.aspect) {
    domains.add(rule.effectSchema.aspect);
  }
  // 统一映射到 10 大运限领域名
  const normalized = Array.from(domains).map(d => {
    if (d === "财运" || d === "财帛" || d === "财富") return "财富";
    if (d === "夫妻" || d === "婚姻") return "婚姻";
    if (d === "子息" || d === "男女" || d === "子女") return "子女";
    if (d === "官运" || d === "事业" || d === "官禄") return "官运";
    if (d === "田宅" || d === "家庭") return "家庭";
    if (d === "疾厄" || d === "健康") return "健康";
    if (d === "父母" || d === "相貌") return "父母";
    if (d === "兄弟") return "兄弟";
    if (d === "迁移") return "迁移";
    return d;
  });
  return Array.from(new Set(normalized));
}

export function compileFullPeriodReading(
  chart: AstroChart,
  timeline: TimingPeriod[],
  birthYear: number,
  reality?: RealityContext,
  config?: SystemVersionConfig,
  calculateAnnualTransit?: (year: number, chart: AstroChart, config?: SystemVersionConfig) => AnnualTransitChart,
  knownEvents?: KnownHistoryEvent[]
): FullPeriodReading[] {
  const DOMAINS: ("家庭" | "婚姻" | "爱情" | "财富" | "官运" | "兄弟" | "父母" | "子女" | "健康" | "迁移")[] = [
    "家庭", "婚姻", "爱情", "财富", "官运", "兄弟", "父母", "子女", "健康", "迁移"
  ];

  const domainEventsMap: Record<string, EventType[]> = {
    "家庭": ["PROPERTY_EVENT"],
    "婚姻": ["MARRIAGE_FORMATION", "MARRIAGE_CONFLICT"],
    "爱情": ["MARRIAGE_FORMATION", "MARRIAGE_CONFLICT"],
    "财富": ["WEALTH_GAIN", "WEALTH_LOSS"],
    "官运": ["CAREER_RISE", "CAREER_BLOCK", "REPUTATION_EVENT"],
    "兄弟": ["SIBLING_EVENT"],
    "父母": ["PARENT_EVENT"],
    "子女": ["CHILD_RISK", "PREGNANCY_SIGNAL", "PREGNANCY_STABILITY", "BIRTH_SIGNAL", "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY"],
    "健康": ["HEALTH_EVENT"],
    "迁移": ["MIGRATION_EVENT"]
  };

  const results: FullPeriodReading[] = [];

  // 建立流年推算与物理流曜星盘缓存，避免在 10 大领域循环中重复计算 10 次
  const transitChartCache = new Map<number, AnnualTransitChart | null>();
  const annualInferencesCache = new Map<number, EventInferenceResult[]>();

  for (const domain of DOMAINS) {
    // 1. 本命关照证据 (Natal Foundation)
    const natalCtx = { chart, layer: "natal" as const };
    const natalFoundation: EvidenceNode[] = [];
    
    for (const rule of ALL_SCORABLE_RULES) {
      if (rule.canScore && SCORABLE_VERIFICATIONS.has(rule.sourceVerification)) {
        const ruleDoms = getRuleDomains(rule);
        if (ruleDoms.includes(domain)) {
          const node = executeRule(rule, natalCtx);
          if (node) {
            natalFoundation.push(node);
          }
        }
      }
    }

    // 2. 逐大限运限分析 (Limit Periods)
    const limitPeriods: LimitPeriodReading[] = [];

    for (const limit of timeline) {
      if (!limit.periodSummary) {
        limit.periodSummary = generateLimitPeriodSummary(chart, limit, birthYear);
      }

      const startYear = birthYear + limit.startAge;
      const endYear = birthYear + limit.endAge;

      const activeHouse = limit.palaceName;
      const activeMansion = limit.mansionName;
      const canJudge = limit.usableForHighConfidencePrediction === true;
      const reasonIfCannotJudge = canJudge ? undefined : "限年系统处于实验性调试阶段，未通过高置信历史大事校验。";

      // 形成运限阶段综述 (Summary)
      let summary = "";
      const baselineSummary = `大限行至本命[${activeHouse}]宫，躔[${activeMansion}]宿，岁运引动本命${domain}气场。运限主星宿度交感，大势有引动转化。`;
      if (!canJudge) {
        summary = `【学术参考版】${baselineSummary}当前大限尚未通过大事回测校准，以下细析仅供数理规律参考。`;
      } else {
        summary = `${baselineSummary}本运限已通过已知历史大事校验核准。`;
      }

      // 3. 逐流年细读 (Annual Readings)
      const annualReadings: AnnualDomainReading[] = [];

      // 为了防止数据过载并重点分析，我们只批断大限内与当前年临近的 7 年（或全部年份，如果年数少于15年，直接全部生成）
      const totalYears: number[] = [];
      for (let y = startYear; y <= endYear; y++) {
        totalYears.push(y);
      }

      for (const year of totalYears) {
        const age = year - birthYear;
        if (age < 0) continue;

        // 计算流年太岁
        const taiSuiBranch = BRANCHES[((year - 1984) % 12 + 12) % 12];

        // 计算流年天干与地支以求高阶参数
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

        // 从缓存中获取或计算流年物理行限星盘
        let transitChart = transitChartCache.get(year);
        if (transitChart === undefined) {
          transitChart = calculateAnnualTransit ? calculateAnnualTransit(year, chart, config) : null;
          transitChartCache.set(year, transitChart);
        }

        let monthlyLimitPalace = "无";
        if (bz) {
          const birthMonthNum = (BRANCHES.indexOf(bz.month.zhi) - 2 + 12) % 12 + 1;
          const taiSuiIdx = BRANCHES.indexOf(taiSuiBranch);
          const janIdx = (taiSuiIdx - (birthMonthNum - 1) + 12) % 12;
          const janBranch = BRANCHES[janIdx];
          
          const monthDetails = [];
          for (let m = 0; m < 12; m++) {
            const mPalaceIdx = (janIdx + m) % 12;
            const mBranch = BRANCHES[mPalaceIdx];
            
            // 找出这个地支属于事项十二宫的哪一个
            let derivedHouseName = "";
            for (const [houseName, palace] of Object.entries(chart.palaces)) {
              if (palace.branchPalace === mBranch || palace.name === mBranch) {
                derivedHouseName = palace.name;
                break;
              }
            }
            if (!derivedHouseName) {
              const matchedHouse = Object.values(chart.palaces).find(p => p.branchPalace === mBranch);
              if (matchedHouse) derivedHouseName = matchedHouse.name;
            }
            
            // 寻找该地支宫内的本命星曜
            const starsInPalace = Object.values(chart.stars)
              .filter(s => s.branchPalace === mBranch || s.palaceName === mBranch)
              .map(s => s.name);
            
            // 对宫星曜冲照
            const clashingBranch = CLASH_MAP[mBranch];
            const clashStars = Object.values(chart.stars)
              .filter(s => s.branchPalace === clashingBranch || s.palaceName === clashingBranch)
              .map(s => s.name);
            
            let collisionNotes = "";
            if (starsInPalace.length > 0) {
              collisionNotes += `值本命[${starsInPalace.join("、")}]`;
            }
            if (clashStars.length > 0) {
              if (collisionNotes) collisionNotes += "，且";
              collisionNotes += `逢对宫[${clashStars.join("、")}]冲照`;
            }
            
            const monthName = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"][m];
            monthDetails.push(`${monthName}(${mBranch}宫, ${derivedHouseName || "外垣"})${collisionNotes ? `【${collisionNotes}】` : ""}`);
          }
          monthlyLimitPalace = `起于流年太岁宫[${taiSuiBranch}]，正月落入[${janBranch}]宫。各月：${monthDetails.join("；")}`;
        }

        const natalSun = chart.stars["太阳"];
        let dailyMansion = "流日限随太阳每日行度步进。";
        if (natalSun) {
          const sunMansion = natalSun.mansionName || "";
          const sunMansionRuler = getMansionRuler(sunMansion, chart.mansionSystem || "CLASSICAL_LIMIT");
          
          let collisionNotes = "";
          const eycn = chart.ennYongChouNan;
          if (eycn && sunMansionRuler) {
            if (eycn.enStars.includes(sunMansionRuler)) {
              collisionNotes += `其度主[${sunMansionRuler}]为本命【恩星】，岁回返驾主生扶吉庆。`;
            } else if (eycn.nanStars.includes(sunMansionRuler)) {
              collisionNotes += `其度主[${sunMansionRuler}]为本命【难星】，岁回返驾防波折阻滞。`;
            } else if (eycn.chouStars.includes(sunMansionRuler)) {
              collisionNotes += `其度主[${sunMansionRuler}]为本命【仇星】，返驾时日防小人牵绊。`;
            } else if (sunMansionRuler === chart.mingDuRuler) {
              collisionNotes += `其度主[${sunMansionRuler}]亦为【命度主】，返驾为一身主曜交感，乃年度转折关键。`;
            }
          }
          
          // 检查流年飞星对度主的刑冲
          if (transitChart && sunMansionRuler) {
            const rulerPos = chart.stars[sunMansionRuler];
            if (rulerPos) {
              const rulerBranch = rulerPos.branchPalace || rulerPos.palaceName;
              if (rulerBranch === taiSuiBranch) {
                collisionNotes += `今年流年太岁[${taiSuiBranch}]飞入度主落宫，运势受岁君引动。`;
              } else if (CLASH_MAP[rulerBranch] === taiSuiBranch) {
                collisionNotes += `今年流年太岁[${taiSuiBranch}]对冲度主落宫[${rulerBranch}]，防波动不稳。`;
              }
            }
          }
          
          dailyMansion = `流日限随太阳行度步进。本年太阳于生辰月日返驾本命，落入[${sunMansion}宿] ${natalSun.mansionDegreeIn宿.toFixed(2)}度。${collisionNotes}`;
        }

        // 获取当年大限精确行度明细
        const limitDetail = limit.annualLimitDetails?.find((d) => d.year === year);
        const limitDetailPrefix = limitDetail
          ? `【流年大限落点】此年限行入本命[${limitDetail.palaceName}]宫，躔[${limitDetail.mansionName}]${limitDetail.mansionDegree.toFixed(2)}度。`
          : "";

        // 运行流年证据
        const annualCtx = {
          chart,
          layer: "annual" as const,
          year,
          taiSui: taiSuiBranch,
          activeLimit: limit,
          transitChart: transitChart || undefined
        };

        const annualEvNodes: EvidenceNode[] = [];
        for (const rule of ALL_SCORABLE_RULES) {
          if (rule.canScore && SCORABLE_VERIFICATIONS.has(rule.sourceVerification)) {
            const ruleDoms = getRuleDomains(rule);
            const csTypeAnnual = typeof rule.conditionSchema !== "string" ? rule.conditionSchema?.type : undefined;
            if (ruleDoms.includes(domain) && csTypeAnnual === "annual_trigger") {
              const node = executeRule(rule, annualCtx);
              if (node) {
                annualEvNodes.push(node);
              }
            }
          }
        }

        // 整理该领域流年事件候选
        const eventCandidates: EventType[] = [];
        const relatedEvents = domainEventsMap[domain] || [];
        
        let inferences = annualInferencesCache.get(year);
        if (!inferences) {
          inferences = EventInferenceEngine.inferAnnualEvents(chart, timeline, year, birthYear, reality || { maritalStatus: "未婚", kidsCount: 0 }, [], config);
          annualInferencesCache.set(year, inferences);
        }
        
        for (const inf of inferences) {
          if (relatedEvents.includes(inf.eventType) && inf.probability >= 0.40) {
            eventCandidates.push(inf.eventType);
          }
        }

        // P1 Phase B: 领域专项推断
        const domainAnalysis = analyzeDomainForYear(
          domain,
          chart,
          limit,
          year,
          transitChart,
          reality,
          annualEvNodes,
          natalFoundation
        );

        // 计算吉凶极性与阐释
        let direction: "吉" | "凶" | "动而不稳" | "平" | "不可断" = "不可断";
        let explanation = "";

        // 预先计算缺失证据
        const missingEvidence = ALL_SCORABLE_RULES.filter(r => {
          const ruleDoms = getRuleDomains(r);
          return ruleDoms.includes(domain) && r.canScore && SCORABLE_VERIFICATIONS.has(r.sourceVerification);
        })
        .filter(r => !annualEvNodes.some(ev => ev.ruleId === r.ruleId))
        .map(r => r.ruleId);

        if (annualEvNodes.length === 0 && domainAnalysis.synthesisDirection === "不可断") {
          direction = "平";
          const baseExplanation = canJudge 
            ? `【流年平稳，暂无显著引动】本年本领域未触动特殊格局条文，且无流曜吉凶飞临对冲，气场处于稳静平顺状态。`
            : `【学术参考版】当前生辰尚未校准。本年本领域未触动明显岁运引动，气场平稳。`;
          // 即使平稳年份，也生成详细三层批算以确保 200+ 字
          const detailedReading = generateDetailedAnnualReading({
            chart, limit, year, birthYear, domain, direction,
            transitChart: transitChart || null,
            ziweiDayunReports: (chart as any).ziweiDayunReports,
          });
          explanation = (limitDetailPrefix ? `${limitDetailPrefix}` : "") + baseExplanation + "\n" + detailedReading;
        } else {
          direction = domainAnalysis.synthesisDirection;
          const baseExplanation = canJudge 
            ? domainAnalysis.synthesisExplanation 
            : `【未校准学术参考】${domainAnalysis.synthesisExplanation}`;
          // 追加百年批算深化：八字十神交互 + 大运流年组合 + 地支冲合 + 紫微叠析 + 七政移位
          const detailedReading = generateDetailedAnnualReading({
            chart, limit, year, birthYear, domain, direction,
            transitChart: transitChart || null,
            ziweiDayunReports: (chart as any).ziweiDayunReports,
          });
          explanation = (limitDetailPrefix ? `${limitDetailPrefix}` : "") + baseExplanation + "\n" + detailedReading;
        }

        // P1: 回测比对与关联
        let backtestRelation: string | undefined = undefined;
        if (knownEvents) {
          /**
           * B5586 —— 句内**短标签**（与 `src/constants/eventLabels.ts` 的长标签分工：
           * 这里给"（婚喜）"这种括注）。同样必须穷尽 21 种：旧版漏 3 种，
           * 兜底又是 `|| matchedEvent.eventType` ⇒ 批算正文直接出现英文码。
           */
          const EVENT_LABELS = {
            MARRIAGE_FORMATION: "婚喜",
            MARRIAGE_CONFLICT: "婚变",
            PREGNANCY_SIGNAL: "胎孕",
            PREGNANCY_STABILITY: "胎稳",
            PREGNANCY_LOSS: "胎损",
            BIOCHEMICAL_PREGNANCY: "生化",
            BIRTH_SIGNAL: "添丁",
            CHILD_RISK: "子险",
            CAREER_RISE: "升职",
            CAREER_BLOCK: "职阻",
            WEALTH_GAIN: "进财",
            WEALTH_LOSS: "破财",
            PROPERTY_EVENT: "置业",
            HEALTH_EVENT: "疾厄",
            MIGRATION_EVENT: "迁移",
            LEGAL_CONFLICT: "官非",
            EXAM_CERTIFICATION: "考证",
            REPUTATION_EVENT: "荣誉",
            PARENT_EVENT: "父母长辈",
            SIBLING_EVENT: "手足",
            OTHER_EVENT: "其他",
          } satisfies Record<EventType, string>;
          const matchedEvent = knownEvents.find(e => e.year === year && domainEventsMap[domain]?.includes(e.eventType));
          if (matchedEvent) {
            const isPredicted = eventCandidates.includes(matchedEvent.eventType);
            backtestRelation = `【回测校验】对应历史已发生大事：${matchedEvent.description} (${EVENT_LABELS[matchedEvent.eventType] || '未登记事件'})。系统推断：${isPredicted ? "精准命中" : "未显现引动，需调校置信度"}。`;
          }
        }

        annualReadings.push({
          year,
          age,
          domain,
          eventCandidates,
          evidenceLayers: {
            natal: natalFoundation,
            limit: [{
              ruleId: "XMSY_LIMIT_ACTIVE",
              layer: "limit",
              computedFacts: [canJudge ? `大限[${activeHouse}]已引动并校准` : `大限[${activeHouse}]学术参考引动`],
              usable: true,
              scoreDelta: 0.1,
              confidence: canJudge ? 0.8 : 0.4
            }],
            annual: annualEvNodes,
            monthly: []
          },
          judgementLevel: canJudge ? "可断" : "弱断",
          direction,
          explanation,
          missingEvidence,
          backtestRelation,
          transitStarSummary: domainAnalysis.transitHighlights.join("; "),
          subSignals: domainAnalysis.subSignals,
          annualLimitDetail: limitDetail ? {
            longitude: limitDetail.longitude,
            palaceName: limitDetail.palaceName,
            mansionName: limitDetail.mansionName,
            mansionDegree: limitDetail.mansionDegree
          } : undefined,
          annualTenDeity,
          annualTwelveChangsheng,
          annualShensha,
          annualHuaYao,
          fourLimits,
          monthlyLimitPalace,
          dailyMansion
        });
      }

      const periodSummary = generateLimitPeriodSummary(chart, limit, birthYear);

      limitPeriods.push({
        startAge: limit.startAge,
        endAge: limit.endAge,
        startYear,
        endYear,
        activeHouse,
        activeMansion,
        canJudge,
        reasonIfCannotJudge,
        summary,
        annualReadings,
        limitTenDeity: limit.limitTenDeity,
        limitTwelveChangsheng: limit.limitTwelveChangsheng,
        limitShensha: limit.limitShensha,
        periodSummary
      });
    }

    results.push({
      domain,
      natalFoundation,
      limitPeriods
    });
  }

  return results;
}
