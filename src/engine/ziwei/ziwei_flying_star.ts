/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数多层飞星四化系统
 *
 * 四化是紫微斗数的核心灵魂。本模块实现：
 * 1. 本命四化（年干四化，已在排盘中安放，此处整合）
 * 2. 大限飞星：大限宫干 → 四化落宫
 * 3. 流年飞星：流年天干 → 四化落宫
 * 4. 流月飞星：流月天干 → 四化落宫
 * 5. 自化 / 互化 / 交驰 判定
 *
 * 飞星四化原理：
 *   宫干产生四化（化禄、化权、化科、化忌），四化飞入对应星曜所在宫位，
 *   影响该宫位的事项。多层四化叠加形成吉凶判断。
 */

import type { ZiweiChart } from "./ziwei_engine.ts";
import { findStarPalaceIndex } from './ziwei_chart_query.ts';
import { TIANGAN } from "./ziwei_palace_config.ts";
import {
  SIHUA_TABLE, TIANGAN_INDEX, DIZHI_INDEX,
} from "./ziwei_stars.ts";
import type { SihuaVersion } from "./ziwei_stars.ts";
import { getSihuaTable } from "./ziwei_stars.ts";

// ============================================================================
// 接口定义
// ============================================================================

/** 四化类型 */
export type SihuaType = "化禄" | "化权" | "化科" | "化忌";

/** 单层飞星结果 */
export interface FlyingStarLayer {
  level: "natal" | "daxian" | "liunian" | "liuyue" | "liuri" | "liushi";
  sourceGan: string;                              // 起飞天干
  sourceLabel: string;                            // 起飞来源描述
  sihua: { lu: string; quan: string; ke: string; ji: string }; // 四化落星
  /** 四化落入的宫位索引 */
  palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }>;
}

/** 自化/互化/交驰交互 */
export interface StarInteraction {
  type: "self_transform" | "inter_transform" | "exchange";
  huaType: SihuaType;
  star: string;
  fromLevel: string;
  toLevel: string;
  palace: number;
  description: string;
  effect: "auspicious" | "neutral" | "inauspicious";
  detail: string;
}

/** 多层飞星四化综合结果 */
export interface MultiLevelFlyingStar {
  natal: FlyingStarLayer;
  daxian: FlyingStarLayer | null;
  liunian: FlyingStarLayer | null;
  liuyue: FlyingStarLayer | null;
  liuri: FlyingStarLayer | null;
  liushi: FlyingStarLayer | null;
  interactions: StarInteraction[];
  summary: string;
}

// ============================================================================
// 辅助函数
// ============================================================================

/** 取模运算 */
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 根据年干获取某宫位的天干
 * 使用五虎遁法：从寅宫起，按年干定寅月天干，顺行十二宫
 *
 * @param yearGan 年干
 * @param palaceIndex 宫位索引(0-11)
 * @returns 该宫位的天干
 */
export function getPalaceGan(yearGan: string, palaceIndex: number): string {
  const wuhuDunStart: Record<string, number> = {
    "甲": 2, "己": 2, "乙": 4, "庚": 4,
    "丙": 6, "辛": 6, "丁": 8, "壬": 8,
    "戊": 0, "癸": 0,
  };
  // B3985：五虎遁起干缺表 ⇒ 报错（旧写法兜 0=甲：整宫干错位 ⇒ 宫干四化全错）
  const startIdx = wuhuDunStart[yearGan];
  if (startIdx === undefined) throw new Error(`宫干推算失败：年干「${String(yearGan)}」不在五虎遁表内`);
  const offset = mod(palaceIndex - 2, 12);
  const ganIdx = mod(startIdx + offset, 10);
  return TIANGAN[ganIdx];
}

/**
 * 获取命盘中某颗星所在宫位索引
 */
// B1019：同上（共享实现）。

/**
 * 根据天干计算四化落星
 * @param gan 天干
 * @param version 四化版本（默认北派 beipai，可选 zhongzhou / qintian）
 */
export function getSihuaFromGan(
  gan: string,
  version?: SihuaVersion,
): { lu: string; quan: string; ke: string; ji: string } {
  // B2554b：version 缺省时回退北派（古籍口径）；全库 13 处调用已透传
  // chart.sihuaVersion（B949 只修分析模块三处，飞星族 13 处系本批补齐）。
  const table = version ? getSihuaTable(version) : SIHUA_TABLE;
  // B3960: 年干查不到 => **不落甲年四化**（旧写法 `|| table["甲"]` 会把"廉破武阳"当成该年四化）
  return table[gan] ?? { lu: '', quan: '', ke: '', ji: '' };
}

