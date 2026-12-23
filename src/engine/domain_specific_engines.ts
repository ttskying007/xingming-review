/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Domain Specific Prediction Engines (P1 Phase B)
 * Implements year-by-year specialized analytics for Children, Marriage, Wealth, and Career.
 */

import { AstroChart, TimingPeriod, AnnualTransitChart, EvidenceNode, SubSignalResult, TenGanHuaYao, RealityContext, AspectRelation69, SCORABLE_VERIFICATIONS } from "./types.ts";
import { ZHI_CANG_GAN, getTenGod, getTwelveChangsheng, calculatePillarShensha } from "./bazi/bazi_engine.ts";
import { MANSION_CONFIG } from "./mansion_config.ts";
import { BRANCHES, CLASH_MAP, TIANGAN } from "./constants.ts";
import { calculateTenGanHuaYao } from "./processor.ts";
import { getMansionRuler } from "./period_reading_engine.ts";

function getTaiSuiShenshaPalaces(taiSuiZhi: string): Record<string, string[]> {
  const cleanZhi = taiSuiZhi ? taiSuiZhi.slice(-1) : "子";
  let tsIdx = BRANCHES.indexOf(cleanZhi);
  if (tsIdx === -1) {
    tsIdx = 0;
  }
  
  const result: Record<string, string[]> = {};
  for (const z of BRANCHES) {
    result[z] = [];
  }
  const SHENSHA_ORDER = [
    { name: "太岁", offset: 0 },
    { name: "太阳", offset: 1 },
    { name: "天空", offset: 1 },
    { name: "丧门", offset: 2 },
    { name: "太阴", offset: 3 },
    { name: "勾神", offset: 3 },
    { name: "官符", offset: 4 },
    { name: "五鬼", offset: 4 },
    { name: "死符", offset: 5 },
    { name: "小耗", offset: 5 },
    { name: "岁破", offset: 6 },
    { name: "大耗", offset: 6 },
    { name: "龙德", offset: 7 },
    { name: "天德", offset: 7 },
    { name: "白虎", offset: 8 },
    { name: "天雄", offset: 8 },
    { name: "福德", offset: 9 },
    { name: "卷舌", offset: 9 },
    { name: "天狗", offset: 10 },
    { name: "吊客", offset: 10 },
    { name: "病符", offset: 11 }
  ];
  for (const s of SHENSHA_ORDER) {
    const targetIdx = ((tsIdx + s.offset) % 12 + 12) % 12;
    const branchName = BRANCHES[targetIdx];
    if (branchName) {
      if (!result[branchName]) {
        result[branchName] = [];
      }
      result[branchName].push(s.name);
    }
  }
  return result;
}

function checkAstroFormations(chart: AstroChart): string[] {
  const formations: string[] = [];
  const getStarZhi = (name: string): string => chart.stars[name]?.branchPalace || "";
  const sunZhi = getStarZhi("太阳");
  const moonZhi = getStarZhi("太阴");
  const jupZhi = getStarZhi("木星");
  const marZhi = getStarZhi("火星");
  const satZhi = getStarZhi("土星");
  const venZhi = getStarZhi("金星");
  const merZhi = getStarZhi("水星");
  const mingGongZhi = chart.mingGongName || "";
  if (mingGongZhi && sunZhi && moonZhi) {
    const mgIdx = BRANCHES.indexOf(mingGongZhi);
    const sunIdx = BRANCHES.indexOf(sunZhi);
    const moonIdx = BRANCHES.indexOf(moonZhi);
    if (
      ((sunIdx === (mgIdx - 1 + 12) % 12) && (moonIdx === (mgIdx + 1) % 12)) ||
      ((moonIdx === (mgIdx - 1 + 12) % 12) && (sunIdx === (mgIdx + 1) % 12))
    ) {
      formations.push("日月夹命格");
    }
  }
  if (venZhi && merZhi && venZhi === merZhi) {
    formations.push("金水相生格");
  }
  if (jupZhi && marZhi && jupZhi === marZhi) {
    formations.push("木火通明格");
  }
  if (sunZhi && moonZhi && sunZhi === moonZhi) {
    formations.push("日月同宫格");
  }
  if (mingGongZhi && chart.shenGongName && mingGongZhi === chart.shenGongName) {
    formations.push("身命同宫格");
  }
  return formations;
}

function getBaziZhiRelations(zhiA: string, zhiB: string): string[] {
  const list: string[] = [];
  const HE_MAP: Record<string, string> = {
    "子": "丑", "丑": "子", "寅": "亥", "亥": "寅", "卯": "戌", "戌": "卯",
    "辰": "酉", "酉": "辰", "巳": "申", "申": "巳", "午": "未", "未": "午"
  };
  if (HE_MAP[zhiA] === zhiB) list.push("六合");
  const CHONG_MAP: Record<string, string> = {
    "子": "午", "午": "子", "丑": "未", "未": "丑", "寅": "申", "申": "寅",
    "卯": "酉", "酉": "卯", "辰": "戌", "戌": "辰", "巳": "亥", "亥": "巳"
  };
  if (CHONG_MAP[zhiA] === zhiB) list.push("相冲");
  const CHUAN_MAP: Record<string, string> = {
    "子": "未", "未": "子", "丑": "午", "午": "丑", "寅": "巳", "巳": "寅",
    "卯": "辰", "辰": "卯", "申": "亥", "亥": "申", "酉": "戌", "戌": "酉"
  };
  if (CHUAN_MAP[zhiA] === zhiB) list.push("相穿");
  const PO_MAP: Record<string, string> = {
    "子": "酉", "酉": "子", "卯": "午", "午": "卯", "寅": "亥", "亥": "寅",
    "辰": "丑", "丑": "辰", "巳": "申", "申": "巳", "未": "戌", "戌": "未"
  };
  if (PO_MAP[zhiA] === zhiB && !list.includes("六合")) list.push("相破");
  if ((zhiA === "子" && zhiB === "卯") || (zhiA === "卯" && zhiB === "子")) {
    list.push("相刑");
  } else if (
    (zhiA === "寅" && zhiB === "巳") || (zhiA === "巳" && zhiB === "申") || (zhiA === "申" && zhiB === "寅") ||
    (zhiA === "巳" && zhiB === "寅") || (zhiA === "申" && zhiB === "巳") || (zhiA === "寅" && zhiB === "申")
  ) {
    list.push("相刑");
  } else if (
    (zhiA === "丑" && zhiB === "戌") || (zhiA === "戌" && zhiB === "未") || (zhiA === "未" && zhiB === "丑") ||
    (zhiA === "戌" && zhiB === "丑") || (zhiA === "未" && zhiB === "戌") || (zhiA === "丑" && zhiB === "未")
  ) {
    list.push("相刑");
  } else if (zhiA === zhiB && ["辰", "午", "酉", "亥"].includes(zhiA)) {
    list.push("自刑");
  }
  return list;
}

function getEmptyBranches(gan: string, zhi: string): string[] {
  const gIdx = TIANGAN.indexOf(gan);
  const zIdx = BRANCHES.indexOf(zhi);
  if (gIdx === -1 || zIdx === -1) return [];
  const startIdx = (zIdx - gIdx + 12) % 12;
  return [BRANCHES[(startIdx + 10) % 12], BRANCHES[(startIdx + 11) % 12]];
}

const MANSION_PROPERTIES: Record<string, { element: string, desc: string }> = {
  "角": { element: "木", desc: "角木蛟，为苍龙之首，主生机、开拓与新生之兆" },
  "亢": { element: "金", desc: "亢金龙，主刚烈、威严与规矩变动之气" },
  "氐": { element: "土", desc: "氐土貉，主根基、安稳与暗中积聚" },
  "房": { element: "日", desc: "房日兔，为苍龙之腹，主明朗、贵气与吉庆之光" },
  "心": { element: "月", desc: "心月狐，主敏感、多变、心思细密或有暗忧" },
  "尾": { element: "火", desc: "尾火虎，主炽热、急躁、争端或威权上升" },
  "箕": { element: "水", desc: "箕水豹，主风波、动荡、出行与言辞流转" },
  "斗": { element: "木", desc: "斗木獬，主文章、功名、求学与思维开泰" },
  "牛": { element: "金", desc: "牛金牛，主劳碌、务实、稳健与坚忍不拔" },
  "女": { element: "土", desc: "女土蝠，主姻缘、女性助力或防微小口舌" },
  "虚": { element: "日", desc: "虚日鼠，主空虚、转折、警惕与深思熟虑" },
  "危": { element: "月", desc: "危月燕，主险处逢生、高空多动、防有波动" },
  "室": { element: "火", desc: "室火猪，主建设、置业、精力充沛与行动果决" },
  "壁": { element: "水", desc: "壁水貐，主文化、安宁、藏锋与内修积德" },
  "奎": { element: "木", desc: "奎木狼, 为白虎之首，主文运、才华横溢与远行" },
  "娄": { element: "金", desc: "娄金狗，主聚集、聚会、财富流转与合作" },
  "胃": { element: "土", desc: "胃土雉，主食禄、胃口、财富累积与基础巩固" },
  "昂": { element: "日", desc: "昂日鸡，主光明、显赫、声誉远播与公开竞争" },
  "毕": { element: "月", desc: "毕月乌，主雨露、恩泽、情感变迁与安抚" },
  "觜": { element: "火", desc: "觜火猴，主言辞、辩论、竞争与防口舌是非" },
  "参": { element: "水", desc: "参水猿，主武勇、决断、雷厉风行与地位更迭" },
  "井": { element: "木", desc: "井木犴，为朱雀之首，主泉涌、资源、生育与安居" },
  "鬼": { element: "金", desc: "鬼金羊，主神明、阴阳、灵感与暗中机遇或提防小人" },
  "柳": { element: "土", desc: "柳土獐，主柔顺、社交、艺术与防微小牵绊" },
  "星": { element: "日", desc: "星日马，主急驰、声名、烈阳与公门之事" },
  "张": { element: "月", desc: "张月鹿，主张扬、喜宴、交际与人际和谐" },
  "翼": { element: "火", desc: "翼火蛇，主羽翼、飞行、出外与变动发展" },
  "轸": { element: "水", desc: "轸水蚓，主车马、奔波、财富运输与技能提升" }
};

function getNatalShenshaPositions(chart: AstroChart): Record<string, string[]> {
  const result: Record<string, string[]> = {
    "子": [], "丑": [], "寅": [], "卯": [], "辰": [], "巳": [], "午": [], "未": [], "申": [], "酉": [], "戌": [], "亥": []
  };
  const bz = chart.bazi;
  if (!bz) return result;

  const yearGan = bz.year.gan;
  const yearZhi = bz.year.zhi;
  const dayGan = bz.day.gan;
  const dayZhi = bz.day.zhi;

  const add = (palace: string, name: string) => {
    if (result[palace] && !result[palace].includes(name)) {
      result[palace].push(name);
    }
  };

  // 1. 天乙贵人
  const tianYiMap: Record<string, string[]> = {
    "甲": ["丑", "未"], "戊": ["丑", "未"], "庚": ["丑", "未"],
    "乙": ["子", "申"], "己": ["子", "申"],
    "丙": ["亥", "酉"], "丁": ["亥", "酉"],
    "壬": ["卯", "巳"], "癸": ["卯", "巳"],
    "辛": ["午", "寅"]
  };
  (tianYiMap[yearGan] || []).forEach(p => add(p, "天乙贵人"));
  (tianYiMap[dayGan] || []).forEach(p => add(p, "天乙贵人"));

  // 2. 禄神 (禄勋)
  const luMap: Record<string, string> = {
    "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳", "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子"
  };
  if (luMap[yearGan]) add(luMap[yearGan], "禄勋");
  if (luMap[dayGan]) add(luMap[dayGan], "禄勋");

  // 3. 羊刃
  const renMap: Record<string, string> = {
    "甲": "卯", "乙": "辰", "丙": "午", "丁": "未", "戊": "午", "己": "未", "庚": "酉", "辛": "戌", "壬": "子", "癸": "丑"
  };
  if (renMap[yearGan]) add(renMap[yearGan], "羊刃");
  if (renMap[dayGan]) add(renMap[dayGan], "羊刃");

  // 4. 驿马
  const maMap: Record<string, string> = {
    "申": "寅", "子": "寅", "辰": "寅",
    "寅": "申", "午": "申", "戌": "申",
    "巳": "亥", "酉": "亥", "丑": "亥",
    "亥": "巳", "卯": "巳", "未": "巳"
  };
  if (maMap[yearZhi]) add(maMap[yearZhi], "驿马");
  if (maMap[dayZhi]) add(maMap[dayZhi], "驿马");

  // 5. 桃花
  const taoMap: Record<string, string> = {
    "申": "酉", "子": "酉", "辰": "酉",
    "寅": "卯", "午": "卯", "戌": "卯",
    "巳": "午", "酉": "午", "丑": "午",
    "亥": "子", "卯": "子", "未": "子"
  };
  if (taoMap[yearZhi]) add(taoMap[yearZhi], "桃花");
  if (taoMap[dayZhi]) add(taoMap[dayZhi], "桃花");

  return result;
}

