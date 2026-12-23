/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 星曜交会系统化引擎 + 星曜力量量化
 * 基于黄经差实现系统性交会判定（合/冲/刑/拱/六合/三合）
 * 覆盖七政（日月金木水火土）+ 四余（罗睺/计都/紫气/月孛）共11星
 * 11星 × 10对 ÷ 2 = 55对相位全覆盖
 */

import type {
  StarPosition,
  Conjunction,
  ConjunctionType,
  ConjunctionEffect,
  StarPower,
  AstroChart,
  EnnYongChouNan,
} from "./types.ts";

// ── 十一星名称 ──
const ELEVEN_STARS = [
  "太阳", "太阴", "木星", "火星", "土星", "金星", "水星",
  "罗睺", "计都", "紫气", "月孛",
];

// ── 相位定义（理想角度 + 容许度） ──
interface AspectDef {
  type: ConjunctionType;
  idealAngle: number;   // 理想黄经差
  orb: number;           // 容许度 ±
  baseEffect: ConjunctionEffect;
}

const ASPECT_DEFS: AspectDef[] = [
  { type: "合",   idealAngle:   0, orb: 5, baseEffect: "neutral"       },
  { type: "六合", idealAngle:  60, orb: 3, baseEffect: "auspicious"    },
  { type: "刑",   idealAngle:  90, orb: 3, baseEffect: "inauspicious"  },
  { type: "拱",   idealAngle: 120, orb: 4, baseEffect: "auspicious"    },
  { type: "冲",   idealAngle: 180, orb: 5, baseEffect: "inauspicious"  },
  { type: "三合", idealAngle: 120, orb: 4, baseEffect: "auspicious"    },
];

// ── 星曜五行属性 ──
const STAR_ELEMENT: Record<string, string> = {
  "木星": "木", "紫气": "木",
  "火星": "火", "太阳": "火", "罗睺": "火",
  "土星": "土", "计都": "土",
  "金星": "金",
  "水星": "水", "太阴": "水", "月孛": "水",
};

// 五行相生
const ELEMENT_SHENG: Record<string, string> = {
  "木": "火", "火": "土", "土": "金", "金": "水", "水": "木",
};
// 五行相克
const ELEMENT_KE: Record<string, string> = {
  "木": "土", "土": "水", "水": "火", "火": "金", "金": "木",
};

// ── 交会描述模板 ──
const CONJUNCTION_DESC: Record<ConjunctionType, (s1: string, s2: string, angle: number) => string> = {
  "合":   (s1, s2, a) => `${s1}与${s2}同经合度（差${a.toFixed(1)}°），气场重叠互染，力量合并显化。`,
  "冲":   (s1, s2, a) => `${s1}与${s2}隔宫对冲（差${a.toFixed(1)}°），两曜激荡对峙，冲动变局显现。`,
  "刑":   (s1, s2, a) => `${s1}与${s2}交叉刑战（差${a.toFixed(1)}°），执拗角力，阻碍内耗暗生。`,
  "拱":   (s1, s2, a) => `${s1}与${s2}三方拱护（差${a.toFixed(1)}°），气通本元，大吉相生。`,
  "六合": (s1, s2, a) => `${s1}与${s2}六合照应（差${a.toFixed(1)}°），相生扶持，吉庆相迎。`,
  "三合": (s1, s2, a) => `${s1}与${s2}三合汇聚（差${a.toFixed(1)}°），三方同源，力量共振拱卫。`,
};

// ── 特殊交会修正（特定星对的额外效果描述） ──
const SPECIAL_PAIR_EFFECTS: Record<string, { effect: ConjunctionEffect; note: string }> = {
  "太阳-太阴-合":   { effect: "auspicious",   note: "日月合璧，阴阳交泰，大吉之象。" },
  "太阳-太阴-冲":   { effect: "inauspicious", note: "日月对冲望，阴阳失调，情感动荡。" },
  "太阳-罗睺-合":   { effect: "inauspicious", note: "太阳遭罗睺掩蔽，日蚀之象，官禄受损。" },
  "太阳-计都-合":   { effect: "inauspicious", note: "太阳遭计都薄蚀，光辉受阻，声名受累。" },
  "太阴-罗睺-合":   { effect: "inauspicious", note: "太阴遭罗睺掩蔽，月蚀之象，情志暗伤。" },
  "太阴-计都-合":   { effect: "inauspicious", note: "太阴遭计都薄蚀，阴气过盛，心神不宁。" },
  "罗睺-计都-冲":   { effect: "inauspicious", note: "罗计对冲，蚀轴激荡，大灾大变之兆。" },
  "木星-金星-合":   { effect: "auspicious",   note: "木金同垣，仁义相交，富贵双全。" },
  "火星-土星-合":   { effect: "inauspicious", note: "火土同宫，燥湿相煎，疾病刑伤。" },
  "木星-火星-合":   { effect: "neutral",      note: "木火通明，文武兼修，然火炎木焚需慎。" },
  "金星-水星-合":   { effect: "auspicious",   note: "金水相涵，聪明秀丽，才艺出众。" },
  "紫气-月孛-合":   { effect: "inauspicious", note: "气孛相交，奴星互扰，是非口舌。" },
};