// ============================================================================
// 单层飞星计算
// ============================================================================

/**
 * 计算本命四化层
 * 本命四化由年干产生，已在排盘中安放
 */
export function calcNatalFlyingStar(chart: ZiweiChart): FlyingStarLayer {
  // 本命四化应使用年干（出生年天干），而非命宫天干
  // B3960: 年干缺失 => 空串（不再用甲）
  const gan = chart.yearGanzhi?.[0] || chart.mingGanzhi?.[0] || "";
  const sihua = getSihuaFromGan(gan, chart.sihuaVersion);

  const palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }> = {
    "化禄": buildHuaEntry(chart, sihua.lu),
    "化权": buildHuaEntry(chart, sihua.quan),
    "化科": buildHuaEntry(chart, sihua.ke),
    "化忌": buildHuaEntry(chart, sihua.ji),
  };

  return {
    level: "natal",
    sourceGan: gan,
    sourceLabel: gan ? `本命（年干${gan}）` : '本命（年干未解析，四化未判定）',
    sihua,
    palaceMap,
  };
}

/**
 * 计算大限四化层
 * 大限宫干产生四化，飞入各宫位
 *
 * @param chart 命盘
 * @param daxianIndex 大限序号(0-11)
 */
export function calcDaxianFlyingStar(chart: ZiweiChart, daxianIndex: number): FlyingStarLayer | null {
  const daxian = chart.daxian[daxianIndex];
  if (!daxian) return null;

  const yearGan = chart.yearGanzhi?.[0] || chart.mingGanzhi?.[0] || ""; // B3960
  const palaceGan = getPalaceGan(yearGan, daxian.palace);
  const sihua = getSihuaFromGan(palaceGan, chart.sihuaVersion);

  const palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }> = {
    "化禄": buildHuaEntry(chart, sihua.lu),
    "化权": buildHuaEntry(chart, sihua.quan),
    "化科": buildHuaEntry(chart, sihua.ke),
    "化忌": buildHuaEntry(chart, sihua.ji),
  };

  return {
    level: "daxian",
    sourceGan: palaceGan,
    sourceLabel: `大限${daxian.startAge}-${daxian.endAge}岁（${chart.palaces[daxian.palace]?.name}宫干${palaceGan}）`,
    sihua,
    palaceMap,
  };
}

/**
 * 计算流年四化层
 * 流年天干产生四化
 *
 * @param chart 命盘
 * @param liunianGan 流年天干
 */
export function calcLiunianFlyingStar(chart: ZiweiChart, liunianGan: string): FlyingStarLayer {
  const sihua = getSihuaFromGan(liunianGan, chart.sihuaVersion);

  const palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }> = {
    "化禄": buildHuaEntry(chart, sihua.lu),
    "化权": buildHuaEntry(chart, sihua.quan),
    "化科": buildHuaEntry(chart, sihua.ke),
    "化忌": buildHuaEntry(chart, sihua.ji),
  };

  return {
    level: "liunian",
    sourceGan: liunianGan,
    sourceLabel: `流年（天干${liunianGan}）`,
    sihua,
    palaceMap,
  };
}

/**
 * 计算流月四化层
 * 流月天干产生四化
 *
 * @param chart 命盘
 * @param liuyueGan 流月天干
 */
export function calcLiuyueFlyingStar(chart: ZiweiChart, liuyueGan: string): FlyingStarLayer {
  const sihua = getSihuaFromGan(liuyueGan, chart.sihuaVersion);

  const palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }> = {
    "化禄": buildHuaEntry(chart, sihua.lu),
    "化权": buildHuaEntry(chart, sihua.quan),
    "化科": buildHuaEntry(chart, sihua.ke),
    "化忌": buildHuaEntry(chart, sihua.ji),
  };

  return {
    level: "liuyue",
    sourceGan: liuyueGan,
    sourceLabel: `流月（天干${liuyueGan}）`,
    sihua,
    palaceMap,
  };
}

/**
 * 计算流日四化层
 * 流日天干产生四化
 *
 * 【B1098 古籍考证】《紫微斗数全书》正典无「流日四化」排盘规则——正文仅有
 * 「更须看月值恶杀，日值恶杀，加凑大小岁、月日时五者，参详吉凶推断」的
 * 参详思想；本函数为后世飞星派口径（如实标注，不冒称全书正典）。
 *
 * @param chart 命盘
 * @param dayGan 流日天干
 */
