/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 流年三层合成引擎 (Year Composite Engine)
 *
 * 将「命盘格局 → 大运格局 → 流年格局」三层合成，输出：
 *   - mingjuLayer      命盘格局（格神十神 + 真实核心五行）
 *   - dayunGejuLayer   大运格局（成格/引动/变格/破格/无涉）
 *   - liunianGejuLayer 流年格局（干支关系链 + 十神引动 + 神煞 + 应期）
 *   - shishenConduction 十神传导链（大运十神 → 流年十神 → 应事域）
 *   - wuxingMatrix     五行生克强度矩阵（供五行环可视化）
 *   - yingshiMap       应事映射（领域 → 一句应事说明）
 *   - verdict          综合评断 300-500 字
 *
 * 纯函数 + (chartKey, year) LRU 缓存（容量 128），
 * LiunianPredictionSection 与历史回溯共用，避免重复计算。
 *
 * 参考：《子平真诠》用神格局、《滴天髓》通神论
 */

import type { BaziChart } from "./bazi_engine.ts";
import {
  getTenGod,
  get60Ganzhi,
  getTwelveChangsheng,
  ZHI_CANG_GAN,
} from "./bazi_engine.ts";
import type { BaziScoring, DayunScore } from "./bazi_scoring.ts";
import type { DetectedBaziPattern } from "./bazi_patterns.ts";

import { getBestPattern } from "./bazi_patterns.ts";
import {
  getElement,
  generates,
  overcomes,
  FIVE_ELEMENTS_LIST,
} from "./bazi_wuxing_utils.ts";
import {
  analyzeGejuDayunImpact,
  analyzeDayunLiunianInteraction,
  gejuCoreElementFromPattern,
  type GejuDayunImpact,
  type DayunLiunianInteraction,
  TENGOD_DOMAIN,
  SHENSHA_DOMAIN,
  DOMAIN_WEIGHT,
} from "./geju_dayun_interaction.ts";

// ═══════════════════════════════════════════
// 输出接口
// ═══════════════════════════════════════════

/** 命盘格局层 */
export interface MingjuLayer {
  patternName: string;
  category: string;
  confidence: number;
  /** 格神十神（正官格 → 正官） */
  coreTenGod: string;
  /** 格局真实核心五行（正官格 → 官杀五行） */
  coreElement: string | null;
  favorableElements: string[];
  summary: string;
}

/** 大运格局层 */
export interface DayunGejuLayer {
  dayunGanZhi: string;
  startAge: number;
  endAge: number;
  /** 成格 | 引动 | 变格 | 破格 | 无涉 */
  gejuAction: string;
  gejuActionDesc: string;
  tenGod: string;
  tenGodElement: string;
  xiJiShift: string;
  score: number;
  level: "吉" | "凶" | "平";
}

/** 流年格局层 */
export interface LiunianGejuLayer {
  liunianGanZhi: string;
  tenGod: string;
  tenGodElement: string;
  ganRel: string;
  zhiRel: string;
  relChain: string[];
  gejuImpact: string;
  shenshaActive: string[];
  eventTypes: string[];
  changsheng: string;
  score: number;
  level: "吉" | "凶" | "平";
}

/** 十神传导层 */
export interface ShishenConduction {
  dayunTenGod: string;
  liunianTenGod: string;
  /** 原局该十神分值（力量基数） */
  dayunTenGodScore: number;
  liunianTenGodScore: number;
  /** 大运主导 | 流年主导 | 同气并旺 */
  dominant: string;
  /** 传导链文字（体 → 用 → 应事） */
  chain: string[];
  /** 应事域（事业/财运/婚恋/健康/迁移/社交） */
  domain: string[];
}

/** 五行力量条目 */
export interface WuxingMatrixEntry {
  element: string;
  /** 归一化力量 0-100 */
  strength: number;
  /** 全局占比 0-1 */
  ratio: number;
}

/** 五行生克强度矩阵 */
export interface WuxingMatrix {
  /** 五行 → 力量 0-100 */
  elements: Record<string, number>;
  entries: WuxingMatrixEntry[];
  /** 相生对（[生者, 被生者]） */
  sheng: [string, string][];
  /** 相克对（[克者, 被克者]） */
  ke: [string, string][];
  strongest: string;
  weakest: string;
}