function getTransitContext(chart: AstroChart, year: number) {
  const yearIndex = (year - 4) % 60;
  const transGan = TIANGAN[(yearIndex % 10 + 10) % 10];
  const transZhi = BRANCHES[(yearIndex % 12 + 12) % 12];

  let transitTenDeity = "比肩";
  let transitChangsheng = "平";
  let transitShensha: string[] = [];
  const transitHuaYao = calculateTenGanHuaYao(transGan);

  if (chart.bazi) {
    const dayGan = chart.bazi.day.gan;
    const yearZhi = chart.bazi.year.zhi;
    const dayZhi = chart.bazi.day.zhi;
    const yearGan = chart.bazi.year.gan;
    const monthZhi = chart.bazi.month.zhi;

    transitTenDeity = getTenGod(dayGan, transGan);
    transitChangsheng = getTwelveChangsheng(dayGan, transZhi);
    transitShensha = calculatePillarShensha(transZhi, yearZhi, dayZhi, dayGan, yearGan, monthZhi);
  }

  return {
    transGan,
    transZhi,
    transitTenDeity,
    transitChangsheng,
    transitShensha,
    transitHuaYao
  };
}

export interface DynamicSignalAspect {
  name: string;        
  positiveWeight: number; 
  negativeWeight: number; 
  keywords: string[];     
}

function applyDynamicRulesToSignals(
  rules: EvidenceNode[],
  subSignalScores: Record<string, number>,
  subSignalReasons: Record<string, string>,
  aspects: DynamicSignalAspect[]
) {
  for (const r of rules) {
    if (r.usable === false || r.canScore === false) continue;
    const scoreDelta = r.scoreDelta || 0;
    const factText = (r.computedFacts || []).join("，");
    if (scoreDelta === 0) continue;

    for (const asp of aspects) {
      const isMatch = asp.keywords.some(kw => 
        factText.includes(kw) || 
        r.ruleId.includes(kw) || 
        (r.domain && r.domain.includes(kw))
      );
      
      if (isMatch) {
        let weight = 0;
        if (scoreDelta > 0) {
          weight = asp.positiveWeight;
        } else {
          weight = asp.negativeWeight;
        }
        
        const change = scoreDelta * weight * 15;
        if (Math.abs(change) > 0.1) {
          subSignalScores[asp.name] = (subSignalScores[asp.name] || 0) + change;
          const direction = change > 0 ? "提升" : "减弱";
          subSignalReasons[asp.name] += ` 岁运触发本命/流年条文[${r.ruleId}]，因其“${factText.slice(0, 20)}”使该项运势${direction}。`;
        }
      }
    }
  }
}

export interface DomainYearAnalysis {
  domain: string;
  subSignals: SubSignalResult[];
  xmsyLayer: EvidenceNode[];
  baziAuxLayer: EvidenceNode[];
  transitHighlights: string[];
  synthesisDirection: "吉" | "凶" | "动而不稳" | "不可断";
  synthesisExplanation: string;
  canJudge: boolean;
  cannotJudgeReason?: string;
}

const PALACE_DOMAINS: Record<string, string> = {
  "子女": "男女",
  "婚姻": "夫妻",
  "爱情": "夫妻",
  "财富": "财帛",
  "官运": "官禄",
  "家庭": "田宅",
  "兄弟": "兄弟",
  "父母": "相貌",
  "健康": "疾厄",
  "迁移": "迁移"
};

const BENEFIES = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
const MALEFICS = ["火星", "土星", "罗睺", "计都", "月孛"];

// ── 十大领域专属动态批断模板 ──
interface DomainBatchVars {
  rulerStar: string;
  eycnRole: string;
  transitHuaYaoType: string;
  transitChangsheng: string;
  transitTenDeity: string;
  chartFormations: string;
  domain: string;
}

const DOMAIN_BATCH_TEMPLATES: Record<string, Record<string, (v: DomainBatchVars) => string>> = {
  "家庭": {
    "吉": (v) => `${v.rulerStar}坐镇田宅宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}加持宅基根基，${v.transitChangsheng}气场稳固，家宅安宁、置产有望。${v.chartFormations}更添祖荫福泽，本年宜修造动土、扩展家业。`,
    "凶": (v) => `${v.rulerStar}临田宅宫却逢${v.eycnRole}克制，流年${v.transitHuaYaoType || "天刑"}冲破宅垣，${v.transitChangsheng}气衰，家宅不宁、防搬迁耗损或亲眷口舌。${v.chartFormations}加剧宅运动荡，本年忌动土修造。`,
    "动而不稳": (v) => `${v.rulerStar}在田宅宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动宅气更迭，${v.transitChangsheng}气场浮动，家宅有变迁之象、或修缮或迁移。${v.chartFormations}暗藏转机，本年宜顺势调整居所，稳中求变。`
  },
  "婚姻": {
    "吉": (v) => `${v.rulerStar}守护夫妻宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}瑞映姻缘，${v.transitChangsheng}气脉和合，琴瑟共鸣、配偶得力。${v.chartFormations}更添鸾凤之祥，本年婚姻美满、宜室宜家。`,
    "凶": (v) => `${v.rulerStar}临夫妻宫却逢${v.eycnRole}克制，流年${v.transitHuaYaoType || "天刑"}冲动配偶星，${v.transitChangsheng}气衰，感情恐生嫌隙、需防口舌之争。${v.chartFormations}加剧夫妻摩擦，本年宜忍让包容。`,
    "动而不稳": (v) => `${v.rulerStar}在夫妻宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动姻缘宫位，${v.transitChangsheng}气场摇摆，感情经历磨合考验、配偶关系需重新调适。${v.chartFormations}暗含变化之机，本年宜坦诚沟通。`
  },
  "爱情": {
    "吉": (v) => `${v.rulerStar}映照夫妻宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}桃花瑞拱，${v.transitChangsheng}气韵生动，姻缘花开、情投意合。${v.chartFormations}更添风月之美，本年桃花盛放、单身者宜主动寻觅良缘。`,
    "凶": (v) => `${v.rulerStar}临夫妻宫逢${v.eycnRole}刑克，流年${v.transitHuaYaoType || "天囚"}桃花带煞，${v.transitChangsheng}气滞，情缘淡薄、烂桃花纠缠耗神。${v.chartFormations}加重情劫，本年防感情骗局、勿沉迷情欲。`,
    "动而不稳": (v) => `${v.rulerStar}在夫妻宫逢${v.eycnRole}暗动，流年${v.transitHuaYaoType || "天权"}引动桃花宫位，${v.transitChangsheng}气流不稳，情海波澜、心意难定。${v.chartFormations}暗示缘分尚在酝酿，本年感情宜静观其变、勿急于求成。`
  },
  "财富": {
    "吉": (v) => `${v.rulerStar}坐镇财帛宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}财星高照，${v.transitChangsheng}生旺有力，正偏财俱佳、进财丰盈。${v.chartFormations}更添禄勋之福，本年宜积极投资经营、财源广进。`,
    "凶": (v) => `${v.rulerStar}临财帛宫逢${v.eycnRole}耗泄，流年${v.transitHuaYaoType || "天刑"}财库受冲，${v.transitChangsheng}气衰无力，财帛耗散、破财之象明显。${v.chartFormations}加重耗损之势，本年忌投机冒进、宜守财节流。`,
    "动而不稳": (v) => `${v.rulerStar}在财帛宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动财宫更迭，${v.transitChangsheng}气流起伏，财来财去、得而复失之象。${v.chartFormations}暗藏财运转折，本年宜稳健理财、勿贪大求全。`
  },
  "官运": {
    "吉": (v) => `${v.rulerStar}坐镇官禄宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}贵气临门，${v.transitChangsheng}生旺得势，仕途通达、升迁有望。${v.chartFormations}更添文昌印绶之瑞，本年宜进取谋职、权贵暗中扶持。`,
    "凶": (v) => `${v.rulerStar}临官禄宫逢${v.eycnRole}压制，流年${v.transitHuaYaoType || "天刑"}官星受克，${v.transitChangsheng}气衰失势，仕途受阻、防官非口舌与小人暗算。${v.chartFormations}加重困顿之象，本年宜低调守成。`,
    "动而不稳": (v) => `${v.rulerStar}在官禄宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动官宫更迭，${v.transitChangsheng}气流摇摆，职位变动或竞争加剧、需审时度势。${v.chartFormations}暗含机遇与挑战并存，本年宜灵活应对。`
  },
  "兄弟": {
    "吉": (v) => `${v.rulerStar}坐镇兄弟宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}和气充盈，${v.transitChangsheng}气脉敦厚，手足和睦、兄弟朋友多助力。${v.chartFormations}更添义气之缘，本年宜合伙共事、广结善缘。`,
    "凶": (v) => `${v.rulerStar}临兄弟宫逢${v.eycnRole}克制，流年${v.transitHuaYaoType || "天刑"}兄弟星受冲，${v.transitChangsheng}气衰，手足反目、朋友背叛或合伙生隙。${v.chartFormations}加重人际裂痕，本年防口舌是非、勿轻信他人。`,
    "动而不稳": (v) => `${v.rulerStar}在兄弟宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动兄弟宫位，${v.transitChangsheng}气流不定，人际关系有变、合伙事宜需重新考量。${v.chartFormations}暗示缘分尚需考验，本年宜谨慎交友。`
  },
  "父母": {
    "吉": (v) => `${v.rulerStar}坐镇父母宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}瑞映亲宫，${v.transitChangsheng}气脉充盈，双亲康泰、长辈提携有加。${v.chartFormations}更添荫庇之福，本年宜孝敬父母、得长辈贵人扶持。`,
    "凶": (v) => `${v.rulerStar}临父母宫逢${v.eycnRole}刑克，流年${v.transitHuaYaoType || "天刑"}父母星受损，${v.transitChangsheng}气衰，双亲健康堪忧、亲缘有阻隔。${v.chartFormations}加重亲宫之困，本年宜多关怀父母身体、防长辈病痛。`,
    "动而不稳": (v) => `${v.rulerStar}在父母宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动亲宫变迁，${v.transitChangsheng}气流摇摆，长辈状况有变、家庭关系需调适。${v.chartFormations}暗示亲缘互动增多，本年宜多陪伴父母、关注其起居。`
  },
  "子女": {
    "吉": (v) => `${v.rulerStar}坐镇男女宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}子星生辉，${v.transitChangsheng}生气蓬勃，子息兴旺、子女学业有成或胎孕顺遂。${v.chartFormations}更添子嗣之瑞，本年宜求子育儿、子女缘深厚。`,
    "凶": (v) => `${v.rulerStar}临男女宫逢${v.eycnRole}克制，流年${v.transitHuaYaoType || "天刑"}子女星受冲，${v.transitChangsheng}气衰，子女缘薄、孕育多阻或子女健康堪忧。${v.chartFormations}加重子息之困，本年宜谨慎安胎、防流产或子女伤病。`,
    "动而不稳": (v) => `${v.rulerStar}在男女宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动子息宫位，${v.transitChangsheng}气流浮动，子女事宜有变迁、教育或健康需额外关注。${v.chartFormations}暗示子息缘分尚在磨合，本年宜耐心调养。`
  },
  "健康": {
    "吉": (v) => `${v.rulerStar}坐镇疾厄宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}护体安康，${v.transitChangsheng}生旺有力，体魄强健、疾厄不侵。${v.chartFormations}更添延年之福，本年身心健康、宜保持规律作息。`,
    "凶": (v) => `${v.rulerStar}临疾厄宫逢${v.eycnRole}刑克，流年${v.transitHuaYaoType || "天刑"}疾星入命，${v.transitChangsheng}气衰体弱，病痛缠身、防外伤血光与旧疾复发。${v.chartFormations}加重疾厄之象，本年宜定期体检、远离高危活动。`,
    "动而不稳": (v) => `${v.rulerStar}在疾厄宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动疾宫气机变化，${v.transitChangsheng}气流不稳，亚健康状态显现、需调养气血。${v.chartFormations}暗示体质处于调整期，本年宜规律饮食、适度运动以防微杜渐。`
  },
  "迁移": {
    "吉": (v) => `${v.rulerStar}坐镇迁移宫为${v.eycnRole}，流年化曜${v.transitHuaYaoType || "天禄"}驿马星动，${v.transitChangsheng}生旺利行，出行顺遂、异地发展大有作为。${v.chartFormations}更添远行之瑞，本年宜外出拓展、迁居或赴任皆吉。`,
    "凶": (v) => `${v.rulerStar}临迁移宫逢${v.eycnRole}克制，流年${v.transitHuaYaoType || "天刑"}驿马受困，${v.transitChangsheng}气衰，迁移不利、旅途多阻碍或异地水土不服。${v.chartFormations}加重出行之险，本年忌远行搬迁、外出需谨慎。`,
    "动而不稳": (v) => `${v.rulerStar}在迁移宫逢${v.eycnRole}交感，流年${v.transitHuaYaoType || "天权"}引动迁移宫位，${v.transitChangsheng}气流摇摆，迁移动向不明、出行计划恐有变数。${v.chartFormations}暗示方位利弊参半，本年宜从长计议、勿仓促成行。`
  }
};