export function calcLiuriFlyingStar(chart: ZiweiChart, dayGan: string): FlyingStarLayer {
  const sihua = getSihuaFromGan(dayGan, chart.sihuaVersion);

  const palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }> = {
    "化禄": buildHuaEntry(chart, sihua.lu),
    "化权": buildHuaEntry(chart, sihua.quan),
    "化科": buildHuaEntry(chart, sihua.ke),
    "化忌": buildHuaEntry(chart, sihua.ji),
  };

  return {
    level: "liuri",
    sourceGan: dayGan,
    sourceLabel: `流日（天干${dayGan}）`,
    sihua,
    palaceMap,
  };
}

/**
 * 计算流时四化层
 * 流时天干产生四化
 *
 * 【B1098 古籍考证】《紫微斗数全书》全书仅现代注解提及「流月流日流时参详」，
 * 正文无流时四化排盘规则——本函数为后世飞星派预留 API，当前零调用
 * （诚实省略；接线需古籍依据 + 时辰级 UI，P2 待确认）。
 *
 * @param chart 命盘
 * @param hourGan 流时天干
 */
export function calcLiushiFlyingStar(chart: ZiweiChart, hourGan: string): FlyingStarLayer {
  const sihua = getSihuaFromGan(hourGan, chart.sihuaVersion);

  const palaceMap: Record<SihuaType, { star: string; palace: number; palaceName: string }> = {
    "化禄": buildHuaEntry(chart, sihua.lu),
    "化权": buildHuaEntry(chart, sihua.quan),
    "化科": buildHuaEntry(chart, sihua.ke),
    "化忌": buildHuaEntry(chart, sihua.ji),
  };

  return {
    level: "liushi",
    sourceGan: hourGan,
    sourceLabel: `流时（天干${hourGan}）`,
    sihua,
    palaceMap,
  };
}

/** 构建四化落宫条目 */
function buildHuaEntry(chart: ZiweiChart, star: string): { star: string; palace: number; palaceName: string } {
  const palace = findStarPalaceIndex(chart, star);
  return {
    star,
    palace,
    palaceName: palace >= 0 ? chart.palaces[palace].name : "未知",
  };
}

// ============================================================================
// 自化 / 互化 / 交驰 判定
// ============================================================================

/**
 * 判定多层飞星之间的交互关系
 *
 * - 自化：某宫位飞出的四化又落回本宫（自作自受）
 * - 互化：两层飞星的四化互相飞入对方的源宫（互相影响）
 * - 交驰：不同层同类型四化落在不同宫位（吉凶交驰）
 */
