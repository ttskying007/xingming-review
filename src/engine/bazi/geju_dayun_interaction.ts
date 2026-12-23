/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字格局-大运、大运-流年相互作用引擎
 *
 * 1. analyzeGejuDayunImpact(chart, scoring)：
 *    格局 → 大运影响矩阵。每步大运输出：格局受化（引动/破坏/成格/变格）、
 *    十神引动、喜忌变化（用神随运进退）、吉凶等级。
 * 2. analyzeDayunLiunianInteraction(chart, scoring, year)：
 *    大运 × 流年相互作用链：流年干支与大运干支（合/冲/刑/害/破/生/克）、
 *    流年十神对格局的影响、流年神煞在大运框架内的激活、事件类型推断。
 *
 * 依赖：bazi_engine（排盘/十神/神煞）、bazi_scoring（喜忌/大运评分）、bazi_wuxing_utils（五行）
 */

import {
  type BaziChart,
  getTenGod,
  get60Ganzhi,
} from "./bazi_engine.ts";
import { calcShensha, pickShenshaNames, analyzeShenshaStrength } from "./shensha_calc.ts";
import { splitDayunHalves } from "./bazi_dayun_split.ts";
import type { BaziScoring, DayunScore } from "./bazi_scoring.ts";
import { ZHI_CANG_GAN } from './bazi_engine.ts';
import { getElement, generates, overcomes, shishenToElement } from "./bazi_wuxing_utils.ts";
import { getBestPattern, type DetectedBaziPattern } from "./bazi_patterns.ts";

// ═══════════════════════════════════════════
// 干支关系常量
// ═══════════════════════════════════════════

/** 天干五合 */
const GAN_HE: Record<string, string> = {
  甲: "己", 乙: "庚", 丙: "辛", 丁: "壬", 戊: "癸",
  己: "甲", 庚: "乙", 辛: "丙", 壬: "丁", 癸: "戊",
};

/** 地支六合 */
const ZHI_HE: Record<string, string> = {
  子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯",
  辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午",
};

/** 地支六冲 */
const ZHI_CHONG: Record<string, string> = {
  子: "午", 午: "子", 丑: "未", 未: "丑", 寅: "申", 申: "寅",
  卯: "酉", 酉: "卯", 辰: "戌", 戌: "辰", 巳: "亥", 亥: "巳",
};

/** 地支六害 */
const ZHI_HAI: Record<string, string> = {
  子: "未", 未: "子", 丑: "午", 午: "丑", 寅: "巳", 巳: "寅",
  卯: "辰", 辰: "卯", 申: "亥", 亥: "申", 酉: "戌", 戌: "酉",
};

/** 地支六破 */
const ZHI_PO: Record<string, string> = {
  子: "酉", 酉: "子", 丑: "辰", 辰: "丑", 寅: "亥", 亥: "寅",
  卯: "午", 午: "卯", 巳: "申", 申: "巳", 未: "戌", 戌: "未",
};

/** 三刑组（任取两组判断） */
const XING_GROUPS: string[][] = [
  ["寅", "巳", "申"],
  ["丑", "戌", "未"],
];

/** 十神 → 事件领域映射 */
export const TENGOD_DOMAIN: Record<string, string> = {
  正官: "事业", 七杀: "事业", 正印: "事业", 偏印: "事业",
  正财: "财运", 偏财: "财运",
  比肩: "社交", 劫财: "社交",
  食神: "健康", 伤官: "健康",
};

/** 事件领域权重（用于多神并现时排序） */
export const DOMAIN_WEIGHT: Record<string, number> = {
  事业: 3, 财运: 3, 婚恋: 2, 健康: 2, 迁移: 2, 社交: 1,
};

/** 神煞 → 事件领域映射 */
export const SHENSHA_DOMAIN: Record<string, string> = {
  桃花: "婚恋", 红鸾: "婚恋", 天喜: "婚恋",
  驿马: "迁移", 华盖: "事业", 将星: "事业", 文昌: "事业",
  羊刃: "健康", 灾煞: "健康", 大耗: "财运",
  劫煞: "财运", 三刑: "健康", 白虎: "健康", 天刑: "事业",
  // ── 301 神煞库扩展（流年/大运维度常见命中） ──
  红鸾星动: "婚恋", 天喜临门: "婚恋", 桃花淫乱: "婚恋",
  红艳煞: "婚恋", 墙外桃花煞: "婚恋", 咸池桃花: "婚恋",
  孤鸾煞: "婚恋", 寡宿入命: "婚恋", 孤辰入命: "婚恋",
  天马: "迁移", 文曲: "事业", 国印: "事业", 金舆: "财运",
  太岁: "变动", 丧门: "健康", 吊客: "健康", 病符: "健康",
  官符: "社交", 朱雀: "社交", 小耗: "财运",
};