/** 应事映射 */
export interface YingshiMapItem {
  domain: string;
  description: string;
  strength: number;
}

/** 单年三层合成结果 */
export interface YearComposite {
  year: number;
  age: number;
  liunianGanZhi: string;
  dayunGanZhi: string;
  mingjuLayer: MingjuLayer;
  dayunGejuLayer: DayunGejuLayer;
  liunianGejuLayer: LiunianGejuLayer;
  shishenConduction: ShishenConduction;
  wuxingMatrix: WuxingMatrix;
  yingshiMap: YingshiMapItem[];
  /** 综合评断 300-500 字 */
  verdict: string;
}

// ═══════════════════════════════════════════
// 五行力量计算（纯函数）
// ═══════════════════════════════════════════

/** 四柱天干 + 地支藏干统计五行力量（月支加权），归一化 0-100 */
export function computeWuxingStrength(
  chart: BaziChart,
  scoring: BaziScoring,
): Record<string, number> {
  const strength: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  // 天干各计 10
  for (const g of [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan]) {
    const el = getElement(g);
    if (el && strength[el] !== undefined) strength[el] += 10;
  }
  // 地支藏干：本气 5 / 中气 3 / 余气 2，月支 ×1.5（得令加权）
  const monthZhi = chart.month.zhi;
  for (const z of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
    const cangs = ZHI_CANG_GAN[z] || [];
    const mult = z === monthZhi ? 1.5 : 1;
    cangs.forEach((cg, i) => {
      const el = getElement(cg);
      if (!el || strength[el] === undefined) return;
      const w = i === 0 ? 5 : i === 1 ? 3 : 2;
      strength[el] += w * mult;
    });
  }
  // 十神分值归一化后并入（比劫→日主、食伤→我生、财→我克、官杀→克我、印→生我）
  const ts = scoring.tenGodScores || {};
  const maxGod = Math.max(1, ...Object.values(ts));
  for (const [god, s] of Object.entries(ts)) {
    const el = godToElement(god, chart.day.gan);
    if (el && strength[el] !== undefined) strength[el] += (s / maxGod) * 12;
  }
  // 归一化 0-100
  const max = Math.max(1, ...Object.values(strength));
  const out: Record<string, number> = {};
  for (const el of FIVE_ELEMENTS_LIST) {
    out[el] = Math.round((strength[el] / max) * 100);
  }
  return out;
}

/** 十神 → 五行（相对日主） */
function godToElement(god: string, dayGan: string): string {
  const dayEl = getElement(dayGan);
  if (!dayEl) return "";
  switch (god) {
    case "比肩": case "劫财": return dayEl;
    case "食神": case "伤官": return SHENG(dayEl);
    case "偏财": case "正财": return KE(dayEl);
    case "七杀": case "正官": return KE_ME(dayEl);
    case "偏印": case "正印": return SHENG_ME(dayEl);
    default: return "";
  }
}