/**
 * 核心大运流年领域分析器
 */
export function analyzeDomainForYear(
  domain: "家庭" | "婚姻" | "爱情" | "财富" | "官运" | "兄弟" | "父母" | "子女" | "健康" | "迁移",
  chart: AstroChart,
  limit: TimingPeriod,
  year: number,
  transitChart: AnnualTransitChart | null,
  reality?: RealityContext,
  annualRulesTriggered: EvidenceNode[] = [],
  natalEvidence: EvidenceNode[] = []
): DomainYearAnalysis {
  // NOTE: 四限联动分析辅助函数 —— 计算流年太岁与本命宫位的关系
  const yearIndex = (year - 4) % 60;
  const taiSuiZhi = BRANCHES[((yearIndex % 12) + 12) % 12];
  const taiSuiGan = TIANGAN[((yearIndex % 10) + 10) % 10];
  
  const canJudge = limit.usableForHighConfidencePrediction === true;

  // 1. 识别领域星命证据与八字证据
  const xmsyLayer = [...natalEvidence, ...annualRulesTriggered].filter(
    ev => ev.sourceVerification && SCORABLE_VERIFICATIONS.has(ev.sourceVerification)
  );
  
  const baziAuxLayer = [...natalEvidence, ...annualRulesTriggered].filter(
    ev => ev.sourceVerification === "developer_note" || !ev.sourceVerification
  );

  const transitHighlights: string[] = [];
  const primaryPalace = PALACE_DOMAINS[domain] || domain;
  const targetBranch = chart.palaces[primaryPalace]?.branchPalace;

  // 2. 分析流曜物理引动
  let transitBeneficCount = 0;
  let transitMaleficCount = 0;
  
  if (transitChart && transitChart.transitStars && targetBranch) {
    for (const [starName, pos] of Object.entries(transitChart.transitStars)) {
      if (pos.branchPalace === targetBranch || pos.derivedHouseHit === primaryPalace) {
        if (BENEFIES.includes(starName)) {
          transitBeneficCount++;
          transitHighlights.push(`流曜吉星 [${starName}] 飞临本命 [${primaryPalace}] 宫`);
        } else if (MALEFICS.includes(starName)) {
          transitMaleficCount++;
          transitHighlights.push(`流曜凶煞 [${starName}] 飞临本命 [${primaryPalace}] 宫`);
        }
      }
      // 对冲检查
      if (pos.branchPalace === CLASH_MAP[targetBranch]) {
        if (MALEFICS.includes(starName)) {
          transitMaleficCount++;
          transitHighlights.push(`流曜凶煞 [${starName}] 于 [${pos.branchPalace}] 对冲本命 [${primaryPalace}] 宫`);
        }
      }
    }
  }

  // 3. 运行静态与物理流曜检查守卫已移除，全部流入子打分引擎以产生全动态、个性化的流年批导。

  // 4. 运行各个领域的子信号判定
  let subSignals: SubSignalResult[] = [];
  let synthesisDirection: "吉" | "凶" | "动而不稳" | "不可断" = "不可断";
  let synthesisExplanation = "";

  if (domain === "子女") {
    subSignals = calculateChildrenSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "婚姻" || domain === "爱情") {
    subSignals = calculateMarriageSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "财富") {
    subSignals = calculateWealthSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "官运") {
    subSignals = calculateCareerSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "家庭") {
    subSignals = calculateFamilySignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "兄弟") {
    subSignals = calculateSiblingSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "父母") {
    subSignals = calculateParentSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "健康") {
    subSignals = calculateHealthSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  } else if (domain === "迁移") {
    subSignals = calculateMigrationSignals(chart, year, transitBeneficCount, transitMaleficCount, annualRulesTriggered, reality);
  }

  // 5. 汇总吉凶方向与综合评述
  const rulerStar = chart.palaces[primaryPalace]?.rulerStar || "未知";
  const tc = getTransitContext(chart, year);
  
  const eycn = chart.ennYongChouNan;
  let eycnRole = "平星";
  if (eycn) {
    if (eycn.tiStar === rulerStar) eycnRole = "度主(体星)";
    else if (eycn.enStars.includes(rulerStar)) eycnRole = "恩星";
    else if (eycn.yongStars.includes(rulerStar)) eycnRole = "用星";
    else if (eycn.chouStars.includes(rulerStar)) eycnRole = "仇星";
    else if (eycn.nanStars.includes(rulerStar)) eycnRole = "难星";
  }

  let transitHuaYaoType = "";
  if (tc.transitHuaYao) {
    for (const [hType, hStar] of Object.entries(tc.transitHuaYao)) {
      if (hStar === rulerStar) {
        transitHuaYaoType = hType;
        break;
      }
    }
  }

  const yunuStatus = chart.yunuRelations?.filter((y: string) => y.includes(rulerStar)) || [];

  const relatedAspects = chart.aspects69?.filter((asp: AspectRelation69) => 
    asp.starA === rulerStar || asp.starB === rulerStar
  ) || [];
  const aspectDetails = relatedAspects.map((asp: AspectRelation69) => {
    const otherStar = asp.starA === rulerStar ? asp.starB : asp.starA;
    return `${otherStar}${asp.relationType}(${asp.angle.toFixed(0)}°)`;
  }).slice(0, 2).join("、");

  if (subSignals.length > 0) {
    const scoreSum = subSignals.reduce((acc, s) => acc + s.score, 0);
    const scoreAvg = scoreSum / subSignals.length;

    const riskSignal = subSignals.find(s => s.name.includes("risk") || s.name.includes("loss") || s.name.includes("conflict") || s.name.includes("block") || s.name.includes("injury"));
    const riskScore = riskSignal ? riskSignal.score : 0;

    if (riskScore >= 70) {
      synthesisDirection = "凶";
    } else if (scoreAvg >= 72) {
      synthesisDirection = "吉";
    } else if (scoreAvg <= 45) {
      synthesisDirection = "凶";
    } else {
      synthesisDirection = "动而不稳";
    }

    // ── 四限全维度数据联动与生克综合阐释引擎 ──

    const limitBranch = chart.palaces[limit.palaceName]?.branchPalace || "";
    const targetBranch = chart.palaces[primaryPalace]?.branchPalace || "";

    // 1. 交宫交度判定
    const currentDetail = limit.annualLimitDetails?.find(d => d.year === year);
    const indexInDetails = limit.annualLimitDetails?.findIndex(d => d.year === year) ?? -1;
    let isJiaoGong = false;
    let isJiaoDu = false;
    let transitionText = "";
    if (indexInDetails > 0 && limit.annualLimitDetails) {
      const prev = limit.annualLimitDetails[indexInDetails - 1];
      const curr = limit.annualLimitDetails[indexInDetails];
      if (prev.palaceName !== curr.palaceName) {
        isJiaoGong = true;
        transitionText += `交入本命【${curr.palaceName}】宫界（行限交宫）`;
      }
      if (prev.mansionName !== curr.mansionName) {
        isJiaoDu = true;
        const connector = transitionText ? "并" : "";
        transitionText += `${connector}步入【${curr.mansionName}】宿度（行限交度）`;
      }
    }
    const transitionAlert = transitionText 
      ? `【警告/转折要诀】本流年限步正值运势交替之枢纽，${transitionText}。古典星命《行限要诀》云：“限步交宫交度处，最防气局转换多是非磨折”，此年运势不稳，波动难免，凡事当多一分耐性与谨慎。`
      : "";

    // 1.2 精确宿度生克分析 (P1 Phase B: 宿度行限)
    let precisionLimitInfo = "";
    if (currentDetail) {
      const mansionClean = currentDetail.mansionName.replace("宿", "");
      const mansionProp = MANSION_PROPERTIES[mansionClean];
      
      const BRANCH_ELEMENTS: Record<string, string> = {
        "子": "水", "亥": "水", "寅": "木", "卯": "木", "巳": "火", "午": "火",
        "申": "金", "酉": "金", "辰": "土", "戌": "土", "丑": "土", "未": "土"
      };
      const ELEMENT_GENERATE: Record<string, string> = {
        "木": "火", "火": "土", "土": "金", "金": "水", "水": "木"
      };
      const ELEMENT_OVERCOME: Record<string, string> = {
        "木": "土", "土": "x", "水": "火", "火": "金", "金": "木"
      };
      // 修正土克水的对应
      ELEMENT_OVERCOME["土"] = "水";

      const limitPalaceZhi = chart.palaces[limit.palaceName]?.branchPalace || "";
      const palaceEl = BRANCH_ELEMENTS[limitPalaceZhi] || "";
      const mansionEl = mansionProp?.element || "";

      let shengKeDesc = "";
      if (palaceEl && mansionEl) {
        if (palaceEl === mansionEl) {
          shengKeDesc = "宫度同气，运势平稳守常";
        } else if (ELEMENT_GENERATE[mansionEl] === palaceEl) {
          shengKeDesc = "度来生宫（用生体），宿度五行生助宫垣，吉庆有加，极利开拓新局";
        } else if (ELEMENT_GENERATE[palaceEl] === mansionEl) {
          shengKeDesc = "宫来生度（体生用），泄宫之气，需自身努力耕耘，踏实方有所成";
        } else if (ELEMENT_OVERCOME[mansionEl] === palaceEl) {
          shengKeDesc = "度来克宫（用克体），此谓‘度克宫为煞’，行限最忌，防意外阻滞或健康违和";
        } else if (ELEMENT_OVERCOME[palaceEl] === mansionEl) {
          shengKeDesc = "宫来克度（体克用），此谓‘宫克度为泄’，主行运易受外在规矩压制，谋事多阻";
        } else {
          shengKeDesc = "宫度交感和平";
        }
      }

      precisionLimitInfo = `【大运流年精确落点与度步生克】行限已入本命[${currentDetail.palaceName}]宫，躔[${currentDetail.mansionName}]宿 ${currentDetail.mansionDegree.toFixed(2)}度。此宿属于${mansionProp?.desc || ""}，五行属[${mansionEl}]，宫垣地支属[${palaceEl}]。体用交感呈【${shengKeDesc}】。`;
    }

    // 2. 宫宿主曜及庙旺基底
    const limitMansionDeg = (limit as TimingPeriod & { mansionDegree?: number; degreeInMansion?: number }).mansionDegree || (limit as TimingPeriod & { mansionDegree?: number; degreeInMansion?: number }).degreeInMansion || "";
    const limitDegStr = limitMansionDeg ? `[${limitMansionDeg}度]` : "";
    const limitPalaceRuler = chart.palaces[limit.palaceName]?.rulerStar || "未定";
    const limitRulerObj = chart.stars[limitPalaceRuler];
    const limitRulerState = limitRulerObj ? (limitRulerObj.brightness === "明" ? "庙旺" : limitRulerObj.brightness === "暗" ? "陷落" : "平和") : "平和";
    const domainRulerObj = chart.stars[rulerStar];
    const domainRulerState = domainRulerObj ? (domainRulerObj.brightness === "明" ? "庙旺" : domainRulerObj.brightness === "暗" ? "陷落" : "平和") : "平和";
    const limitInfo = `【大运运限格局】大限行入本命【${limit.palaceName}】宫，躔【${limit.mansionName}】宿${limitDegStr}。大限宫主为【${limitPalaceRuler}】（原局居【${limitRulerState}】地）。本案事项主星【${rulerStar}】（原局居【${domainRulerState}】地）。${precisionLimitInfo}`;

    // 3. 昼夜得令得时判定
    const dayNightSectorText = chart.isDaytime
      ? `【日夜生分野】日生人以太阳为尊。本流年大运由【${limitPalaceRuler}】值守，日气明朗，利于吉星生旺。`
      : `【日夜生分野】夜生人以太阴为归。本流年大运入夜气沉静之境，阴柔星曜气脉更显敏感。`;

    // 4. 十二宫主飞宫联动
    const palaceLordFlying: Record<string, string> = {};
    for (const [pName, pPos] of Object.entries(chart.palaces)) {
      const rStar = pPos.rulerStar;
      if (rStar) {
        const starPos = chart.stars[rStar];
        if (starPos && starPos.derivedHouse) {
          palaceLordFlying[pName] = starPos.derivedHouse;
        }
      }
    }
    const curPalName = domain === "婚姻" || domain === "爱情" ? "夫妻" : primaryPalace;
    const domainFlight = palaceLordFlying[curPalName] || "本宫";
    const flightText = domainFlight !== "本宫" && domainFlight !== curPalName
      ? `【星主飞宫交感】本命[${curPalName}]宫主星飞临原局【${domainFlight}】宫。本年运限交会，该事项的实质走向将与本命【${domainFlight}】宫的宿世气脉相互纠缠牵动。`
      : `【星主飞宫】事项主星守护本垣，运势专注于该领域本原磁场。`;

    // 5. 小限与大限/本宫叠加
    const birthYearParsed = chart.birthTime ? parseInt(chart.birthTime.substring(0, 4), 10) : 1970;
    const age = year - birthYearParsed;
    const isMale = chart.gender === "男" || chart.gender === "乾造";
    const PALACE_ORDER = ["命","财帛","兄弟","田宅","男女","奴仆","迁移","疾厄","官禄","相貌","福德","夫妻"];
    const mingGongIdx = BRANCHES.indexOf(chart.mingGongName || "子");
    const validMingGongIdx = mingGongIdx >= 0 ? mingGongIdx : 0;
    const xiaoXianOffset = isMale ? (age % 12) : (12 - age % 12);
    const xiaoXianPalaceIdx = (validMingGongIdx + xiaoXianOffset + 12) % 12;
    const xiaoXianPalace = PALACE_ORDER[xiaoXianPalaceIdx] || "命";
    
    let xiaoXianRelation = "";
    if (xiaoXianPalace === limit.palaceName) {
      xiaoXianRelation = "小限与大限同入一宫，大运与年岁气场高度叠合重归，吉凶感应倍加显著！";
    } else if (xiaoXianPalace === curPalName) {
      xiaoXianRelation = `小限恰好临入本案事项宫【${curPalName}】，此为“岁限照临本宫”，该领域的日常变动将成为全年的核心经历。`;
    } else {
      xiaoXianRelation = `小限行至本命【${xiaoXianPalace}】宫，与行限大限【${limit.palaceName}】形成相互交会之势。`;
    }
    const xiaoXianInfo = `【小限岁宫引动】行至【${xiaoXianPalace}】宫（男命顺行，虚岁${age}岁）。${xiaoXianRelation}`;

    // 6. 太岁岁前岁后神煞
    const taiSuiShenshaMap = getTaiSuiShenshaPalaces(taiSuiZhi);
    const domainPalaceShensha = targetBranch ? taiSuiShenshaMap[targetBranch] : [];
    const limitPalaceShensha = limitBranch ? taiSuiShenshaMap[limitBranch] : [];
    
    let rotatingShenshaText = "";
    if (domainPalaceShensha.length > 0) {
      rotatingShenshaText += `流年太岁旋转神煞【${domainPalaceShensha.filter(s => ["白虎","病符","丧门","官符","大耗"].includes(s)).join("、")}】飞入事项宫；`;
    }
    if (limitPalaceShensha.length > 0) {
      rotatingShenshaText += `神煞【${limitPalaceShensha.filter(s => ["吊客","白衣","太岁","岁破"].includes(s)).join("、")}】飞临大限限位。`;
    }
    const rotatingShenshaInfo = rotatingShenshaText
      ? `【流年岁殿神煞飞临】太岁盘气场轮转：${rotatingShenshaText}`
      : `【流年神煞】太岁轮值平顺，无烈煞直击本限。`;

    // 6.2 本命神煞激活检测
    const natalShenshaMap = getNatalShenshaPositions(chart);
    const clashedZhi = CLASH_MAP[tc.transZhi] || "";
    const activatedItems: string[] = [];

    if (targetBranch) {
      const targetBranchShenshas = natalShenshaMap[targetBranch] || [];
      for (const ss of targetBranchShenshas) {
        if (targetBranch === tc.transZhi) {
          activatedItems.push(`流年太岁行临本命[${primaryPalace}]宫，值临激活了本命【${ss}】`);
        } else if (targetBranch === clashedZhi) {
          activatedItems.push(`流年太岁直冲本命[${primaryPalace}]宫，对冲激活了本命【${ss}】`);
        }
      }
    }

    if (limitBranch && limitBranch !== targetBranch) {
      const limitBranchShenshas = natalShenshaMap[limitBranch] || [];
      for (const ss of limitBranchShenshas) {
        if (limitBranch === tc.transZhi) {
          activatedItems.push(`流年太岁行临大限[${limit.palaceName}]，值临激活了限垣【${ss}】`);
        } else if (limitBranch === clashedZhi) {
          activatedItems.push(`流年太岁直冲大限[${limit.palaceName}]，对冲激活了限垣【${ss}】`);
        }
      }
    }

    const activatedNatalShenshaInfo = activatedItems.length > 0
      ? `【本命神煞岁运激活】${activatedItems.join("；")}。`
      : "";

    // 7. 星格格局
    const chartFormations = checkAstroFormations(chart);
    const formationsText = chartFormations.length > 0
      ? `【命局原星格照应】原局呈【${chartFormations.join("、")}】之象，使岁运交激之中平添福荫底气。`
      : "";

    // 8. 八字地支刑冲穿破与空亡
    const bz = chart.bazi;
    let baziRelationsText = "";
    if (bz && limitBranch) {
      const dayEmpty = getEmptyBranches(bz.day.gan, bz.day.zhi);
      const yearEmpty = getEmptyBranches(bz.year.gan, bz.year.zhi);
      const isLimitEmpty = dayEmpty.includes(limitBranch) || yearEmpty.includes(limitBranch);
      const isTaiSuiEmpty = dayEmpty.includes(tc.transZhi) || yearEmpty.includes(tc.transZhi);
      
      const relations: string[] = [];
      relations.push(...getBaziZhiRelations(tc.transZhi, limitBranch).map(r => `大限地支[${limitBranch}]与太岁[${tc.transZhi}]呈【${r}】`));
      if (targetBranch && targetBranch !== limitBranch) {
        relations.push(...getBaziZhiRelations(tc.transZhi, targetBranch).map(r => `事项宫地支[${targetBranch}]与太岁呈【${r}】`));
      }
      
      if (relations.length > 0) {
        baziRelationsText += `岁支交感：${relations.join("，")}。`;
      }
      if (isLimitEmpty) baziRelationsText += `大限宫垣落入本命空亡限地，谋事防有虚浮；`;
      if (isTaiSuiEmpty) baziRelationsText += `太岁落空，流年运星吉凶减半。`;
    }

    // 9. 太岁与大限宫地支相属关系
    let taiSuiRelation = "";
    if (limitBranch) {
      const SAN_HE_MAP: Record<string, string[]> = {
        "子":["申","辰"],"申":["子","辰"],"辰":["子","申"],
        "丑":["巳","酉"],"巳":["丑","酉"],"酉":["丑","巳"],
        "寅":["午","戌"],"午":["寅","戌"],"戌":["寅","午"],
        "卯":["亥","未"],"亥":["卯","未"],"未":["卯","亥"]
      };
      if (taiSuiZhi === limitBranch) {
        taiSuiRelation = `太岁[${taiSuiGan}${taiSuiZhi}]临大限宫垣地支，岁星直击。`;
      } else if (CLASH_MAP[taiSuiZhi] === limitBranch) {
        taiSuiRelation = `太岁[${taiSuiGan}${taiSuiZhi}]直冲大限宫垣地支[${limitBranch}]，岁破加临，多变动之灾。`;
      } else if (SAN_HE_MAP[taiSuiZhi]?.includes(limitBranch)) {
        taiSuiRelation = `太岁与大限地支形成三合吉拱，岁上限运和谐，外部机缘有利。`;
      }
    }

    // 10. 十神长生
    const baziInfo = `【流年八字干支岁运】值[${tc.transGan}${tc.transZhi}]年，对本日主十神为【${tc.transitTenDeity}】，长生处于【${tc.transitChangsheng}】之位。${taiSuiRelation}${baziRelationsText}`;
    
    // 11. 神煞过滤
    const activeShensha = tc.transitShensha.filter((s: string) =>
      ["天乙贵人", "桃花", "红鸾", "天喜", "羊刃", "三刑", "大耗", "亡神", "华盖", "驿马", "禄勋", "文昌", "将星", "孤辰", "寡宿", "劫煞"].includes(s)
    );
    const shenshaInfo = activeShensha.length > 0
      ? `【流曜天星神煞】太岁岁君带入神煞引动：[${activeShensha.join("、")}]。`
      : `【流曜天星神煞】流年无凶煞入殿激荡，气场平缓。`;
    
    // 12. 体用恩难与化曜
    const tiyongInfo = `【体用制化与化曜】本命事项主星为【${rulerStar}】，在原局为【${eycnRole}】` +
      (transitHuaYaoType ? `，流年逢太岁化为天【${transitHuaYaoType}】星` : "") +
      (yunuStatus.length > 0 ? `，余奴相侵：${yunuStatus.join("；")}` : "") + `。`;
      
    // 13. 流曜几何相位及飞入
    const physicsInfo = transitHighlights.length > 0
      ? `【物理流曜落宫】${transitHighlights.join("；")}。`
      : `【物理流曜】流曜流转平顺，未构成强烈宫位直击。`;
      
    const aspectInfo = aspectDetails ? `【星曜空间几何相位照应】${aspectDetails}。` : "";

    // 14. 月限参考
    const monthLimitInfo = (() => {
      const monthLimits: string[] = [];
      
      for (let m = 0; m < 12; m++) {
        const mPalaceIdx = (validMingGongIdx + m) % 12;
        const mBranch = BRANCHES[mPalaceIdx];
        
        let mPalName = "";
        for (const [pKey, pVal] of Object.entries(chart.palaces)) {
          if (pVal.branchPalace === mBranch || pVal.name === mBranch) {
            mPalName = pVal.name;
            break;
          }
        }
        if (!mPalName) {
          const matchedP = Object.values(chart.palaces).find(p => p.branchPalace === mBranch);
          if (matchedP) mPalName = matchedP.name;
        }
        mPalName = mPalName || "外垣";

        const moonStars = Object.values(chart.stars)
          .filter(s => s.branchPalace === mBranch)
          .map(s => s.name);
        
        const transitStarsInMonth = [];
        if (transitChart && transitChart.transitStars) {
          for (const [sName, pos] of Object.entries(transitChart.transitStars)) {
            if (pos.branchPalace === mBranch) {
              transitStarsInMonth.push(sName);
            }
          }
        }

        let monthSign = "平";
        const hasAuspicious = moonStars.some(s => BENEFIES.includes(s)) || transitStarsInMonth.some(s => BENEFIES.includes(s));
        const hasInauspicious = moonStars.some(s => MALEFICS.includes(s)) || transitStarsInMonth.some(s => MALEFICS.includes(s));

        if (hasAuspicious && hasInauspicious) {
          monthSign = "起伏";
        } else if (hasAuspicious) {
          monthSign = "吉";
        } else if (hasInauspicious) {
          monthSign = "防凶";
        }

        const monthName = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "十一月", "十二月"][m];
        let monthDetail = `${monthName}(${mBranch}宫/${mPalName})` + (monthSign !== "平" ? `[${monthSign}]` : "");
        if (transitStarsInMonth.length > 0) {
          monthDetail += `·流曜[${transitStarsInMonth.join("、")}]飞临`;
        }
        monthLimits.push(monthDetail);
      }
      return `【流月运势交接表】本年十二月小限依次行入：${monthLimits.join("；")}。`;
    })();

    // 15. 综合联动批断结论 (Narrative Synthesis) — 十大领域专属动态批断
    const batchVars: DomainBatchVars = {
      rulerStar,
      eycnRole,
      transitHuaYaoType,
      transitChangsheng: tc.transitChangsheng,
      transitTenDeity: tc.transitTenDeity,
      chartFormations: chartFormations.join("、") || "平稳",
      domain
    };
    const batchRating = synthesisDirection === "吉" || synthesisDirection === "凶" ? synthesisDirection : "动而不稳";
    const batchFn = DOMAIN_BATCH_TEMPLATES[domain]?.[batchRating] || DOMAIN_BATCH_TEMPLATES["家庭"]["动而不稳"];
    const conclusion = `\n【天师岁限综合批语】${batchFn(batchVars)}`;

    synthesisExplanation = `${limitInfo}${transitionAlert}${dayNightSectorText}${flightText}${xiaoXianInfo}${baziInfo}${shenshaInfo}${rotatingShenshaInfo}${activatedNatalShenshaInfo}${formationsText}${tiyongInfo}${physicsInfo}${aspectInfo}${monthLimitInfo}${conclusion}`;
  } else {
    // 即使无子信号，也输出基本四限信息
    const limitInfoBasic = `【大限】行至[${limit.palaceName}]宫躔[${limit.mansionName}]宿。`;
    const taiSuiBasic = `【流年太岁】[${taiSuiGan}${taiSuiZhi}]`;
    // NOTE: chart.birthTime 是 ISO 字符串，解析年份用
    const birthYearBasic = chart.birthTime ? parseInt(chart.birthTime.substring(0, 4), 10) : 1970;
    const age2 = year - birthYearBasic;
    synthesisDirection = "不可断";
    synthesisExplanation = `${limitInfoBasic}${taiSuiBasic}。本年（${year}年，虚岁${age2}岁）该领域未触发显著岁限引动，气场平顺安静。`;
  }

  return {
    domain,
    subSignals,
    xmsyLayer,
    baziAuxLayer,
    transitHighlights,
    synthesisDirection,
    synthesisExplanation: canJudge
      ? synthesisExplanation
      : `【学术参考版】当前生辰尚未校准大事。本年推算如下：${synthesisExplanation}`,
    canJudge
  };
}