// ═══════════════════════════════════════════
// 接口定义
// ═══════════════════════════════════════════

/** 格局-大运影响矩阵：单步大运 */
export interface GejuDayunImpact {
  dayunGanZhi: string;
  startAge: number;
  endAge: number;
  /** 格局受化类型 */
  gejuAction: "成格" | "引动" | "变格" | "破格" | "无涉";
  gejuActionDesc: string;
  /** 十神引动（大运干支对日主的十神） */
  tenGodTriggers: { gan: string; zhi: string; meaning: string }[];
  /** 喜忌变化（用神随运进退） */
  xiJiShift: string;
  /** 大运评分 */
  score: number;
  /** 吉凶等级 */
  level: "吉" | "凶" | "平";
}

/** 大运×流年相互作用链：单年 */
export interface DayunLiunianInteraction {
  year: number;
  age: number;
  liunianGanZhi: string;
  dayunGanZhi: string;
  /** 所在大运半运（上运=前5年天干执政，下运=后5年地支执政） */
  dayunHalf: "shang" | "xia";
  /** 该半运主管十神（大运主导） */
  dominantTenGod: string;
  /** 天干关系（合/生/克/比） */
  ganRel: string;
  /** 地支关系（冲/合/刑/害/破/生/克/比） */
  zhiRel: string;
  /** 相互作用链（分步文字） */
  relChain: string[];
  /** 流年十神对格局的影响 */
  gejuImpact: string;
  /** 流年神煞激活 */
  shenshaActive: string[];
  /** 事件类型推断 */
  eventTypes: string[];
  eventDesc: string;
  /** 流年评分 */
  score: number;
  level: "吉" | "凶" | "平";
}

// ═══════════════════════════════════════════
// 内部工具
// ═══════════════════════════════════════════

/** 天干关系描述 */
function ganRelation(a: string, b: string): { rel: string; desc: string } {
  if (a === b) return { rel: "比", desc: `天干${a}与${b}比和，气同相扶` };
  if (GAN_HE[a] === b) return { rel: "合", desc: `天干${a}${b}相合（${a}${b}合），相合则绊、牵动格局` };
  const ea = getElement(a), eb = getElement(b);
  if (generates(ea, eb)) return { rel: "生", desc: `${a}（${ea}）生${b}（${eb}），生入${b}所主之事` };
  if (generates(eb, ea)) return { rel: "生", desc: `${b}（${eb}）生${a}（${ea}），生入${a}所主之事` };
  if (overcomes(ea, eb)) return { rel: "克", desc: `${a}（${ea}）克${b}（${eb}），克制${b}所主之事` };
  if (overcomes(eb, ea)) return { rel: "克", desc: `${b}（${eb}）克${a}（${ea}），克制${a}所主之事` };
  return { rel: "比", desc: `天干${a}与${b}五行无直接生克` };
}

/** 地支关系描述 */
function zhiRelation(a: string, b: string): { rel: string; desc: string } {
  if (a === b) return { rel: "比", desc: `地支${a}伏吟，同气叠加，动象加倍` };
  if (ZHI_CHONG[a] === b) return { rel: "冲", desc: `地支${a}${b}相冲，冲则动，主变动、迁移、聚散` };
  if (ZHI_HE[a] === b) return { rel: "合", desc: `地支${a}${b}六合，合则绊，主合作、婚合、牵绊` };
  for (const grp of XING_GROUPS) {
    if (grp.includes(a) && grp.includes(b) && a !== b) return { rel: "刑", desc: `地支${a}${b}相刑，刑则伤，主是非、病痛、刑罚` };
  }
  if (a === b && ["辰", "午", "酉", "亥"].includes(a)) return { rel: "刑", desc: `地支${a}自刑，主自寻烦恼、内耗` };
  if (ZHI_HAI[a] === b) return { rel: "害", desc: `地支${a}${b}相害，害则损，主暗害、隔阂、损耗` };
  if (ZHI_PO[a] === b) return { rel: "破", desc: `地支${a}${b}相破，破则碎，主破财、破坏、半途而废` };
  const ea = getElement(a), eb = getElement(b);
  if (generates(ea, eb)) return { rel: "生", desc: `${a}（${ea}）生${b}（${eb}）` };
  if (generates(eb, ea)) return { rel: "生", desc: `${b}（${eb}）生${a}（${ea}）` };
  if (overcomes(ea, eb)) return { rel: "克", desc: `${a}（${ea}）克${b}（${eb}）` };
  if (overcomes(eb, ea)) return { rel: "克", desc: `${b}（${eb}）克${a}（${ea}）` };
  return { rel: "比", desc: `地支${a}与${b}五行无直接生克` };
}