export function detectInteractions(
  natal: FlyingStarLayer,
  daxian: FlyingStarLayer | null,
  liunian: FlyingStarLayer | null,
  liuyue: FlyingStarLayer | null,
  chart: ZiweiChart,
  liuri?: FlyingStarLayer | null,
  liushi?: FlyingStarLayer | null,
): StarInteraction[] {
  const interactions: StarInteraction[] = [];
  const layers: { layer: FlyingStarLayer; name: string }[] = [
    { layer: natal, name: "本命" },
  ];
  if (daxian) layers.push({ layer: daxian, name: "大限" });
  if (liunian) layers.push({ layer: liunian, name: "流年" });
  if (liuyue) layers.push({ layer: liuyue, name: "流月" });
  if (liuri) layers.push({ layer: liuri, name: "流日" });
  if (liushi) layers.push({ layer: liushi, name: "流时" });

  const huaTypes: SihuaType[] = ["化禄", "化权", "化科", "化忌"];

  // --- 自化检测：四化落回起飞宫 ---
  for (const { layer, name } of layers) {
    // 起飞宫 = 该层源干所在宫
    const sourcePalace = findGanPalace(chart, layer.sourceGan);
    if (sourcePalace < 0) continue;

    for (const hua of huaTypes) {
      const entry = layer.palaceMap[hua];
      if (entry.palace === sourcePalace) {
        interactions.push({
          type: "self_transform",
          huaType: hua,
          star: entry.star,
          fromLevel: name,
          toLevel: name,
          palace: sourcePalace,
          description: `${name}${hua}（${entry.star}）自化，落回${chart.palaces[sourcePalace].name}宫`,
          effect: hua === "化忌" ? "inauspicious" : hua === "化禄" ? "auspicious" : "neutral",
          detail: selfTransformDetail(hua, entry.star, chart.palaces[sourcePalace].name),
        });
      }
    }
  }

  // --- 互化检测：两层飞星互相飞入对方源宫 ---
  for (let i = 0; i < layers.length; i++) {
    for (let j = i + 1; j < layers.length; j++) {
      const a = layers[i];
      const b = layers[j];
      const aPalace = findGanPalace(chart, a.layer.sourceGan);
      const bPalace = findGanPalace(chart, b.layer.sourceGan);

      for (const hua of huaTypes) {
        const aHua = a.layer.palaceMap[hua];
        const bHua = b.layer.palaceMap[hua];
        // A的化飞入B的源宫，且B的化飞入A的源宫
        if (aHua.palace === bPalace && bHua.palace === aPalace && aPalace >= 0 && bPalace >= 0) {
          interactions.push({
            type: "inter_transform",
            huaType: hua,
            star: `${aHua.star}↔${bHua.star}`,
            fromLevel: a.name,
            toLevel: b.name,
            palace: aPalace,
            description: `${a.name}与${b.name}${hua}互化（${aHua.star}↔${bHua.star}）`,
            effect: hua === "化忌" ? "inauspicious" : "auspicious",
            detail: interTransformDetail(hua, a.name, b.name, aHua.star, bHua.star),
          });
        }
      }
    }
  }

  // --- 交驰检测：同类型四化在不同层落在不同宫 ---
  for (const hua of huaTypes) {
    const seen: { layer: string; star: string; palace: number }[] = [];
    for (const { layer, name } of layers) {
      const entry = layer.palaceMap[hua];
      seen.push({ layer: name, star: entry.star, palace: entry.palace });
    }
    // 如果有多层同类型四化落在不同宫
    const uniquePalaces = new Set(seen.filter((s) => s.palace >= 0).map((s) => s.palace));
    if (uniquePalaces.size >= 2) {
      const validSeen = seen.filter((s) => s.palace >= 0);
      interactions.push({
        type: "exchange",
        huaType: hua,
        star: validSeen.map((s) => s.star).join("、"),
        fromLevel: validSeen.map((s) => s.layer).join("、"),
        toLevel: "多宫",
        palace: validSeen[0].palace,
        description: `${hua}交驰：${validSeen.map((s) => `${s.layer}(${s.star}→${chart.palaces[s.palace]?.name})`).join("，")}`,
        effect: hua === "化忌" ? "inauspicious" : "auspicious",
        detail: exchangeDetail(hua, validSeen, chart),
      });
    }
  }

  return interactions;
}

/** 根据天干找到其所在宫位（通过宫干推算） */
function findGanPalace(chart: ZiweiChart, gan: string): number {
  const yearGan = chart.yearGanzhi?.[0] || chart.mingGanzhi?.[0] || ""; // B3960
  for (let i = 0; i < 12; i++) {
    const palaceGan = getPalaceGan(yearGan, i);
    if (palaceGan === gan) return i;
  }
  return -1;
}

function selfTransformDetail(hua: SihuaType, star: string, palaceName: string): string {
  const map: Record<SihuaType, string> = {
    "化禄": `${palaceName}宫自化禄（${star}），财来财去，得而复失，需注意理财`,
    "化权": `${palaceName}宫自化权（${star}），权力欲强，事必躬亲，易劳累`,
    "化科": `${palaceName}宫自化科（${star}），虚名虚利，表面风光内在空`,
    "化忌": `${palaceName}宫自化忌（${star}），自寻烦恼，事与愿违，需修身养性`,
  };
  return map[hua];
}

function interTransformDetail(hua: SihuaType, a: string, b: string, starA: string, starB: string): string {
  if (hua === "化忌") {
    return `${a}与${b}化忌互化（${starA}↔${starB}），双重煞气交汇，此期间该宫事项极为不利`;
  }
  return `${a}与${b}${hua}互化（${starA}↔${starB}），吉力加倍，此期间该宫事项大吉`;
}

function exchangeDetail(
  hua: SihuaType,
  entries: { layer: string; star: string; palace: number }[],
  chart: ZiweiChart,
): string {
  const huaEffect = hua === "化忌" ? "煞气" : "吉力";
  const palaces = entries.map((e) => chart.palaces[e.palace]?.name).join("、");
  return `${hua}交驰多宫（${palaces}），${huaEffect}分散但影响范围广，需综合判断各宫吉凶`;
}

// ============================================================================
// 多层飞星综合计算
// ============================================================================

/**
 * 计算多层飞星四化
 *
 * @param chart 命盘
 * @param daxianIndex 当前大限序号(0-11)
 * @param liunianGan 流年天干
 * @param liuyueGan 流月天干（可选）
 * @param dayGan 流日天干（可选）
 * @param hourGan 流时天干（可选）
 */