/**
 * 1. 子女领域子信号计算
 */
function calculateChildrenSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let conception = 60;
  let stability = 70;
  let risk = 15;
  let birth = 55;

  let conceptionReason = "本命男女垣基准得气。";
  let stabilityReason = "本命男女宫气脉安和。";
  let riskReason = "本命男女宫无明显冲克。";
  let birthReason = "本命子息宫星度中和。";

  // 1. 获取流年干支星相参量
  const tc = getTransitContext(chart, year);

  // 2. 融入八字十神、长生与地支神煞
  if (tc.transitTenDeity === "食神" || tc.transitTenDeity === "伤官") {
    conception += 15;
    conceptionReason += ` 流年干透${tc.transitTenDeity}子女星，胎孕机缘增强。`;
  } else if (tc.transitTenDeity === "偏印" || tc.transitTenDeity === "正印") {
    stability -= 15;
    risk += 10;
    stabilityReason += ` 流年见印星夺食伤，安胎防护需加细致。`;
  }

  if (tc.transitChangsheng === "死" || tc.transitChangsheng === "墓" || tc.transitChangsheng === "绝") {
    stability -= 10;
    stabilityReason += ` 岁运长生逢[${tc.transitChangsheng}]位，气血较弱，建议调养静待。`;
  }

  if (tc.transitShensha.includes("天乙贵人")) {
    stability += 10;
    stabilityReason += ` 岁运临天乙贵人，多有逢凶化吉之吉气护持。`;
  }
  if (tc.transitShensha.includes("羊刃")) {
    risk += 15;
    riskReason += ` 岁运带羊刃，防受孕期碰撞血光或生产之险。`;
  }

  // 3. 融入七政四余恩用仇难与化曜
  const rulerStar = chart.palaces["男女"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      birth += 10;
      birthReason += ` 原局子息宫主为恩星[${rulerStar}]，得天独厚，利于落地长成。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      risk += 10;
      riskReason += ` 原局子息宫主为难星[${rulerStar}]，子嗣防有宿怨侵扰，需细心安抚。`;
    }

    // 检查男女宫主化曜
    const transHua = tc.transitHuaYao;
    if (transHua) {
      // 遍历找出化曜类型
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "权", "福"].includes(hType)) {
            conception += 15;
            conceptionReason += ` 流年子女宫主化曜为天[${hType}]，吉庆融融。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            risk += 15;
            stability -= 10;
            riskReason += ` 流年子女宫主化曜逢天[${hType}]之星，孕育防有气血阻滞。`;
          }
        }
      }
    }
  }

  // 流年条文规则调整
  const hasConceptionRule = rules.some(r => r.ruleId === "XMSY_VER_029"); // 岁临男女
  const hasLossRule = rules.some(r => r.ruleId === "XMSY_VER_052");       // 流火值男女
  
  if (hasConceptionRule) {
    conception += 20;
    conceptionReason += " 流年岁临男女宫，胎气生发引动活跃。";
  }
  if (hasLossRule) {
    risk += 35;
    stability -= 25;
    riskReason += " 流火侵犯男女宫，防孕期血气经络扰动。";
    stabilityReason += " 流火侵夺胎息垣，胎元维系易受干扰。";
  }

  // 物理流曜调整
  if (transitBenefics > 0) {
    conception += transitBenefics * 10;
    stability += transitBenefics * 5;
    conceptionReason += ` 物理流曜 [吉星] 进入男女宫生旺天星。`;
  }
  if (transitMalefics > 0) {
    risk += transitMalefics * 15;
    stability -= transitMalefics * 10;
    riskReason += ` 物理流曜 [凶煞] 重叠/对冲子嗣垣。`;
  }

  // 现实经历修正 (P0防污染，只影响流年最终分)
  if (reality && (reality.pregnancyLossRisk || (reality.priorLossYears?.length || 0) > 0)) {
    risk += 20;
    stability -= 15;
    riskReason += " 结合既往胎孕偏差史，物理防线需加倍摄护。";
  }

  // 动态规则积分联动
  const childAspects: DynamicSignalAspect[] = [
    { name: "conception", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["男女", "子女", "子息", "孕", "胎", "嗣"] },
    { name: "stability", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["男女", "子女", "子息", "孕", "胎", "保胎", "安胎"] },
    { name: "risk", positiveWeight: -1.0, negativeWeight: 1.0, keywords: ["男女", "子女", "坠胎", "流产", "小产", "损", "伤", "克"] },
    { name: "birth", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["男女", "子女", "子息", "落地", "出生", "生产"] }
  ];
  
  const childScores = { conception, stability, risk, birth };
  const childReasons = { conception: conceptionReason, stability: stabilityReason, risk: riskReason, birth: birthReason };
  
  applyDynamicRulesToSignals(rules, childScores, childReasons, childAspects);
  
  conception = childScores.conception;
  stability = childScores.stability;
  risk = childScores.risk;
  birth = childScores.birth;
  
  conceptionReason = childReasons.conception;
  stabilityReason = childReasons.stability;
  riskReason = childReasons.risk;
  birthReason = childReasons.birth;

  conception = Math.max(10, Math.min(100, conception));
  stability = Math.max(10, Math.min(100, stability));
  risk = Math.max(5, Math.min(100, risk));
  birth = Math.max(10, Math.min(100, (conception + stability) / 2 - risk * 0.2));

  return [
    { name: "conceptionSignal", label: "成孕引动", score: conception, explanation: conceptionReason },
    { name: "stabilitySignal", label: "胎孕稳定", score: stability, explanation: stabilityReason },
    { name: "lossRiskSignal", label: "胎损风险", score: risk, explanation: riskReason },
    { name: "birthSignal", label: "出生落地", score: Math.round(birth), explanation: birthReason }
  ];
}