/** 找年龄所在大运 */
function findDayunForAge(dayuns: DayunScore[], age: number): DayunScore | undefined {
  return dayuns.find((dy) => age >= dy.startAge && age <= dy.endAge);
}

/** 从 scoring.dayunDetails 取某大运的详批 */
function findDetail(scoring: BaziScoring, dayunGanZhi: string) {
  return scoring.dayunDetails?.find((d) => d.dayunGanZhi === dayunGanZhi);
}

/** 十神吉凶倾向 */
export const TENGOD_JI = ["正官", "正印", "正财", "食神", "偏财"];
export const TENGOD_XIONG = ["七杀", "伤官", "劫财", "偏印"];

/** 十神 → 身系（相对日主的生克方向） */
const BODY_REL: Record<string, string> = {
  正官: "克身", 七杀: "克身",
  正印: "生身", 偏印: "生身",
  比肩: "比助", 劫财: "比助",
  食神: "泄身", 伤官: "泄身",
  正财: "耗身", 偏财: "耗身",
};

/**
 * 大运 × 流年合成评分：大运权重 0.7、流年权重 0.3。
 * 语义：流年只增强/减弱大运能量，绝不超越大运基调。
 *
 * @remarks developer_note（红线4诚实标注）：0.7/0.3 权重与下游干支关系微调
 * （冲/刑 -8、合 +4/+3、上运十神吉凶 ±3）均为工程量化经验阈值，无古籍逐字
 * 依据；合成语义「流年不超越大运」有《三命通会》语料锚（B530 考证）：
 * 元辰段「大运逢之十年可畏」（大运为十年基调）+ 科名段「须是大运在官位又
 * 太岁带正印…是及第之年也」（流年吉须大运配合方发）——主次结构有据，
 * 具体数值系实现者约定并经 B521 238 例真值零回归验证。已知张力（存目 P3）：
 * 流年冲刑大运（岁运战克）经 0.3 缩放后仅小幅影响，传统观点认为主显著事变，
 * 是否需独立放大通道待真值数据标定。
 */
export function composeLiunianScore(dayunScore: number, liunianScore: number): number {
  return Math.max(0, Math.min(100, Math.round(dayunScore * 0.7 + liunianScore * 0.3)));
}

/** 专旺格 → 核心五行（曲直=木 / 炎上=火 / 稼穑=土 / 从革=金 / 润下=水） */
const ZHUANWANG_CORE: Record<string, string> = {
  曲直格: "木", 炎上格: "火", 稼穑格: "土", 从革格: "金", 润下格: "水",
};

/** 化格 → 化气五行（甲己化土 / 乙庚化金 / 丙辛化水 / 丁壬化木 / 戊癸化火） */
const HUA_CORE: Record<string, string> = {
  甲己化土格: "土", 乙庚化金格: "金", 丙辛化水格: "水", 丁壬化木格: "木", 戊癸化火格: "火",
};

/** 从格 → 核心十神（用于 shishenToElement 推导五行） */
const CONGGE_CORE_TENGOD: Record<string, string> = {
  从财格: "正财", 从杀格: "正官", 从儿格: "食神",
};

/**
 * 由格局检测结果解析「格局核心五行」（真实格神所主五行）
 *
 * - 正格（正官格/七杀格…）：格神十神 → 五行（正官格 → 官杀五行，即克我者）
 * - 从格：从财→财五行、从杀→官杀五行、从儿→食伤五行；从强/从旺→日主五行
 * - 化格：化气五行（甲己化土 → 土）
 * - 专旺格：五行专旺（曲直 → 木）
 * - 从势/两神成象/飞天禄马/井栏叉等无单一格神：返回 null（交由原十神分值近似兜底）
 *
 * 替代旧版「取十神分值最高者所属五行」的简化近似。
 */
