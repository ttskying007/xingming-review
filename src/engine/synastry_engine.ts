/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 合盘配对引擎 — 八字合婚 + 紫微合盘
 */

import { calculateBazi, type BaziChart, ZHI_CANG_GAN } from "./bazi/bazi_engine.ts";
import { solarToLunar } from "./date_selection_engine.ts";
import { calculateZiweiChart, type ZiweiChart, getAllStarPositions } from "./ziwei/ziwei_engine.ts";
import { calculateZiweiHepan } from "./ziwei/ziwei_hepan.ts";
import { calculateQizhengHepan } from "./qizheng/qizheng_hepan.ts";
import { generateAstroChart } from "./processor_natal.ts";
import type { SystemVersionConfig } from "./types.ts";
import { NAYIN_MAP, FIVE_ELEMENTS } from "./bazi/ganzhi.ts";
import { CLASH_MAP, DEFAULT_LONGITUDE, DEFAULT_LATITUDE } from "./constants.ts";
import { CITY_PRESETS } from "../constants/cities.ts";
import { PALACE_NAMES } from "./ziwei/ziwei_palace_config.ts";
import { evaluateHehunClassics } from './hehun_classic_link.ts';
import { analyzeHehun, type HehunResult } from './bazi/bazi_hehun.ts';

export interface SynastryInput {
  person1: {
    name: string;
    birthDate: Date;
    gender: "male" | "female";
    birthPlace?: string;
  };
  person2: {
    name: string;
    birthDate: Date;
    gender: "male" | "female";
    birthPlace?: string;
  };
}

export interface SynastryResult {
  overallScore: number;
  /** Phase C：古籍条文调整量（限幅 ±10；0=无命中或未触发） */
  classicAdjustment?: number;
  /** B2578b：传统八字合婚九维（bazi_hehun.analyzeHehun；此前 couple_engine 链路 UI 零出口） */
  hehun?: HehunResult;
  dimensions: {
    emotion: { score: number; analysis: string[] };
    career: { score: number; analysis: string[] };
    health: { score: number; analysis: string[] };
    wealth: { score: number; analysis: string[] };
  };
  baziSynastry: {
    dayMasterRelation: string;
    naYinMatch: string;
    yongShenComplement: boolean;
    sixClashes: string[];
    score: number;
  };
  ziweiSynastry: {
    spousePalaceCross: string[];
    sihuaInteraction: string[];
    score: number;
  };
  /** 七政四余合盘（R7 新增：行星相位/命度主五行/入对方宫位） */
  qizhengSynastry?: {
    aspects: string[];
    crossHouse: string[];
    mingDuRelation: string;
    mingGongRelation: string;
    shenDuNote: string;
    score: number;
    stats: { he: number; gong: number; chong: number; xing: number };
    dimensions: { attraction: number; harmony: number; growth: number };
    basis: string[];
  };
  /** 紫微深层合盘（R7 新增：命宫对调/四化交集/福德子女） */
  ziweiDeepSynastry?: {
    crossPalace: string[];
    mingGongSwap: string[];
    sihuaIntersection: string[];
    starCollisions: string[];
    spiritChildren: string[];
    score: number;
    dimensions: { emotion: number; spirit: number; wealth: number; progeny: number };
    basis: string[];
  };
  /** 紫微十二宫落点合参（G7.3b）：以甲方盘为底，乙方星曜按命宫对齐映射 */
  palaceOverlay: PalaceOverlayEntry[];
  summary: string;
}

/** 十二宫落点条目（甲方盘每一地支宫） */
export interface PalaceOverlayEntry {
  /** 地支宫索引 0-11 */
  index: number;
  /** 地支名 */
  dizhi: string;
  /** 甲方事项宫名 */
  palaceName: string;
  /** 甲方主星 */
  aMain: string[];
  /** 甲方辅星 */
  aAux: string[];
  /** 乙方主星（按命宫对齐映射至甲方盘位） */
  bMain: string[];
  /** 乙方辅星 */
  bAux: string[];
  /** 乙方关键宫落此位（命宫/夫妻宫/福德宫/官禄宫/财帛宫/迁移宫） */
  bKeyPalaces: string[];
  /** 甲方命宫是否在此 */
  isAMingGong: boolean;
  /** 关联说明文案 */
  relation: string;
}