export function calcMultiLevelFlyingStar(
  chart: ZiweiChart,
  daxianIndex: number,
  liunianGan: string,
  liuyueGan?: string,
  dayGan?: string,
  hourGan?: string,
): MultiLevelFlyingStar {
  const natal = calcNatalFlyingStar(chart);
  const daxian = calcDaxianFlyingStar(chart, daxianIndex);
  const liunian = calcLiunianFlyingStar(chart, liunianGan);
  const liuyue = liuyueGan ? calcLiuyueFlyingStar(chart, liuyueGan) : null;
  const liuri = dayGan ? calcLiuriFlyingStar(chart, dayGan) : null;
  const liushi = hourGan ? calcLiushiFlyingStar(chart, hourGan) : null;

  const interactions = detectInteractions(natal, daxian, liunian, liuyue, chart, liuri, liushi);

  // 生成摘要
  const auspicious = interactions.filter((i) => i.effect === "auspicious").length;
  const inauspicious = interactions.filter((i) => i.effect === "inauspicious").length;
  let summary: string;
  if (inauspicious > auspicious + 2) {
    summary = `飞星四化综合偏凶：吉${auspicious}凶${inauspicious}，煞气较重，需谨慎行事`;
  } else if (auspicious > inauspicious + 2) {
    summary = `飞星四化综合偏吉：吉${auspicious}凶${inauspicious}，吉力充沛，把握机遇`;
  } else {
    summary = `飞星四化吉凶参半：吉${auspicious}凶${inauspicious}，平稳中求发展`;
  }

  return { natal, daxian, liunian, liuyue, liuri, liushi, interactions, summary };
}

// ============================================================================
// 四化叠加效应分析
// ============================================================================

/**
 * 分析某宫位受到的多层四化影响
 */
export interface PalaceHuaInfluence {
  palace: number;
  palaceName: string;
  influences: {
    level: string;
    huaType: SihuaType;
    star: string;
    effect: "auspicious" | "neutral" | "inauspicious";
  }[];
  netEffect: "auspicious" | "neutral" | "inauspicious";
  description: string;
}

/**
 * 获取某宫位受到的所有四化影响
 */
export function getPalaceHuaInfluence(
  chart: ZiweiChart,
  flyingStar: MultiLevelFlyingStar,
  palaceIndex: number,
): PalaceHuaInfluence {
  const influences: PalaceHuaInfluence["influences"] = [];
  const layers: { layer: FlyingStarLayer; name: string }[] = [
    { layer: flyingStar.natal, name: "本命" },
  ];
  if (flyingStar.daxian) layers.push({ layer: flyingStar.daxian, name: "大限" });
  if (flyingStar.liunian) layers.push({ layer: flyingStar.liunian, name: "流年" });
  if (flyingStar.liuyue) layers.push({ layer: flyingStar.liuyue, name: "流月" });
  if (flyingStar.liuri) layers.push({ layer: flyingStar.liuri, name: "流日" });
  if (flyingStar.liushi) layers.push({ layer: flyingStar.liushi, name: "流时" });

  const huaTypes: SihuaType[] = ["化禄", "化权", "化科", "化忌"];

  for (const { layer, name } of layers) {
    for (const hua of huaTypes) {
      const entry = layer.palaceMap[hua];
      if (entry.palace === palaceIndex) {
        influences.push({
          level: name,
          huaType: hua,
          star: entry.star,
          effect: hua === "化忌" ? "inauspicious" : hua === "化禄" ? "auspicious" : hua === "化权" ? "auspicious" : "neutral",
        });
      }
    }
  }

  // 计算净效应
  const auspicious = influences.filter((i) => i.effect === "auspicious").length;
  const inauspicious = influences.filter((i) => i.effect === "inauspicious").length;
  let netEffect: "auspicious" | "neutral" | "inauspicious";
  if (inauspicious > auspicious) {
    netEffect = "inauspicious";
  } else if (auspicious > inauspicious) {
    netEffect = "auspicious";
  } else {
    netEffect = "neutral";
  }

  const palaceName = chart.palaces[palaceIndex]?.name || "未知";
  const desc = influences.length === 0
    ? `${palaceName}宫无四化飞入`
    : `${palaceName}宫受${influences.length}重四化影响：${influences.map((i) => `${i.level}${i.huaType}`).join("、")}`;

  return {
    palace: palaceIndex,
    palaceName,
    influences,
    netEffect,
    description: desc,
  };
}