/**
 * 2. 婚姻领域子信号计算
 */
function calculateMarriageSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let formation = 50;
  let stability = 70;
  let conflict = 15;
  let remarriage = 10;

  let formationReason = "本命红鸾姻缘线平稳。";
  let stabilityReason = "本命夫妻垣气场守护。";
  let conflictReason = "夫妻宫主星未受严重激荡。";
  let remarriageReason = "原局无显见重婚冲克。";

  // 1. 获取流年干支星相参量
  const tc = getTransitContext(chart, year);

  // 2. 融入八字十神、长生与地支神煞
  const isMale = chart.gender === "男" || chart.gender === "乾造";
  if (isMale) {
    if (tc.transitTenDeity === "正财" || tc.transitTenDeity === "偏财") {
      formation += 20;
      formationReason += ` 流年岁运透出财星（妻星），姻缘引动明显。`;
    }
  } else {
    if (tc.transitTenDeity === "正官" || tc.transitTenDeity === "七杀") {
      formation += 20;
      formationReason += ` 流年岁运透出官杀（夫星），姻缘引动明显。`;
    }
  }

  if (tc.transitShensha.includes("桃花")) {
    formation += 15;
    formationReason += ` 岁运临桃花，情感异性缘分活跃。`;
  }
  if (tc.transitShensha.includes("孤辰") || tc.transitShensha.includes("寡宿")) {
    stability -= 10;
    conflict += 10;
    conflictReason += ` 岁运值孤辰寡宿，情感防有沟通冷淡或思想距离。`;
  }
  if (tc.transitShensha.includes("羊刃")) {
    conflict += 15;
    stability -= 10;
    conflictReason += ` 岁运临羊刃，情绪易急躁执拗，防伴侣争执。`;
  }

  // 3. 融入七政四余恩用仇难与化曜
  const rulerStar = chart.palaces["夫妻"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      stability += 10;
      stabilityReason += ` 原局夫妻宫主为恩星[${rulerStar}]，婚配基石稳固温存。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      conflict += 10;
      conflictReason += ` 原局夫妻宫主为难星[${rulerStar}]，亲密关系有先天之累。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "权", "福"].includes(hType)) {
            formation += 15;
            stability += 10;
            formationReason += ` 流年夫妻宫主化为吉曜天[${hType}]，增添恩爱气象。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            conflict += 15;
            stability -= 15;
            conflictReason += ` 流年夫妻宫主化曜逢天[${hType}]之星，感情防备冲克。`;
          }
        }
      }
    }
  }

  // 流年规则
  const hasMarriageTrigger = rules.some(r => r.ruleId === "XMSY_VER_051"); // 岁临夫妻
  
  if (hasMarriageTrigger) {
    formation += 25;
    formationReason += " 太岁重叠夫妻宫，引动亲密关系磁场变化。";
  }

  // 物理流曜
  if (transitBenefics > 0) {
    formation += transitBenefics * 12;
    stability += transitBenefics * 8;
    formationReason += ` 流曜吉照，增加红鸾桃花交感。`;
  }
  if (transitMalefics > 0) {
    conflict += transitMalefics * 20;
    stability -= transitMalefics * 12;
    conflictReason += ` 流曜凶星入夫妻垣或形成刑克对冲。`;
  }

  // 现实状态修正
  if (reality && reality.maritalStatus === "已婚") {
    formation = 15; // 已婚者成婚概率极低，转向维系
    formationReason = "既往已婚状态，流年不再重复匹配成婚。";
  }

  // 动态规则积分联动
  const marriageAspects: DynamicSignalAspect[] = [
    { name: "formation", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["夫妻", "婚姻", "配偶", "成婚", "桃花", "红鸾", "天喜"] },
    { name: "stability", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["夫妻", "婚姻", "配偶", "和谐", "稳定"] },
    { name: "conflict", positiveWeight: -1.0, negativeWeight: 1.0, keywords: ["夫妻", "婚姻", "孤寡", "重婚", "离异", "相克", "争执", "刑克"] },
    { name: "remarriage", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["夫妻", "婚姻", "配偶", "重婚", "再婚", "二次"] }
  ];
  
  const marriageScores = { formation, stability, conflict, remarriage };
  const marriageReasons = { formation: formationReason, stability: stabilityReason, conflict: conflictReason, remarriage: remarriageReason };
  
  applyDynamicRulesToSignals(rules, marriageScores, marriageReasons, marriageAspects);
  
  formation = marriageScores.formation;
  stability = marriageScores.stability;
  conflict = marriageScores.conflict;
  remarriage = marriageScores.remarriage;
  
  formationReason = marriageReasons.formation;
  stabilityReason = marriageReasons.stability;
  conflictReason = marriageReasons.conflict;
  remarriageReason = marriageReasons.remarriage;

  formation = Math.max(10, Math.min(100, formation));
  stability = Math.max(10, Math.min(100, stability));
  conflict = Math.max(5, Math.min(100, conflict));
  remarriage = Math.max(5, Math.min(100, remarriage));

  return [
    { name: "formationSignal", label: "成婚引动", score: formation, explanation: formationReason },
    { name: "stabilitySignal", label: "关系稳定", score: stability, explanation: stabilityReason },
    { name: "conflictSignal", label: "情感冲克", score: conflict, explanation: conflictReason },
    { name: "remarriageSignal", label: "二次姻缘", score: remarriage, explanation: remarriageReason }
  ];
}

/**
 * 3. 财富领域子信号计算
 */
function calculateWealthSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let normalWealth = 60;
  let windfall = 40;
  let loss = 15;
  let property = 50;

  let normalReason = "本命财帛本垣守度中和。";
  let windfallReason = "流年偏财格局尚待引动。";
  let lossReason = "本命财库防线牢固。";
  let propertyReason = "田宅垣五行生助力量平稳。";

  // 1. 获取流年干支星相参量
  const tc = getTransitContext(chart, year);

  // 2. 融入八字十神、长生与地支神煞
  if (tc.transitTenDeity === "正财" || tc.transitTenDeity === "偏财") {
    normalWealth += 20;
    windfall += 15;
    normalReason += ` 流年干透${tc.transitTenDeity}财星，求财机缘增多，资产进益。`;
  } else if (tc.transitTenDeity === "劫财" || tc.transitTenDeity === "比肩") {
    loss += 20;
    normalWealth -= 10;
    lossReason += ` 流年遇比劫劫财值守，防竞争掠夺、合伙失信与意外损耗。`;
  }

  if (tc.transitShensha.includes("天乙贵人")) {
    normalWealth += 10;
    normalReason += ` 岁运逢天乙贵人，多有商贾贵人指路或赠予。`;
  }
  if (tc.transitChangsheng === "帝旺" || tc.transitChangsheng === "临官") {
    normalWealth += 10;
    normalReason += ` 岁运长生入[${tc.transitChangsheng}]强健之地，求财进取心盛，基础厚实。`;
  }
  if (tc.transitShensha.includes("禄神") || tc.transitShensha.includes("禄勋")) {
    normalWealth += 15;
    windfall += 10;
    normalReason += ` 岁运临禄神禄勋吉星，禄利丰厚，主求财得禄，进财丰沛。`;
  }
  if (tc.transitShensha.includes("大耗") || tc.transitShensha.includes("劫煞")) {
    loss += 20;
    normalWealth -= 15;
    lossReason += ` 岁运值[${tc.transitShensha.filter(s => s === "大耗" || s === "劫煞").join("、")}]凶煞，防大额财务损耗或投资失利。`;
  }

  // 3. 融入七政四余恩用仇难与化曜
  const rulerStar = chart.palaces["财帛"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      normalWealth += 10;
      normalReason += ` 原局财帛宫主为恩星[${rulerStar}]，有源源不断之生财力量。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      loss += 10;
      lossReason += ` 原局财帛宫主为难星[${rulerStar}]，财源根基有先天泄损防线。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "福"].includes(hType)) {
            normalWealth += 15;
            windfall += 15;
            normalReason += ` 流年财帛主星化曜为天[${hType}]，吉光充盈，资产扩充。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            loss += 15;
            normalWealth -= 10;
            lossReason += ` 流年财帛主星化曜逢天[${hType}]之星，理财宜守，切忌投机。`;
          }
        }
      }
    }
  }

  // 流年规则
  const hasWealthGain = rules.some(r => r.ruleId === "XMSY_VER_048"); // 岁临财帛
  if (hasWealthGain) {
    normalWealth += 20;
    windfall += 15;
    normalReason += " 太岁临财帛，引动宫内吉曜，多有资财进益。";
  }

  // 物理流曜
  if (transitBenefics > 0) {
    normalWealth += transitBenefics * 10;
    windfall += transitBenefics * 12;
    normalReason += ` 流曜吉星飞临财宫，开拓正财渠道。`;
  }
  if (transitMalefics > 0) {
    loss += transitMalefics * 20;
    normalWealth -= transitMalefics * 10;
    lossReason += ` 流曜凶星冲照财库，天星预警注意开支损耗。`;
  }

  // 动态规则积分联动
  const wealthAspects: DynamicSignalAspect[] = [
    { name: "normalWealth", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["财帛", "财运", "正财", "财富", "求财", "进财", "资财"] },
    { name: "windfall", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["财帛", "偏财", "横财", "财富", "进益", "商贾"] },
    { name: "loss", positiveWeight: -1.0, negativeWeight: 1.0, keywords: ["财帛", "夺财", "耗失", "破财", "损耗", "大耗", "劫煞", "亏空", "失利"] },
    { name: "property", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["财帛", "田宅", "置业", "置产", "资产", "动土", "修葺", "买房"] }
  ];
  
  const wealthScores = { normalWealth, windfall, loss, property };
  const wealthReasons = { normalWealth: normalReason, windfall: windfallReason, loss: lossReason, property: propertyReason };
  
  applyDynamicRulesToSignals(rules, wealthScores, wealthReasons, wealthAspects);
  
  normalWealth = wealthScores.normalWealth;
  windfall = wealthScores.windfall;
  loss = wealthScores.loss;
  property = wealthScores.property;
  
  normalReason = wealthReasons.normalWealth;
  windfallReason = wealthReasons.windfall;
  lossReason = wealthReasons.loss;
  propertyReason = wealthReasons.property;

  normalWealth = Math.max(10, Math.min(100, normalWealth));
  windfall = Math.max(10, Math.min(100, windfall));
  loss = Math.max(5, Math.min(100, loss));
  property = Math.max(10, Math.min(100, property));

  return [
    { name: "normalWealthSignal", label: "正财运势", score: normalWealth, explanation: normalReason },
    { name: "windfallSignal", label: "偏财进益", score: windfall, explanation: windfallReason },
    { name: "lossSignal", label: "破财风险", score: loss, explanation: lossReason },
    { name: "propertySignal", label: "置业置产", score: property, explanation: propertyReason }
  ];
}