interface ResolvedLocation {
  longitude: number;
  latitude: number;
  timeZone: string;
}

const ELEMENTS = ["木", "火", "土", "金", "水"] as const;
type Wuxing = (typeof ELEMENTS)[number];

const SHENG: Record<Wuxing, Wuxing> = {
  木: "火",
  火: "土",
  土: "金",
  金: "水",
  水: "木",
};

const KE: Record<Wuxing, Wuxing> = {
  木: "土",
  土: "水",
  水: "火",
  火: "金",
  金: "木",
};

const STEM_COMBINE: Record<string, string> = {
  甲: "己",
  己: "甲",
  乙: "庚",
  庚: "乙",
  丙: "辛",
  辛: "丙",
  丁: "壬",
  壬: "丁",
  戊: "癸",
  癸: "戊",
};

const STEM_CLASH: Record<string, string | undefined> = {
  甲: "庚",
  庚: "甲",
  乙: "辛",
  辛: "乙",
  丙: "壬",
  壬: "丙",
  丁: "癸",
  癸: "丁",
};

const HARM_MAP: Record<string, string> = {
  子: "未",
  未: "子",
  丑: "午",
  午: "丑",
  寅: "巳",
  巳: "寅",
  卯: "辰",
  辰: "卯",
  申: "亥",
  亥: "申",
  酉: "戌",
  戌: "酉",
};

const PO_MAP: Record<string, string> = {
  子: "酉",
  酉: "子",
  丑: "辰",
  辰: "丑",
  寅: "亥",
  亥: "寅",
  卯: "午",
  午: "卯",
  巳: "申",
  申: "巳",
  未: "戌",
  戌: "未",
};

const NAYIN_ELEMENT_MAP: Record<string, Wuxing> = {
  金: "金",
  木: "木",
  水: "水",
  火: "火",
  土: "土",
};

function isWuxing(value: string): value is Wuxing {
  return (ELEMENTS as readonly string[]).includes(value);
}