export function gejuCoreElementFromPattern(
  pattern: DetectedBaziPattern | null,
  chart: BaziChart,
): string | null {
  if (!pattern || !pattern.matched) return null;
  const name = pattern.patternName;
  // 专旺格：显式五行
  if (ZHUANWANG_CORE[name]) return ZHUANWANG_CORE[name];
  // 化格：化气五行
  if (HUA_CORE[name]) return HUA_CORE[name];
  // 从格：从强/从旺以日主为体；从势无单一格神
  if (name === "从强格" || name === "从旺格") return getElement(chart.day.gan);
  if (CONGGE_CORE_TENGOD[name]) return shishenToElement(CONGGE_CORE_TENGOD[name], chart.day.gan);
  // 正格：格局名即十神名（正官格 → 正官），经十神→五行映射
  const coreGod = name.endsWith("格") ? name.slice(0, -1) : "";
  if (coreGod && ["正官", "七杀", "正财", "偏财", "正印", "偏印", "食神", "伤官"].includes(coreGod)) {
    return shishenToElement(coreGod, chart.day.gan);
  }
  return null;
}

/**
 * 格局核心五行兜底：无精确格局时取十神分值最高者所属五行（历史近似）
 * 正常路径应优先使用 gejuCoreElementFromPattern（真实格神）。
 */
function gejuCoreElement(scoring: BaziScoring): string | null {
  // 取格神：正官格/七杀格/正财格…简化取十神中分值最高者所属五行
  const ts = scoring.tenGodScores || {};
  let bestGod = "";
  let bestScore = -Infinity;
  for (const [god, s] of Object.entries(ts)) {
    if (s > bestScore) { bestScore = s; bestGod = god; }
  }
  if (!bestGod) return null;
  return getElement(bestGod === "比肩" || bestGod === "劫财" ? scoring.xiElements[0] || "" : bestGod);
}

/** 解析格局核心五行：优先真实格神（pattern），无则回退十神分值近似 */
export function resolveCoreElement(chart: BaziChart, scoring: BaziScoring): string | null {
  const pattern = getBestPattern(chart, scoring);
  const core = gejuCoreElementFromPattern(pattern, chart);
  return core ?? gejuCoreElement(scoring);
}

// ═══════════════════════════════════════════
// 1. 格局 → 大运影响矩阵
// ═══════════════════════════════════════════