// ══════════════════════════════════════════════
// 核心交会计算
// ══════════════════════════════════════════════

/** 计算两经度间的最短黄经差（0°~180°） */
function longitudeDiff(lon1: number, lon2: number): number {
  const rawDiff = Math.abs(lon1 - lon2) % 360;
  return rawDiff > 180 ? 360 - rawDiff : rawDiff;
}

/** 判定两星之间所有满足容许度的相位 */
function detectAspectsBetween(
  star1: StarPosition,
  star2: StarPosition,
): Conjunction[] {
  const results: Conjunction[] = [];
  const angle = longitudeDiff(star1.longitude, star2.longitude);
  const pairKey = `${star1.name}-${star2.name}`;
  const pairKeyRev = `${star2.name}-${star1.name}`;

  for (const aspectDef of ASPECT_DEFS) {
    const deviation = Math.abs(angle - aspectDef.idealAngle);
    if (deviation > aspectDef.orb) continue;

    // 精确度 = 1 - (deviation / orb)，归一化到 0~1
    const exactness = Math.max(0, 1 - deviation / aspectDef.orb);

    // 判定效果（基础效果 + 五行关系修正 + 特殊对修正）
    let effect = aspectDef.baseEffect;
    // B3867：两侧各自兜底成「木」⇒ 缺数据判「同气」。先判解析成功
    const el1Raw = STAR_ELEMENT[star1.name];
    const el2Raw = STAR_ELEMENT[star2.name];
    const el1 = el1Raw ?? "木";
    const el2 = el2Raw ?? "木";
    const elResolved = !!el1Raw && !!el2Raw;

    // 合相时：五行相生 → 吉加；五行相克 → 凶加
    if (aspectDef.type === "合") {
      if (ELEMENT_SHENG[el1] === el2 || ELEMENT_SHENG[el2] === el1) {
        effect = "auspicious";
      } else if (ELEMENT_KE[el1] === el2 || ELEMENT_KE[el2] === el1) {
        effect = "inauspicious";
      }
    }
    // 冲相时：相生稍缓，相克更凶
    if (aspectDef.type === "冲") {
      if (ELEMENT_SHENG[el1] === el2 || ELEMENT_SHENG[el2] === el1) {
        effect = "neutral";
      } else if (ELEMENT_KE[el1] === el2 || ELEMENT_KE[el2] === el1) {
        effect = "inauspicious";
      }
    }

    // 检查特殊星对
    const specialKey = `${pairKey}-${aspectDef.type}`;
    const specialKeyR = `${pairKeyRev}-${aspectDef.type}`;
    const special = SPECIAL_PAIR_EFFECTS[specialKey] || SPECIAL_PAIR_EFFECTS[specialKeyR];
    if (special) {
      effect = special.effect;
    }

    // 构建描述
    let description = CONJUNCTION_DESC[aspectDef.type](star1.name, star2.name, angle);
    if (special) {
      description += ` ${special.note}`;
    }

    // 五行补充
    const elRel = !elResolved ? "无法判定（星曜五行未解析）"
      : ELEMENT_SHENG[el1] === el2 ? "相生"
      : ELEMENT_SHENG[el2] === el1 ? "相生"
      : ELEMENT_KE[el1] === el2 ? `${el1}克${el2}`
      : ELEMENT_KE[el2] === el1 ? `${el2}克${el1}`
      : el1 === el2 ? "同气"
      : "无特殊";
    description += ` 五行关系：${elRel}（${el1}/${el2}）。`;

    results.push({
      star1: star1.name,
      star2: star2.name,
      angle: Number(angle.toFixed(2)),
      type: aspectDef.type,
      exactness: Number(exactness.toFixed(3)),
      effect,
      description,
    });
  }

  return results;
}