function resolveLocation(birthPlace?: string): ResolvedLocation {
  if (birthPlace) {
    const matched = CITY_PRESETS.find((c) => birthPlace.includes(c.name.split(" ")[0]));
    if (matched) {
      return {
        longitude: matched.lng,
        latitude: matched.lat,
        timeZone: "Asia/Shanghai",
      };
    }
  }
  return {
    longitude: DEFAULT_LONGITUDE,
    latitude: DEFAULT_LATITUDE,
    timeZone: "Asia/Shanghai",
  };
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function dateToLocalString(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function getHourBranchIndex(date: Date): number {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const decimal = hour + minute / 60;
  // 23:00-01:00 为子时，依此类推
  if (decimal >= 23 || decimal < 1) return 0;
  if (decimal < 3) return 1;
  if (decimal < 5) return 2;
  if (decimal < 7) return 3;
  if (decimal < 9) return 4;
  if (decimal < 11) return 5;
  if (decimal < 13) return 6;
  if (decimal < 15) return 7;
  if (decimal < 17) return 8;
  if (decimal < 19) return 9;
  if (decimal < 21) return 10;
  return 11;
}

function getNayinElement(nayin: string): Wuxing | null {
  for (let i = nayin.length - 1; i >= 0; i--) {
    const char = nayin[i];
    if (char && isWuxing(char)) return char;
  }
  return null;
}

function getChartElementScores(chart: BaziChart): Record<Wuxing, number> {
  const scores: Record<Wuxing, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  for (const p of pillars) {
    if (isWuxing(p.elementGan)) scores[p.elementGan] += 1;
    if (isWuxing(p.elementZhi)) scores[p.elementZhi] += 1;
    const hidden = ZHI_CANG_GAN[p.zhi] || [];
    for (const hg of hidden) {
      const el = FIVE_ELEMENTS[hg as keyof typeof FIVE_ELEMENTS];
      if (isWuxing(el)) scores[el] += 0.5;
    }
  }
  return scores;
}

function getYongShenAndJiShen(chart: BaziChart): { yongShen: Wuxing; jiShen: Wuxing } {
  const scores = getChartElementScores(chart);
  let yongShen: Wuxing = "木";
  let jiShen: Wuxing = "木";
  let minScore = Number.POSITIVE_INFINITY;
  let maxScore = Number.NEGATIVE_INFINITY;
  for (const el of ELEMENTS) {
    const s = scores[el];
    if (s < minScore) {
      minScore = s;
      yongShen = el;
    }
    if (s > maxScore) {
      maxScore = s;
      jiShen = el;
    }
  }
  return { yongShen, jiShen };
}

function scoreDayMasterRelation(a: BaziChart, b: BaziChart): { relation: string; delta: number; analysis: string[] } {
  const aGan = a.day.gan;
  const bGan = b.day.gan;
  const analysis: string[] = [];
  let delta = 0;
  let relation = " neutral";

  if (STEM_COMBINE[aGan] === bGan) {
    relation = `${aGan}${bGan}日主相合`;
    delta += 20;
    analysis.push(`双方日主${aGan}与${bGan}天干相合，情投意合 (+20)`);
  } else if (STEM_CLASH[aGan] === bGan) {
    relation = `${aGan}${bGan}日主相冲`;
    delta -= 15;
    analysis.push(`双方日主${aGan}与${bGan}天干相冲，性格摩擦 (-15)`);
  } else {
    relation = `${aGan}与${bGan}日主平和`;
    analysis.push(`双方日主${aGan}与${bGan}无显著合冲，关系平和`);
  }
  return { relation, delta, analysis };
}

function scoreNayinMatch(a: BaziChart, b: BaziChart): { match: string; delta: number; analysis: string[] } {
  const aEl = getNayinElement(a.year.nayin);
  const bEl = getNayinElement(b.year.nayin);
  const analysis: string[] = [];
  let delta = 0;
  let match = "中性";

  if (!aEl || !bEl) {
    analysis.push("纳音五行无法判定");
    return { match, delta, analysis };
  }

  if (SHENG[aEl] === bEl || SHENG[bEl] === aEl) {
    match = `${a.year.nayin}与${b.year.nayin}相生`;
    delta += 10;
    analysis.push(`年命纳音${a.year.nayin}与${b.year.nayin}相生，家道有助 (+10)`);
  } else if (KE[aEl] === bEl || KE[bEl] === aEl) {
    match = `${a.year.nayin}与${b.year.nayin}相克`;
    delta -= 10;
    analysis.push(`年命纳音${a.year.nayin}与${b.year.nayin}相克，需多包容 (-10)`);
  } else {
    match = `${a.year.nayin}与${b.year.nayin}比和`;
    analysis.push(`年命纳音${a.year.nayin}与${b.year.nayin}五行比和`);
  }
  return { match, delta, analysis };
}

function scoreYongShenComplement(a: BaziChart, b: BaziChart): { complement: boolean; delta: number; analysis: string[] } {
  const aYj = getYongShenAndJiShen(a);
  const bYj = getYongShenAndJiShen(b);
  const analysis: string[] = [];
  const complement = aYj.jiShen === bYj.yongShen || bYj.jiShen === aYj.yongShen;
  let delta = 0;
  if (complement) {
    delta += 15;
    analysis.push(`双方用神互补：甲方所需${aYj.yongShen}得乙方补益，乙方所忌${bYj.jiShen}由甲方化解 (+15)`);
  } else {
    analysis.push(`双方用神互补度一般（甲用神${aYj.yongShen}，乙用神${bYj.yongShen}）`);
  }
  return { complement, delta, analysis };
}

function collectClashesAndHarms(a: BaziChart, b: BaziChart): { items: string[]; delta: number } {
  const items: string[] = [];
  let delta = 0;
  const aPillars = [
    { name: "年柱", ...a.year },
    { name: "月柱", ...a.month },
    { name: "日柱", ...a.day },
    { name: "时柱", ...a.hour },
  ];
  const bPillars = [
    { name: "年柱", ...b.year },
    { name: "月柱", ...b.month },
    { name: "日柱", ...b.day },
    { name: "时柱", ...b.hour },
  ];

  for (const ap of aPillars) {
    for (const bp of bPillars) {
      if (CLASH_MAP[ap.zhi] === bp.zhi) {
        items.push(`甲${ap.name}${ap.ganzhi}冲乙${bp.name}${bp.ganzhi}`);
        delta -= 8;
      }
      if (HARM_MAP[ap.zhi] === bp.zhi) {
        items.push(`甲${ap.name}${ap.ganzhi}害乙${bp.name}${bp.ganzhi}`);
        delta -= 8;
      }
      if (PO_MAP[ap.zhi] === bp.zhi) {
        items.push(`甲${ap.name}${ap.ganzhi}破乙${bp.name}${bp.ganzhi}`);
        delta -= 8;
      }
    }
  }
  return { items: Array.from(new Set(items)), delta };
}

function scoreElementComplement(a: BaziChart, b: BaziChart): { score: number; analysis: string } {
  const aScores = getChartElementScores(a);
  const bScores = getChartElementScores(b);
  let covered = 0;
  for (const el of ELEMENTS) {
    if (aScores[el] > 0 || bScores[el] > 0) covered += 1;
  }
  const score = Math.round((covered / 5) * 20);
  return {
    score,
    analysis: `双方八字五行覆盖 ${covered}/5，互补得分 ${score}/20`,
  };
}

function calculateBaziSynastry(a: BaziChart, b: BaziChart): { result: SynastryResult["baziSynastry"]; analysis: string[]; baseScore: number } {
  const dayMaster = scoreDayMasterRelation(a, b);
  const nayin = scoreNayinMatch(a, b);
  const yongShen = scoreYongShenComplement(a, b);
  const clashHarm = collectClashesAndHarms(a, b);
  const elementComp = scoreElementComplement(a, b);

  let score = 60 + dayMaster.delta + nayin.delta + yongShen.delta + clashHarm.delta + elementComp.score;
  score = Math.max(0, Math.min(100, score));

  const analysis = [
    ...dayMaster.analysis,
    ...nayin.analysis,
    ...yongShen.analysis,
    ...(clashHarm.items.length ? clashHarm.items.map((it) => `${it} (-8)`) : ["无显著六冲六害六破"]),
    elementComp.analysis,
  ];

  return {
    result: {
      dayMasterRelation: dayMaster.relation,
      naYinMatch: nayin.match,
      yongShenComplement: yongShen.complement,
      sixClashes: clashHarm.items,
      score,
    },
    analysis,
    baseScore: score,
  };
}

function findStarPalaceIndex(chart: ZiweiChart, starName: string): number | null {
  for (const p of chart.palaces) {
    if (p.mainStars.includes(starName) || p.auxStars.includes(starName) || p.shaStars.includes(starName)) {
      return p.index;
    }
  }
  return null;
}

function getPalaceIndexByName(chart: ZiweiChart, name: string): number | null {
  const p = chart.palaces.find((x) => x.name === name);
  return p?.index ?? null;
}

function getSpousePalaceMainStars(chart: ZiweiChart): string[] {
  const p = chart.palaces.find((x) => x.name === "夫妻");
  return p ? [...p.mainStars] : [];
}

function scoreSpousePalaceCross(a: ZiweiChart, b: ZiweiChart): { items: string[]; delta: number } {
  const aStars = getSpousePalaceMainStars(a);
  const bStars = getSpousePalaceMainStars(b);
  const items: string[] = [];
  let delta = 0;

  for (const star of aStars) {
    const idxInB = findStarPalaceIndex(b, star);
    if (idxInB !== null && b.palaces[idxInB]?.name === "夫妻") {
      items.push(`甲方夫妻宫主星${star}入乙方夫妻宫`);
    }
  }
  for (const star of bStars) {
    const idxInA = findStarPalaceIndex(a, star);
    if (idxInA !== null && a.palaces[idxInA]?.name === "夫妻") {
      items.push(`乙方夫妻宫主星${star}入甲方夫妻宫`);
    }
  }
  if (items.length > 0) delta += 15;
  return { items, delta };
}

function scoreSihuaInteraction(a: ZiweiChart, b: ZiweiChart, aName: string, bName: string): { items: string[]; delta: number } {
  const items: string[] = [];
  let delta = 0;
  const sihuaEntries: { star: string; label: string; scoreDelta: number; targetPalaces: string[] }[] = [
    { star: a.sihua.lu, label: "化禄", scoreDelta: 10, targetPalaces: ["命宫", "夫妻"] },
    { star: a.sihua.ji, label: "化忌", scoreDelta: -12, targetPalaces: ["命宫"] },
  ];

  for (const entry of sihuaEntries) {
    const idx = findStarPalaceIndex(a, entry.star);
    if (idx === null) continue;
    const targetName = b.palaces[idx]?.name;
    if (targetName && entry.targetPalaces.includes(targetName)) {
      items.push(`${aName}${entry.label}星${entry.star}飞入${bName}${targetName}宫`);
      delta += entry.scoreDelta;
    }
  }
  return { items, delta };
}

function scoreSanFangHarmony(chart: ZiweiChart, palaceName: string): { score: number; description: string } {
  const palace = chart.palaces.find((p) => p.name === palaceName);
  if (!palace) return { score: 0, description: "" };
  const indices = [palace.index, (palace.index + 4) % 12, (palace.index + 8) % 12, (palace.index + 6) % 12];
  let mainCount = 0;
  let auxCount = 0;
  let shaCount = 0;
  const stars: string[] = [];
  for (const idx of indices) {
    const p = chart.palaces[idx];
    if (!p) continue;
    mainCount += p.mainStars.length;
    auxCount += p.auxStars.length;
    shaCount += p.shaStars.length;
    stars.push(...p.mainStars, ...p.auxStars);
  }
  let score = mainCount * 3 + auxCount * 1.5 - shaCount * 2;
  score = Math.max(0, Math.min(20, score));
  return {
    score,
    description: `${palaceName}三方四正主星${mainCount}颗、辅星${auxCount}颗、煞星${shaCount}颗，调和度${score.toFixed(0)}`,
  };
}

function calculateZiweiSynastry(a: ZiweiChart, b: ZiweiChart): { result: SynastryResult["ziweiSynastry"]; analysis: string[]; baseScore: number } {
  const spouseCross = scoreSpousePalaceCross(a, b);
  const aToB = scoreSihuaInteraction(a, b, "甲方", "乙方");
  const bToA = scoreSihuaInteraction(b, a, "乙方", "甲方");
  const spouseHarmonyA = scoreSanFangHarmony(a, "夫妻");
  const spouseHarmonyB = scoreSanFangHarmony(b, "夫妻");

  const items = [...spouseCross.items, ...aToB.items, ...bToA.items];
  let score = 60 + spouseCross.delta + aToB.delta + bToA.delta + spouseHarmonyA.score + spouseHarmonyB.score;
  score = Math.max(0, Math.min(100, score));

  const analysis = [
    ...(spouseCross.items.length
      ? spouseCross.items.map((it) => `${it}，夫妻宫主星互见 (+15)`)
      : ["双方夫妻宫主星无互见"]),
    ...(aToB.items.length || bToA.items.length
      ? [...aToB.items, ...bToA.items].map((it) => `${it}`)
      : ["双方四化飞星未明显落入对方命宫/夫妻宫"]),
    `甲方夫妻宫三方四正：${spouseHarmonyA.description}`,
    `乙方夫妻宫三方四正：${spouseHarmonyB.description}`,
  ];

  return {
    result: {
      spousePalaceCross: spouseCross.items,
      sihuaInteraction: items,
      score,
    },
    analysis,
    baseScore: score,
  };
}

function buildCharts(input: SynastryInput): { a: BaziChart; b: BaziChart; za: ZiweiChart; zb: ZiweiChart; qa?: import("./types.ts").AstroChart; qb?: import("./types.ts").AstroChart } {
  const locA = resolveLocation(input.person1.birthPlace);
  const locB = resolveLocation(input.person2.birthPlace);

  const dateStrA = dateToLocalString(input.person1.birthDate);
  const dateStrB = dateToLocalString(input.person2.birthDate);

  const genderA = input.person1.gender === "male" ? "男" : "女";
  const genderB = input.person2.gender === "male" ? "男" : "女";

  const a = calculateBazi(dateStrA, locA.longitude, locA.latitude, locA.timeZone, genderA, true);
  const b = calculateBazi(dateStrB, locB.longitude, locB.latitude, locB.timeZone, genderB, true);

  // B591：农历转换升级 solarToLunar（精确历表 1900-2100 含闰月，单源 date_selection_engine）——
  // 原 approxLunarDate 29.53 天估算可差 1-2 天，紫微命宫/五行局/安星错位（B589/B590 同类）；
  // 闰月经 isLeapMonth 走 calculateZiweiChart 内部 adjustLeapMonth split 策略（单源）。
  const lunarA = solarToLunar(input.person1.birthDate);
  const lunarB = solarToLunar(input.person2.birthDate);

  const za = calculateZiweiChart({
    lunarYear: lunarA.year,
    lunarMonth: lunarA.month,
    lunarDay: lunarA.day,
    hour: getHourBranchIndex(input.person1.birthDate),
    isLeapMonth: lunarA.isLeap,
    yearGan: a.year.gan,
    yearZhi: a.year.zhi,
    gender: input.person1.gender,
  });
  const zb = calculateZiweiChart({
    lunarYear: lunarB.year,
    lunarMonth: lunarB.month,
    lunarDay: lunarB.day,
    hour: getHourBranchIndex(input.person2.birthDate),
    isLeapMonth: lunarB.isLeap,
    yearGan: b.year.gan,
    yearZhi: b.year.zhi,
    gender: input.person2.gender,
  });

  // 七政四余排盘（R7）：默认古籍配置，异常时降级 null（不阻塞主流程）
  let qa: import("./types.ts").AstroChart | undefined;
  let qb: import("./types.ts").AstroChart | undefined;
  try {
    const defaultConfig: SystemVersionConfig = {
      sourceEdition: "XMSY_V1_GUJI",
      siyuAlgorithm: "GEOCENTRIC_CORRECTED",
      mansionSystem: "CLASSICAL_LIMIT",
      dayNightPrecision: true,
    };
    qa = generateAstroChart(dateStrA, locA.longitude, locA.latitude, defaultConfig, locA.timeZone, genderA, "未婚");
    qb = generateAstroChart(dateStrB, locB.longitude, locB.latitude, defaultConfig, locB.timeZone, genderB, "未婚");
  } catch (err) {
    // 七政计算失败不阻塞八字/紫微合盘（降级为 undefined）
    console.warn("[Synastry] qizheng chart failed:", err);
  }

  return { a, b, za, zb, qa, qb };
}

/** 乙方关键宫（命宫/夫妻宫/福德宫/官禄宫/财帛宫/迁移宫）落点标注 */
const KEY_PALACES = ["命宫", "夫妻宫", "福德宫", "官禄宫", "财帛宫", "迁移宫"];

/**
 * 紫微十二宫落点合参（G7.3b）
 * 以甲方盘十二地支宫为底图：甲方星曜原位展示；
 * 乙方盘按「命宫对齐甲方命宫」平移映射，输出乙方每宫星曜与关键宫落点。
 */
export function buildPalaceOverlay(za: ZiweiChart, zb: ZiweiChart): PalaceOverlayEntry[] {
  const entries: PalaceOverlayEntry[] = za.palaces.map((p) => ({
    index: p.index,
    dizhi: p.dizhi,
    palaceName: p.name,
    aMain: [...p.mainStars],
    aAux: [...p.auxStars, ...p.shaStars],
    bMain: [],
    bAux: [],
    bKeyPalaces: [],
    isAMingGong: p.index === za.mingGong,
    relation: "",
  }));

  // 乙方盘平移量：命宫对齐甲方命宫
  const offset = (za.mingGong - zb.mingGong + 12) % 12;

  for (const bp of zb.palaces) {
    const target = entries[(bp.index + offset) % 12];
    if (!target) continue;
    target.bMain.push(...bp.mainStars);
    target.bAux.push(...bp.auxStars, ...bp.shaStars);
    if (KEY_PALACES.includes(bp.name)) {
      target.bKeyPalaces.push(`${bp.name}（${bp.dizhi}）`);
    }
  }

  // 关联说明
  for (const e of entries) {
    const parts: string[] = [];
    for (const key of e.bKeyPalaces) {
      const palaceName = key.replace(/（.*）$/, "");
      parts.push(`乙方${palaceName}落甲方${e.palaceName}宫位`);
    }
    const common = e.aMain.filter((s) => e.bMain.includes(s));
    if (common.length > 0) {
      parts.push(`双方同见${common.join("、")}`);
    }
    if (e.isAMingGong) {
      parts.push("甲方命宫");
    }
    e.relation = parts.join("；");
  }

  return entries;
}

function calculateDimensionScores(
  bazi: ReturnType<typeof calculateBaziSynastry>,
  ziwei: ReturnType<typeof calculateZiweiSynastry>,
  a: BaziChart,
  b: BaziChart,
  za: ZiweiChart,
  zb: ZiweiChart
): SynastryResult["dimensions"] {
  const base = bazi.baseScore;
  const zBase = ziwei.baseScore;

  // 感情：八字合婚为主，紫微夫妻宫为辅
  const emotionScore = Math.round((base * 0.55 + zBase * 0.35 + 10) * 0.9);
  const emotionAnalysis = [
    `日主关系：${bazi.result.dayMasterRelation}`,
    `年命纳音：${bazi.result.naYinMatch}`,
    `用神互补：${bazi.result.yongShenComplement ? "是" : "否"}`,
    ...(ziwei.result.spousePalaceCross.length ? ziwei.result.spousePalaceCross : []),
    ...(ziwei.result.sihuaInteraction.length ? ziwei.result.sihuaInteraction.slice(0, 2) : []),
  ];

  // 事业：结合八字财官印与紫微官禄宫
  const careerHarmonyA = scoreSanFangHarmony(za, "官禄");
  const careerHarmonyB = scoreSanFangHarmony(zb, "官禄");
  const careerZiwei = (careerHarmonyA.score + careerHarmonyB.score) * 1.5;
  const careerScore = Math.round((base * 0.4 + careerZiwei * 1.2 + 25) * 0.8);
  const careerAnalysis = [
    `八字合婚基础分 ${bazi.result.score}`,
    careerHarmonyA.description,
    careerHarmonyB.description,
  ];

  // 健康：八字刑冲与紫微疾厄宫
  const healthHarmonyA = scoreSanFangHarmony(za, "疾厄");
  const healthHarmonyB = scoreSanFangHarmony(zb, "疾厄");
  const clashPenalty = bazi.result.sixClashes.length * 5;
  const healthScore = Math.round((base * 0.35 + (healthHarmonyA.score + healthHarmonyB.score) * 1.5 - clashPenalty + 35) * 0.8);
  const healthAnalysis = [
    `八字刑冲害破：${bazi.result.sixClashes.length} 组`,
    healthHarmonyA.description,
    healthHarmonyB.description,
  ];

  // 财富：八字财星与紫微财帛宫
  const wealthHarmonyA = scoreSanFangHarmony(za, "财帛");
  const wealthHarmonyB = scoreSanFangHarmony(zb, "财帛");
  const wealthScore = Math.round((base * 0.45 + (wealthHarmonyA.score + wealthHarmonyB.score) * 1.3 + 20) * 0.8);
  const wealthAnalysis = [
    `年命纳音配合：${bazi.result.naYinMatch}`,
    wealthHarmonyA.description,
    wealthHarmonyB.description,
  ];

  return {
    emotion: { score: Math.max(0, Math.min(100, emotionScore)), analysis: emotionAnalysis },
    career: { score: Math.max(0, Math.min(100, careerScore)), analysis: careerAnalysis },
    health: { score: Math.max(0, Math.min(100, healthScore)), analysis: healthAnalysis },
    wealth: { score: Math.max(0, Math.min(100, wealthScore)), analysis: wealthAnalysis },
  };
}

export function calculateSynastry(input: SynastryInput): SynastryResult {
  const { a, b, za, zb, qa, qb } = buildCharts(input);
  const bazi = calculateBaziSynastry(a, b);
  const ziwei = calculateZiweiSynastry(za, zb);
  // R7：紫微深层合盘 + 七政四余合盘（异常降级为 undefined，不阻塞主流程）
  let ziweiDeepSynastry: SynastryResult["ziweiDeepSynastry"];
  try {
    const deep = calculateZiweiHepan(za, zb);
    ziweiDeepSynastry = {
      crossPalace: deep.crossPalace,
      mingGongSwap: deep.mingGongSwap,
      sihuaIntersection: deep.sihuaIntersection,
      starCollisions: deep.starCollisions,
      spiritChildren: deep.spiritChildren,
      score: deep.score,
      dimensions: deep.dimensions,
      basis: deep.basis,
    };
  } catch (err) {
    console.warn("[Synastry] ziwei deep hepan failed:", err);
  }
  let qizhengSynastry: SynastryResult["qizhengSynastry"];
  if (qa && qb) {
    try {
      const q = calculateQizhengHepan(qa, qb);
      qizhengSynastry = {
        aspects: q.aspects,
        crossHouse: q.crossHouse,
        mingDuRelation: q.mingDuRelation,
        mingGongRelation: q.mingGongRelation,
        shenDuNote: q.shenDuNote,
        score: q.score,
        stats: q.stats,
        dimensions: q.dimensions,
        basis: q.basis,
      };
    } catch (err) {
      console.warn("[Synastry] qizheng hepan failed:", err);
    }
  }
  const dimensions = calculateDimensionScores(bazi, ziwei, a, b, za, zb);

  const overallScore = Math.round(
    (dimensions.emotion.score + dimensions.career.score + dimensions.health.score + dimensions.wealth.score) / 4
  );

  let summary = "";
  // R7：合盘总分融合七政/紫微深层（若可用）
  const extra = [];
  if (qizhengSynastry) extra.push(qizhengSynastry.score);
  if (ziweiDeepSynastry) extra.push(ziweiDeepSynastry.score);
  const fusedOverall = extra.length > 0
    ? Math.round(overallScore * 0.7 + extra.reduce((s, v) => s + v, 0) / extra.length * 0.3)
    : overallScore;
  // ═══ Phase C 古籍条文接线：合婚经典（吕才合婚书/三元男女合婚/通婚歌诀）═══
  // 证据链特征由合盘结果提取，netAdjustment 限幅 ±10 折入总分（置信乘数内建）
  let classicAdjustment: number = 0;
  try {
    // 最小特征面：extractHehunFeatures 只读 baziSynastry 五字段；
    // 年份取自双方出生日期（供属相合断）
    const partial = {
      baziSynastry: bazi.result,
    } as unknown as SynastryResult;
    const classic = evaluateHehunClassics(
      partial,
      input.person1.birthDate?.getFullYear(),
      input.person2.birthDate?.getFullYear(),
    );
    if (classic.evidences.length > 0 && classic.netAdjustment !== 0) {
      classicAdjustment = Math.max(-10, Math.min(10, classic.netAdjustment));
    }
  } catch (err) {
    console.warn('[Synastry] 合婚古籍证据链评估失败，已跳过：', err);
  }
  const finalOverall = Math.max(0, Math.min(100, fusedOverall + classicAdjustment));

  if (finalOverall >= 85) {
    summary = `双方合盘极佳（${finalOverall} 分）。八字日主有情、纳音相生，紫微夫妻宫与四化互动良好${qizhengSynastry ? `，七政相位多吉（${qizhengSynastry.score}分）` : ""}，宜携手共进。`;
  } else if (finalOverall >= 70) {
    summary = `双方合盘良好（${finalOverall} 分）。总体缘分深厚${qizhengSynastry ? `，七政和谐度${qizhengSynastry.score}分` : ""}，部分宫位或五行存在小摩擦，沟通即可化解。`;
  } else if (finalOverall >= 55) {
    summary = `双方合盘中等（${finalOverall} 分）。有互补之处，也存在刑冲与用神不调，需要相互包容与后天调理。`;
  } else {
    summary = `双方合盘偏低（${finalOverall} 分）。八字与紫微均显示较多冲突与能量耗散，建议审慎对待、深入沟通。`;
  }

  // B2578b：传统八字合婚九维（try-catch 保护，失败不阻塞合盘主流程）
  let hehunResult: HehunResult | undefined;
  try {
    hehunResult = analyzeHehun(a, b);
  } catch (err) {
    console.warn('[synastry] 合婚九维计算异常:', err);
  }

  return {
    overallScore: finalOverall,
    hehun: hehunResult,
    dimensions,
    baziSynastry: bazi.result,
    ziweiSynastry: ziwei.result,
    palaceOverlay: buildPalaceOverlay(za, zb),
    qizhengSynastry,
    ziweiDeepSynastry,
    summary,
    /** Phase C：古籍条文调整量（限幅 ±10；0=无命中或未触发） */
    classicAdjustment,
  };
}