/**
 * 4. 官运领域子信号计算
 */
function calculateCareerSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let rise = 55;
  let block = 15;
  let reputation = 50;
  let authority = 50;

  let riseReason = "本命官禄宫气势平稳。";
  let blockReason = "本命官星未见明显刑克。";
  let reputationReason = "命垣名望声誉磁场正常。";
  let authorityReason = "权责调度力量保持均衡。";

  // 1. 获取流年干支星相参量
  const tc = getTransitContext(chart, year);

  // 2. 融入八字十神、长生与地支神煞
  if (tc.transitTenDeity === "正官" || tc.transitTenDeity === "七杀") {
    rise += 15;
    authority += 15;
    riseReason += ` 流年干透${tc.transitTenDeity}事业星，权责提升、职场建功之运显彰。`;
  } else if (tc.transitTenDeity === "正印" || tc.transitTenDeity === "偏印") {
    reputation += 15;
    authority += 10;
    reputationReason += ` 流年见印星生助，主文书科甲之喜，名誉与权柄有益。`;
  } else if (tc.transitTenDeity === "伤官") {
    block += 20;
    rise -= 10;
    blockReason += ` 流年干见伤官，伤官见官，防口舌招尤、职场非议或与领导冲突。`;
  }

  if (tc.transitShensha.includes("将星")) {
    authority += 15;
    authorityReason += ` 岁运加临将星，主掌握实权，统率指挥力增强。`;
  }
  if (tc.transitShensha.includes("天乙贵人")) {
    rise += 10;
    riseReason += ` 岁运逢天乙贵人，多得尊长扶持或提携。`;
  }
  if (tc.transitChangsheng === "帝旺" || tc.transitChangsheng === "临官") {
    rise += 10;
    authority += 10;
    riseReason += ` 岁运长生处[${tc.transitChangsheng}]强健之地，事业干劲充足，更易获得晋升。`;
  }
  if (tc.transitShensha.includes("禄勋") || tc.transitShensha.includes("禄神")) {
    rise += 10;
    authority += 10;
    riseReason += ` 岁运值禄勋星照，职级迁转，俸禄提升。`;
  }

  // 3. 融入七政四余恩用仇难与化曜
  const rulerStar = chart.palaces["官运"]?.rulerStar || chart.palaces["官禄"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      rise += 10;
      riseReason += ` 原局官禄主为恩星[${rulerStar}]，事业根基厚实有承载力。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      block += 10;
      blockReason += ` 原局官禄主为难星[${rulerStar}]，事业求进防有宿累波折。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "权", "科", "福"].includes(hType)) {
            authority += 15;
            rise += 15;
            authorityReason += ` 流年官禄主星化为天[${hType}]，执掌权柄，声名大振。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            block += 15;
            rise -= 10;
            blockReason += ` 流年官禄主星化为刑囚衰败之曜，防职场受阻或纠纷。`;
          }
        }
      }
    }
  }

  // 物理流曜
  if (transitBenefics > 0) {
    rise += transitBenefics * 12;
    reputation += transitBenefics * 10;
    riseReason += ` 流曜吉星照临官禄垣，主事业运势上升。`;
  }
  if (transitMalefics > 0) {
    block += transitMalefics * 18;
    rise -= transitMalefics * 8;
    blockReason += ` 流曜凶煞临近官禄宫，需防范职场摩擦与波折。`;
  }

  // 动态规则积分联动
  const careerAspects: DynamicSignalAspect[] = [
    { name: "rise", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["官禄", "事业", "官运", "升迁", "职位", "执掌"] },
    { name: "block", positiveWeight: -1.0, negativeWeight: 1.0, keywords: ["官禄", "事业", "阻碍", "降职", "纠纷", "受阻", "阻滞"] },
    { name: "reputation", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["官禄", "事业", "声望", "名誉", "名望"] },
    { name: "authority", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["官禄", "事业", "权责", "权柄", "执掌"] }
  ];
  
  const careerScores = { rise, block, reputation, authority };
  const careerReasons = { rise: riseReason, block: blockReason, reputation: reputationReason, authority: authorityReason };
  
  applyDynamicRulesToSignals(rules, careerScores, careerReasons, careerAspects);
  
  rise = careerScores.rise;
  block = careerScores.block;
  reputation = careerScores.reputation;
  authority = careerScores.authority;
  
  riseReason = careerReasons.rise;
  blockReason = careerReasons.block;
  reputationReason = careerReasons.reputation;
  authorityReason = careerReasons.authority;

  rise = Math.max(10, Math.min(100, rise));
  block = Math.max(5, Math.min(100, block));
  reputation = Math.max(10, Math.min(100, reputation));
  authority = Math.max(10, Math.min(100, authority));

  return [
    { name: "riseSignal", label: "升迁指数", score: rise, explanation: riseReason },
    { name: "blockSignal", label: "事业阻碍", score: block, explanation: blockReason },
    { name: "reputationSignal", label: "声望名誉", score: reputation, explanation: reputationReason },
    { name: "authoritySignal", label: "权责变化", score: authority, explanation: authorityReason }
  ];
}

/**
 * 5. 家庭领域子信号计算 (田宅宫)
 */
function calculateFamilySignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let propertyStability = 70;
  let familyHarmony = 65;
  let homeRelocation = 30;

  let stabilityReason = "本命田宅垣得气气场平稳。";
  let harmonyReason = "本命家门安泰，无明显冲克。";
  let relocationReason = "宅基磁场稳固，流动性平缓。";

  // 1. 获取流年干支星相参量
  const tc = getTransitContext(chart, year);

  // 2. 融入八字十神与神煞
  if (tc.transitTenDeity === "正印" || tc.transitTenDeity === "偏印") {
    propertyStability += 15;
    stabilityReason += ` 流年透印绶星，印能护产，主基业安稳，置产安家意愿强烈。`;
  }
  if (tc.transitShensha.includes("华盖")) {
    familyHarmony += 5;
    harmonyReason += ` 岁运逢华盖，家室内围平顺幽雅。`;
  }
  if (tc.transitTenDeity === "劫财" || tc.transitTenDeity === "比肩") {
    familyHarmony -= 10;
    homeRelocation += 5;
    harmonyReason += ` 流年逢比劫岁运，家庭防口舌争执或因家事开支增大。`;
  }
  if (tc.transitChangsheng === "帝旺" || tc.transitChangsheng === "临官") {
    propertyStability += 10;
    familyHarmony += 10;
    stabilityReason += ` 岁运长生入[${tc.transitChangsheng}]生旺之地，家室兴旺，基业生机勃勃。`;
  }
  if (tc.transitShensha.includes("大耗") || tc.transitShensha.includes("劫煞")) {
    propertyStability -= 10;
    familyHarmony -= 10;
    stabilityReason += ` 岁运逢大耗、劫煞等耗失凶神，防家庭破财、宅基耗费。`;
  }
  if (tc.transitShensha.includes("天乙贵人")) {
    familyHarmony += 10;
    harmonyReason += ` 岁运逢天乙贵人临门，家人融洽，凡事皆可得贵人协助。`;
  }

  // 3. 融入七政四余恩用仇难与化曜
  const rulerStar = chart.palaces["田宅"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      propertyStability += 10;
      stabilityReason += ` 原局田宅主为恩星[${rulerStar}]，祖产根底深固。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      propertyStability -= 10;
      familyHarmony -= 5;
      stabilityReason += ` 原局田宅主为难星[${rulerStar}]，家宅根基稍防暗耗。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "福"].includes(hType)) {
            propertyStability += 15;
            stabilityReason += ` 流年田宅主星化为天[${hType}]，利于置业动土及居所修葺。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            propertyStability -= 10;
            homeRelocation += 10;
            relocationReason += ` 流年田宅主星化曜逢刑败之象，家室防因外部事由变动。`;
          }
        }
      }
    }
  }

  // 检查流年太岁临宫
  const hasFamilyGain = rules.some(r => r.ruleId === "XMSY_VER_045");
  if (hasFamilyGain) {
    propertyStability += 20;
    stabilityReason += " 太岁临田宅宫，生助家基，有置产或修葺家室之象。";
  }

  // 物理流曜影响
  if (transitBenefics > 0) {
    propertyStability += transitBenefics * 8;
    familyHarmony += transitBenefics * 5;
    stabilityReason += ` 流曜吉星飞临田宅宫，家宅纳吉生旺。`;
  }
  if (transitMalefics > 0) {
    familyHarmony -= transitMalefics * 10;
    homeRelocation += transitMalefics * 15;
    harmonyReason += ` 流曜凶星冲照田宅宫，防范家庭成员口舌或家事扰动。`;
    relocationReason += ` 凶煞临门激荡宅基，增加搬迁或修造变动频率。`;
  }

  // 动态规则积分联动
  const familyAspects: DynamicSignalAspect[] = [
    { name: "propertyStability", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["田宅", "家基", "置产", "祖产", "资产", "家室"] },
    { name: "familyHarmony", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["田宅", "和谐", "口舌", "家人", "家室", "安泰", "融洽"] },
    { name: "homeRelocation", positiveWeight: 1.0, negativeWeight: 1.0, keywords: ["田宅", "搬迁", "动荡", "动土", "修葺", "修造", "变动", "异地"] }
  ];
  
  const familyScores = { propertyStability: propertyStability, familyHarmony: familyHarmony, homeRelocation: homeRelocation };
  const familyReasons = { propertyStability: stabilityReason, familyHarmony: harmonyReason, homeRelocation: relocationReason };
  
  applyDynamicRulesToSignals(rules, familyScores, familyReasons, familyAspects);
  
  propertyStability = familyScores.propertyStability;
  familyHarmony = familyScores.familyHarmony;
  homeRelocation = familyScores.homeRelocation;
  
  stabilityReason = familyReasons.propertyStability;
  harmonyReason = familyReasons.familyHarmony;
  relocationReason = familyReasons.homeRelocation;

  propertyStability = Math.max(10, Math.min(100, propertyStability));
  familyHarmony = Math.max(10, Math.min(100, familyHarmony));
  homeRelocation = Math.max(5, Math.min(100, homeRelocation));

  return [
    { name: "propertyStabilitySignal", label: "田宅稳固", score: propertyStability, explanation: stabilityReason },
    { name: "familyHarmonySignal", label: "家庭和谐", score: familyHarmony, explanation: harmonyReason },
    { name: "homeRelocationSignal", label: "搬迁动荡", score: homeRelocation, explanation: relocationReason }
  ];
}