// ══════════════════════════════════════════════
// 主函数：计算全部星曜交会
// ══════════════════════════════════════════════

/**
 * 计算11星间的所有交会相位（55对）
 * @param starPositions 星曜位置列表（应为11颗星）
 * @returns Conjunction[] 全部有效交会
 */
export function calculateConjunctions(
  starPositions: StarPosition[] | Record<string, StarPosition>,
): Conjunction[] {
  // 统一转数组
  const stars: StarPosition[] = Array.isArray(starPositions)
    ? starPositions
    : Object.values(starPositions);

  // 过滤有效星曜（确保在11星之列）
  const validStars = stars.filter(s => ELEVEN_STARS.includes(s.name));
  const allConjunctions: Conjunction[] = [];

  // 两两配对（n*(n-1)/2）
  for (let i = 0; i < validStars.length; i++) {
    for (let j = i + 1; j < validStars.length; j++) {
      const pairs = detectAspectsBetween(validStars[i], validStars[j]);
      allConjunctions.push(...pairs);
    }
  }

  // 按精确度降序排列（最精确的交会在前）
  allConjunctions.sort((a, b) => b.exactness - a.exactness);

  return allConjunctions;
}

// ══════════════════════════════════════════════
// 星曜力量量化引擎
// ══════════════════════════════════════════════

/** 亮度基础分映射 */
const BRIGHTNESS_SCORE: Record<string, number> = {
  "庙": 95,
  "旺": 85,
  "利": 70,
  "明": 75,
  "平": 50,
  "半": 40,
  "暗": 30,
  "陷": 20,
};

/** 星曜本垣地支（入庙宫 +10） */
const STAR_HOME_PALACES: Record<string, string[]> = {
  "太阳": ["午"],
  "太阴": ["未"],
  "火星": ["卯", "戌"],
  "水星": ["巳", "申"],
  "木星": ["寅", "亥"],
  "金星": ["辰", "酉"],
  "土星": ["子", "丑"],
};

/** 星曜陷落宫（入陷宫 -10）—— 按《张果星宗·五星忌格》宫克星+星克宫双向结构 */
const STAR_FALL_PALACES: Record<string, string[]> = {
  "太阳": ["子"],
  "太阴": ["丑"],
  "火星": ["巳", "申", "辰", "酉"],
  "水星": ["子", "丑", "卯", "戌"],
  "木星": ["辰", "酉", "子", "丑"],
  "金星": ["卯", "戌", "寅", "亥"],
  "土星": ["寅", "亥", "巳", "申"],
};

/** 季节旺相（对应月份地支 → 当令五行） */
const SEASON_ELEMENT: Record<string, string> = {
  "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土",
  "申": "金", "酉": "金", "戌": "土",
  "亥": "水", "子": "水", "丑": "土",
};

/** 五行当令季节加分 */
const SEASON_BONUS: Record<string, Record<string, number>> = {
  "木": { "春": 10, "冬": 5, "夏": -5, "秋": -8 },
  "火": { "夏": 10, "春": 5, "冬": -8, "秋": -5 },
  "土": { "四季": 8, "夏": 5, "春": -3, "秋": -3, "冬": -3 },
  "金": { "秋": 10, "四季": 5, "春": -8, "夏": -5 },
  "水": { "冬": 10, "秋": 5, "四季": -3, "夏": -8 },
};

/** 由月份地支推断季节 */
function getSeason(monthZhi: string): string {
  if (["寅", "卯", "辰"].includes(monthZhi)) return "春";
  if (["巳", "午", "未"].includes(monthZhi)) return "夏";
  if (["申", "酉", "戌"].includes(monthZhi)) return "秋";
  if (["亥", "子", "丑"].includes(monthZhi)) return "冬";
  // B4001：月支不在十二支表 ⇒ 空串（旧写法兜「四季」——但辰戌丑未已被上面覆盖，这一行永不可达；
  // 留一个“看起来有值”的默认值只会让以后改表时静默出错）
  return "";
}

/**
 * 计算单颗星的综合力量分值（0-100）
 * 基础分 = 亮度分（庙95/旺85/利70/平50/陷30）
 * × 昼夜修正（太阳昼+15夜-15，太阴反之）
 * × 季节修正（木星春旺+10，火星夏旺+10等）
 * × 宫位修正（入庙宫+10，入陷宫-10）
 */