export function analyzeGejuDayunImpact(chart: BaziChart, scoring: BaziScoring): GejuDayunImpact[] {
  const dayuns = scoring.dayunScores || [];
  const dayGan = chart.day.gan;
  const xi = scoring.xiElements || [];
  const ji = scoring.jiElements || [];
  const gejuName = scoring.geJuName || "";
  const coreEl = resolveCoreElement(chart, scoring);

  return dayuns.map((dy) => {
    const dyGan = dy.ganZhi[0];
    const dyZhi = dy.ganZhi[1];
    const ganEl = getElement(dyGan);
    const zhiEl = getElement(dyZhi);
    const detail = findDetail(scoring, dy.ganZhi);

    // ── 十神引动（B124 修复：运支十神取藏干主气，非把地支当干） ──
    const ganGod = getTenGod(dayGan, dyGan);
    const zhiHidden = ZHI_CANG_GAN[dyZhi] ?? [];
    const zhiMainGan = zhiHidden[0] ?? dyZhi;
    const zhiGod = getTenGod(dayGan, zhiMainGan);
    const triggers = [
      { gan: dyGan, zhi: dyZhi, meaning: `天干${dyGan}为${ganGod}，地支${dyZhi}为${zhiGod}` },
    ];

    // ── 格局受化判定 ──
    let gejuAction: GejuDayunImpact["gejuAction"] = "无涉";
    const reasons: string[] = [];
    if (coreEl) {
      const ganHitsCore = ganEl === coreEl;
      const zhiHitsCore = zhiEl === coreEl;
      if (ganHitsCore || zhiHitsCore) {
        if (ji.includes(ganEl) || ji.includes(zhiEl)) {
          gejuAction = "破格";
          reasons.push(`大运${dy.ganZhi}为忌神${ganEl}/${zhiEl}五行，直冲格局核心（${coreEl}），格局受制`);
        } else {
          gejuAction = "成格";
          reasons.push(`大运${dy.ganZhi}携${coreEl}气到位，格局核心得运扶助，格成而势旺`);
        }
      }
    }
    if (gejuAction === "无涉") {
      const godGanIsXiong = TENGOD_XIONG.includes(ganGod);
      const godZhiIsXiong = TENGOD_XIONG.includes(zhiGod);
      // B125 修复：「大运重地支」——运支之力大于运干，先判运支吉凶再判运干
      const zhiXiong = godZhiIsXiong && ji.includes(zhiEl);
      const zhiJi = TENGOD_JI.includes(zhiGod) && xi.includes(zhiEl);
      const ganXiong = godGanIsXiong && ji.includes(ganEl);
      const ganJi = TENGOD_JI.includes(ganGod) && xi.includes(ganEl);
      // 运支优先：支吉则吉、支凶则凶、支中性看运干（大运重地支）
      if (zhiXiong) {
        gejuAction = "引动";
        reasons.push(`凶神十神（${ganGod}/${zhiGod}）逢忌神五行，格局被引动而见凶`);
      } else if (zhiJi) {
        gejuAction = "引动";
        reasons.push(`吉神十神（${ganGod}/${zhiGod}）逢喜用五行，格局被引动而见喜`);
      } else if (ganXiong) {
        gejuAction = "引动";
        reasons.push(`凶神十神（${ganGod}/${zhiGod}）逢忌神五行，格局被引动而见凶`);
      } else if (ganJi) {
        gejuAction = "引动";
        reasons.push(`吉神十神（${ganGod}/${zhiGod}）逢喜用五行，格局被引动而见喜`);
      }
    }
    if (gejuAction === "无涉" && (ji.includes(ganEl) || ji.includes(zhiEl))) {
      gejuAction = "变格";
      reasons.push(`大运${dy.ganZhi}五行（${ganEl}/${zhiEl}）非格局核心，然为忌神当运，格局气势为之一变，喜忌易位`);
    }

    // ── 喜忌变化 ──
    let xiJiShift: string;
    if (xi.includes(ganEl) && xi.includes(zhiEl)) xiJiShift = "用神得力，喜用双透，此运宜进取";
    else if (ji.includes(ganEl) && ji.includes(zhiEl)) xiJiShift = "忌神齐透，用神受制，此运宜守成";
    else if (xi.includes(ganEl) || xi.includes(zhiEl)) xiJiShift = `喜忌参半：${xi.includes(ganEl) ? "天干" : "地支"}为用，${ji.includes(ganEl) ? "地支" : "天干"}偏忌，吉中藏忧`;
    else if (ji.includes(ganEl) || ji.includes(zhiEl)) xiJiShift = `喜忌参半：${ji.includes(ganEl) ? "天干" : "地支"}为忌，${xi.includes(ganEl) ? "地支" : "天干"}偏喜，忧中藏机`;
    else xiJiShift = "喜忌不显，五行平进，运势中平";

    const score = dy.score;
    const level: GejuDayunImpact["level"] = score >= 70 ? "吉" : score <= 40 ? "凶" : "平";

    return {
      dayunGanZhi: dy.ganZhi,
      startAge: dy.startAge,
      endAge: dy.endAge,
      gejuAction,
      gejuActionDesc: reasons.length > 0
        ? reasons.join("；")
        : `大运${dy.ganZhi}与格局（${gejuName || "未明"}）无直接生克交集，格局照常运行`,
      tenGodTriggers: triggers,
      xiJiShift,
      score,
      level,
    };
  });
}

// ═══════════════════════════════════════════
// 2. 大运 × 流年相互作用链
// ═══════════════════════════════════════════