/**
 * 6. 兄弟领域子信号计算 (兄弟宫)
 */
function calculateSiblingSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let siblingSupport = 60;
  let siblingConflict = 15;
  let peerNetworking = 55;

  let supportReason = "本命兄弟垣有生旺力量相扶。";
  let conflictReason = "兄弟宫主星未受严重刑克。";
  let networkingReason = "同辈交往气场维持均衡。";

  const tc = getTransitContext(chart, year);

  if (tc.transitTenDeity === "比肩" || tc.transitTenDeity === "劫财") {
    siblingSupport += 15;
    peerNetworking += 15;
    supportReason += ` 流年逢比劫岁运，与兄弟同辈联络活跃，交往增加。`;
  }
  if (tc.transitShensha.includes("桃花")) {
    peerNetworking += 15;
    networkingReason += ` 岁运逢桃花，社交人缘气场佳，颇有魅力。`;
  }
  if (tc.transitTenDeity === "正印" || tc.transitTenDeity === "偏印") {
    siblingSupport += 10;
    supportReason += ` 流年见印星生扶，兄弟手足多显关爱体贴，长辈亦促六亲和睦。`;
  }
  if (tc.transitChangsheng === "帝旺" || tc.transitChangsheng === "临官") {
    siblingSupport += 10;
    peerNetworking += 10;
    supportReason += ` 岁运长生至[${tc.transitChangsheng}]位，兄弟手足得势兴盛，互有强力帮扶。`;
  }
  if (tc.transitShensha.includes("禄勋") || tc.transitShensha.includes("禄神")) {
    siblingSupport += 10;
    peerNetworking += 10;
    supportReason += ` 岁运引动禄勋神煞，同僚兄弟同舟共济，可共享禄利合作成功。`;
  }

  const rulerStar = chart.palaces["兄弟"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      siblingSupport += 10;
      supportReason += ` 原局兄弟宫主为恩星[${rulerStar}]，多得兄弟手足帮扶。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      siblingConflict += 10;
      conflictReason += ` 原局兄弟宫主为难星[${rulerStar}]，防手足间有细碎嫌隙。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "权", "福"].includes(hType)) {
            siblingSupport += 15;
            peerNetworking += 10;
            supportReason += ` 流年兄弟主化吉曜天[${hType}]，手足同心，有合伙之美。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            siblingConflict += 15;
            siblingSupport -= 10;
            conflictReason += ` 流年兄弟主化为天[${hType}]之星，交往防意见不合。`;
          }
        }
      }
    }
  }

  const hasSiblingTrigger = rules.some(r => r.ruleId === "XMSY_VER_057");
  if (hasSiblingTrigger) {
    siblingSupport += 15;
    supportReason += " 太岁飞临兄弟宫，手足齐心，同侪互动频繁且有情。";
  }

  if (transitBenefics > 0) {
    siblingSupport += transitBenefics * 8;
    peerNetworking += transitBenefics * 10;
    networkingReason += ` 流曜吉曜临宫，拓宽人际交友圈，同侪多有助益。`;
  }
  if (transitMalefics > 0) {
    siblingConflict += transitMalefics * 20;
    siblingSupport -= transitMalefics * 8;
    conflictReason += ` 流曜凶星入兄弟宫或对冲，防范与兄弟同辈口舌是非。`;
  }

  // 动态规则积分联动
  const siblingAspects: DynamicSignalAspect[] = [
    { name: "siblingSupport", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["兄弟", "手足", "同侪", "合作", "相助", "同心"] },
    { name: "siblingConflict", positiveWeight: -1.0, negativeWeight: 1.0, keywords: ["兄弟", "纷扰", "意见不合", "纠纷", "口舌", "是非", "嫌隙"] },
    { name: "peerNetworking", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["兄弟", "同辈", "社交", "人缘", "交往", "社交圈"] }
  ];
  
  const siblingScores = { siblingSupport: siblingSupport, siblingConflict: siblingConflict, peerNetworking: peerNetworking };
  const siblingReasons = { siblingSupport: supportReason, siblingConflict: conflictReason, peerNetworking: networkingReason };
  
  applyDynamicRulesToSignals(rules, siblingScores, siblingReasons, siblingAspects);
  
  siblingSupport = siblingScores.siblingSupport;
  siblingConflict = siblingScores.siblingConflict;
  peerNetworking = siblingScores.peerNetworking;
  
  supportReason = siblingReasons.siblingSupport;
  conflictReason = siblingReasons.siblingConflict;
  networkingReason = siblingReasons.peerNetworking;

  siblingSupport = Math.max(10, Math.min(100, siblingSupport));
  siblingConflict = Math.max(5, Math.min(100, siblingConflict));
  peerNetworking = Math.max(10, Math.min(100, peerNetworking));

  return [
    { name: "siblingSupportSignal", label: "兄弟生助", score: siblingSupport, explanation: supportReason },
    { name: "siblingConflictSignal", label: "同侪纷扰", score: siblingConflict, explanation: conflictReason },
    { name: "peerNetworkingSignal", label: "社交人缘", score: peerNetworking, explanation: networkingReason }
  ];
}

/**
 * 7. 父母领域子信号计算 (相貌宫)
 */
function calculateParentSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let parentHealth = 70;
  let parentGuidance = 65;
  let ancestralBlessing = 60;

  let healthReason = "本命相貌垣（父母宫）福泽中和。";
  let guidanceReason = "长辈星耀气脉平顺，多受庇荫。";
  let blessingReason = "原局祖荫根基深厚。";

  const tc = getTransitContext(chart, year);

  if (tc.transitTenDeity === "偏财" || tc.transitTenDeity === "正印" || tc.transitTenDeity === "偏印") {
    parentGuidance += 15;
    guidanceReason += ` 流年干支透父母星（印财），与父母长辈交流增多，得其疼爱提拔。`;
  }
  if (tc.transitShensha.includes("天乙贵人")) {
    parentGuidance += 15;
    guidanceReason += ` 岁运逢天乙贵人，求事多得有力长辈指引照拂。`;
  }
  if (tc.transitChangsheng === "长生" || tc.transitChangsheng === "帝旺" || tc.transitChangsheng === "临官") {
    parentHealth += 10;
    healthReason += ` 岁运长生临[${tc.transitChangsheng}]生旺气场，长辈福寿安宁，精神矍铄。`;
  } else if (tc.transitChangsheng === "死" || tc.transitChangsheng === "墓" || tc.transitChangsheng === "绝") {
    parentHealth -= 10;
    healthReason += ` 岁运长生落于[${tc.transitChangsheng}]衰弱之地，长辈精气稍显不足，宜静养。`;
  }
  if (tc.transitShensha.includes("禄勋") || tc.transitShensha.includes("禄神")) {
    parentGuidance += 10;
    guidanceReason += ` 岁运临禄勋神煞，多得长辈或上司提点与财禄上的照拂。`;
  }

  const rulerStar = chart.palaces["父母"]?.rulerStar || chart.palaces["相貌"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      parentHealth += 10;
      healthReason += ` 原局相貌主为恩星[${rulerStar}]，长辈康泰。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      parentHealth -= 10;
      healthReason += ` 原局相貌主为难星[${rulerStar}]，需多注意家中尊长健康调养。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "福"].includes(hType)) {
            parentGuidance += 15;
            ancestralBlessing += 15;
            guidanceReason += ` 流年相貌主星化天[${hType}]，吉光临照，家宅呈祥。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            parentHealth -= 10;
            healthReason += ` 流年相貌主星化曜逢刑败，关切长辈慢性气力虚损。`;
          }
        }
      }
    }
  }

  const hasParentTrigger = rules.some(r => r.ruleId === "XMSY_VER_058");
  if (hasParentTrigger) {
    parentGuidance += 15;
    guidanceReason += " 太岁临相貌宫，长辈提携力量加强，尊长多有爱护。";
  }

  if (transitBenefics > 0) {
    parentHealth += transitBenefics * 6;
    parentGuidance += transitBenefics * 8;
    guidanceReason += ` 流曜吉星飞临长辈宫，多得贵人长辈提点扶持。`;
  }
  if (transitMalefics > 0) {
    parentHealth -= transitMalefics * 12;
    parentGuidance -= transitMalefics * 6;
    healthReason += ` 流曜凶煞刑冲相貌宫，防范家中父母长辈身体微恙或虚耗。`;
  }

  // 动态规则积分联动
  const parentAspects: DynamicSignalAspect[] = [
    { name: "parentHealth", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["父母", "相貌", "尊长", "高堂", "父母康泰", "健康", "微恙"] },
    { name: "parentGuidance", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["父母", "尊长", "提携", "庇荫", "长辈", "提点"] },
    { name: "ancestralBlessing", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["父母", "祖荫", "祖产", "福德", "家宅", "呈祥"] }
  ];
  
  const parentScores = { parentHealth: parentHealth, parentGuidance: parentGuidance, ancestralBlessing: ancestralBlessing };
  const parentReasons = { parentHealth: healthReason, parentGuidance: guidanceReason, ancestralBlessing: blessingReason };
  
  applyDynamicRulesToSignals(rules, parentScores, parentReasons, parentAspects);
  
  parentHealth = parentScores.parentHealth;
  parentGuidance = parentScores.parentGuidance;
  ancestralBlessing = parentScores.ancestralBlessing;
  
  healthReason = parentReasons.parentHealth;
  guidanceReason = parentReasons.parentGuidance;
  blessingReason = parentReasons.ancestralBlessing;

  parentHealth = Math.max(10, Math.min(100, parentHealth));
  parentGuidance = Math.max(10, Math.min(100, parentGuidance));
  ancestralBlessing = Math.max(10, Math.min(100, ancestralBlessing));

  return [
    { name: "parentHealthSignal", label: "父母福寿", score: parentHealth, explanation: healthReason },
    { name: "parentGuidanceSignal", label: "尊长提携", score: parentGuidance, explanation: guidanceReason },
    { name: "ancestralBlessingSignal", label: "祖荫福德", score: ancestralBlessing, explanation: blessingReason }
  ];
}