export function calculateStarPower(
  star: StarPosition,
  isDaytime: boolean,
  monthZhi: string,
): StarPower {
  const starName = star.name;
  const brightness = star.brightness;
  const branchPalace = star.branchPalace || star.palaceName;
  const el = STAR_ELEMENT[starName] || "木";

  // 1. 亮度基础分
  let bScore = BRIGHTNESS_SCORE[brightness] ?? 50;
  // 根据亮度中文标签细化
  if (brightness === "明" && ["太阳", "太阴"].includes(starName)) {
    bScore = 90; // 日月明亮时极强
  }

  // 2. 昼夜修正
  let dayNightMod = 0;
  if (starName === "太阳") {
    dayNightMod = isDaytime ? 15 : -15;
  } else if (starName === "太阴") {
    dayNightMod = isDaytime ? -15 : 15;
  } else if (["罗睺", "计都", "月孛"].includes(starName)) {
    // 四余凶星夜间力量增强
    dayNightMod = isDaytime ? -5 : 8;
  } else if (starName === "紫气") {
    dayNightMod = isDaytime ? 3 : -3;
  }
  // 其他五星昼夜微调
  else {
    dayNightMod = isDaytime ? 2 : -2;
  }

  // 3. 季节修正
  const season = getSeason(monthZhi);
  const seasonBonusMap = SEASON_BONUS[el];
  let seasonMod = seasonBonusMap ? (seasonBonusMap[season] ?? 0) : 0;
  // 土行特殊：四季月（辰戌丑未）得令
  if (el === "土" && ["辰", "戌", "丑", "未"].includes(monthZhi)) {
    seasonMod = 8;
  }

  // 4. 宫位修正（入庙 +10，入陷 -10，本垣 +5）
  let palaceMod = 0;
  const homePalaces = STAR_HOME_PALACES[starName] || [];
  const fallPalaces = STAR_FALL_PALACES[starName] || [];
  if (homePalaces.includes(branchPalace)) {
    palaceMod = 10;
  } else if (fallPalaces.includes(branchPalace)) {
    palaceMod = -10;
  }

  // 5. 逆行减值（逆行削弱3-8分）
  let retrogradeMod = 0;
  if (star.isRetrograde) {
    retrogradeMod = ["太阳", "太阴"].includes(starName) ? -3 : -6;
  }

  // 汇总
  const rawTotal = bScore + dayNightMod + seasonMod + palaceMod + retrogradeMod;
  const totalPower = Math.max(0, Math.min(100, rawTotal));

  const breakdown = [
    `亮度(${brightness})=${bScore}`,
    `昼夜=${dayNightMod >= 0 ? "+" : ""}${dayNightMod}`,
    `季节(${season})=${seasonMod >= 0 ? "+" : ""}${seasonMod}`,
    `宫位(${branchPalace})=${palaceMod >= 0 ? "+" : ""}${palaceMod}`,
    star.isRetrograde ? `逆行=${retrogradeMod}` : "顺行",
  ].join(" | ");

  return {
    starName,
    totalPower: Number(totalPower.toFixed(1)),
    brightnessScore: bScore,
    dayNightModifier: dayNightMod,
    seasonalModifier: seasonMod,
    palaceModifier: palaceMod,
    breakdown,
  };
}

/**
 * 批量计算所有星曜的力量
 * @param chart 星盘数据
 * @returns Record<string, StarPower>
 */
export function calculateAllStarPowers(chart: AstroChart): Record<string, StarPower> {
  const result: Record<string, StarPower> = {};
  const monthZhi = chart.bazi?.month.zhi || "寅";

  for (const [starName, starPos] of Object.entries(chart.stars)) {
    result[starName] = calculateStarPower(starPos, chart.isDaytime, monthZhi);
  }

  return result;
}

// ══════════════════════════════════════════════
// 恩用仇难修正系数（供规则执行器调用）
// ══════════════════════════════════════════════

/**
 * 根据恩用仇难计算规则效果修正系数
 * - 恩星入命宫 → 吉格加分20%（系数1.20）
 * - 用星入命宫 → 吉格加分10%（系数1.10）
 * - 仇星入命宫 → 凶格加分20%（更凶，系数1.20）
 * - 难星入命宫 → 吉格减分30%（系数0.70）
 * - 恩星入大限宫 → 该大限整体加分15%（系数1.15）
 * - 仇星入流年宫 → 该年凶事概率增加25%（系数1.25）
 *
 * @returns 修正系数（乘数）
 */