/** 相生（我生者） */
function SHENG(el: string): string {
  return { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" }[el] || "";
}

/** 相克（我克者） */
function KE(el: string): string {
  return { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" }[el] || "";
}

/** 克我者 */
function KE_ME(el: string): string {
  return { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" }[el] || "";
}

/** 生我者 */
function SHENG_ME(el: string): string {
  return { 木: "水", 火: "木", 土: "火", 金: "土", 水: "金" }[el] || "";
}

/** 构建五行生克强度矩阵 */
function buildWuxingMatrix(
  chart: BaziChart,
  scoring: BaziScoring,
  liunianEl: string,
  dayunEl: string,
): WuxingMatrix {
  const strength = computeWuxingStrength(chart, scoring);
  // 大运/流年当年应期加权：应期五行 +6（当年气象叠加）
  if (liunianEl && strength[liunianEl] !== undefined) strength[liunianEl] += 6;
  if (dayunEl && strength[dayunEl] !== undefined) strength[dayunEl] += 4;
  const max = Math.max(1, ...Object.values(strength));
  const entries: WuxingMatrixEntry[] = FIVE_ELEMENTS_LIST.map((el) => ({
    element: el,
    strength: strength[el],
    ratio: Math.round((strength[el] / max) * 1000) / 1000,
  })).sort((a, b) => b.strength - a.strength);
  const sheng: [string, string][] = [];
  const ke: [string, string][] = [];
  for (const a of FIVE_ELEMENTS_LIST) {
    const s = SHENG(a);
    const k = KE(a);
    if (s) sheng.push([a, s]);
    if (k) ke.push([a, k]);
  }
  const strongest = entries[0].element;
  const weakest = entries[entries.length - 1].element;
  return { elements: strength, entries, sheng, ke, strongest, weakest };
}

// ═══════════════════════════════════════════
// 应事映射（领域 → 一句应事说明）
// ═══════════════════════════════════════════

const DOMAIN_DESC: Record<string, string> = {
  事业: "事业进展与职场声望是本年度主线，宜主动承接职责、把握晋升窗口",
  财运: "财源进出明显，正偏财皆有触发，宜量入为出、把握投资与签约时机",
  婚恋: "感情缘分活跃，婚恋宫被引动，宜经营关系、留意姻缘与家庭事务",
  健康: "身体为要，健康宫有动静，宜规律作息、防劳损与旧疾反复",
  迁移: "出行变动增多，驿马发动，宜借差旅迁居之机开拓新局",
  社交: "人际往来频繁，同辈合作与竞争并现，宜分清亲疏、慎选圈子",
};

/** 构建应事映射（按领域强度排序，取前 3-4 条） */
function buildYingshiMap(
  chart: BaziChart,
  scoring: BaziScoring,
  inter: DayunLiunianInteraction,
): YingshiMapItem[] {
  const strength: Record<string, number> = {};
  const ts = scoring.tenGodScores || {};
  // 十神领域
  for (const god of [inter.liunianGanZhi[0], inter.liunianGanZhi[1]]) {
    const tg = getTenGod(chart.day.gan, god);
    const dom = TENGOD_DOMAIN[tg];
    // B3979：十神分缺项 ⇒ 该项**不加权**（旧写法兜 5 分 ⇒ 影响 domains 强度与应期排序）
    if (dom && typeof ts[tg] === 'number') strength[dom] = (strength[dom] || 0) + ts[tg] / 5 + 1;
  }
  // 神煞领域
  for (const ss of inter.shenshaActive) {
    const dom = SHENSHA_DOMAIN[ss];
    if (dom) strength[dom] = (strength[dom] || 0) + 3;
  }
  // 干支关系引动
  if (inter.zhiRel === "冲" || inter.zhiRel === "刑" || inter.zhiRel === "破") {
    strength["健康"] = (strength["健康"] || 0) + 1.5;
  }
  if (inter.zhiRel === "合") strength["婚恋"] = (strength["婚恋"] || 0) + 1.5;
  if (inter.ganRel === "合") strength["合作"] = (strength["合作"] || 0) + 1.5;
  // eventTypes 加权
  for (const ev of inter.eventTypes) {
    if (strength[ev] !== undefined) strength[ev] += 1;
  }
  const items: YingshiMapItem[] = Object.entries(strength)
    .map(([dom, s]) => ({
      domain: dom,
      description: DOMAIN_DESC[dom] || `${dom}领域有应期迹象`,
      strength: Math.round(s * 10) / 10,
    }))
    // B3979：权重缺项 ⇒ 0（排最后），不再兜 1（“标准权重”会让未知领域排到前面）
    .sort((a, b) => (DOMAIN_WEIGHT[b.domain] ?? 0) * b.strength - (DOMAIN_WEIGHT[a.domain] ?? 0) * a.strength)
    .slice(0, 4);
  return items;
}

// ═══════════════════════════════════════════
// 十神传导链
// ═══════════════════════════════════════════

function buildShishenConduction(
  chart: BaziChart,
  scoring: BaziScoring,
  dayunGanZhi: string,
  liunianGanZhi: string,
  dayunImpact: GejuDayunImpact,
  inter: DayunLiunianInteraction,
  mingju: MingjuLayer,
): ShishenConduction {
  const dayGan = chart.day.gan;
  // B124 修复：大运十神/五行合并运支藏干主气（《三命通会》「大运重地支」），
  // 避免只看运干忽略运支藏干（case A 戊寅运寅藏甲七杀被忽略判吉，真值动荡）。
  const dayunZhi = dayunGanZhi[1] ?? "";
  const dayunHidden = ZHI_CANG_GAN[dayunZhi] ?? [];
  const dayunHiddenGod = dayunHidden[0] ? getTenGod(dayGan, dayunHidden[0]) : undefined;
  const dayunTenGod = getTenGod(dayGan, dayunGanZhi[0]);
  const liunianTenGod = getTenGod(dayGan, liunianGanZhi[0]);
  const ts = scoring.tenGodScores || {};
  // 运级十神取「运干 + 运支本气」中分值较强者（大运重地支）
  const dScoreGan = ts[dayunTenGod] || 0;
  const dScoreZhi = dayunHiddenGod ? (ts[dayunHiddenGod] || 0) : 0;
  const dScore = Math.max(dScoreGan, dScoreZhi);
  const lScore = ts[liunianTenGod] || 0;
  // 主导判定：原局分值 + 当年喜忌修正
  const xi = scoring.xiElements || [];
  const ji = scoring.jiElements || [];
  const dayunEl = getElement(dayunGanZhi[0]);
  const liunianEl = getElement(liunianGanZhi[0]);
  // 运支本气五行（大运重地支）
  const dayunZhiEl = dayunHidden[0] ? getElement(dayunHidden[0]) : dayunEl;
  let dAdj = dScore;
  let lAdj = lScore;
  if (xi.includes(dayunEl) || xi.includes(dayunZhiEl)) dAdj += 8;
  if (ji.includes(dayunEl) || ji.includes(dayunZhiEl)) dAdj -= 8;
  if (xi.includes(liunianEl)) lAdj += 8;
  if (ji.includes(liunianEl)) lAdj -= 8;
  const dominant = Math.abs(dAdj - lAdj) <= 5
    ? "同气并旺"
    : dAdj > lAdj ? "大运主导" : "流年主导";

  const chain = [
    `命盘${mingju.patternName}（${mingju.coreTenGod}为格神，${mingju.coreElement || "无单一核心"}为体）`,
    `大运${dayunGanZhi}透${dayunTenGod}（${dayunImpact.gejuAction}），定十年基调`,
    `流年${liunianGanZhi}透${liunianTenGod}，引动应期，应事于${inter.eventTypes.join("、") || "平顺领域"}`,
  ];

  // 应事域：流年十神领域为主，叠加神煞领域
  const domainSet = new Set<string>();
  const dom1 = TENGOD_DOMAIN[liunianTenGod];
  if (dom1) domainSet.add(dom1);
  for (const ss of inter.shenshaActive) {
    const dom = SHENSHA_DOMAIN[ss];
    if (dom) domainSet.add(dom);
  }
  for (const ev of inter.eventTypes) {
    if (DOMAIN_DESC[ev]) domainSet.add(ev);
  }

  return {
    dayunTenGod,
    liunianTenGod,
    dayunTenGodScore: dScore,
    liunianTenGodScore: lScore,
    dominant,
    chain,
    domain: [...domainSet].slice(0, 3),
  };
}

// ═══════════════════════════════════════════
// 综合评断（300-500 字）
// ═══════════════════════════════════════════

function buildVerdict(
  year: number,
  mingju: MingjuLayer,
  dayun: DayunGejuLayer,
  liunian: LiunianGejuLayer,
  conduction: ShishenConduction,
  yingshi: YingshiMapItem[],
  inter: DayunLiunianInteraction,
): string {
  const parts: string[] = [];
  // 1. 命盘为体
  parts.push(`命盘${mingju.patternName}为体，格神${mingju.coreTenGod}，核心五行${mingju.coreElement || "未成单一核心"}，${mingju.summary}`);
  // 2. 大运为用
  parts.push(`${dayun.dayunGanZhi}大运（${dayun.startAge}-${dayun.endAge}岁）天干透${dayun.tenGod}，格局${dayun.gejuAction}：${dayun.gejuActionDesc}；${dayun.xiJiShift}。`);
  // 3. 流年为应
  parts.push(`${liunian.liunianGanZhi}流年透${liunian.tenGod}（${liunian.tenGodElement}），天干与大运${liunian.ganRel}、地支${liunian.zhiRel}；${liunian.gejuImpact}。`);
  // 4. 强弱对比
  parts.push(`十神力量对比：大运${conduction.dayunTenGod}（原局${conduction.dayunTenGodScore}分）对流年${conduction.liunianTenGod}（原局${conduction.liunianTenGodScore}分），${conduction.dominant}，${conduction.dominant === "同气并旺" ? "气运同向叠加，应期集中" : conduction.dominant === "大运主导" ? "大运定调为要，流年顺势而为" : "流年引动为先，大运为其框架"}。`);
  // 5. 神煞
  if (liunian.shenshaActive.length > 0) {
    parts.push(`流年神煞${liunian.shenshaActive.join("、")}，主${liunian.shenshaActive.map((s) => SHENSHA_DOMAIN[s] ?? "应期（未归类神煞）").join("、")}。`);
  } else {
    parts.push("流年神煞不显，应期平缓。");
  }
  // 6. 应事域
  if (yingshi.length > 0) {
    parts.push(`应事集中于${yingshi.map((y) => y.domain).join("、")}：${yingshi.map((y) => y.description).join("；")}。`);
  }
  // 7. 结论
  parts.push(`综合评分${liunian.score}分（${liunian.level}），${liunian.score >= 70 ? "宜顺势进取、把握{应事域}机遇" : liunian.score >= 55 ? "宜稳中求进、量力而行" : liunian.score >= 40 ? "宜谨言慎行、以守为主" : "宜韬光养晦、防患于未然"}。`);
  return parts.join("");
}

// ═══════════════════════════════════════════
// 主函数 + LRU 缓存
// ═══════════════════════════════════════════

/** 找年龄所在大运 */
function findDayunForAge(dayuns: DayunScore[], age: number): DayunScore | undefined {
  return dayuns.find((dy) => age >= dy.startAge && age <= dy.endAge);
}

/** 命盘唯一键（四柱干支 + 评分指纹） */
function chartKey(chart: BaziChart, scoring: BaziScoring): string {
  return [
    chart.year.ganzhi, chart.month.ganzhi, chart.day.ganzhi, chart.hour.ganzhi,
    scoring.geJuName, scoring.wangshuaiScore, scoring.pillarSum,
    (scoring.xiElements || []).join(""), (scoring.jiElements || []).join(""),
  ].join("|");
}

/** (chartKey, year) LRU 缓存：容量 128 */
const compositeCache = new Map<string, YearComposite>();
const COMPOSITE_CACHE_CAPACITY = 128;

/**
 * 三层合成（纯函数，单年）
 *
 * @param chart  八字命盘
 * @param scoring 五维评分
 * @param year   目标年份（公历）
 * @param pattern 可选：getBestPattern 精确结果；缺省时内部检测
 * @returns 合成结果；目标年份不在大运范围内返回 null
 */
export function buildYearComposite(
  chart: BaziChart,
  scoring: BaziScoring,
  year: number,
  pattern?: DetectedBaziPattern | null,
): YearComposite | null {
  const dayuns = scoring.dayunScores || [];
  if (dayuns.length === 0) return null;
  const birthYear = chart.majorLucks[0]?.startYear - chart.majorLucks[0]?.age;
  if (birthYear == null || isNaN(birthYear)) return null;
  const age = year - birthYear;
  if (age < 1 || age > 120) return null;
  const dy = findDayunForAge(dayuns, age);
  if (!dy) return null;

  const liunianGz = get60Ganzhi((((year - 4) % 60) + 60) % 60);

  // ── 命盘格局层 ──
  const p = pattern ?? getBestPattern(chart, scoring);
  const coreElement = gejuCoreElementFromPattern(p, chart);
  const coreTenGod = p?.patternName?.endsWith("格")
    ? p.patternName.slice(0, -1)
    : p?.patternName || "";
  const mingjuLayer: MingjuLayer = {
    patternName: p?.patternName || scoring.geJuName || "未明格局",
    category: p?.category || "",
    confidence: p?.confidence ?? 0,
    coreTenGod,
    coreElement,
    favorableElements: p?.favorableElements || [],
    summary: p?.implications || "格局未明，以喜忌五行参断",
  };

  // ── 大运格局层 ──
  const impacts = analyzeGejuDayunImpact(chart, scoring);
  const dayunImpact = impacts.find((im) => im.dayunGanZhi === dy.ganZhi);
  const dayunTenGod = getTenGod(chart.day.gan, dy.ganZhi[0]);
  const dayunGejuLayer: DayunGejuLayer = dayunImpact
    ? {
        dayunGanZhi: dy.ganZhi,
        startAge: dy.startAge,
        endAge: dy.endAge,
        gejuAction: dayunImpact.gejuAction,
        gejuActionDesc: dayunImpact.gejuActionDesc,
        tenGod: dayunTenGod,
        tenGodElement: getElement(dy.ganZhi[0]),
        xiJiShift: dayunImpact.xiJiShift,
        score: dayunImpact.score,
        level: dayunImpact.level,
      }
    : {
        dayunGanZhi: dy.ganZhi,
        startAge: dy.startAge,
        endAge: dy.endAge,
        gejuAction: "无涉",
        gejuActionDesc: "大运与格局无直接生克交集",
        tenGod: dayunTenGod,
        tenGodElement: getElement(dy.ganZhi[0]),
        xiJiShift: "喜忌不显，运势中平",
        score: dy.score,
        level: dy.score >= 70 ? "吉" : dy.score <= 40 ? "凶" : "平",
      };

  // ── 流年格局层 ──
  const inter = analyzeDayunLiunianInteraction(chart, scoring, year);
  const liunianTenGod = getTenGod(chart.day.gan, liunianGz[0]);
  const changsheng = getTwelveChangsheng(chart.day.gan, liunianGz[1]);
  const liunianGejuLayer: LiunianGejuLayer = {
    liunianGanZhi: liunianGz,
    tenGod: liunianTenGod,
    tenGodElement: getElement(liunianGz[0]),
    ganRel: inter?.ganRel || "比",
    zhiRel: inter?.zhiRel || "比",
    relChain: inter?.relChain || [],
    gejuImpact: inter?.gejuImpact || "流年喜忌不显，平引格局",
    shenshaActive: inter?.shenshaActive || [],
    eventTypes: inter?.eventTypes || [],
    changsheng,
    score: inter?.score ?? 50,
    level: inter?.level ?? "平",
  };

  // ── 十神传导层 ──
  const conduction = buildShishenConduction(
    chart, scoring, dy.ganZhi, liunianGz, dayunImpact ?? dayunGejuLayer as unknown as GejuDayunImpact, inter ?? {
      relChain: [], shenshaActive: [], eventTypes: [],
      ganRel: "比", zhiRel: "比", score: 50, level: "平",
    } as unknown as DayunLiunianInteraction,
    mingjuLayer,
  );

  // ── 五行矩阵 ──
  const wuxingMatrix = buildWuxingMatrix(
    chart, scoring,
    getElement(liunianGz[0]), getElement(dy.ganZhi[0]),
  );

  // ── 应事映射 ──
  const yingshiMap = inter ? buildYingshiMap(chart, scoring, inter) : [];

  // ── 综合评断 ──
  const verdict = buildVerdict(year, mingjuLayer, dayunGejuLayer, liunianGejuLayer, conduction, yingshiMap, inter ?? {
    relChain: [], shenshaActive: [], eventTypes: [], ganRel: "比", zhiRel: "比", score: 50, level: "平",
  } as unknown as DayunLiunianInteraction);

  return {
    year,
    age,
    liunianGanZhi: liunianGz,
    dayunGanZhi: dy.ganZhi,
    mingjuLayer,
    dayunGejuLayer,
    liunianGejuLayer,
    shishenConduction: conduction,
    wuxingMatrix,
    yingshiMap,
    verdict,
  };
}

/**
 * 三层合成（带 LRU 缓存）
 * 同一命盘同一年份只计算一次；容量 128，超出淘汰最久未用。
 */
export function buildYearCompositeCached(
  chart: BaziChart,
  scoring: BaziScoring,
  year: number,
): YearComposite | null {
  const key = `${chartKey(chart, scoring)}|${year}`;
  const hit = compositeCache.get(key);
  if (hit) {
    // LRU：删除后重插，保持最近使用在末尾
    compositeCache.delete(key);
    compositeCache.set(key, hit);
    return hit;
  }
  const result = buildYearComposite(chart, scoring, year);
  if (result) {
    compositeCache.set(key, result);
    if (compositeCache.size > COMPOSITE_CACHE_CAPACITY) {
      // 淘汰最久未用（Map 首位）
      const oldest = compositeCache.keys().next().value;
      if (oldest !== undefined) compositeCache.delete(oldest);
    }
  }
  return result;
}

/** 清空缓存（测试用） */
export function clearCompositeCache(): void {
  compositeCache.clear();
}