/**
 * 8. 健康领域子信号计算 (疾厄宫)
 */
function calculateHealthSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let vitalityIndex = 70;
  let diseaseResistance = 70;
  let injuryRisk = 15;

  let vitalityReason = "本命疾厄垣未见严重气衰，体格坚实。";
  let resistanceReason = "本命元神及抗病防御力量正常。";
  let injuryReason = "疾厄宫无明显刑冲克制。";

  const tc = getTransitContext(chart, year);

  if (tc.transitShensha.includes("羊刃")) {
    injuryRisk += 20;
    vitalityIndex -= 10;
    injuryReason += ` 岁运值羊刃凶星，防金属破体外伤或急性疾痛之险。`;
  }
  if (tc.transitShensha.includes("劫煞") || tc.transitShensha.includes("灾煞")) {
    injuryRisk += 15;
    diseaseResistance -= 10;
    injuryReason += ` 岁运逢${tc.transitShensha.filter(s => s === "劫煞" || s === "灾煞").join("、")}，防外力突发意料外之身疾。`;
  }
  if (tc.transitShensha.includes("三刑")) {
    injuryRisk += 15;
    diseaseResistance -= 10;
    injuryReason += ` 岁运带三刑刑克，气血易行阻滞，防关节筋骨酸痛或跌损。`;
  }
  if (tc.transitShensha.includes("大耗")) {
    vitalityIndex -= 10;
    vitalityReason += ` 岁运值大耗，精力损耗较快，建议避免熬夜劳累。`;
  }

  if (tc.transitChangsheng === "死" || tc.transitChangsheng === "墓" || tc.transitChangsheng === "绝") {
    vitalityIndex -= 15;
    diseaseResistance -= 15;
    resistanceReason += ` 十二长生岁运行至[${tc.transitChangsheng}]，元神偏弱，防寒温调节失度。`;
  } else if (tc.transitChangsheng === "长生" || tc.transitChangsheng === "冠带" || tc.transitChangsheng === "临官") {
    vitalityIndex += 15;
    diseaseResistance += 10;
    vitalityReason += ` 十二长生行至[${tc.transitChangsheng}]生旺之地，精气神充沛。`;
  }

  const rulerStar = chart.palaces["健康"]?.rulerStar || chart.palaces["疾厄"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      diseaseResistance += 10;
      resistanceReason += ` 原局疾厄宫主为恩星[${rulerStar}]，抗病力强，自我修复度高。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      injuryRisk += 10;
      injuryReason += ` 原局疾厄宫主为难星[${rulerStar}]，防有旧疾缠绵。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "福"].includes(hType)) {
            vitalityIndex += 15;
            diseaseResistance += 15;
            vitalityReason += ` 流年疾厄主化天[${hType}]吉星，精气元神焕然一新。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            injuryRisk += 15;
            diseaseResistance -= 15;
            injuryReason += ` 流年疾厄主化为天[${hType}]，保养防疏，防疲劳积怨。`;
          }
        }
      }
    }
  }

  const hasHealthTrigger = rules.some(r => r.ruleId === "XMSY_VER_060");
  if (hasHealthTrigger) {
    injuryRisk += 25;
    injuryReason += " 太岁飞临疾厄宫，引动健康敏感点，需防范小疾或水火不服。";
  }

  if (transitBenefics > 0) {
    vitalityIndex += transitBenefics * 8;
    diseaseResistance += transitBenefics * 5;
    vitalityReason += ` 流曜吉星生旺疾厄垣，精气充盈。`;
  }
  if (transitMalefics > 0) {
    injuryRisk += transitMalefics * 20;
    diseaseResistance -= transitMalefics * 10;
    injuryReason += ` 流曜凶星 [火星/土星] 刑冲本命疾厄宫，防范磕碰外伤或积劳成疾。`;
    resistanceReason += ` 煞曜对冲削弱抗病防御，建议节制劳逸。`;
  }

  // 动态规则积分联动
  const healthAspects: DynamicSignalAspect[] = [
    { name: "vitality", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["疾厄", "健康", "精力", "精气", "元神", "矍铄", "焕然一新"] },
    { name: "resistance", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["疾厄", "抵抗力", "抗病", "防御", "修复", "气虚", "防疏"] },
    { name: "injuryRisk", positiveWeight: -1.0, negativeWeight: 1.0, keywords: ["疾厄", "伤灾", "外伤", "流血", "破体", "手术", "磕碰", "是非", "刑克"] }
  ];
  
  const healthScores = { vitality: vitalityIndex, resistance: diseaseResistance, injuryRisk: injuryRisk };
  const healthReasons = { vitality: vitalityReason, resistance: resistanceReason, injuryRisk: injuryReason };
  
  applyDynamicRulesToSignals(rules, healthScores, healthReasons, healthAspects);
  
  vitalityIndex = healthScores.vitality;
  diseaseResistance = healthScores.resistance;
  injuryRisk = healthScores.injuryRisk;
  
  vitalityReason = healthReasons.vitality;
  resistanceReason = healthReasons.resistance;
  injuryReason = healthReasons.injuryRisk;

  vitalityIndex = Math.max(10, Math.min(100, vitalityIndex));
  diseaseResistance = Math.max(10, Math.min(100, diseaseResistance));
  injuryRisk = Math.max(5, Math.min(100, injuryRisk));

  return [
    { name: "vitalitySignal", label: "体质元神", score: vitalityIndex, explanation: vitalityReason },
    { name: "resistanceSignal", label: "免疫御邪", score: diseaseResistance, explanation: resistanceReason },
    { name: "injuryRiskSignal", label: "外伤疾痛", score: injuryRisk, explanation: injuryReason }
  ];
}

/**
 * 9. 迁移领域子信号计算 (迁移宫)
 */
function calculateMigrationSignals(
  chart: AstroChart,
  year: number,
  transitBenefics: number,
  transitMalefics: number,
  rules: EvidenceNode[],
  reality?: RealityContext
): SubSignalResult[] {
  let mobilityIndex = 40;
  let foreignProsperity = 55;
  let travelSafety = 75;

  let mobilityReason = "本命迁移垣星度稳静，出行频率中和。";
  let prosperityReason = "本命外行发展气场稳健。";
  let safetyReason = "迁移宫无明显恶曜战克。";

  const tc = getTransitContext(chart, year);

  if (tc.transitShensha.includes("驿马")) {
    mobilityIndex += 30;
    mobilityReason += ` 岁运加临驿马动星，多有岗位变迁、搬家或远行之象。`;
  }
  if (tc.transitShensha.includes("天乙贵人")) {
    travelSafety += 10;
    foreignProsperity += 10;
    safetyReason += ` 客道值天乙贵人，出门谋事多得贵人护佑，平安顺利。`;
  }
  if (chart.bazi) {
    const yearZhi = chart.bazi.year.zhi;
    const dayZhi = chart.bazi.day.zhi;
    if (CLASH_MAP[tc.transZhi] === yearZhi || CLASH_MAP[tc.transZhi] === dayZhi) {
      mobilityIndex += 20;
      mobilityReason += ` 岁运地支[${tc.transZhi}]直冲本命支[${CLASH_MAP[tc.transZhi]}], 岁支刑冲，增加奔波迁移、环境变动。`;
    }
  }
  if (tc.transitTenDeity === "七杀" || tc.transitTenDeity === "偏印") {
    mobilityIndex += 10;
    mobilityReason += ` 流年见偏印/七杀等偏星引动，内心求变，异地求职、差旅增多。`;
  }

  const rulerStar = chart.palaces["迁移"]?.rulerStar;
  const eycn = chart.ennYongChouNan;
  if (rulerStar && eycn) {
    if (eycn.enStars.includes(rulerStar)) {
      foreignProsperity += 10;
      prosperityReason += ` 原局迁移主为恩星[${rulerStar}]，异乡求取大有资助。`;
    } else if (eycn.nanStars.includes(rulerStar)) {
      travelSafety -= 10;
      safetyReason += ` 原局迁移主为难星[${rulerStar}]，客路求谋稍阻，出行防有延误。`;
    }

    const transHua = tc.transitHuaYao;
    if (transHua) {
      for (const [hType, hStar] of Object.entries(transHua)) {
        if (hStar === rulerStar) {
          if (["禄", "贵", "印", "科", "福"].includes(hType)) {
            foreignProsperity += 15;
            travelSafety += 10;
            prosperityReason += ` 流年迁移主星化曜天[${hType}]，异地求财名誉俱全。`;
          } else if (["刑", "囚", "衰", "败"].includes(hType)) {
            travelSafety -= 15;
            mobilityIndex += 10;
            safetyReason += ` 流年迁移主星化曜逢天[${hType}]之曜，防关口延滞或行役受阻。`;
          }
        }
      }
    }
  }

  const hasMigrationTrigger = rules.some(r => r.ruleId === "XMSY_VER_059");
  if (hasMigrationTrigger) {
    mobilityIndex += 35;
    mobilityReason += " 太岁飞临迁移宫，引动奔波外出、搬迁或远行高飞之机。";
  }

  if (transitBenefics > 0) {
    mobilityIndex += transitBenefics * 5;
    foreignProsperity += transitBenefics * 10;
    prosperityReason += ` 流曜吉星照临迁移，主异地求谋、出差多有顺遂之喜。`;
  }
  if (transitMalefics > 0) {
    travelSafety -= transitMalefics * 15;
    mobilityIndex += transitMalefics * 8;
    safetyReason += ` 流曜凶星冲照迁移宫，远行防范车马惊扰或行役虚耗。`;
  }

  // 动态规则积分联动
  const migrationAspects: DynamicSignalAspect[] = [
    { name: "mobility", positiveWeight: 1.0, negativeWeight: 1.0, keywords: ["迁移", "出行", "驿马", "奔波", "变动", "远行", "差旅"] },
    { name: "foreignProsperity", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["迁移", "异地", "异乡", "求财", "谋事", "求谋", "得益"] },
    { name: "travelSafety", positiveWeight: 1.0, negativeWeight: -1.0, keywords: ["迁移", "安全", "延误", "车马", "惊扰", "行役", "虚耗", "阻碍", "延滞"] }
  ];
  
  const migrationScores = { mobility: mobilityIndex, foreignProsperity: foreignProsperity, travelSafety: travelSafety };
  const migrationReasons = { mobility: mobilityReason, foreignProsperity: prosperityReason, travelSafety: safetyReason };
  
  applyDynamicRulesToSignals(rules, migrationScores, migrationReasons, migrationAspects);
  
  mobilityIndex = migrationScores.mobility;
  foreignProsperity = migrationScores.foreignProsperity;
  travelSafety = migrationScores.travelSafety;
  
  mobilityReason = migrationReasons.mobility;
  prosperityReason = migrationReasons.foreignProsperity;
  safetyReason = migrationReasons.travelSafety;

  mobilityIndex = Math.max(10, Math.min(100, mobilityIndex));
  foreignProsperity = Math.max(10, Math.min(100, foreignProsperity));
  travelSafety = Math.max(5, Math.min(100, travelSafety));

  return [
    { name: "mobilitySignal", label: "出行变动", score: mobilityIndex, explanation: mobilityReason },
    { name: "foreignProsperitySignal", label: "异地得益", score: foreignProsperity, explanation: prosperityReason },
    { name: "travelSafetySignal", label: "旅行安全", score: travelSafety, explanation: safetyReason }
  ];
}