export function analyzeDayunLiunianInteraction(
  chart: BaziChart,
  scoring: BaziScoring,
  year: number,
): DayunLiunianInteraction | null {
  const dayuns = scoring.dayunScores || [];
  if (dayuns.length === 0) return null;
  const birthYear = chart.majorLucks[0]?.startYear - chart.majorLucks[0]?.age;
  if (birthYear == null || isNaN(birthYear)) return null;
  const age = year - birthYear;
  if (age < 1 || age > 120) return null;
  const dy = findDayunForAge(dayuns, age);
  if (!dy) return null;

  // 上运/下运细分：天干主前5年（第1-5年），地支主后5年（第6-10年）
  const [shangHalf, xiaHalf] = splitDayunHalves(dy.ganZhi, chart);
  const yearInLuck = age - dy.startAge + 1;
  const dayunHalf: "shang" | "xia" = yearInLuck <= 5 ? "shang" : "xia";
  const dominantTenGod = dayunHalf === "shang" ? shangHalf.dominantTenGod : xiaHalf.dominantTenGod;

  const liunianGz = get60Ganzhi((((year - 4) % 60) + 60) % 60);
  const dyGan = dy.ganZhi[0], dyZhi = dy.ganZhi[1];
  const lnGan = liunianGz[0], lnZhi = liunianGz[1];
  const dayGan = chart.day.gan;

  // ── 相互作用链 ──
  const relChain: string[] = [];
  relChain.push(`◈ ${age}岁为大运${dy.ganZhi}第${yearInLuck}年，落在${dayunHalf === "shang" ? "上运" : "下运"}（${dayunHalf === "shang" ? "天干" : "地支"}主政），主管十神${dominantTenGod || "无"}，此阶段大运主导${TENGOD_DOMAIN[dominantTenGod] ?? "该十神未归类"}`);
  const ganR = ganRelation(lnGan, dyGan);
  relChain.push(`① 流年天干 ${lnGan} × 大运天干 ${dyGan}：${ganR.desc}`);
  const zhiR = zhiRelation(lnZhi, dyZhi);
  relChain.push(`② 流年地支 ${lnZhi} × 大运地支 ${dyZhi}：${zhiR.desc}`);

  // 流年与原局四柱关系（简明）
  const pillars: { name: string; gan: string; zhi: string }[] = [
    { name: "年柱", gan: chart.year.gan, zhi: chart.year.zhi },
    { name: "月柱", gan: chart.month.gan, zhi: chart.month.zhi },
    { name: "日柱", gan: chart.day.gan, zhi: chart.day.zhi },
    { name: "时柱", gan: chart.hour.gan, zhi: chart.hour.zhi },
  ];
  const pillarNotes: string[] = [];
  for (const p of pillars) {
    const pr = zhiRelation(lnZhi, p.zhi);
    if (pr.rel === "冲" || pr.rel === "合" || pr.rel === "刑") {
      pillarNotes.push(`${p.name}${p.zhi}${pr.rel === "冲" ? "被冲" : pr.rel === "合" ? "逢合" : "遭刑"}`);
    }
  }
  if (pillarNotes.length > 0) relChain.push(`③ 流年地支与原局：${pillarNotes.join("、")}，主${pillarNotes.some(n => n.includes("冲")) ? "该柱所主领域有变动" : "该柱所主领域被牵动"}`);

  // ── 流年十神对格局的影响 ──
  const lnGanGod = getTenGod(dayGan, lnGan);
  const lnZhiGod = getTenGod(dayGan, lnZhi);
  const xi = scoring.xiElements || [];
  const ji = scoring.jiElements || [];
  const lnGanEl = getElement(lnGan);
  const lnZhiEl = getElement(lnZhi);
  const coreEl = resolveCoreElement(chart, scoring);
  let gejuImpact: string;
  if (coreEl && (lnGanEl === coreEl || lnZhiEl === coreEl)) {
    if (ji.includes(lnGanEl) || ji.includes(lnZhiEl)) {
      gejuImpact = `流年${liunianGz}携忌神${lnGanEl}/${lnZhiEl}五行直冲格局核心（${coreEl}），格局受制，${lnGanGod}/${lnZhiGod}引动防${TENGOD_DOMAIN[lnGanGod] ?? "该十神未归类"}受挫`;
    } else {
      gejuImpact = `流年${liunianGz}携格局核心五行（${coreEl}）到位，${lnGanGod}/${lnZhiGod}引动格局成势，谋事易成`;
    }
  } else if (xi.includes(lnGanEl) || xi.includes(lnZhiEl)) {
    gejuImpact = `流年${liunianGz}为喜用之年（${lnGanEl}/${lnZhiEl}为用神五行），${lnGanGod}/${lnZhiGod}引动格局向吉，谋事易成`;
  } else if (ji.includes(lnGanEl) || ji.includes(lnZhiEl)) {
    gejuImpact = `流年${liunianGz}为忌神之年（${lnGanEl}/${lnZhiEl}为忌神五行），${lnGanGod}/${lnZhiGod}冲击格局，防${TENGOD_DOMAIN[lnGanGod] ?? "该十神未归类"}受挫`;
  } else {
    gejuImpact = `流年${liunianGz}喜忌不显，${lnGanGod}/${lnZhiGod}平引格局，按部就班`;
  }

  // ── 流年神煞激活（301 库流年维度命中，在大运框架内） ──
  const shenshaActive = pickShenshaNames(
    calcShensha({
      yearGan: chart.year.gan, yearZhi: chart.year.zhi,
      monthGan: chart.month.gan, monthZhi: chart.month.zhi,
      dayGan: chart.day.gan, dayZhi: chart.day.zhi,
      hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
      dayun: { gan: dyGan, zhi: dyZhi },
      liunian: { gan: lnGan, zhi: lnZhi },
    }).filter((r) => r.dim === 'liunian'),
    (n) => SHENSHA_DOMAIN[n],
  );
  if (shenshaActive.length > 0) {
    // B2：神煞强弱分析——强凶（|score|≥2）/可解（逢天德月德等化解）/影响领域并入批断链
    const strength = analyzeShenshaStrength(
      calcShensha({
        yearGan: chart.year.gan, yearZhi: chart.year.zhi,
        monthGan: chart.month.gan, monthZhi: chart.month.zhi,
        dayGan: chart.day.gan, dayZhi: chart.day.zhi,
        hourGan: chart.hour.gan, hourZhi: chart.hour.zhi,
        dayun: { gan: dyGan, zhi: dyZhi },
        liunian: { gan: lnGan, zhi: lnZhi },
      }).filter((r) => r.dim === 'liunian'),
      (n) => SHENSHA_DOMAIN[n],
    );
    const strongXiong = strength.filter((s) => (s.score ?? 0) <= -2);
    const strongJi = strength.filter((s) => (s.score ?? 0) >= 2);
    const resolvable = strength.filter((s) => (s.score ?? 0) < 0 && s.resolvable);
    const parts = [`④ 流年神煞激活：${shenshaActive.join("、")}（在大运${dy.ganZhi}框架内应事）`];
    if (strongJi.length > 0) {
      parts.push(`吉神强应：${strongJi.map((s) => `${s.name}(${s.score})主${s.domain}`).join("、")}`);
    }
    if (strongXiong.length > 0) {
      parts.push(`凶煞强力：${strongXiong.map((s) => `${s.name}(${s.score})应${s.domain}`).join("、")}`);
    }
    if (resolvable.length > 0) {
      parts.push(`化解：${resolvable.map((s) => `${s.name}逢${s.resolver}缓解`).join("、")}`);
    }
    relChain.push(parts.join("；"));
  }

  // ── 事件类型推断 ──
  const eventScore: Record<string, number> = {};
  const addEvent = (dom: string, w: number) => { eventScore[dom] = (eventScore[dom] || 0) + w; };
  // 十神引动
  const gd1 = TENGOD_DOMAIN[lnGanGod]; if (gd1) addEvent(gd1, 1);
  const gd2 = TENGOD_DOMAIN[lnZhiGod]; if (gd2) addEvent(gd2, 1);
  // 神煞引动
  for (const ss of shenshaActive) {
    const dom = SHENSHA_DOMAIN[ss]; if (dom) addEvent(dom, 2);
  }
  // 干支关系引动
  if (zhiR.rel === "冲" || zhiR.rel === "刑" || zhiR.rel === "破") addEvent("变动", 1);
  if (zhiR.rel === "合") { addEvent("婚恋", 1); addEvent("合作", 1); }
  if (ganR.rel === "合") addEvent("合作", 1);
  // 桃花/红鸾 → 婚恋强化
  if (["桃花", "红鸾", "红鸾星动", "咸池桃花", "墙外桃花煞"].some((n) => shenshaActive.includes(n))) addEvent("婚恋", 2);
  // 驿马 → 迁移强化
  if (["驿马", "天马"].some((n) => shenshaActive.includes(n))) addEvent("迁移", 2);

  const eventTypes = Object.entries(eventScore)
    .sort((a, b) => (DOMAIN_WEIGHT[b[0]] || 1) * b[1] - (DOMAIN_WEIGHT[a[0]] || 1) * a[1])
    .slice(0, 3)
    .map(([dom]) => dom);

  // ── 流年评分：大运 0.7 × 流年 0.3 合成（流年只增强/减弱大运能量，绝不超越）──
  // developer_note：下列干支关系/十神微调幅度（-8/+4/+3/±3）为工程量化阈值，无古籍逐字依据
  const detail = findDetail(scoring, dy.ganZhi);
  const yo = detail?.yearlyOverview.find((y) => y.year === year);
  // 流年自身分：以同一大运分为基准的逐年详批分（缺失时取大运分）
  const yearScore = yo?.score ?? dy.score;
  // 干支关系微调（作用于流年自身分，经 0.3 权重缩放后仅小幅影响合成结果）
  let adjScore = yearScore;
  adjScore += (zhiR.rel === "冲" || zhiR.rel === "刑") ? -8 : zhiR.rel === "合" ? 4 : 0;
  adjScore += ganR.rel === "合" ? 3 : 0;
  // 上运/下运主管十神吉凶微调（吉神 +3 / 凶神 -3）
  adjScore += TENGOD_JI.includes(dominantTenGod) ? 3 : dominantTenGod ? -3 : 0;
  adjScore = Math.max(0, Math.min(100, adjScore));
  const score = composeLiunianScore(dy.score, adjScore);

  // ── ⑤ 能量链：流年五行对大运五行生克方向 → 能量增减（文字化链条） ──
  const dyGanGod = getTenGod(dayGan, dyGan);
  const dyZhiGod = getTenGod(dayGan, dyZhi);
  const dyBody = [BODY_REL[dyGanGod], BODY_REL[dyZhiGod]].filter(Boolean).join("/") || "无";
  const lnBody = [BODY_REL[lnGanGod], BODY_REL[lnZhiGod]].filter(Boolean).join("/") || "无";
  let flow: string;
  if (generates(lnGanEl, getElement(dyGan)) || generates(lnZhiEl, getElement(dyZhi))) {
    flow = "流年生大运";
  } else if (overcomes(lnGanEl, getElement(dyGan)) || overcomes(lnZhiEl, getElement(dyZhi))) {
    flow = "流年克大运";
  } else if (generates(getElement(dyGan), lnGanEl) || generates(getElement(dyZhi), lnZhiEl)) {
    flow = "大运生流年";
  } else if (overcomes(getElement(dyGan), lnGanEl) || overcomes(getElement(dyZhi), lnZhiEl)) {
    flow = "大运克流年";
  } else {
    flow = "流年大运比和";
  }
  const delta = score - dy.score;
  relChain.push(
    `⑤ 能量链：大运${dy.ganZhi}（${dyGanGod || "无"}/${dyZhiGod || "无"}：${dyBody}）${flow}，` +
    `流年${liunianGz}（${lnGanGod || "无"}/${lnZhiGod || "无"}：${lnBody}）→ ` +
    `能量${delta >= 0 ? "+" : ""}${delta}（大运${dy.score}×0.7 + 流年${yearScore}×0.3 = ${score}）`,
  );

  const eventDesc = eventTypes.length > 0
    ? `此年主事：${eventTypes.join("、")}${shenshaActive.length > 0 ? `；流年神煞 ${shenshaActive.join("、")} 加持应期` : ""}`
    : "此年平稳，无突出事件领域";

  return {
    year,
    age,
    liunianGanZhi: liunianGz,
    dayunGanZhi: dy.ganZhi,
    dayunHalf,
    dominantTenGod,
    ganRel: ganR.rel,
    zhiRel: zhiR.rel,
    relChain,
    gejuImpact,
    shenshaActive,
    eventTypes,
    eventDesc,
    score: Math.round(score),
    level: score >= 70 ? "吉" : score <= 40 ? "凶" : "平",
  };
}

/** 全量逐年相互作用（供时间轴点击惰性调用） */
export function analyzeAllDayunLiunian(
  chart: BaziChart,
  scoring: BaziScoring,
  yearRange?: [number, number],
): DayunLiunianInteraction[] {
  const dayuns = scoring.dayunScores || [];
  if (dayuns.length === 0) return [];
  const birthYear = chart.majorLucks[0]?.startYear - chart.majorLucks[0]?.age;
  if (birthYear == null || isNaN(birthYear)) return [];
  const startYear = yearRange ? yearRange[0] : birthYear;
  const endYear = yearRange ? yearRange[1] : birthYear + 100;
  const out: DayunLiunianInteraction[] = [];
  for (let y = startYear; y <= endYear; y++) {
    const r = analyzeDayunLiunianInteraction(chart, scoring, y);
    if (r) out.push(r);
  }
  return out;
}