export function getEnnYongChouNanModifier(
  eycn: EnnYongChouNan | undefined,
  chart: AstroChart,
  options: {
    scoreDelta: number;              // 原始分数增量（正=吉，负=凶）
    layer: "natal" | "limit" | "annual" | "monthly";
    targetPalace?: string;           // 当前分析的目标宫位
  },
): number {
  if (!eycn) return 1.0;

  const { scoreDelta, layer, targetPalace } = options;
  const isAuspicious = scoreDelta >= 0;
  let modifier = 1.0;

  // 获取命宫中有哪些星
  const mingPalaceBranch = chart.mingGongName;
  const starsInMingPalace: string[] = [];
  for (const [name, pos] of Object.entries(chart.stars)) {
    if (pos.branchPalace === mingPalaceBranch || pos.palaceName === mingPalaceBranch) {
      starsInMingPalace.push(name);
    }
  }

  // 恩星入命宫
  const enInMing = starsInMingPalace.some(s => eycn.enStars.includes(s));
  // 用星入命宫
  const yongInMing = starsInMingPalace.some(s => eycn.yongStars.includes(s));
  // 仇星入命宫
  const chouInMing = starsInMingPalace.some(s => eycn.chouStars.includes(s));
  // 难星入命宫
  const nanInMing = starsInMingPalace.some(s => eycn.nanStars.includes(s));

  if (layer === "natal") {
    if (enInMing && isAuspicious) modifier *= 1.20;
    if (yongInMing && isAuspicious) modifier *= 1.10;
    if (chouInMing && !isAuspicious) modifier *= 1.20;
    if (nanInMing && isAuspicious) modifier *= 0.70;
    if (nanInMing && !isAuspicious) modifier *= 1.10; // 难星加重凶
  }

  if (layer === "limit" && targetPalace) {
    // 检查恩/仇星是否入大限宫
    const starsInTarget: string[] = [];
    for (const [name, pos] of Object.entries(chart.stars)) {
      if (pos.derivedHouse === targetPalace || pos.branchPalace === targetPalace) {
        starsInTarget.push(name);
      }
    }
    const enInLimit = starsInTarget.some(s => eycn.enStars.includes(s));
    const chouInLimit = starsInTarget.some(s => eycn.chouStars.includes(s));
    if (enInLimit) modifier *= 1.15;
    if (chouInLimit && !isAuspicious) modifier *= 1.15;
  }

  if (layer === "annual" && targetPalace) {
    // 仇星入流年对应宫位
    const starsInTarget: string[] = [];
    for (const [name, pos] of Object.entries(chart.stars)) {
      if (pos.derivedHouse === targetPalace) {
        starsInTarget.push(name);
      }
    }
    const chouInAnnual = starsInTarget.some(s => eycn.chouStars.includes(s));
    if (chouInAnnual && !isAuspicious) modifier *= 1.25;
  }

  return Number(modifier.toFixed(3));
}

/**
 * 获取交会汇总统计（用于命盘分析描述）
 */
/**
 * 把星曜会合结果汇成一句文字。
 *
 * @unwired 已知未接线（B4851）：主链消费**结构化** `conjunctions`（面板/导出自行排版），文字汇总无读者。
 */
export function summarizeConjunctions(conjunctions: Conjunction[]): string {
  if (conjunctions.length === 0) return "无显著交会相位。";

  const auspicious = conjunctions.filter(c => c.effect === "auspicious");
  const inauspicious = conjunctions.filter(c => c.effect === "inauspicious");
  const exact = conjunctions.filter(c => c.exactness >= 0.9);

  const parts: string[] = [];
  parts.push(`共检出${conjunctions.length}组有效交会`);
  if (auspicious.length > 0) parts.push(`吉相${auspicious.length}组`);
  if (inauspicious.length > 0) parts.push(`凶相${inauspicious.length}组`);
  if (exact.length > 0) parts.push(`精确度≥90%的强交会${exact.length}组`);

  // 列举最精确的前3组
  const top3 = conjunctions.slice(0, 3);
  for (const c of top3) {
    parts.push(`★ ${c.star1}↔${c.star2} ${c.type}相(${c.angle.toFixed(1)}°, 精确${(c.exactness * 100).toFixed(0)}%)`);
  }

  return parts.join("；") + "。";
}
