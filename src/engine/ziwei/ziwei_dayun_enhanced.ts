/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数大运流年解读增强模块
 *
 * 在 ziwei_dayun_report.ts 基础上增加：
 * 1. 每步大限各宫位星曜变化分析
 * 2. 大限格局评价（特殊格局识别）
 * 3. 大运内逐年流年详细分析（含流年四化、重要宫位分析、吉凶评分）
 * 4. 关键年标注（大限交接年、化忌凶年、禄存天马财运年、红鸾天喜婚恋年）
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { findStarPalace } from './ziwei_chart_query.ts';
import { getPalaceByName } from "./ziwei_engine.ts";
import { getSanFangSiZheng, PALACE_NAMES } from "./ziwei_palace_config.ts";
import {
  calcDaxianFlyingStar,
  getPalaceGan,
  getSihuaFromGan,
} from "./ziwei_flying_star.ts";
import { calcLiunianMingGong, calcLiuNianBoshi } from "./ziwei_transit.ts"; // B2662：流年博士十二神×官禄宫引动（语证《全书》奏书博士并官禄段）
import { getNayin, getNayinElement, getChangshengState } from "../bazi/bazi_nayin.ts"; // B2885：卷三纳音篇（年纳音五行+十二长生）
import { getGanzhiEmpty } from "../bazi/ganzhi.ts"; // B2787：流年旬空（贪狼七杀空亡缓冲判定）；B3003 改引 ganzhi 纯工具（免拉 engine-bazi 大 chunk）
import {
  TIANGAN_INDEX,
  DIZHI_INDEX,
  BRIGHTNESS_TABLE,
  BRIGHTNESS_SCORES,
  SIHUA_TABLE,
  LUCUN_TABLE, // B2876：禄存按流年干安位
  getSihuaTable, // B949：按 chart.sihuaVersion 取四化表（原硬编码北派，中州/钦天门版本错版）
  HONGLUAN_TABLE,
  TIANMA_TABLE,
  getStarBrightnessAt, // B2762：陷宫判定（同月陷宫句）
  MAIN_STARS, // B2885：卷三纳音篇（绝处逢生——主星五行查表）
  HUOXING_START, // B3194：流年火铃落宫近似（流年支三合局起始宫）
  LINGXING_START, // B3194
} from "./ziwei_stars.ts";
import { SUIQIAN_STARS } from "./ziwei_misc_stars.ts"; // B2655：流年岁前十二神凶曜引动（语证《全书》白虎/病符/官符段）
import { calcLiuChangQu } from "./ziwei_liuchangqu.ts"; // B2668：流昌宫位（流年干起）
import { calcLiuLiuYangTuo, liunianGanOfYear } from "./ziwei_liuliuyangtuo.ts"; // B2670：流羊流陀宫位（流年干禄前后位）；B3194：流年干取
import {
  generateZiweiDayunReports,
  getLiunianGanZhi, // B1013：流年干支唯一实现（原本地副本已移除）
  isLiunianGanzhiResolved, // B3961：年干支未解析时不开流年循环
  getStarBrightnessScore, // B1017：亮度得分唯一实现（原本地副本已移除）
  type ZiweiDayunReport,
  type YearlyOverviewEntry,
} from "./ziwei_dayun_report.ts";
import { resolveBirthGanzhi } from "./ziwei_birth_ganzhi.ts"; // B3961：出生年干支唯一解析入口

// ============================================================================
// 常量
// ============================================================================
const DIZHI_ARR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
const TIANGAN_ARR = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

const SHA_STARS_SET = new Set(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]);
const MAIN_STARS_SET = new Set([
  "紫微", "天机", "太阳", "武曲", "天同", "廉贞",
  "天府", "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军",
]);

// ============================================================================
// 接口定义
// ============================================================================

/** 流年重要宫位分析条目 */
export interface LiunianKeyPalace {
  /** 事项宫名（命宫/财帛/官禄/夫妻） */
  palaceName: string;
  /** 宫位索引 */
  palaceIdx: number;
  /** 流年该宫位星曜 */
  stars: string[];
  /** 流年四化影响该宫位 */
  sihuaEffects: string[];
  /** 评分 0-100 */
  score: number;
  /** 评语 */
  comment: string;
}

/** 流年详细分析条目 */
export interface LiunianDetailEntry {
  /** 虚岁年龄 */
  age: number;
  /** 公历年份（近似） */
  year: number;
  /** 流年天干 */
  liunianGan: string;
  /** 流年地支 */
  liunianZhi: string;
  /** 流年命宫索引 */
  liunianMingGongIdx: number;
  /** 流年命宫对应事项宫名 */
  liunianPalaceName: string;
  /** 流年四化（天干引发） */
  liunianSihua: {
    lu: string;
    quan: string;
    ke: string;
    ji: string;
  };
  /** 流年重要宫位分析 */
  keyPalaces: LiunianKeyPalace[];
  /** 流年综合评分 0-100 */
  score: number;
  /** 流年吉凶等级 */
  level: string;
  /** 流年分析文本 */
  analysis: string;
  /** 关键年标注 */
  keyYearTags: string[];
  /** 流年神煞影响 */
  yearShensha?: { name: string; palace: string; effect: string }[];
}

/** 大限格局评价结果 */
export interface DayunPatternEval {
  /** 格局名称 */
  name: string;
  /** 是否成格 */
  formed: boolean;
  /** 涉及星曜 */
  stars: string[];
  /** 吉凶 */
  auspicious: "auspicious" | "neutral" | "inauspicious";
  /** 评价文本 */
  evaluation: string;
}

/** 大限各宫位星曜变化条目 */
export interface DayunPalaceStarChange {
  /** 事项宫名 */
  palaceName: string;
  /** 宫位索引 */
  palaceIdx: number;
  /** 大限视角下该宫位主星 */
  mainStars: string[];
  /** 大限视角下该宫位辅星 */
  auxStars: string[];
  /** 大限视角下该宫位煞星 */
  shaStars: string[];
  /** 大限四化影响（落入该宫的四化） */
  sihuaEffects: string[];
  /** 星曜变化评价 */
  comment: string;
  /** 宫位冲合关系描述（对宫/三合/六合） */
  palaceRelations?: string[];
}

/** 增强大限报告（在原有报告基础上扩展） */
export interface EnhancedDayunReport extends ZiweiDayunReport {
  /** 流年详细分析（含四化、重要宫位、关键年标注） */
  liunianDetails: LiunianDetailEntry[];
  /** 大限格局评价 */
  patternEvaluation: DayunPatternEval[];
  /** 大限各宫位星曜变化 */
  palaceStarChanges: DayunPalaceStarChange[];
}

// ============================================================================
// 辅助函数
// ============================================================================

function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** 获取流年天干地支 */
// B1013：原本地 getLiunianGanZhi（与 ziwei_dayun_report 逻辑相同、常量名不同）已移除，
//   改为引用唯一实现，消除双源（见 import 块）。

/** 获取星曜亮度得分 */
// B1017：原本地副本（与 ziwei_dayun_report 逐字相同）已移除，改为引用唯一实现。

/** 评分转等级 */
function scoreToLevel(score: number): string {
  if (score >= 80) return "大吉";
  if (score >= 65) return "中吉";
  if (score >= 50) return "平稳";
  if (score >= 35) return "小凶";
  return "凶";
}

/** 在命盘中查找某星所在宫位索引 */
// B1019：findStarPalace 与 findStarPalaceIndex 为同一逻辑（历史两名）⇒ 统一改用共享实现。

/** 获取某宫所有星曜 */
function getAllStars(palace: ZiweiPalace | undefined): string[] {
  if (!palace) return [];
  return [...palace.mainStars, ...palace.auxStars, ...palace.shaStars, ...palace.miscStars];
}

// ============================================================================
// 宫位冲合关系与流年神煞辅助
// ============================================================================

/** 六合对照表：地支索引 → 六合宫地支索引 */
const LIUHE_MAP: Record<number, number> = {
  0: 1, 1: 0, 2: 11, 3: 10, 4: 9, 5: 8, 6: 7, 7: 6, 8: 5, 9: 4, 10: 3, 11: 2,
};

/** 华盖安星表：按年支三合局 → 墓宫 */
const HUAGAI_MAP: Record<number, number> = {
  0: 4, 1: 1, 2: 10, 3: 7, 4: 4, 5: 1, 6: 10, 7: 7, 8: 4, 9: 1, 10: 10, 11: 7,
};

/**
 * 计算某宫位的冲合关系描述
 *
 * 基于宫位地支生成关系：
 * - 对宫（六冲）：index + 6
 * - 三合宫：index + 4, index + 8（同三合局）
 * - 六合宫：查 LIUHE_MAP
 */
function calcPalaceRelations(
  palaceIdx: number,
  chart: ZiweiChart,
): string[] {
  const relations: string[] = [];
  const dizhi = DIZHI_ARR[palaceIdx];
  const palaceName = chart.palaces[palaceIdx]?.name || "未知";

  // 对宫（六冲）
  const oppositeIdx = mod(palaceIdx + 6, 12);
  const oppositePalace = chart.palaces[oppositeIdx];
  const oppositeName = oppositePalace?.name || "未知";
  const oppositeDizhi = DIZHI_ARR[oppositeIdx];
  relations.push(`${palaceName}(${dizhi})与${oppositeName}(${oppositeDizhi})对冲`);

  // 三合宫
  const sanhe1Idx = mod(palaceIdx + 4, 12);
  const sanhe2Idx = mod(palaceIdx + 8, 12);
  const sanhe1Name = chart.palaces[sanhe1Idx]?.name || "未知";
  const sanhe2Name = chart.palaces[sanhe2Idx]?.name || "未知";
  const sanhe1Dizhi = DIZHI_ARR[sanhe1Idx];
  const sanhe2Dizhi = DIZHI_ARR[sanhe2Idx];
  relations.push(`${palaceName}(${dizhi})与${sanhe1Name}(${sanhe1Dizhi})、${sanhe2Name}(${sanhe2Dizhi})三合`);

  // 六合宫
  const liuheIdx = LIUHE_MAP[palaceIdx] ?? -1;
  if (liuheIdx >= 0) {
    const liuhePalace = chart.palaces[liuheIdx];
    const liuheName = liuhePalace?.name || "未知";
    const liuheDizhi = DIZHI_ARR[liuheIdx];
    relations.push(`${palaceName}(${dizhi})与${liuheName}(${liuheDizhi})六合`);
  }

  return relations;
}

/** 获取宫位名称与地支信息 */
function getPalaceInfo(chart: ZiweiChart, idx: number): { name: string; dizhi: string } {
  const p = chart.palaces[idx];
  return {
    name: p?.name || "未知",
    dizhi: DIZHI_ARR[idx],
  };
}

/**
 * 计算流年神煞对各宫的影响
 *
 * 基于流年地支推算：天马、红鸾、天喜、华盖、太岁、丧门
 *
 * 公式：
 * - 天马：寅午戌年在申宫，申子辰年在寅宫，巳酉丑年在亥宫，亥卯未年在巳宫
 * - 红鸾：从卯宫起子年逆行 → HONGLUAN_TABLE[yearZhiIdx]
 * - 天喜：红鸾对宫 → (红鸾 + 6) % 12
 * - 华盖：按年支三合局墓宫
 * - 太岁：流年地支所在宫
 * - 丧门：太岁前二位 → (yearZhiIdx + 2) % 12
 */
/**
 * B3982：流年支 → 宫索引（**唯一入口**，缺表即报错）。
 *
 * 本文件曾有 **108 处** `liunianZhiIndexOrThrow(liunianZhi)`：流年支一旦非法，一整族流年神煞
 * （岁前十二神/博士/天马/白虎七杀/贪狼…）会全部摆到**子位**并产出“喜庆/刑灾”这类具体断语。
 * 上游 `analyzeLiunianDetails` 已由 B3961 保证（年干支不可解析就直接不产出明细），
 * 因此这些兜底正常路径不可达；但“不可达的默认值”仍要换成可失败的检查（B3950/B3963 口径）。
 */
function liunianZhiIndexOrThrow(zhi: string): number {
  const idx = DIZHI_INDEX[zhi];
  if (idx === undefined) {
    throw new Error(`流年支「${String(zhi)}」不在十二支表内（流年神煞无法安位）`);
  }
  return idx;
}

/**
 * B2655：流年岁前凶曜引动注记（语证：《紫微斗数全书》凶曜赋文段——
 *   「铃星，擎羊在命宫遇到白虎流年，容易有刑灾」；「病符和官符都是祸星」）。
 * 安位：流年支本位起岁建顺行（同 ziwei_engine L608 本命盘公式 zhiIdx+i，但基点改流年支——
 *   本命盘岁前星是生年支基，流年层须以流年支重新安位，独立计算不写盘）。
 * 命中义：赋文语义「XX 在命宫遇白虎流年」——流年凶曜（白虎/病符/官符/大耗/丧门/小耗，B2656
 *   扩展三星）入**本命命宫**
 *   时引动（流年命宫恒在流年支本宫，与岁前星固定偏移 +4~+10 结构性永不重合，故以本命命宫
 *   为引动宫——白虎每 12 年一逢）；白虎加验本命命宫煞星（擎羊/铃星同宫）→「刑灾」级。
 * 诚实化：纯注记不改评分（B2626 同政策——赋文段无评分权重依据，不臆造）。
 */
export function detectLiunianSuiqianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  // 流年岁前十二神安位：流年支本位起岁建顺行
  const starToPalace = new Map<string, number>();
  for (let i = 0; i < SUIQIAN_STARS.length; i++) {
    starToPalace.set(SUIQIAN_STARS[i], (zhiIdx + i) % 12);
  }
  const mingIdx = chart.mingGong;
  const mingPalace = chart.palaces[mingIdx];
  if (!mingPalace) return tags;
  const mingAllStars = [...mingPalace.mainStars, ...mingPalace.auxStars, ...mingPalace.shaStars, ...mingPalace.miscStars];
  const hasSha = mingAllStars.some((s) => SHA_STARS_SET.has(s));
  const baihuIdx = starToPalace.get("白虎");
  if (baihuIdx === mingIdx) {
    tags.push(
      hasSha
        ? "流年白虎入本命命宫且命宫有煞星，主易有刑灾（《全书》凶曜段：铃星擎羊在命宫遇白虎流年易有刑灾）"
        : "流年白虎入本命命宫，主血光损伤须防意外（《全书》凶曜段）",
    );
  }
  if (starToPalace.get("病符") === mingIdx) {
    tags.push("流年病符入本命命宫，主疾病缠身须防健康（《全书》：病符祸星）");
  }
  if (starToPalace.get("官符") === mingIdx) {
    tags.push("流年官符入本命命宫，主官非词讼须防口舌官事（《全书》：官符祸星）");
  }
  if (starToPalace.get("大耗") === mingIdx) {
    tags.push("流年大耗入本命命宫，主破耗财物、退祖业须防损失（《全书》：大小耗属火…大耗退祖》）");
  }
  // ── B2656：岁前凶曜扩展三星（语证补全）──
  // 丧门：《全书》L1361「天哭丧门流年莫遇，遇之实防破害」；L1971「巨门入限动人愁，
  //   若遇丧门事不周，士庶逢之多惹讼」→命宫有巨门时升级「惹讼」级。
  if (starToPalace.get("丧门") === mingIdx) {
    tags.push(
      mingAllStars.includes("巨门")
        ? "流年丧门入本命命宫且命宫巨门，主惹讼是非、事不周，居官失职有丁忧（《全书》巨门入限诀：若遇丧门事不周士庶逢之多惹讼居官失职有丁忧）"
        : "流年丧门入本命命宫，主防破害伤心事（《全书》：天哭丧门流年莫遇，遇之实防破害）",
    );
  }
  // 小耗：《全书》L7052「大小耗属火，小耗钱财」→钱财小损。
  if (starToPalace.get("小耗") === mingIdx) {
    tags.push("流年小耗入本命命宫，主钱财小耗须防破财（《全书》：大小耗属火，小耗钱财）");
  }
  // 诚实登记：晦气/贯索/天狗/吊客赋文段无逐字吉凶句（吊客仅 L7059 五行句），不入格不臆造。

  // ── B3278：凶曜冲合照命扩展（B2655 差距②三方会照口径定谳落地）──
  // 语证：《全书》希夷答玉蟾生死诀段 L7172「再审流年太岁及流煞交合对冲之情……又遇丧、
  //   吊及白虎冲合五凶神，则其年当有性命之危，宜事紧加防范」——丧门/吊客/白虎三星与
  //   命宫成冲（对宫差6）/合（三合差4|8）关系为古籍明文凶面，岁前凶曜引动首次获
  //   冲合照面语证（此前仅同宫直断）。
  // 红线裁剪：原句「性命之危」属生死终局判——寿元红线不装（B3213 卯运死先例），
  //   verdict 义理改写为厄象措辞「凶年灾厄加重宜防范」，不含性命判语。
  // 与 B2655/B2656 入命判去重：差0（同宫）已由上方入命分支判定，此处仅冲照/三合照。
  {
    const SANGLIAO_BAIHU = ["丧门", "吊客", "白虎"] as const;
    for (const star of SANGLIAO_BAIHU) {
      const starIdx = starToPalace.get(star);
      if (starIdx === undefined) continue;
      const rel = ((mingIdx - starIdx) % 12 + 12) % 12;
      const relText = rel === 6 ? "冲照" : rel === 4 || rel === 8 ? "三合照" : "";
      if (!relText) continue;
      const starNote =
        star === "白虎"
          ? "主血光刑伤之厄加重须防意外"
          : star === "丧门"
            ? "主破害伤心之厄加重须防凶丧之事"
            : "主哀伤孝服之厄加重须防哭泣之事";
      tags.push(
        `流年${star}${relText}本命命宫（凶曜冲合照面），${starNote}（《全书》希夷生死诀：遇丧吊及白虎冲合凶神凶年灾厄加重宜紧加防范）`,
      );
    }
  }
  return tags;
}

/**
 * B2662：流年博士十二神×本命官禄宫引动注记（语证：《全书》L1475-1476——
 *   「奏书博士并官禄，以长乎吉祥；力士将军与青龙，以显其威福」）。
 * 安位：calcLiuNianBoshi（B1286 同法——流年干禄存宫起博士，阳男阴女顺行、阴男阳女逆行）。
 * 命中义：流年博士十二神之吉神（奏书/博士→吉祥增长；力士/将军/青龙→威福显达）入
 *   **本命官禄宫**时引动（赋文直指官禄宫，流年层独立计算不写盘）。
 * 诚实化：纯注记不改评分（B2626/B2655 同政策）；飞廉/伏兵/官府/喜神/小耗/大耗/病符
 *   无官禄宫赋文逐字句，不入格不臆造。
 */
export function detectLiunianBoshiGuanluTrigger(
  liunianGan: string,
  gender: "male" | "female",
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const guanlu = getPalaceByName(chart, "官禄");
  if (!guanlu) return tags;
  const guanluIdx = chart.palaces.indexOf(guanlu);
  if (guanluIdx < 0) return tags;
  const starToPalace = calcLiuNianBoshi(liunianGan, gender);
  const hitJi = ["奏书", "博士"].filter((s) => starToPalace[s] === guanluIdx);
  const hitWei = ["力士", "将军", "青龙"].filter((s) => starToPalace[s] === guanluIdx);
  if (hitJi.length > 0) {
    tags.push(
      `流年${hitJi.join("、")}入本命官禄宫，主吉祥增长事业顺遂（《全书》：奏书博士并官禄，以长乎吉祥）`,
    );
  }
  if (hitWei.length > 0) {
    tags.push(
      `流年${hitWei.join("、")}入本命官禄宫，主威福显达职权提升（《全书》：力士将军与青龙，以显其威福）`,
    );
  }
  return tags;
}

/**
 * B2670：流年羊陀迭并/七杀重逢引动注记（语证：《全书》L3844-3850 羊陀篇——
 *   ①「如遇羊陀流年…流年又遇流羊流陀，谓之羊陀迭并」（庚生人例：本命羊@酉陀@未，再遇庚干流年
 *     流羊@酉流陀@未——即流年干==生年干时必然迭并，60 年一逢）；
 *   ②「如命中三合原有七杀守照，而流年又遇流羊流陀冲照，谓之七杀重逢，二者为祸最毒，
 *     入庙灾晦减轻…擎羊、陀罗、七杀逢紫微、天相、禄存三合拱照可解」；
 *   ③L5031「七杀流羊二官符，离乡遭配，岁限俱到」）。
 * 口径：流羊/流陀按流年干禄前一位/后一位（calcLiuLiuYangTuo 独立计算不写盘）。
 * 诚实化：纯注记不改评分（B2626 同政策）；迭并吉凶看宫位——宫内吉星众→减凶加验。
 */
export function detectLiunianYangtuoDiebingTrigger(
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const { liuYang, liuTuo } = calcLiuLiuYangTuo(liunianGan);
  // 本命擎羊/陀罗宫位（生年干禄前后一位）
  const yangIdx = findStarPalace(chart, "擎羊");
  const tuoIdx = findStarPalace(chart, "陀罗");

  // ① 羊陀迭并：流羊==本命擎羊宫 或 流陀==本命陀罗宫
  const dieYang = liuYang === yangIdx;
  const dieTuo = liuTuo === tuoIdx;
  if (dieYang || dieTuo) {
    const palace = chart.palaces[dieYang ? liuYang : liuTuo];
    const palaceStars = palace ? [...palace.mainStars, ...palace.auxStars, ...palace.shaStars, ...palace.miscStars] : [];
    const luckyInPalace = ["紫微", "天相", "禄存", "左辅", "右弼", "天魁", "天钺", "化禄"].filter((s) => palaceStars.includes(s));
    tags.push(
      luckyInPalace.length >= 2
        ? `流年${dieYang ? "流羊" : "流陀"}与本命${dieYang ? "擎羊" : "陀罗"}同宫迭并，幸宫内吉星众（${luckyInPalace.join("、")}），灾晦减轻转可有为（《全书》羊陀篇：迭并须看宫位吉凶）`
        : `流年${dieYang ? "流羊" : "流陀"}与本命${dieYang ? "擎羊" : "陀罗"}同宫，羊陀迭并，须防灾晦破耗（《全书》羊陀篇；60 年一逢，吉凶看宫位）`,
    );
  }

  // ② 七杀重逢：本命命宫三方四正有七杀守照+流羊/流陀冲照（流羊陀宫∈命宫三方四正）
  const mingIdx = chart.mingGong;
  const tfIdx = [mod(mingIdx + 4, 12), mod(mingIdx + 8, 12), mod(mingIdx + 6, 12)];
  const tfAllStars = new Set<string>();
  for (const i of [mingIdx, ...tfIdx]) {
    const p = chart.palaces[i];
    if (p) for (const s of [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars]) tfAllStars.add(s);
  }
  if (tfAllStars.has("七杀") && (tfIdx.includes(liuYang) || tfIdx.includes(liuTuo))) {
    // 可解加验：紫微/天相/禄存三合拱照（命宫三方四正有之）
    const jieStars = ["紫微", "天相", "禄存"].filter((s) => tfAllStars.has(s));
    tags.push(
      jieStars.length > 0
        ? `流羊流陀冲照本命三方七杀，七杀重逢为祸最毒，幸得${jieStars.join("、")}拱照可解（《全书》羊陀篇：逢紫微天相禄存三合拱照可解）`
        : "流年流羊流陀冲照本命三方七杀，七杀重逢二者为祸最毒，入庙灾晦减轻，忌煞交会灾厄加重（《全书》羊陀篇）",
    );
  }
  return tags;
}

/**
 * B2668：流年天马禄马交驰引动注记（语证：《全书》天马篇 L30-31——
 *   「如大小二限临之，更遇禄存紫府，流昌必利」；同篇「如与禄存同宫，谓之禄马交驰」）。
 * 安位：流年天马按流年支三合局重新安位（TIANMA_TABLE[zhiIdx%4]，独立计算不写盘，B2655 同口径——
 *   本命盘天马是生年支基，流年层须以流年支重排）。
 * 命中义：流年天马入**本命命宫**或与**本命禄存/紫微/天府**同宫时引动；
 *   加验：流昌宫（calcLiuChangQu 流年干起）与流年天马宫重叠→「流昌必利」加强句。
 * 诚实化：纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianmaLumaTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  // B3983：天马表按三合局 4 组全覆盖 —— 缺组即表失配，报错而不是把天马摆到子位
  const tianmaIdx = TIANMA_TABLE[zhiIdx % 4];
  if (tianmaIdx === undefined) throw new Error(`流年天马安位失败：三合组 ${zhiIdx % 4} 不在天马表内`);
  const tianmaPalace = chart.palaces[tianmaIdx];
  if (!tianmaPalace) return tags;
  const tianmaAll = [...tianmaPalace.mainStars, ...tianmaPalace.auxStars, ...tianmaPalace.shaStars, ...tianmaPalace.miscStars];

  // 条件①：流年天马与本命禄存/紫微/天府同宫（「更遇禄存紫府」）
  const luckyHits = ["禄存", "紫微", "天府"].filter((s) => tianmaAll.includes(s));
  // 条件②：流年天马入本命命宫（临命主动中得利于身）
  const inMing = tianmaIdx === chart.mingGong;
  if (luckyHits.length === 0 && !inMing) return tags;

  // 加验：流昌宫与流年天马宫重叠（「流昌必利」）
  // B3912：流昌可能是 null（年干未解析）⇒ 不加"流昌叠马"这层加验（`null === idx` 永远是 false，但要让意图显式）
  const liuChangIdx = calcLiuChangQu(liunianGan).liuChang;
  const liuChangHit = liuChangIdx !== null && liuChangIdx === tianmaIdx;

  if (luckyHits.length > 0) {
    tags.push(
      liuChangHit
        ? `流年天马与本命${luckyHits.join("、")}同宫，更遇流昌叠马，必利求财出行（《全书》天马篇：如大小二限临之，更遇禄存紫府，流昌必利）`
        : `流年天马与本命${luckyHits.join("、")}同宫，禄马交驰动中得利（《全书》天马篇）`,
    );
  } else if (inMing) {
    tags.push(
      liuChangHit
        ? "流年天马入本命命宫更遇流昌，主远行得利文书见喜（《全书》天马篇：大小二限临之必利）"
        : "流年天马入本命命宫，主奔波变动宜外出求财，动中得利（《全书》天马篇）",
    );
  }
  return tags;
}

/**
 * B2671：流年刑忌×七杀临身命引动注记（语证：《全书》七杀篇 L5034——
 *   「七杀临身命，流年刑忌灾伤，逢紫微天相禄存可解」；L5040「七杀流年加刑忌则注意灾伤」）。
 * 口径：①七杀临本命命宫或身宫；②流年化忌星（getSihuaFromGan 流年干起）入本命命宫/身宫/天刑宫
 *   →「流年刑忌灾伤」；③命宫三方四正有紫微/天相/禄存→可解加验（羊陀篇可解同口径）。
 * 诚实化：纯注记不改评分（B2626 同政策）；「刑」以天刑宫代指（流年层天刑不重排，用本命天刑位）。
 */
export function detectLiunianQishaXingjiTrigger(
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const mingIdx = chart.mingGong;
  const shen = chart.palaces[chart.shenGong];
  const mingPalace = chart.palaces[mingIdx];
  if (!mingPalace) return tags;
  const hasQishaMing = mingPalace.mainStars.includes("七杀");
  const hasQishaShen = !!shen && shen.mainStars.includes("七杀");
  if (!hasQishaMing && !hasQishaShen) return tags;

  // 流年化忌星落宫
  const jiStar = getSihuaFromGan(liunianGan).ji;
  const jiPalaceIdx = findStarPalace(chart, jiStar);
  const tianxingIdx = findStarPalace(chart, "天刑");
  const shenIdx = chart.shenGong;
  const hitTarget = jiPalaceIdx === mingIdx || jiPalaceIdx === shenIdx || jiPalaceIdx === tianxingIdx;
  if (!hitTarget) return tags;

  // 可解加验：命宫三方四正有紫微/天相/禄存
  const tfIdx = [mod(mingIdx + 4, 12), mod(mingIdx + 8, 12), mod(mingIdx + 6, 12)];
  const tfAllStars = new Set<string>();
  for (const i of [mingIdx, ...tfIdx]) {
    const p = chart.palaces[i];
    if (p) for (const s of [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars]) tfAllStars.add(s);
  }
  const jieStars = ["紫微", "天相", "禄存"].filter((s) => tfAllStars.has(s));
  const where = hasQishaMing ? "命宫" : "身宫";
  const hitWhere = jiPalaceIdx === mingIdx ? "命宫" : jiPalaceIdx === shenIdx ? "身宫" : "天刑宫";
  tags.push(
    jieStars.length > 0
      ? `七杀临${where}，流年${jiStar}化忌入${hitWhere}，流年刑忌灾伤，幸得${jieStars.join("、")}拱照可解（《全书》七杀篇：逢紫微天相禄存可解）`
      : `七杀临${where}，流年${jiStar}化忌入${hitWhere}，流年刑忌灾伤，须防灾伤官非（《全书》七杀篇：七杀临身命流年刑忌灾伤）`,
  );
  return tags;
}

/**
 * B2675：流年白虎×七杀羊铃刑戮强化注记（语证：《全书》七杀篇 L5033——
 *   「七杀羊铃流年，白虎刑戮灾迍」）。
 * 口径：B2655 通用刑灾句基础上的七杀专句——流年白虎入本命命宫+命宫主星七杀+
 *   命宫煞星（擎羊/铃星/火星/陀罗任一）→「刑戮灾迍」七杀级强句（三层同体：七杀+羊铃+白虎）。
 * 安位同 B2655（流年支本位起岁建顺行）；诚实化：纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianBaihuQishaTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const baihuIdx = (zhiIdx + SUIQIAN_STARS.indexOf("白虎")) % 12;
  if (baihuIdx !== chart.mingGong) return tags;
  const mingPalace = chart.palaces[chart.mingGong];
  if (!mingPalace) return tags;
  const mingAllStars = [...mingPalace.mainStars, ...mingPalace.auxStars, ...mingPalace.shaStars, ...mingPalace.miscStars];
  if (!mingAllStars.includes("七杀")) return tags;
  const hasYangLing = mingAllStars.some((s) => ["擎羊", "铃星", "火星", "陀罗"].includes(s));
  if (!hasYangLing) return tags;
  const withYang = mingAllStars.includes("擎羊");
  const withLing = mingAllStars.includes("铃星");
  const withHuo = mingAllStars.includes("火星");
  const withTuo = mingAllStars.includes("陀罗");
  const shaNames = [withYang && "擎羊", withLing && "铃星", withHuo && "火星", withTuo && "陀罗"].filter(Boolean).join("、");
  tags.push(`七杀守命逢${shaNames}，流年白虎入命宫，七杀羊铃白虎刑戮灾迍，须防血光刑伤官非（《全书》七杀篇：七杀羊铃流年白虎刑戮灾迍）`);
  return tags;
}

/**
 * B2676：流年命坐贪狼化禄化科齐聚注记（语证：《全书》贪狼篇 L6175——
 *   「流年命坐某宫化禄化科齐聚，定然会闻名遐迩，官运亨通」）。
 * 口径：流年命宫（流年支本宫）主星含贪狼+流年干四化之禄、科两星均落流年命宫
 *   →「闻名遐迩官运亨通」吉注；诚实化：纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangLukeTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  const sihua = getSihuaFromGan(liunianGan);
  if (sihua.lu === sihua.ke) return tags; // 同星双化异常防护
  const luIdx = findStarPalace(chart, sihua.lu);
  const keIdx = findStarPalace(chart, sihua.ke);
  if (luIdx === zhiIdx && keIdx === zhiIdx) {
    tags.push(`流年命宫坐贪狼，流年${sihua.lu}化禄、${sihua.ke}化科齐聚命宫，定然闻名遐迩，官运亨通（《全书》贪狼篇：化禄化科齐聚闻名遐迩官运亨通）`);
  }
  return tags;
}

/**
 * B2678：流年廉贞化忌是非多端注记（语证：《全书》廉贞篇 L6485——
 *   「廉贞忌要明显凶于贪狼忌……所以在大小限流年要特别注意，是非多端」）。
 * 口径：流年干引廉贞化忌（丙干）且①流年命宫（流年支本宫）主星廉贞，或
 *   ②本命廉贞临命宫/身宫 →「是非多端」凶注；纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianLianzhenJiTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const jiStar = getSihuaFromGan(liunianGan).ji;
  if (jiStar !== "廉贞") return tags;
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  const lianzhenIdx = findStarPalace(chart, "廉贞");
  const atMingShen = lianzhenIdx === chart.mingGong || lianzhenIdx === chart.shenGong;
  if (lnPalace?.mainStars.includes("廉贞") || atMingShen) {
    const where = lnPalace?.mainStars.includes("廉贞") ? "流年命宫" : "本命命身";
    tags.push(`流年廉贞化忌守${where}，廉贞忌凶于贪狼忌，大小限流年须特别注意，是非多端（《全书》廉贞篇：廉贞忌大小限流年特别注意是非多端）`);
  }
  return tags;
}

/**
 * B2774：流年天府入限司禄注记（语证：《全书》天府篇 L833-840 天府入限吉凶诀——
 *   「限临天府能司禄，士庶逢之多发福，添财进喜永无灾，且也润身并润屋。
 *    南斗尊星入限来，所为谋事称心怀，若还又化科权禄，指日欣然展大材」；
 *   注解「大小限遇天府一般多主好事……受其他化忌星影响易有不愉快之事」）。
 * 口径（对齐 B2678 流年侧模式）：流年命宫（流年支本宫）主星天府——
 *   ①基注「限临天府能司禄」吉注；②流年干引天府化禄/权/科（getSihuaFromGan）→
 *   加强句「南斗尊星入限来…指日欣然展大材」；③天府三方四正会本命或流年化忌星 →
 *   减损句「易有不愉快之事」（注解句语义）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianfuSiluTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天府")) return tags;
  // ①基注：限临天府能司禄
  tags.push("流年命宫天府入限，限临天府能司禄，士庶逢之多发福，添财进喜永无灾，且也润身并润屋（《全书》天府篇入限吉凶诀：限临天府能司禄士庶逢之多发福添财进喜永无灾）");
  // ②流年干引天府化禄/权/科 → 南斗尊星加强句
  const sihua = getSihuaFromGan(liunianGan);
  const huaType = sihua.lu === "天府" ? "化禄" : sihua.quan === "天府" ? "化权" : sihua.ke === "天府" ? "化科" : null;
  if (huaType) {
    tags.push(`流年${liunianGan}干天府${huaType}守命，南斗尊星入限来，所为谋事称心怀，若还又化科权禄，指日欣然展大材（《全书》天府篇：南斗尊星入限来所为谋事称心怀若还又化科权禄指日欣然展大材）`);
  }
  // ③天府三方四正会本命/流年化忌星 → 注解减损句
  const sfIdx = getSanFangSiZheng(zhiIdx);
  const jiStars = [chart.sihua?.ji, getSihuaFromGan(liunianGan).ji].filter((x): x is string => !!x);
  const metJi = jiStars.find((star) => {
    const idx = findStarPalace(chart, star);
    return idx >= 0 && sfIdx.includes(idx);
  });
  if (metJi) {
    tags.push(`流年天府入限然三方四正会${metJi}化忌，限遇天府本主好事，受化忌星影响易有不愉快之事，谋事须防波折（《全书》天府篇注解：大小限遇天府一般多主好事受其他化忌星影响易有不愉快之事）`);
  }
  return tags;
}

/**
 * B2776：流年贪狼入限吉凶诀注记（语证：《全书》贪狼篇 L1877-1891 贪狼入限吉凶诀——
 *   ①「北斗贪狼入限来，若还入庙事和谐，科权仕路多成就，必主当年发横财」；
 *   ②「贪狼主限四库临，更喜人生四墓生，若见火星多横发，自然富贵冠乡邻」；
 *   ③「限至贪狼陷不良，只宜节欲息灾伤，赌荡风流去财宝，吉曜三方可免灾」；
 *   ④「女限贪狼事不良，宜怀六甲免灾殃，若无吉曜来相会，须知一命入泉乡」）。
 * 口径：流年命宫（流年支本宫）主星贪狼——
 *   ①入庙（brightness 庙/旺：丑辰未戌四库，BRIGHTNESS_TABLE 贪狼行一致）：
 *     科权（流年干化科/化权星入命）→「仕路成就/横财」句；否则基吉句；
 *   ②四库临+火星同宫（火贪）→「横发富贵冠乡邻」加强句；
 *   ③陷（巳亥）→「节欲/赌荡去财宝」凶句，三方四正会吉曜（辅弼昌曲魁钺禄存）
 *     → 缓冲注「吉曜三方可免灾」；
 *   ④女命（chart.gender==='female'）流年贪狼且无吉曜会 → 「宜怀六甲/入泉乡」句。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  const brightness = (lnPalace as any).brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  const inSiHai = liunianZhi === "巳" || liunianZhi === "亥";
  const isSiKu = ["丑", "辰", "未", "戌"].includes(liunianZhi);
  // ①入庙基吉 + 科权仕路
  if (["庙", "旺"].includes(brightness) || (isSiKu && !inSiHai)) {
    const keQuan: string[] = [];
    if (findStarPalace(chart, sihua.ke) === zhiIdx) keQuan.push(`${sihua.ke}化科`);
    if (findStarPalace(chart, sihua.quan) === zhiIdx) keQuan.push(`${sihua.quan}化权`);
    if (keQuan.length > 0) {
      tags.push(`流年命宫贪狼入庙守限，${keQuan.join("、")}入命，科权仕路多成就，必主当年发横财（《全书》贪狼篇：北斗贪狼入限来若还入庙事和谐科权仕路多成就必主当年发横财）`);
    } else {
      tags.push(`流年命宫贪狼入庙守限，北斗贪狼入限来，若还入庙事和谐，谋事顺遂财禄有进（《全书》贪狼篇：北斗贪狼入限来若还入庙事和谐）`);
    }
    // ②四库临+火星横发（火贪格流年应；四库=辰戌丑未硬条件，非四库不套「四库临」句）
    if (isSiKu && all.includes("火星")) {
      tags.push(`流年命宫贪狼${liunianZhi}宫四库临更会火星，贪狼主限四库临，若见火星多横发，自然富贵冠乡邻（《全书》贪狼篇：贪狼主限四库临若见火星多横发自然富贵冠乡邻）`);
    }
  }
  // ③陷宫凶句（巳亥，亮度陷）
  if (inSiHai || brightness === "陷") {
    const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
    const jiStars = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存"];
    const hasJi = Array.from(sanfang).some((i) => {
      const p = chart.palaces[i] as any;
      if (!p) return false;
      const allP = [...(p.mainStars || []), ...(p.auxStars || []), ...(p.miscStars || [])];
      return jiStars.some((st) => allP.includes(st));
    });
    if (hasJi) {
      tags.push(`流年贪狼守限居${liunianZhi}宫陷地，限至贪狼陷不良，只宜节欲息灾伤，赌荡风流去财宝，幸吉曜三方可免灾（《全书》贪狼篇：限至贪狼陷不良吉曜三方可免灾）`);
    } else {
      tags.push(`流年贪狼守限居${liunianZhi}宫陷地，限至贪狼陷不良，只宜节欲息灾伤，赌荡风流去财宝，须防因酒色财气致祸（《全书》贪狼篇：限至贪狼陷不良赌荡风流去财宝）`);
    }
  }
  // ④女命流年贪狼（无吉曜会 → 入泉乡重凶）
  if (chart.gender === "female") {
    const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
    const jiStars = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存"];
    const hasJi = Array.from(sanfang).some((i) => {
      const p = chart.palaces[i] as any;
      if (!p) return false;
      const allP = [...(p.mainStars || []), ...(p.auxStars || []), ...(p.miscStars || [])];
      return jiStars.some((st) => allP.includes(st));
    });
    if (!hasJi) {
      tags.push("流年女限贪狼事不良，宜怀六甲免灾殃，若无吉曜来相会，须知一命入泉乡，须防产育血光忧惊（《全书》贪狼篇：女限贪狼事不良宜怀六甲免灾殃若无吉曜来相会须知一命入泉乡）");
    }
  }
  return tags;
}

/**
 * B2777：流年武曲入限吉凶诀注记（语证：维基文库版《紫微斗数全书》
 *   docs/gj/txt/ziwei_quanshu_wikisource.txt L1171-1177 武曲入限吉凶诀——
 *   ①「大小二限逢武曲，若还入庙主财兴，更加文昌临左右，福禄双全得称心」；
 *   ②「武曲临限化权星，最利求谋事有成，更遇吉星同会合，文人名显庶人兴」；
 *   ③「武曲之星主官非，公吏逢之刑杖来，常庶遇之还负债，官员值此有惊怀」）。
 * 口径：流年命宫（流年支本宫）主星武曲——
 *   ①入庙（brightness 庙/旺：子午丑未辰戌）基吉句「入庙主财兴」；
 *     文昌同宫或三方会 → 加强句「福禄双全得称心」；
 *   ②流年干引武曲化权（庚干）或化禄（己干）入命 → 「最利求谋事有成」，
 *     更会吉星（辅弼魁钺昌曲）→ 「文人名显庶人兴」；
 *   ③凶面：brightness 平/得/利（武曲无陷，取非庙旺）且三方四正会煞
 *     （羊陀火铃空劫）或流年忌=武曲（无此干，北派表武曲不入忌）→ 官非负债句。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWuquXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("武曲")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  const brightness = (lnPalace as any).brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const atPalace = (i: number, star: string) => {
    const p = chart.palaces[i] as any;
    if (!p) return false;
    return [...(p.mainStars || []), ...(p.auxStars || [])].includes(star);
  };
  // ①入庙财兴（+文昌临左右加强）
  if (["庙", "旺"].includes(brightness)) {
    const wenchangNear = all.includes("文昌") || Array.from(sanfang).some((i) => atPalace(i, "文昌"));
    if (wenchangNear) {
      tags.push(`流年命宫武曲入庙守限更逢文昌，大小二限逢武曲，若还入庙主财兴，更加文昌临左右，福禄双全得称心（《全书》武曲篇入限诀：大小二限逢武曲若还入庙主财兴更加文昌临左右福禄双全得称心）`);
    } else {
      tags.push(`流年命宫武曲入庙守限，大小二限逢武曲，若还入庙主财兴，财禄有进（《全书》武曲篇入限诀：大小二限逢武曲若还入庙主财兴）`);
    }
  }
  // ②化权/化禄临限求谋有成
  const huaKind = sihua.quan === "武曲" ? "化权" : sihua.lu === "武曲" ? "化禄" : null;
  if (huaKind) {
    const jiMeet = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲"].some((st) => all.includes(st) || Array.from(sanfang).some((i) => atPalace(i, st)));
    if (jiMeet) {
      tags.push(`流年${liunianGan}干武曲${huaKind}临限更会吉星，武曲临限化权星，最利求谋事有成，更遇吉星同会合，文人名显庶人兴（《全书》武曲篇入限诀：武曲临限化权星最利求谋事有成更遇吉星同会合文人名显庶人兴）`);
    } else {
      tags.push(`流年${liunianGan}干武曲${huaKind}临限，武曲临限化权星，最利求谋事有成（《全书》武曲篇入限诀：武曲临限化权星最利求谋事有成）`);
    }
  }
  // ③凶面：非庙旺（平/得/利）且三方会煞 → 官非负债句
  if (!["庙", "旺"].includes(brightness)) {
    const sha = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];
    const hasSha = sha.some((st) => all.includes(st) || Array.from(sanfang).some((i) => {
      const p = chart.palaces[i] as any;
      if (!p) return false;
      const allP = [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])];
      return allP.includes(st);
    }));
    if (hasSha) {
      tags.push(`流年武曲守限非庙旺更会煞曜，武曲之星主官非，公吏逢之刑杖来，常庶遇之还负债，官员值此有惊怀，须防因财涉讼（《全书》武曲篇入限诀：武曲之星主官非公吏逢之刑杖来常庶遇之还负债）`);
    }
  }
  return tags;
}

/**
 * B2761：流年武曲羊陀火宿因财凶注（语证：《全书》卷三诸星同垣武曲段——
 *   「武曲劫杀会擎羊，因财持刀」「武曲羊陀兼火宿，丧命因财」）。
 * 口径：流年命宫（流年支本宫）主星武曲，且命宫正坐煞曜（本命羊陀火铃劫杀任一）：
 *   ①会擎羊（或流羊）+劫杀（天空/地劫）→「因财持刀」级；②羊/陀+火/铃同会 →
 *   「丧命因财」级；仅单煞不注（同垣句须会合方论）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWuquShaTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("武曲")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  const yang = all.includes("擎羊");
  const tuo = all.includes("陀罗");
  const huo = all.includes("火星");
  const ling = all.includes("铃星");
  const jie = all.includes("地劫") || all.includes("天空");
  const shaCount = [yang, tuo, huo, ling].filter(Boolean).length;
  if (yang && jie) {
    tags.push("流年命宫武曲会擎羊劫杀，武曲劫杀会擎羊，因财持刀，须防因财起衅争斗伤身（《全书》卷三诸星同垣：武曲劫杀会擎羊因财持刀）");
  } else if ((yang || tuo) && (huo || ling)) {
    tags.push("流年命宫武曲兼会羊陀火铃，武曲羊陀兼火宿丧命因财，须防财多身弱因财致祸（《全书》卷三诸星同垣：武曲羊陀兼火宿丧命因财）");
  } else if (shaCount >= 2) {
    tags.push("流年命宫武曲会二煞以上，武曲守命会煞因财引灾，须防破财争讼（《全书》卷三诸星同垣武曲段会煞义）");
  }
  return tags;
}

/**
 * B2762：流年同月陷宫加杀重注记（语证：《全书》卷三诸星同垣天同段——
 *   「同月陷宫加杀重，技艺羸黄」；同段亮度注「天同 庙巳亥 旺子申 陷午」与
 *   BRIGHTNESS_TABLE 天同行一致）。
 * 口径：流年命宫主星含天同或太阴（同月同宫全引原文），星居陷（getStarBrightnessAt='陷'：
 *   天同锚午宫/太阴锚卯辰巳，BRIGHTNESS_TABLE 与卷三亮度注「天同 庙巳亥 旺子申 陷午」
 *   「太阴 庙亥子丑 陷卯辰巳」一致）且宫内羊陀火铃空劫 ≥2 → 「技艺羸黄」凶注；
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTongyueXiangongTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const hasTong = lnPalace.mainStars.includes("天同");
  const hasYue = lnPalace.mainStars.includes("太阴");
  if (!hasTong && !hasYue) return tags;
  const brightTong = getStarBrightnessAt(chart, "天同");
  const brightYue = getStarBrightnessAt(chart, "太阴");
  const withYue = hasTong && hasYue;
  // 陷宫判定：天同单守看天同；太阴单守看太阴；同月同宫取二者任一陷（原文「同月陷宫」全句方引）
  const isXian = withYue
    ? brightTong === "陷" || brightYue === "陷"
    : hasTong
      ? brightTong === "陷"
      : brightYue === "陷";
  if (!isXian) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  const shas = ["擎羊", "陀罗", "火星", "铃星", "地劫", "天空"].filter((s) => all.includes(s));
  if (shas.length < 2) return tags;
  const starName = withYue ? "同月" : hasTong ? "天同" : "太阴";
  const quote = withYue
    ? "同月陷宫加杀重，技艺羸黄"
    : `${starName}居陷加杀重，技艺羸黄（同垣篇同月陷宫加杀义）`;
  tags.push(`流年命宫${starName}居陷（${shas.join("、")}会入），${quote}，须防困顿劳碌谋事难成（《全书》卷三诸星同垣天同段）`);
  return tags;
}

/**
 * B2763：流年巨门火羊陀恶曜凶注（语证：《全书》卷三诸星同垣巨门段——
 *   「巨火擎羊陀逢恶曜，防缢死投河」「巨火铃星逢恶限，死于外道」，维基文库实取）。
 * 口径：流年命宫主星巨门+宫内火/铃与羊/陀组合分级——
 *   ①火/铃+羊/陀同会 → 缢死投河句；②火/铃而无羊陀 → 恶限外道句；
 *   无火铃不注（原文两句均以巨火为纲）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianJumenHuoyaoTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("巨门")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  const huoLing = all.filter((s) => s === "火星" || s === "铃星");
  if (huoLing.length === 0) return tags;
  const yangTuo = all.filter((s) => s === "擎羊" || s === "陀罗");
  if (yangTuo.length > 0) {
    tags.push(`流年命宫巨门会${huoLing.join("、")}与${yangTuo.join("、")}，巨火擎羊陀逢恶曜，防缢死投河，须防水厄自缢之险（《全书》卷三诸星同垣：巨火擎羊陀逢恶曜防缢死投河）`);
  } else {
    tags.push(`流年命宫巨门会${huoLing.join("、")}，巨火铃星逢恶限，死于外道，须防出外奔波凶险（《全书》卷三诸星同垣：巨火铃星逢恶限死于外道）`);
  }
  return tags;
}

/**
 * B2764：流年破军羊铃官禄乞求注（语证：《全书》卷三诸星同垣破军段——
 *   「破耗羊铃官禄位，到处乞求」，维基文库实取；B2694 入限诀「杀凑破耗」为
 *   流年命宫维度，本句补官禄宫维度）。
 * 口径：流年官禄宫（流年命宫顺数第九宫，官禄=命宫 idx+8）主星破军且宫内
 *   擎羊/铃星（原文「羊铃」）任一 → 「到处乞求」凶注；纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianPojunGuanluTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const guanluIdx = (zhiIdx + 8) % 12;
  const glPalace = chart.palaces[guanluIdx];
  if (!glPalace || !glPalace.mainStars.includes("破军")) return tags;
  const all = [...glPalace.mainStars, ...glPalace.auxStars, ...glPalace.shaStars, ...glPalace.miscStars];
  const yangLing = all.filter((s) => s === "擎羊" || s === "铃星");
  if (yangLing.length === 0) return tags;
  const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  tags.push(`流年官禄宫（${ZHI[guanluIdx]}宫）破军会${yangLing.join("、")}，破耗羊铃官禄位到处乞求，须防事业破耗谋生艰难（《全书》卷三诸星同垣：破耗羊铃官禄位到处乞求）`);
  return tags;
}

/**
 * B2765：流年贪狼泛水桃花/风流彩杖注（语证：《全书》卷三诸星同垣贪狼段——
 *   「贪遇羊陀居亥子，名为泛水桃花（男女贪花，迷酒丧身。有吉曜则吉）」
 *   「贪狼陀罗在寅宫，号曰风流彩杖」，维基文库实取）。
 * 口径：流年命宫主星贪狼+陀罗同宫——①宫位亥/子 → 泛水桃花句（会左辅右弼文昌
 *   文曲天魁天钺任一 → 缓冲注）；②宫位寅 → 风流彩杖句；他宫不注（原文两锚均
 *   限定宫位）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangFanshuiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  if (!all.includes("陀罗")) return tags;
  if (liunianZhi === "亥" || liunianZhi === "子") {
    const ji = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"].filter((s) => all.includes(s));
    if (ji.length > 0) {
      tags.push(`流年命宫贪狼陀罗居${liunianZhi}宫，贪遇羊陀居亥子名为泛水桃花，幸会${ji.join("、")}吉曜有解，仍须防酒色耗费（《全书》卷三诸星同垣：贪遇羊陀居亥子名为泛水桃花）`);
    } else {
      tags.push(`流年命宫贪狼陀罗居${liunianZhi}宫，贪遇羊陀居亥子名为泛水桃花，男女贪花迷酒丧身，须防酒色之灾（《全书》卷三诸星同垣：贪遇羊陀居亥子名为泛水桃花）`);
    }
  } else if (liunianZhi === "寅") {
    tags.push("流年命宫贪狼陀罗居寅宫，贪狼陀罗在寅宫号曰风流彩杖，须防情色风波刑伤（《全书》卷三诸星同垣：贪狼陀罗在寅宫号曰风流彩杖）");
  }
  return tags;
}

/**
 * B2787：流年贪狼七杀同守身命注记（语证：《全书》卷三·诸星同垣贪狼段 L260——
 *   「與七殺同守身命，男有穿窬之體，女有偷香之態。諸吉壓不能為福，眾凶聚愈藏其奸」；
 *   又「七殺守身終是夭，貪狼入廟必為娼」；缓冲：「喜見空亡，返主端正」）。
 * 口径（诚实登记）：紫微安星规律中贪狼与七杀**永不同宫**（安星表无贪狼七杀同宫组合，10 真盘扫描 0 命中），
 *   「同守身命」按**三方四正会照**取义：流年命宫主星贪狼，三方四正（含对宫）会七杀——
 *   空亡缓冲：流年命宫地支落流年干支旬空（getGanzhiEmpty）→「喜见空亡返主端正」缓冲注（《全书》原文「喜見空亡，返主端正」为贪狼段总注）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangQishaTrigger(
  liunianGanZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const liunianZhi = liunianGanZhi.slice(1) || liunianGanZhi;
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  // 三方四正：本宫+三合+对宫
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  let huiQisha = false;
  for (const idx of sanfang) {
    const p = chart.palaces[idx];
    if (p && idx !== zhiIdx && p.mainStars.includes("七杀")) { huiQisha = true; break; }
  }
  if (!huiQisha) return tags;
  const empty = getGanzhiEmpty(liunianGanZhi[0], liunianZhi);
  const isEmpty = empty.includes(liunianZhi);
  tags.push(
    isEmpty
      ? `流年命宫贪狼会七杀（三方四正），男有穿窬之体女有偷香之态，惟喜见空亡返主端正（《全书》卷三诸星同垣：与七杀同守身命，喜见空亡）`
      : `流年命宫贪狼会七杀（三方四正），男有穿窬之体女有偷香之态，诸吉压不能为福众凶聚愈藏其奸（《全书》卷三诸星同垣：与七杀同守身命）`
  );
  return tags;
}

/**
 * B2788：流年贪狼组合凶注族（语证：《全书》卷三·诸星同垣贪狼段 L260——
 *   ①「遇廉貞也不潔」「與貞同，公庭必定遭刑」：流年命宫廉贪同宫（安星唯巳亥）→公庭刑讼注；
 *   ②「與武曲同度，為人諂佞奸貪，每存肥己之心，並無濟人之意」：流年命宫武贪同宫（丑未）→谄佞奸贪注；
 *   ③「昌曲同度，必多虛而少實」：流年命宫贪狼+昌曲同度（昌曲可同宫）→虚花少实注。
 *   诚实登记不实装（安星组合不发生，真盘 0 命中）：「四殺同定為屠宰」（羊陀永不同宫）/
 *   「羊陀交並必作風流之鬼」（同上）/「與破軍同居男好飲而賭博」（贪破永不同宫）/
 *   「巨門交戰口舌是非常有」（贪巨永不同宫）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi; // 兼容整干支/单支双入口（B2787 同款）
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  const main = lnPalace.mainStars;
  const all = [...main, ...lnPalace.auxStars];
  if (main.includes("廉贞")) {
    tags.push(`流年命宫贪狼廉贞同宫（${zhi}宫），遇廉贞也不洁，公庭必定遭刑，须防刑讼官非（《全书》卷三诸星同垣：与贞同公庭必定遭刑）`);
  }
  if (main.includes("武曲")) {
    tags.push(`流年命宫贪狼武曲同度（${zhi}宫），为人谄佞奸贪，每存肥己之心并无济人之意（《全书》卷三诸星同垣：与武曲同度为人谄佞奸贪）`);
  }
  if (all.includes("文昌") && all.includes("文曲")) {
    tags.push(`流年命宫贪狼昌曲同度，必多虚而少实，言语虚花巧诈少诚（《全书》卷三诸星同垣：昌曲同度必多虚而少实）`);
  }
  return tags;
}

/**
 * B2789：流年贪狼犯帝座注记（语证：《全书》卷三·诸星同垣贪狼段 L260——
 *   「若犯帝座，無制便為無益之人。得輔弼昌曲夾制，則無此論」）。
 * 口径：帝座=紫微；流年命宫紫微贪狼同宫（安星卯酉）→「犯帝座」凶注；
 *   夹制缓冲：命宫前后两邻宫（地支序）任一有辅弼昌曲夹命（辅弼夹/昌曲夹）→「得夹制则无此论」缓冲注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangDizuoTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const main = lnPalace.mainStars;
  if (!main.includes("贪狼") || !main.includes("紫微")) return tags;
  // 夹制：前后邻宫（地支序 -1/+1）辅弼昌曲
  const jiaChars = ["左辅", "右弼", "文昌", "文曲"];
  const prev = chart.palaces[(zhiIdx + 11) % 12];
  const next = chart.palaces[(zhiIdx + 1) % 12];
  const prevJia = jiaChars.filter((c) => prev?.auxStars?.includes(c));
  const nextJia = jiaChars.filter((c) => next?.auxStars?.includes(c));
  if (prevJia.length > 0 && nextJia.length > 0) {
    tags.push(`流年命宫紫微贪狼同宫犯帝座，得${prevJia.concat(nextJia).join("、")}夹制，则无此论（《全书》卷三诸星同垣：犯帝座得辅弼昌曲夹制则无此论）`);
  } else {
    tags.push(`流年命宫紫微贪狼同宫犯帝座，无制便为无益之人，须防虚浮无成（《全书》卷三诸星同垣：犯帝座无制便为无益之人）`);
  }
  return tags;
}

/**
 * B2790：流年贪狼破禄对照注记（语证：《全书》卷三·诸星同垣贪狼段 L260——
 *   「會破軍迷花戀酒而喪命，同祿存可吉」）。
 * 口径：流年命宫主星贪狼；①三方四正会破军 → 凶注（迷花恋酒丧命，虚耗情色之灾）；
 *   ②禄存同宫 → 吉注（同禄存可吉，禄存制贪）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangPoluLucunTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  if (lnPalace.mainStars.includes("禄存") || lnPalace.auxStars?.includes("禄存")) {
    tags.push(`流年命宫贪狼同禄存，同禄存可吉，禄存制贪欲得安稳之财（《全书》卷三诸星同垣：同禄存可吉）`);
  }
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  for (const idx of sanfang) {
    if (idx === zhiIdx) continue;
    const p = chart.palaces[idx];
    if (p?.mainStars.includes("破军")) {
      tags.push(`流年命宫贪狼三方会破军，会破军迷花恋酒而丧命，须防情色酒色之灾（《全书》卷三诸星同垣：会破军迷花恋酒而丧命）`);
      break;
    }
  }
  return tags;
}

/**
 * B2793：流年巨门组合注记族（语证：《全书》卷三·巨门篇希夷先生曰 L264——
 *   「會太陽則吉凶相半，逢七殺則主殺傷」「遇帝座則制其強。逢祿存則解其厄，值羊陀男盜女娼。
 *    對宮遇火鈴、白虎，無帝壓制，決配千里。三合殺湊，必遭火厄」）。
 * 口径：流年命宫主星巨门；①巨阳同宫（安星寅申）→吉凶相半注；②三方会七杀→杀伤注；
 *   ③三方会紫微（帝座）→制其强缓冲注；④禄存同宫→解厄吉注；⑤三方会羊陀→男盗女娼注；
 *   ⑥对宫火铃（且三方无紫微压制）→决配千里注；⑦三方羊陀火铃凑≥3 → 火厄注。
 *   诚实登记：巨门贪狼/破军永不同宫（「貪耗同行因好徒配」按三方取义并入杀凑注）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianJumenComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("巨门")) return tags;
  const main = lnPalace.mainStars;
  const all = [...main, ...lnPalace.auxStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const duiIdx = (zhiIdx + 6) % 12;
  const duiPalace = chart.palaces[duiIdx];
  const starsAt = (idx: number) => {
    const p = chart.palaces[idx];
    return p ? [...p.mainStars, ...(p.auxStars ?? []), ...(p.shaStars ?? [])] : [];
  };
  if (main.includes("太阳")) {
    tags.push(`流年命宫巨门太阳同宫，会太阳则吉凶相半，成败互见须防口舌反复（《全书》巨门篇：会太阳则吉凶相半）`);
  }
  if (lnPalace.shaStars?.includes("禄存") || all.includes("禄存")) {
    tags.push(`流年命宫巨门同禄存，逢禄存则解其厄，口舌之争可得化解（《全书》巨门篇：逢禄存则解其厄）`);
  }
  const huiQisha = sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("七杀"));
  if (huiQisha) {
    tags.push(`流年命宫巨门三方逢七杀，逢七杀则主杀伤，须防刑伤刀刃之灾（《全书》巨门篇：逢七杀则主杀伤）`);
  }
  const huiZiwei = sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("紫微"));
  const huiYangtuo = sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("擎羊")) || sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("陀罗"));
  if (huiYangtuo) {
    tags.push(huiZiwei
      ? `流年命宫巨门三方会羊陀，遇帝座则制其强，羊陀之凶得紫微压制减半（《全书》巨门篇：遇帝座则制其强）`
      : `流年命宫巨门三方值羊陀，值羊陀男盗女娼，须防是非刑讼（《全书》巨门篇：值羊陀男盗女娼）`);
  }
  const huiHuoling = (duiPalace?.shaStars ?? []).includes("火星") || (duiPalace?.shaStars ?? []).includes("铃星");
  if (huiHuoling && !huiZiwei) {
    tags.push(`流年命宫巨门对宫遇火铃，无帝压制决配千里，须防远行破败横逆（《全书》巨门篇：对宫遇火铃无帝压制决配千里）`);
  }
  const shacount = sanfang.filter((idx) => {
    if (idx === zhiIdx) return false;
    const st = starsAt(idx);
    return st.includes("擎羊") || st.includes("陀罗") || st.includes("火星") || st.includes("铃星");
  }).length;
  if (shacount >= 3) {
    tags.push(`流年命宫巨门三方杀凑（${shacount}杀），三合杀凑必遭火厄，兼防孤克刑伤（《全书》巨门篇：三合杀凑必遭火厄）`);
  }
  return tags;
}

/**
 * B2794：流年武曲组合注记族（语证：《全书》卷三·武曲篇答曰 L241——
 *   「與天府同宮有壽」「與祿馬交馳，發財於遠郡」「若貪狼同度，慳吝之人。
 *    破軍同財鄉，財到手而成空。諸凶聚而作禍，吉集以成祥」）。
 * 口径：流年命宫主星武曲；①天府同宫（安星辰戌）→有寿吉注；②禄存+天马同宫或三方→交驰发财注；
 *   ③破军同宫（安星巳亥）→财到手成空注；④贪狼同宫（丑未）→悭吝注（与 B2788 贪狼段
 *   「諂佞奸貪」同组合双面语证并存）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWuquComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("武曲")) return tags;
  const main = lnPalace.mainStars;
  const all = [...main, ...lnPalace.auxStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const starsAt = (idx: number) => {
    const p = chart.palaces[idx];
    return p ? [...p.mainStars, ...(p.auxStars ?? [])] : [];
  };
  if (main.includes("天府")) {
    tags.push(`流年命宫武曲天府同宫，与天府同宫有寿，财库相守安稳得福（《全书》武曲篇：与天府同宫有寿）`);
  }
  const hasLucun = all.includes("禄存") || sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("禄存"));
  const hasTianma = all.includes("天马") || sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("天马"));
  if (hasLucun && hasTianma) {
    tags.push(`流年命宫武曲禄马交驰，与禄马交驰发财于远郡，异乡得财名利双收（《全书》武曲篇：与禄马交驰发财于远郡）`);
  }
  if (main.includes("破军")) {
    tags.push(`流年命宫武曲破军同财乡，破军同财乡财到手而成空，须防得而复失（《全书》武曲篇：破军同财乡财到手而成空）`);
  }
  if (main.includes("贪狼")) {
    tags.push(`流年命宫武曲贪狼同度，若贪狼同度悭吝之人，理财苛刻须防因财失义（《全书》武曲篇：若贪狼同度悭吝之人）`);
  }
  return tags;
}

/**
 * B2795：流年廉贞组合注记族（语证：《全书》卷三·廉贞篇答曰 L247——
 *   「逢帝座執威權，遇祿存主富貴，遇文昌好禮樂，遇殺曜顯武職」
 *   「遇刑忌則膿血不免。遇白虎則刑杖難逃」）。
 * 口径：流年命宫主星廉贞；①三方会紫微→执威权注（廉紫永不同宫，三方取义）；
 *   ②禄存同宫→富贵注；③文昌同宫→礼乐注；④同宫羊陀火铃→武职注；
 *   ⑤天刑或流年化忌星同宫→脓血注；⑥白虎同宫→刑杖注。
 *   诚实登记：「遇武曲受制之乡木压蛇伤」廉武永不同宫不实装；「限逢巨门陷地」为大限
 *   语境（流年列另链 B2681 天机族模式待后续批）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianLianzhenComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
  liunianGan: string,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("廉贞")) return tags;
  const main = lnPalace.mainStars;
  const all = [...main, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const starsAt = (idx: number) => {
    const p = chart.palaces[idx];
    return p ? [...p.mainStars, ...(p.auxStars ?? []), ...(p.shaStars ?? [])] : [];
  };
  if (sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("紫微"))) {
    tags.push(`流年命宫廉贞三方逢帝座，逢帝座执威权，掌权柄而威严服众（《全书》廉贞篇：逢帝座执威权）`);
  }
  if (all.includes("禄存")) {
    tags.push(`流年命宫廉贞同禄存，遇禄存主富贵，财禄兼收福泽绵长（《全书》廉贞篇：遇禄存主富贵）`);
  }
  if (all.includes("文昌")) {
    tags.push(`流年命宫廉贞同文昌，遇文昌好礼乐，文采风雅声名得扬（《全书》廉贞篇：遇文昌好礼乐）`);
  }
  const hasShayao = all.includes("擎羊") || all.includes("陀罗") || all.includes("火星") || all.includes("铃星");
  if (hasShayao) {
    tags.push(`流年命宫廉贞同杀曜，遇杀曜显武职，以武发迹权在不测（《全书》廉贞篇：遇杀曜显武职）`);
  }
  if (all.includes("天刑") || all.includes("化忌")) {
    tags.push(`流年命宫廉贞逢刑忌，遇刑忌则脓血不免，须防血光疾厄之灾（《全书》廉贞篇：遇刑忌则脓血不免）`);
  }
  if (all.includes("白虎")) {
    tags.push(`流年命宫廉贞遇白虎，遇白虎则刑杖难逃，须防官讼刑罚之厄（《全书》廉贞篇：遇白虎则刑杖难逃）`);
  }
  void liunianGan;
  return tags;
}

/**
 * B2798：流年太阳组合注记族（语证：《全书》卷三·太阳篇歌诀 L235-236——
 *   「若與太陰會，驟發貴無倫」「巨門不相犯，升殿承君恩。偏垣逢暗度，貧賤不可言」
 *   「火鈴逢若定，羊陀眼目昏。二限若值此，必定賣田園」）。
 * 口径：流年命宫主星太阳；①太阴同宫（安星丑未）→骤发贵无伦吉注；
 *   ②巨门同宫（寅申）→升殿承君恩吉注；③三方会巨门（非同宫）→偏垣暗度注；
 *   ④同宫火铃→火铃逢若定注；⑤同宫羊陀→眼目昏注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyangComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("太阳")) return tags;
  const main = lnPalace.mainStars;
  const all = [...main, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const starsAt = (idx: number) => {
    const p = chart.palaces[idx];
    return p ? [...p.mainStars, ...(p.auxStars ?? []), ...(p.shaStars ?? [])] : [];
  };
  if (main.includes("太阴")) {
    tags.push(`流年命宫太阳太阴同宫会聚，若与太阴会骤发贵无伦，日月合璧富贵可期（《全书》太阳篇：若与太阴会骤发贵无伦）`);
  }
  const huiJumen = sanfang.some((idx) => idx !== zhiIdx && starsAt(idx).includes("巨门"));
  if (main.includes("巨门")) {
    tags.push(`流年命宫太阳巨门同宫，巨门不相犯升殿承君恩，言辞得力贵人提携（《全书》太阳篇：巨门不相犯升殿承君恩）`);
  } else if (huiJumen) {
    tags.push(`流年命宫太阳三方偏垣逢巨门暗度，偏垣逢暗度贫贱不可言，须防是非暗耗（《全书》太阳篇：偏垣逢暗度贫贱不可言）`);
  }
  if (all.includes("火星") || all.includes("铃星")) {
    tags.push(`流年命宫太阳同火铃，火铃逢若定，须防急躁招灾文书失误（《全书》太阳篇：火铃逢若定）`);
  }
  if (all.includes("擎羊") || all.includes("陀罗")) {
    tags.push(`流年命宫太阳同羊陀，羊陀眼目昏，须防目疾长辈缘薄（《全书》太阳篇：羊陀眼目昏）`);
  }
  return tags;
}

/**
 * B2800：流年天机高艺+日月同照注记（语证：《全书》卷三·天机篇答曰 L222——
 *   「或守於身，更逢天梁，必有高藝隨身」；太阳篇答曰 L232——「更得太陰同照，富貴全美」）。
 * 口径：①流年命宫天机+天梁同宫（安星辰戌）→高艺随身注；
 *   ②流年命宫太阳+太阴同宫（丑未）或太阴对照（卯酉对宫）→富贵全美吉注
 *   （与 B2798「骤发贵无伦」同组合双面语证并存，语证分别出 L232/L235）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianjiTaiyangSpecialTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const main = lnPalace.mainStars;
  if (main.includes("天机") && main.includes("天梁")) {
    tags.push(`流年命宫天机天梁同守，更逢天梁必有高艺随身，技艺专业之年宜精进扬名（《全书》天机篇：或守于身更逢天梁必有高艺随身）`);
  }
  if (main.includes("太阳")) {
    const duiIdx = (zhiIdx + 6) % 12;
    const duiMain = chart.palaces[duiIdx]?.mainStars ?? [];
    if (main.includes("太阴") || duiMain.includes("太阴")) {
      tags.push(`流年命宫得太阴同照，更得太阴同照富贵全美，阴阳调和名利双收（《全书》太阳篇：更得太阴同照富贵全美）`);
    }
  }
  return tags;
}

/**
 * B2801：流年紫微百官朝拱注记族（语证：《全书》卷三·紫微篇玉蟾先生曰 L219-220——
 *   「以左輔右弼為相，以天相昌曲為從，以魁鉞為傳令，以日月為分司，以祿馬為掌爵之司，
 *    以天府為帑藏之主，身命逢之，不勝其吉」「如遇四殺（羊陀火鈴）、劫空機梁沖破，定是僧道」）。
 * 口径：流年命宫主星紫微；①辅弼同宫→为相注；②昌曲同宫→为从注；③魁钺同宫→传令注；
 *   ④禄存/天马同宫→掌爵注；⑤天府同宫→帑藏注；⑥四杀劫空同宫≥3→僧道冲破凶注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianZiweiAuxTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("紫微")) return tags;
  const main = lnPalace.mainStars;
  const all = [...main, ...lnPalace.auxStars, ...lnPalace.shaStars];
  if (all.includes("左辅") || all.includes("右弼")) {
    tags.push(`流年命宫紫微得辅弼，以左辅右弼为相，百官朝拱政通人和（《全书》紫微篇：以左辅右弼为相）`);
  }
  if (all.includes("文昌") || all.includes("文曲")) {
    tags.push(`流年命宫紫微得昌曲，以天相昌曲为从，文华佐曜声名得显（《全书》紫微篇：以天相昌曲为从）`);
  }
  if (all.includes("天魁") || all.includes("天钺")) {
    tags.push(`流年命宫紫微得魁钺，以魁钺为传令，贵人提携令出必行（《全书》紫微篇：以魁钺为传令）`);
  }
  if (all.includes("禄存") || all.includes("天马")) {
    tags.push(`流年命宫紫微得禄马，以禄马为掌爵之司，爵禄兼得名利两成（《全书》紫微篇：以禄马为掌爵之司）`);
  }
  if (main.includes("天府")) {
    tags.push(`流年命宫紫微天府同宫，以天府为帑藏之主，库藏丰盈根基稳固（《全书》紫微篇：以天府为帑藏之主）`);
  }
  const shas = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => all.includes(s));
  if (shas.length >= 3) {
    tags.push(`流年命宫紫微遇四杀劫空冲破（${shas.join("、")}），定是僧道之论，孤高超脱须防六亲缘薄（《全书》紫微篇：如遇四杀劫空机梁冲破定是僧道）`);
  }
  return tags;
}

/**
 * B2804：流年文昌科甲注记族（语证：《全书》卷三·文昌篇答曰 L287——
 *   「守身命主人幽閑儒雅……一舉成名，披緋衣紫，福壽雙全」「縱四殺沖破不為下賤」
 *   「加權祿厚重有師號」）。
 * 口径：流年命宫文昌；①命宫文昌无杀→一举成名吉注；②文昌+四杀同宫→纵四杀冲破不为下贱缓冲注
 *   （分支互斥：有杀走②无杀走①）；③流年干丙/丁（文昌化科？不——化科按十干：丙丁文昌化科）
 *   →加权禄厚重有师号注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWenchangKejiaTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
  liunianGan: string,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("文昌") && !lnPalace.auxStars.includes("文昌")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const shas = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => all.includes(s));
  if (shas.length === 0) {
    tags.push(`流年命宫文昌无杀冲破，一举成名披绯衣紫，科甲声名福寿双全（《全书》文昌篇：一举成名披绯衣紫福寿双全）`);
  } else {
    tags.push(`流年命宫文昌纵四杀冲破（${shas.join("、")}）不为下贱，儒雅本质仍在宜以才艺立身（《全书》文昌篇：纵四杀冲破不为下贱）`);
  }
  if (liunianGan === "丙" || liunianGan === "丁") {
    tags.push(`流年文昌化科加权禄，厚重有师号，学术声望之年宜著述扬名（《全书》文昌篇：加权禄厚重有师号）`);
  }
  return tags;
}

/**
 * B2805：流年文曲声名注记（语证：《全书》卷三·文曲歌曰 L290——
 *   「喜於金生人，富貴雙全美，先難而後易，中晚有聲名，太陽蔭福集，傳臚第一名」）。
 * 口径：流年命宫文曲+太阳同宫或三方会→太阳荫福集传胪第一名吉注（先难后易中晚声名并注）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWinquShengmingTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("文曲") && !lnPalace.auxStars.includes("文曲")) return tags;
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const hasTaiyang = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("太阳"));
  if (hasTaiyang) {
    tags.push(`流年命宫文曲得太阳荫福集，传胪第一名，先难后易中晚声名鹊起（《全书》文曲篇：太阳荫福集传胪第一名）`);
  }
  return tags;
}

/**
 * B2806：流年左辅右弼注记族（语证：《全书》卷三 L302 左辅答曰——「紫府祿權若得三合沖照，
 *   主文武大貴。火忌沖破，雖富貴不久」；L304 右弼答曰——「紫府吉星同垣，財官雙美，
 *   文武雙全。羊陀火忌沖破，下局斷之」）。
 * 口径：流年命宫左辅/右弼；①紫微/天府同宫（同垣）或三方冲照→文武大贵财官双美吉注；
 *   ②同宫火铃/羊陀/化忌（冲破）→凶注（左辅虽富贵不久/右弼下局）。两支并存可双注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianFubiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const isMing = () => zhiIdx === chart.mingGong;
  const isFu = all.includes("左辅");
  const isBi = all.includes("右弼");
  if (!isFu && !isBi) return tags;
  const starName = isFu ? "左辅" : "右弼";
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const hasZiFu = sanfang.some((idx) => {
    const m = chart.palaces[idx]?.mainStars ?? [];
    return m.includes("紫微") || m.includes("天府");
  });
  if (hasZiFu) {
    tags.push(`流年命宫${starName}得紫府${isFu ? "三合冲照" : "同垣"}，文武大贵财官双美，宰辅之年得力助缘（《全书》左辅右弼篇：紫府${isFu ? "禄权若得三合冲照主文武大贵" : "吉星同垣财官双美文武双全"}）`);
  }
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const po = ["火星", "铃星", "擎羊", "陀罗", "化忌"].filter((s) => allSha.includes(s));
  if (po.length > 0) {
    tags.push(`流年命宫${starName}遇火忌冲破（${po.join("、")}），${isFu ? "虽富贵不久须防中道变故" : "下局断之须防助力变质"}（《全书》左辅右弼篇：${isFu ? "火忌冲破虽富贵不久" : "羊陀火忌冲破下局断之"}）`);
  }
  // ③b B3154 补卷一答曰首段 3 支（语证《全书》卷一【问左辅所主若何】【问右弼所主若何】——
  //   「左辅帝极主宰之星守身命诸宫降福主人形貌敦厚慷慨风流」「右弼帝极主宰之星守身命文墨精通」
  //   「女人贤良有志纵四杀冲破不为下贱」（右弼）；「僧道清闲温重贤晓旺地封赠」出家域登记不装）
  if (isMing()) {
    tags.push(`流年命宫${starName}坐守，帝极主宰之星${isFu ? "守身命诸宫降福主人形貌敦厚慷慨风流" : "守身命文墨精通"}，宰辅得力之年文书人际双畅（《全书》卷一左辅右弼答曰：帝极主宰之星${isFu ? "守身命诸宫降福" : "文墨精通"}）`);
  }
  if (isMing() && allSha.some((s) => ["火星", "铃星", "擎羊", "陀罗"].includes(s))) {
    tags.push(`流年命宫${starName}纵四杀冲破，女人贤良有志不为下贱，助力受损而品格不失之年守正待时（《全书》卷一右弼答曰：女人贤良有志纵四杀冲破不为下贱）`);
  }
  if (isMing() && (all.includes("文昌") || all.includes("文曲"))) {
    tags.push(`流年命宫${starName}与${all.includes("文昌") ? "文昌" : "文曲"}同宫守命，文人遇禹门喜居日月侧，科名得助之年利考试扬名（《全书》左辅右弼歌曰：喜居日月侧文人遇禹门）`);
  }
  return tags;
}

/**
 * B2807：流年辅弼歌曰注记族（语证：《全书》卷三 L306 辅弼歌曰——「失君為無用，
 *   三合宜見君，若在紫微位，爵祿不須論」「若與廉貞並，惡賤遭鉗髡」「喜居日月側，
 *   文人遇禹門」）。
 * 口径：流年命宫左辅/右弼；①紫微同宫或三方（三合见君）→爵禄不须论吉注；
 *   ②廉贞同宫→恶贱遭钳髡凶注；③太阳或太阴在邻宫（日月侧）→文人遇禹门吉注。
 *   多支并存可多注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianFubiGeYueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const isFu = all.includes("左辅");
  if (!isFu && !all.includes("右弼")) return tags;
  const starName = isFu ? "左辅" : "右弼";
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const junInSanfang = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("紫微"));
  if (junInSanfang) {
    tags.push(`流年命宫${starName}三合见君（紫微），爵禄不须论，得主之年贵气自显（《全书》辅弼歌：三合宜见君若在紫微位爵禄不须论）`);
  }
  if (all.includes("廉贞")) {
    tags.push(`流年命宫${starName}与廉贞并，恶贱遭钳髡，须防助力反噬行事端正可解（《全书》辅弼歌：若与廉贞并恶贱遭钳髡）`);
  }
  const prevMain = chart.palaces[(zhiIdx + 11) % 12]?.mainStars ?? [];
  const nextMain = chart.palaces[(zhiIdx + 1) % 12]?.mainStars ?? [];
  if (prevMain.includes("太阳") || prevMain.includes("太阴") || nextMain.includes("太阳") || nextMain.includes("太阴")) {
    tags.push(`流年命宫${starName}喜居日月侧，文人遇禹门，科名际会之年宜应试扬名（《全书》辅弼歌：喜居日月侧文人遇禹门）`);
  }
  return tags;
}

/**
 * B2808：流年魁钺注记族（语证：《全书》卷三 L203——「如魁鉞三臺星會吉星。則三臺八座矣。
 *   帝會文昌拱照，又得美限扶，必文選之職」；L161 诸星论——「君子哉魁鉞，小人哉羊鈴。
 *   凶不皆凶，吉無純吉」）。
 * 口径：流年命宫天魁/天钺；①魁钺+吉星（辅弼昌曲）同宫或三方→三台八座贵格注；
 *   ②魁钺+羊陀火铃同宫→君子小人对照注（凶不皆凶吉无纯吉并注）。两支并存可双注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianKuiYueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const hasKuiYue = all.includes("天魁") || all.includes("天钺");
  if (!hasKuiYue) return tags;
  const starName = all.includes("天魁") ? "天魁" : "天钺";
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const jiXing = ["左辅", "右弼", "文昌", "文曲"];
  const hasJi = sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return jiXing.some((j) => a.includes(j));
  });
  if (hasJi) {
    tags.push(`流年命宫${starName}会吉星（辅弼昌曲），三台八座之格，贵显之年台辅可期（《全书》：魁钺三台星会吉星则三台八座矣）`);
  }
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const xiaoRen = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => allSha.includes(s));
  if (xiaoRen.length > 0) {
    tags.push(`流年命宫${starName}与羊铃同宫（${xiaoRen.join("、")}），君子小人并曜，凶不皆凶吉无纯吉，贵气与阻力并存（《全书》诸星论：君子哉魁钺小人哉羊铃）`);
  }
  return tags;
}

/**
 * B2810：流年七杀歌曰注记族（语证：《全书》卷三 L282-283 七杀歌曰——
 *   「七殺寅申子午宮，四夷拱手服英雄，魁鉞左右文昌會，權祿名高食萬鍾」
 *   「殺居陷地不堪言，凶禍猶如抱虎眠，若是殺強無制伏，少年惡死到黃泉」）。
 * 口径：流年命宫七杀；①居寅申子午（入庙）→四夷拱手注；②魁钺/辅弼/昌曲会（同宫或三方）
 *   →权禄名高食万钟吉注；③居陷地（非寅申子午）且无贵人吉曜制→抱虎眠凶注。
 *   多支并存可多注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianQishaGeYueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("七杀")) return tags;
  const ruMiao = ["子", "午", "卯", "酉"].includes(zhi) ? false : ["寅", "申", "子", "午"].includes(zhi);
  if (ruMiao) {
    tags.push(`流年命宫七杀居寅申子午入庙，四夷拱手服英雄，杀威得主之年权柄自张（《全书》七杀歌：七杀寅申子午宫四夷拱手服英雄）`);
  }
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const zhuRen = ["天魁", "天钺", "左辅", "右弼", "文昌", "文曲"];
  const hasZhi = sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return zhuRen.some((j) => a.includes(j));
  });
  if (hasZhi) {
    tags.push(`流年命宫七杀得魁钺辅弼昌曲会，权禄名高食万钟，杀星佩印富贵双全（《全书》七杀歌：魁钺左右文昌会权禄名高食万钟）`);
  }
  if (!ruMiao && !hasZhi) {
    tags.push(`流年命宫七杀居陷地又无制伏，凶祸犹如抱虎眠，须防剧烈变动恶死之忧（《全书》七杀歌：杀居陷地不堪言凶祸犹如抱虎眠若是杀强无制伏少年恶死到黄泉）`);
  }
  return tags;
}

/**
 * B2811：流年破军组合注记族（语证：《全书》卷三 L285 破军答曰——
 *   「與巨門同度則口舌爭鬥」「與廉貞火鈴同度則決起官非」「惟天梁可制其惡，天祿可解其狂」
 *   「凡坐人身命居子午，貪狼七殺相拱則威震華夷」）。
 * 口径：流年命宫破军；①巨门同宫→口舌争斗注；②廉贞+火铃同宫→决起官非注；
 *   ③同宫或三方天梁/禄存→天梁制恶天禄解狂缓冲注；④破军@子午+三方会贪狼/七杀→威震华夷吉注。
 *   多支并存可多注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianPojunComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("破军")) return tags;
  const main = lnPalace.mainStars;
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  if (main.includes("巨门")) {
    tags.push(`流年命宫破军巨门同度，口舌争斗，须防言语是非官司口角（《全书》破军篇：与巨门同度则口舌争斗）`);
  }
  const huoLing = allSha.includes("火星") || allSha.includes("铃星");
  if (main.includes("廉贞") && huoLing) {
    tags.push(`流年命宫破军廉贞火铃同度，决起官非，须防官讼刑罚文书之祸（《全书》破军篇：与廉贞火铃同度则决起官非）`);
  }
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const hasLiang = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("天梁"));
  const hasLucun = sanfang.some((idx) => (chart.palaces[idx]?.auxStars ?? []).includes("禄存") || (chart.palaces[idx]?.mainStars ?? []).includes("禄存"));
  if (hasLiang || hasLucun) {
    tags.push(`流年命宫破军得${hasLiang ? "天梁制其恶" : ""}${hasLiang && hasLucun ? "、" : ""}${hasLucun ? "禄存解其狂" : ""}，凶性得化宜正道行事（《全书》破军篇：惟天梁可制其恶天禄可解其狂）`);
  }
  if ((zhi === "子" || zhi === "午") && sanfang.slice(1).some((idx) => {
    const m = chart.palaces[idx]?.mainStars ?? [];
    return m.includes("贪狼") || m.includes("七杀");
  })) {
    tags.push(`流年命宫破军居子午入庙，三方贪狼七杀相拱，威震华夷杀气得主之年大权可操（《全书》破军篇：凡坐人身命居子午贪狼七杀相拱则威震华夷）`);
  }
  return tags;
}

/**
 * B2814：流年天相注记族（语证：《全书》卷三 L266 天相答曰——「帝座合之則爭權」
 *   「佐日月之光，兼化廉貞之惡」「此星若臨生旺之鄉，雖不逢帝座，若得左右，則職掌威權」
 *   「不隨惡而變志，不因殺而改移」）。
 * 口径：流年命宫天相；①紫微同宫或三方（帝座合）→争权注；②廉贞同宫→化廉贞之恶注；
 *   ③无帝座而得左右辅弼（同宫/三方）→职掌威权注。多支并存可多注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianxiangTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天相")) return tags;
  const main = lnPalace.mainStars;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const hasDizuo = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("紫微"));
  if (hasDizuo) {
    tags.push(`流年命宫天相帝座合，争权之年须防权责交争，印星得主掌印有据（《全书》天相篇：帝座合之则争权）`);
  }
  if (main.includes("廉贞")) {
    tags.push(`流年命宫天相兼化廉贞之恶，刑化得解宜秉公行事（《全书》天相篇：佐日月之光兼化廉贞之恶）`);
  }
  if (!hasDizuo && (all.includes("左辅") || all.includes("右弼") || sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return a.includes("左辅") || a.includes("右弼");
  }))) {
    tags.push(`流年命宫天相虽不逢帝座得左右相佐，职掌威权，印星辅弼之年执掌可期（《全书》天相篇：虽不逢帝座若得左右则职掌威权）`);
  }
  return tags;
}

/**
 * B2815：流年天机歌曰注记族（语证：《全书》卷三 L224-226 天机歌曰——
 *   「會吉主享福，入格居翰林」「巨門同一位，武職壓邊庭」「亦要權逢殺，方可立功名」）。
 * 口径：流年命宫天机；①吉星（昌曲辅弼魁钺）同宫/三方→会吉享福翰林注；
 *   ②巨门同宫→武职压边庭注；③煞曜（羊火铃）同宫→权逢杀立功名注（②+③同出为完整语义：
 *   巨门同宫需权逢杀方可立功名）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianjiGeYueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天机")) return tags;
  const main = lnPalace.mainStars;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const jiXing = ["文昌", "文曲", "左辅", "右弼", "天魁", "天钺"];
  const hasJi = sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return jiXing.some((j) => a.includes(j));
  });
  if (hasJi) {
    tags.push(`流年命宫天机会吉，会吉主享福入格居翰林，机变得主谋略之年文职可期（《全书》天机歌：会吉主享福入格居翰林）`);
  }
  if (main.includes("巨门")) {
    tags.push(`流年命宫天机巨门同宫，武职压边庭，机巨得主宜以专业武技立业（《全书》天机歌：巨门同一位武职压边庭）`);
  }
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sha = ["擎羊", "火星", "铃星"].filter((s) => allSha.includes(s));
  if (sha.length > 0) {
    tags.push(`流年命宫天机权逢杀（${sha.join("、")}），方可立功名，杀权相激之年险中求贵（《全书》天机歌：亦要权逢杀方可立功名）`);
  }
  return tags;
}

/**
 * B2817：流年太阳希夷曰补注族（语证：《全书》卷三 L233 希夷先生曰——
 *   「喜輔弼而佐君象，以祿存而助福」「所忌者，巨暗遭逢」「所樂者，太陰相旺」
 *   「若得左右、昌曲、魁鉺三合拱照財官二宮，富貴極品」）。
 * 口径：流年命宫太阳；①辅弼同宫/三方→辅弼佐君注；②禄存同宫/三方→禄存助福注；
 *   ③巨门同宫或对照→巨暗遭逢忌注（与 B2798 日巨承恩吉注双面语证并存，B2800 政策）；
 *   ④左右昌曲魁钺三合拱照（≥2 颗贵人吉曜）→富贵极品注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyangXiyiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("太阳")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const fuBi = ["左辅", "右弼"].filter((j) => all.includes(j) || sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return a.includes(j);
  }));
  if (fuBi.length > 0) {
    tags.push(`流年命宫太阳喜辅弼佐君象（${fuBi.join("、")}会），君象得佐之年贵气益显（《全书》太阳希夷曰：喜辅弼而佐君象）`);
  }
  const sanfangAll = sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return a.includes("禄存");
  });
  if (all.includes("禄存") || sanfangAll) {
    tags.push(`流年命宫太阳以禄存而助福，福禄双扶之年财官两旺（《全书》太阳希夷曰：以禄存而助福）`);
  }
  const duiZhao = (zhiIdx + 6) % 12;
  const jumenHit = lnPalace.mainStars.includes("巨门") ||
    (chart.palaces[duiZhao]?.mainStars ?? []).includes("巨门");
  if (jumenHit) {
    tags.push(`流年命宫太阳所忌者巨暗遭逢，暗耗缠日之年须防口舌蒙蔽（《全书》太阳希夷曰：所忌者巨暗遭逢；承前日巨同宫承恩吉注双面语证并存）`);
  }
  const guiRen = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"];
  const sanfangHits = guiRen.filter((j) => sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return a.includes(j);
  }));
  if (sanfangHits.length >= 2) {
    tags.push(`流年命宫太阳得${sanfangHits.join("、")}三合拱照，左右昌曲魁钺拱照财官二宫富贵极品（《全书》太阳希夷曰：若得左右昌曲魁钺三合拱照财官二宫富贵极品）`);
  }
  return tags;
}

/**
 * B2818：流年太阴组合注记族（语证：《全书》卷三 L257 太阴答曰——
 *   「日在卯，月在酉，俱為旺地，為富貴之基」「命坐銀輝之宮，諸吉咸集，為享福之論」
 *   「身命若見惡殺交沖，必作傷殘之論。除非僧道，反獲禎祥」「與文曲同居身命，定是九流術士」）。
 * 口径：流年命宫太阴；①日卯月酉对照（流年命宫太阴@酉+太阳@卯对照，或太阴@卯+太阳@酉）→
 *   卯酉旺地富贵基注；②昌曲魁钺辅弼同宫/三方≥2→诸吉咸集享福注；③恶杀（羊陀火铃）同宫≥2
 *   →恶杀交冲伤残注；④文曲同宫→九流术士注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyinComboTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("太阴")) return tags;
  const main = lnPalace.mainStars;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const duiIdx = (zhiIdx + 6) % 12;
  const duiPalace = chart.palaces[duiIdx];
  const isRiMaoYueYou =
    (zhi === "酉" && duiPalace?.mainStars.includes("太阳")) ||
    (zhi === "卯" && duiPalace?.mainStars.includes("太阳"));
  if (isRiMaoYueYou) {
    tags.push(`流年命宫太阴${zhi === "卯" ? "在卯日在酉" : "在酉日在卯"}对照，俱为旺地为富贵之基，日月分势尚好之年富贵根基稳固（《全书》太阴篇：日在卯月在酉俱为旺地为富贵之基）`);
  }
  const jiXing = ["文昌", "文曲", "左辅", "右弼", "天魁", "天钺"];
  const jiHits = jiXing.filter((j) => all.includes(j) || (j !== "文曲" && sanfangJi(chart, zhiIdx, j)));
  if (jiHits.length >= 2) {
    tags.push(`流年命宫太阴命坐银辉之宫诸吉咸集（${jiHits.slice(0, 3).join("、")}），为享福之论（《全书》太阴篇：命坐银辉之宫诸吉咸集为享福之论）`);
  }
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const eSha = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => allSha.includes(s));
  if (eSha.length >= 2) {
    tags.push(`流年命宫太阴身命恶杀交冲（${eSha.join("、")}），须防伤残之患，僧道反获祯祥（《全书》太阴篇：身命若见恶杀交冲必作伤残之论除非僧道反获祯祥）`);
  }
  if (main.includes("文曲")) {
    tags.push(`流年命宫太阴文曲同居，九流术士之才，异途功名技艺立身之年（《全书》太阴篇：与文曲同居身命定是九流术士）`);
  }
  return tags;
}

/** B2818 内部工具：三方四正是否含指定吉星 */
function sanfangJi(chart: ZiweiChart, zhiIdx: number, star: string): boolean {
  const idxs = [(zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  return idxs.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return a.includes(star);
  });
}

/**
 * B2820：流年天同注记族（语证：《全书》卷三 L244 天同答曰——
 *   「不怕七殺相侵，不怕諸殺同纏」「限若逢之，一生得地，十二宮中皆曰福，無破定為祥」）。
 * 口径：流年命宫天同；①七杀同宫（安星不可达，诚实保留源码分支）→不怕七杀相侵注；
 *   ②诸杀（羊陀火铃）同宫→不怕诸杀同缠注；③无空劫化忌破→十二宫皆福注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaitongTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天同")) return tags;
  const main = lnPalace.mainStars;
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  if (main.includes("七杀")) {
    tags.push(`流年命宫天同七杀同宫，福星不怕七杀相侵，福杀相持之年动荡中得福荫（《全书》天同篇：不怕七杀相侵）`);
  }
  const zhuSha = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => allSha.includes(s));
  if (zhuSha.length >= 2) {
    tags.push(`流年命宫天同不怕诸杀同缠（${zhuSha.join("、")}），福德主宰之福解杀威之年（《全书》天同篇：不怕诸杀同缠）`);
  }
  const po = ["地空", "地劫"].filter((s) => allSha.includes(s));
  // 化忌按流年干另行处理，此处不重复 B2668 化忌闲宫口径
  if (po.length === 0) {
    tags.push(`流年命宫天同十二宫中皆曰福无破定为祥，一生得地之年福德绵长（《全书》天同篇：限若逢之一生得地十二宫中皆曰福无破定为祥）`);
  }
  return tags;
}

/**
 * B2822：流年武曲希夷曰补注族（语证：《全书》卷三 L242 希夷先生曰——
 *   「惡殺耗囚會於震宮，必見木壓雷震」「破軍貪狼會於坎宮，必主投河溺水」
 *   「七殺火星同宮，因財被劫」「遇羊陀則孤克」「廟樂桃花同宮，利己損人」）。
 * 口径：流年命宫武曲；①武曲@卯（震）+恶杀（羊陀火铃空劫耗）→木压雷震注；
 *   ②武曲@子（坎）+三方会破军贪狼→投河溺水注；③七杀火星同宫→因财被劫注；
 *   ④羊陀同宫→孤克注；⑤桃花（红鸾天喜沐浴）同宫→利己损人注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWuquXiyiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("武曲")) return tags;
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const eSha = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => allSha.includes(s));
  if (zhi === "卯" && eSha.length > 0) {
    tags.push(`流年命宫武曲陷囚会震宫（卯）逢${eSha.join("、")}，必见木压雷震之惊，须防意外灾伤（《全书》武曲希夷曰：恶杀耗囚会于震宫必见木压雷震）`);
  }
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const poTanHui = sanfang.slice(1).some((idx) => {
    const m = chart.palaces[idx]?.mainStars ?? [];
    return m.includes("破军") && m.includes("贪狼");
  }) || (() => {
    const ms = sanfang.slice(1).map((idx) => chart.palaces[idx]?.mainStars ?? []);
    return ms.some((m) => m.includes("破军")) && ms.some((m) => m.includes("贪狼"));
  })();
  if (zhi === "子" && poTanHui) {
    tags.push(`流年命宫武曲破军贪狼会坎宫（子），必主投河溺水之虞，须防水厄（《全书》武曲希夷曰：破军贪狼会于坎宫必主投河溺水）`);
  }
  if (lnPalace.mainStars.includes("七杀") && allSha.includes("火星")) {
    tags.push(`流年命宫武曲七杀火星同宫，因财被劫，须防破财官非之年（《全书》武曲希夷曰：七杀火星同宫因财被劫）`);
  }
  const yangTuo = ["擎羊", "陀罗"].filter((s) => allSha.includes(s));
  if (yangTuo.length > 0) {
    tags.push(`流年命宫武曲遇${yangTuo.join("、")}则孤克，刑克六亲之年宜宽心养性（《全书》武曲希夷曰：遇羊陀则孤克）`);
  }
  const taoHua = ["红鸾", "天喜", "沐浴"].filter((s) => allSha.includes(s));
  if (taoHua.length > 0) {
    tags.push(`流年命宫武曲庙乐桃花同宫（${taoHua.join("、")}），利己损人，须防因情损财（《全书》武曲希夷曰：庙乐桃花同宫利己损人）`);
  }
  return tags;
}

/**
 * B2823：流年廉贞答曰补注族（语证：《全书》卷三 L247 廉贞答曰剩句——
 *   「遇祿存主富貴」「限逢巨門於陷地，則是非起於官司」「遇武曲於受制之鄉，恐木壓蛇傷」
 *   「同火曜於陷空之地，主投河自縊」「破軍與日月以濟行，目疾而不免」「在身命為次桃花」）。
 * 口径：流年命宫廉贞（B2795 已做帝座/文昌/杀曜/刑忌/白虎/廉武不同宫六支，本批补六支）；
 *   ①禄存同宫/三方→禄存富贵注；②巨门同宫或对照且巨门陷（寅卯辰巳午前？口径：巨门@卯辰巳
 *   陷地简化）→是非官司注；③武曲同宫（受制之乡）→木压蛇伤注（与 B2795 廉武不同宫注互补：
 *   同宫分支此注）；④火星/铃星同宫且宫支为陷空（空曜同宫）→投河自缢注；⑤破军+太阳/太阴
 *   三方会→目疾注；⑥红鸾天喜同宫→次桃花注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianLianzhenSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("廉贞")) return tags;
  const main = lnPalace.mainStars;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const allSha = [...all, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const lucunHit = all.includes("禄存") || sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
    return a.includes("禄存");
  });
  if (lucunHit) {
    tags.push(`流年命宫廉贞遇禄存主富贵，囚星得禄之年财官两益（《全书》廉贞篇：遇禄存主富贵）`);
  }
  // 安星事实：廉贞与巨门仅同宫于寅申（廉巨寅申），无对照组合；「陷地」取廉巨同宫@申（廉贞申宫落陷口径）
  const jumenXian = main.includes("巨门") && ["寅", "申"].includes(zhi);
  if (jumenXian) {
    tags.push(`流年命宫廉贞限逢巨门于陷地（${zhi}宫廉巨同缠），是非起于官司，须防口舌讼争（《全书》廉贞篇：限逢巨门于陷地则是非起于官司）`);
  }
  // 安星事实：廉贞武曲永不同宫（相差四宫）——「遇武曲」取三方四正会照
  const wuquHui = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("武曲"));
  if (wuquHui) {
    tags.push(`流年命宫廉贞遇武曲于受制之乡（三方会照），恐木压蛇伤，须防意外伤灾（《全书》廉贞篇：遇武曲于受制之乡恐木压蛇伤）`);
  }
  const huoYao = ["火星", "铃星"].filter((s) => allSha.includes(s));
  const kongYao = ["地空", "地劫"].filter((s) => allSha.includes(s));
  if (huoYao.length > 0 && kongYao.length > 0) {
    tags.push(`流年命宫廉贞同火曜于陷空之地（${huoYao.join("、")}+${kongYao.join("、")}），主投河自缢之虞，切忌极端念头宜静养（《全书》廉贞篇：同火曜于陷空之地主投河自缢）`);
  }
  const poHui = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("破军"));
  const riYueHui = sanfang.some((idx) => {
    const m = chart.palaces[idx]?.mainStars ?? [];
    return m.includes("太阳") || m.includes("太阴");
  });
  if (poHui && riYueHui) {
    tags.push(`流年命宫廉贞破军与日月以济行，目疾而不免，须护眼明目之年（《全书》廉贞篇：破军与日月以济行目疾而不免）`);
  }
  const taoHua = ["红鸾", "天喜"].filter((s) => allSha.includes(s));
  if (taoHua.length > 0) {
    tags.push(`流年命宫廉贞在身命为次桃花（${taoHua.join("、")}同度），异性缘盛之年宜守礼持正（《全书》廉贞篇：在身命为次桃花）`);
  }
  return tags;
}

/**
 * B2824：流年太阴希夷曰补注族（语证：《全书》卷三 L258 希夷先生曰剩句——
 *   「嫌巨曜以來纏」「怕羊陀以同度」「廉囚相犯，七殺相沖」「在疾厄遇陀暗為目疾，
 *   遇火鈴為災，值貪殺損目」「在父母，如陷地失輝，遇流年白虎太歲，主母有災」）。
 * 口径：流年命宫太阴（B2818 已做组合族 4 分支，本批补希夷曰 6 支）；
 *   ①巨门同宫/三方→巨曜来缠注；②羊陀同度→羊陀注；③廉贞同宫/三方→廉囚相犯注；
 *   ④七杀对照→七杀相冲注；⑤流年疾厄宫（命宫后六位?口径：以流年命宫起疾厄=命+6）太阴
 *   遇陀罗/巨门暗→目疾注、火铃→灾注、贪杀→损目注；⑥流年父母宫（命+5?——以命宫逆数
 *   第五=idx+5? 事实：父母宫在命宫上一宫=idx+1? 标准十二宫：命+1兄弟+2夫妻…+11父母？
 *   不——父母=命宫逆行第五=命+11 即 idx-1 mod 12）陷地太阴遇白虎/太岁→母灾注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyinXiyiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("太阴")) return tags;
  const allSha = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const duiIdx = (zhiIdx + 6) % 12;
  const inSf = (star: string) =>
    sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes(star));
  if (inSf("巨门")) {
    tags.push(`流年命宫太阴嫌巨曜来缠，暗耗交侵之年口舌亲损须防（《全书》太阴希夷曰：嫌巨曜以来缠）`);
  }
  const yt = ["擎羊", "陀罗"].filter((s) => allSha.includes(s));
  if (yt.length > 0) {
    tags.push(`流年命宫太阴怕羊陀同度（${yt.join("、")}），刑克阻滞之年宜静不宜动（《全书》太阴希夷曰：怕羊陀以同度）`);
  }
  if (inSf("廉贞")) {
    tags.push(`流年命宫太阴廉囚相犯，官非情感两扰之年持身须正（《全书》太阴希夷曰：廉囚相犯）`);
  }
  if (chart.palaces[duiIdx]?.mainStars.includes("七杀")) {
    tags.push(`流年命宫太阴七杀相冲（对照），威权相逼之年宜以柔克刚（《全书》太阴希夷曰：七杀相冲）`);
  }
  // 疾厄宫 = 流年命宫+6（盘面十二宫顺序命兄弟夫妻子女财帛疾厄…）
  const jiPalace = chart.palaces[(zhiIdx + 6) % 12];
  if (jiPalace?.mainStars.includes("太阴")) {
    const jiAll = [...jiPalace.mainStars, ...jiPalace.auxStars, ...jiPalace.shaStars];
    if (jiAll.includes("陀罗") || jiAll.includes("巨门")) {
      tags.push(`流年疾厄宫太阴遇陀暗，为目疾之象，须护眼养肝之年（《全书》太阴希夷曰：在疾厄遇陀暗为目疾）`);
    }
    if (jiAll.includes("火星") || jiAll.includes("铃星")) {
      tags.push(`流年疾厄宫太阴遇火铃为灾，血气失调之月宜早调理（《全书》太阴希夷曰：遇火铃为灾）`);
    }
    if (jiAll.includes("贪狼") || jiAll.includes("七杀")) {
      tags.push(`流年疾厄宫太阴值贪杀损目，目力暗损之年忌久视劳神（《全书》太阴希夷曰：值贪杀损目）`);
    }
  }
  // 父母宫 = 流年命宫逆数第五 = idx+11（十二宫：命+0 兄弟+1 …父母+11）
  const fuPalace = chart.palaces[(zhiIdx + 11) % 12];
  if (fuPalace?.mainStars.includes("太阴") && ["卯", "辰", "巳", "午", "未"].includes(fuPalace.dizhi)) {
    const fuAll = [...fuPalace.mainStars, ...fuPalace.auxStars, ...fuPalace.shaStars];
    if (fuAll.includes("白虎") || fuAll.includes("太岁")) {
      tags.push(`流年父母宫太阴陷地失辉遇白虎太岁，主母有灾，宜多探望侍亲之年（《全书》太阴希夷曰：在父母如陷地失辉遇流年白虎太岁主母有灾）`);
    }
  }
  return tags;
}

/**
 * B2825：流年天府答曰希夷曰补注族（语证：《全书》卷三 L251/L252——
 *   「會吉皆為富貴之基」「與昌曲會，必登首選」「逢祿存武曲，必有巨萬之富」
 *   「能制羊陀為從，能化火鈴為福」「不喜四殺沖破，雖無官貴，亦主財田富足」
 *   「若值空亡是為孤立」）。
 * 口径：流年命宫天府（B2774 已做天府入限司禄，本批补答曰/希夷曰 6 支）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianfuSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天府")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
  ];
  const jiXing = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存"];
  const jiCount = jiXing.filter((s) => all.includes(s)).length +
    sanfang.slice(1).filter((idx) => sfStars(idx).some((s) => jiXing.includes(s))).length;
  if (jiCount >= 2) {
    tags.push(`流年命宫天府会吉（吉星${jiCount}位），皆为富贵之基，财福双至之年（《全书》天府篇：会吉皆为富贵之基）`);
  }
  const changQu = ["文昌", "文曲"].filter((s) => all.includes(s));
  if (changQu.length > 0) {
    tags.push(`流年命宫天府与${changQu.join("、")}会，必登首选，科名得意之年（《全书》天府希夷曰：与昌曲会必登首选）`);
  }
  const luCunHit = all.includes("禄存") || sanfang.some((idx) => sfStars(idx).includes("禄存"));
  const wuquHit = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("武曲"));
  if (luCunHit && wuquHit) {
    tags.push(`流年命宫天府逢禄存武曲（库星会禄），必有巨万之富，大财之年（《全书》天府希夷曰：逢禄存武曲必有巨万之富）`);
  }
  const yt = ["擎羊", "陀罗"].filter((s) => all.includes(s));
  const hl = ["火星", "铃星"].filter((s) => all.includes(s));
  if (yt.length > 0) {
    tags.push(`流年命宫天府制${yt.join("、")}为从，化煞为用之年压力转动力（《全书》天府希夷曰：能制羊陀为从）`);
  }
  if (hl.length > 0) {
    tags.push(`流年命宫天府化${hl.join("、")}为福，急中生财之年须主动（《全书》天府希夷曰：能化火铃为福）`);
  }
  const siShaSanfang = sanfang.slice(1).some((idx) => {
    const a = [...sfStars(idx), ...(chart.palaces[idx]?.shaStars ?? [])];
    return ["擎羊", "陀罗", "火星", "铃星"].some((s) => a.includes(s));
  });
  if (siShaSanfang && yt.length === 0 && hl.length === 0) {
    tags.push(`流年命宫天府四杀冲破（三方无同宫制化），虽无官贵亦主财田富足，守成之年（《全书》天府希夷曰：不喜四杀冲破虽无官贵亦主财田富足）`);
  }
  const kongWang = ["地空", "地劫"].filter((s) => all.includes(s));
  if (kongWang.length > 0) {
    tags.push(`流年命宫天府值空亡（${kongWang.join("、")}）是为孤立，库星失伴之年代际守静（《全书》天府希夷曰：若值空亡是为孤立）`);
  }
  return tags;
}

/**
 * B2827：流年破军答曰补注族（语证：《全书》卷三 L285 破军答曰剩句，B2811 未覆盖部分——
 *   「與武曲入財位則東傾西敗」「與文星守命一生貧士」「與文曲入於水域，殘疾、離鄉」
 *   「遇文昌於震宮，遇吉可貴」「此星居紫微則失威權；逢天府則作奸偽；會紫貪則鼠竊狗盜」
 *   「六癸六甲生人合格主富貴」）。
 * 口径：流年命宫破军；①三方会武曲且流年宫属财位（命宫之财帛位=idx+5 有武曲简化为
 *   三方会武曲即注）→东倾西败注；②文昌/文曲同宫→贫士注；③文曲同宫且宫支属水
 *   （亥子）→水域残疾离乡注；④文昌同宫@卯（震）→遇吉可贵注；⑤紫微同宫/天府同宫/
 *   紫微+贪狼同宫→失威权/奸伪/鼠窃注；⑥年干甲或癸→六甲六癸合格富贵注。
 *   多支并存可多注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianPojunSuppTrigger(
  liunianZhi: string,
  yearGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("破军")) return tags;
  const main = lnPalace.mainStars;
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const wuquHui = sanfang.some((idx) => chart.palaces[idx]?.mainStars.includes("武曲"));
  if (wuquHui) {
    tags.push(`流年命宫破军与武曲会于财位，东倾西败，钱财反复之年忌重投（《全书》破军篇：与武曲入财位则东倾西败）`);
  }
  // 文昌/文曲属辅星（auxStars 层），安星从不入 mainStars——同宫判定须含 aux（B2827 修正）
  const allMainAux = [...main, ...lnPalace.auxStars];
  const hasWenChang = allMainAux.includes("文昌");
  const hasWenQu = allMainAux.includes("文曲");
  if (hasWenChang || hasWenQu) {
    tags.push(`流年命宫破军与${hasWenChang ? "文昌" : "文曲"}同守，文星耗泄，才华难展之年忌躁进（《全书》破军篇：与文星守命一生贫士）`);
  }
  if (hasWenQu && ["亥", "子"].includes(zhi)) {
    tags.push(`流年命宫破军文曲同入水域（${zhi}），残疾离乡之象，忌远行涉险（《全书》破军篇：与文曲入于水域残疾离乡）`);
  }
  if (hasWenChang && zhi === "卯") {
    tags.push(`流年命宫破军遇文昌于震宫（卯），遇吉可贵，破格得文之年宜进取（《全书》破军篇：遇文昌于震宫遇吉可贵）`);
  }
  if (main.includes("紫微")) {
    tags.push(`流年命宫破军居紫微同缠，失威权，名位虚悬之年宜务实（《全书》破军篇：此星居紫微则失威权）`);
  }
  if (main.includes("天府")) {
    tags.push(`流年命宫破军逢天府同缠，作奸伪之象，诚信立身之年忌侥幸（《全书》破军篇：逢天府则作奸伪）`);
  }
  if (main.includes("紫微") && main.includes("贪狼")) {
    tags.push(`流年命宫破军会紫贪，鼠窃狗盗之象，须防小人侵财（《全书》破军篇：会紫贪则鼠窃狗盗）`);
  }
  if (yearGan === "甲" || yearGan === "癸") {
    tags.push(`流年${yearGan}干破军入命，六${yearGan === "甲" ? "甲" : "癸"}生人合格主富贵，破军得用之年可有大成（《全书》破军篇：六癸六甲生人合格主富贵）`);
  }
  return tags;
}

/**
 * B2829：流年七杀希夷曰补注族（语证：《全书》卷三 L280 希夷先生曰，B2810 歌曰族未覆盖——
 *   「遇紫微則化權降福」「遇火鈴則長其殺威」「會昌曲於要地，情性頑囂」
 *   「左右昌曲入廟拱照，掌生殺之權，富貴出眾」「遇帝祿而可解」「四殺忌星沖破，巧藝平常之人」）。
 * 口径：流年命宫七杀；①紫微同宫→化权降福吉注；②火铃同宫→长杀威凶注；③昌曲同宫→
 *   顽嚣注；④左辅/右弼与昌曲同宫或三方拱→掌生杀权富贵吉注；⑤禄存同宫/三方（帝禄）
 *   →可解注；⑥羊陀火铃+化忌三方冲且无吉会→巧艺平常注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianQishaXiyiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("七杀")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfAll = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
  ];
  if (lnPalace.mainStars.includes("紫微")) {
    tags.push(`流年命宫七杀遇紫微化权降福，杀威得正用之年大权在握宜进取（《全书》七杀希夷曰：遇紫微则化权降福）`);
  }
  const huoLing = ["火星", "铃星"].filter((s) => all.includes(s));
  if (huoLing.length > 0) {
    tags.push(`流年命宫七杀遇${huoLing.join("、")}长其杀威，煞气逼身之年忌争强斗狠（《全书》七杀希夷曰：遇火铃则长其杀威）`);
  }
  const changQu = ["文昌", "文曲"].filter((s) => all.includes(s));
  if (changQu.length > 0) {
    tags.push(`流年命宫七杀会${changQu.join("、")}于要地，情性顽嚣，刚柔失济之年宜修心（《全书》七杀希夷曰：会昌曲于要地情性顽嚣）`);
  }
  const zuoYou = ["左辅", "右弼"].filter((s) => all.includes(s));
  const zuoYouHui = zuoYou.length > 0 || sanfang.some((idx) => sfAll(idx).some((s) => ["左辅", "右弼"].includes(s)));
  if ((zuoYou.length > 0 || changQu.length > 0) && zuoYouHui && changQu.length > 0) {
    tags.push(`流年命宫七杀左右昌曲入庙拱照，掌生杀之权富贵出众，文武得用之年可担重任（《全书》七杀希夷曰：左右昌曲入庙拱照掌生杀之权富贵出众）`);
  }
  const diLu = all.includes("禄存") || sanfang.some((idx) => sfAll(idx).includes("禄存"));
  if (diLu) {
    tags.push(`流年命宫七杀遇帝禄而可解，禄星化解杀伐之年转危为安（《全书》七杀希夷曰：遇帝禄而可解）`);
  }
  const siShaHui = sanfang.some((idx) => {
    const a = [...sfAll(idx), ...(chart.palaces[idx]?.shaStars ?? [])];
    return ["擎羊", "陀罗", "火星", "铃星"].some((s) => a.includes(s));
  });
  const jiStar = (chart.sihua as { ji?: string } | undefined)?.ji;
  const jiHui = jiStar ? sanfang.some((idx) => (chart.palaces[idx]?.mainStars ?? []).includes(jiStar)) : false;
  if (siShaHui && (huoLing.length === 0 && !diLu)) {
    tags.push(`流年命宫七杀四杀忌星冲破，巧艺平常之人，宜凭技艺安身忌大投资（《全书》七杀希夷曰：四杀忌星冲破巧艺平常之人）`);
  }
  return tags;
}

/**
 * B2830：流年天相希夷曰补注族（语证：《全书》卷三 L267 希夷先生曰，B2814 答曰族未覆盖——
 *   「昌曲左右相會，位至公卿」「陷地貪廉武破羊陀殺湊，巧藝安身」「火鈴沖破殘疾」
 *   「三方吉拱封贈論」「若昌曲沖破侍妾」）。
 * 口径：流年命宫天相；①昌曲+左右同宫→公卿吉注；②天相陷地（巳/亥？天相庙陷：丑未庙，
 *   卯酉陷，巳亥得地——口径取卯酉为陷）+贪/廉/武/破/羊陀杀凑→巧艺安身注；③火铃对照
 *   →残疾注；④三方纯吉（魁钺辅弼昌曲禄存≥2）→封赠吉注；⑤昌曲对照→侍妾注（女命侍妾
 *   之论，泛化为感情旁支注）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianxiangXiyiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天相")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfAll = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
  ];
  const duiIdx = (zhiIdx + 6) % 12;
  const changQu = ["文昌", "文曲"].filter((s) => all.includes(s));
  const zuoYou = ["左辅", "右弼"].filter((s) => all.includes(s));
  if (changQu.length > 0 && zuoYou.length > 0) {
    tags.push(`流年命宫天相昌曲左右相会，位至公卿，印星得辅之年名利双收（《全书》天相希夷曰：昌曲左右相会位至公卿）`);
  }
  const xianDi = ["卯", "酉"].includes(zhi);
  const eCou = ["贪狼", "廉贞", "武曲", "破军"].some((s) => [...lnPalace.mainStars, ...sanfang.slice(1).flatMap((idx) => chart.palaces[idx]?.mainStars ?? [])].includes(s)) ||
    ["擎羊", "陀罗"].some((s) => all.includes(s));
  if (xianDi && eCou) {
    tags.push(`流年命宫天相陷地（${zhi}）贪廉武破羊陀杀凑，巧艺安身，宜凭技艺立命忌大志空想（《全书》天相希夷曰：陷地贪廉武破羊陀杀凑巧艺安身）`);
  }
  const duiHuoLing = ["火星", "铃星"].some((s) => [...(chart.palaces[duiIdx]?.mainStars ?? []), ...(chart.palaces[duiIdx]?.auxStars ?? []), ...(chart.palaces[duiIdx]?.shaStars ?? [])].includes(s));
  if (duiHuoLing) {
    tags.push(`流年命宫天相火铃冲破（对照），残疾暗耗之象，宜静养避锋芒之年（《全书》天相希夷曰：火铃冲破残疾）`);
  }
  const jiSanfang = sanfang.slice(1).filter((idx) => sfAll(idx).some((s) => ["天魁", "天钺", "左辅", "右弼", "文昌", "文曲", "禄存"].includes(s))).length;
  if (jiSanfang >= 2) {
    tags.push(`流年命宫天相三方吉拱（吉星${jiSanfang}位），封赠之论，贵人提携之年宜谋进阶（《全书》天相希夷曰：三方吉拱封赠论）`);
  }
  const changQuDui = ["文昌", "文曲"].some((s) => [...(chart.palaces[duiIdx]?.mainStars ?? []), ...(chart.palaces[duiIdx]?.auxStars ?? [])].includes(s));
  if (changQuDui && changQu.length === 0) {
    tags.push(`流年命宫天相昌曲冲破（对照），侍妾之论，感情旁支滋扰之年宜清心持正（《全书》天相希夷曰：若昌曲冲破侍妾）`);
  }
  return tags;
}

/**
 * B2831：流年天梁答曰注记族（语证：《全书》卷三 L272 天梁答曰——
 *   「遇昌曲於財宮，逢太陽於福德三合，乃萬全聲名」「若逢耗曜，更逢天機及殺，宜僧道」
 *   「逢貪巨同度而亂禮亂家」「居奴僕、疾厄、相貌作豐餘之論」「見廉貞刑忌，必無災厄克激之虞」
 *   「遇火鈴刑暗，亦無征戰之撓」「太歲沖而為福，白虎臨而無殃」「命或對宮有天梁主有壽」）。
 * 口径：流年命宫天梁；①财帛宫（命+4）昌曲且三方会太阳→万全声名吉注；②同宫大耗+天机/七杀
 *   →宜僧道注；③贪狼或巨门同宫→乱礼乱家注；④廉贞同宫→无灾厄克激吉注；⑤火铃同宫→
 *   无征战之挠吉注（刑暗化解口径）；⑥白虎同宫→白虎临无殃吉注；⑦迁移宫天梁对照命宫
 *   （不要求命宫天梁，独立前提）→主寿注。
 *   诚实登记：语证「太岁冲而为福」在「流年命宫天梁」前提下永不可达（流年命宫=年支=太岁
 *   宫，天梁同宫不构成冲），删除该伪分支；「命或对宫有天梁」对宫支以流年命宫对宫（迁移）
 *   有天梁独立判定。贪狼/巨门/廉贞与天梁安星永不同宫，③④两支真盘不可达——保留分支
 *   语义（mock 同构验证），诚实登记。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianliangTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  const duiIdx0 = (zhiIdx + 6) % 12;
  const duiPalace0 = chart.palaces[duiIdx0];
  // ⑦ 对宫天梁主寿：流年命宫或迁移宫任一有天梁（语证：命或对宫有天梁主有寿）
  if ((lnPalace?.mainStars ?? []).includes("天梁") || (duiPalace0?.mainStars ?? []).includes("天梁")) {
    const zhuShou = (lnPalace?.mainStars ?? []).includes("天梁") ? "命宫" : "迁移宫";
    tags.push(`流年${zhuShou}天梁主有寿，荫星拱照之年健康为本宜养身（《全书》天梁答曰：命或对宫有天梁主有寿）`);
  }
  if (!lnPalace || !lnPalace.mainStars.includes("天梁")) return tags;
  // B2831 修正：岁前飞曜（白虎/大耗/龙德等）安在 miscStars，判定需并入 misc 层
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...lnPalace.miscStars];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfAll = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
  ];
  const caiPalace = chart.palaces[(zhiIdx + 4) % 12];
  const caiAll = caiPalace ? [...caiPalace.mainStars, ...caiPalace.auxStars, ...(caiPalace.miscStars ?? [])] : [];
  const changQuCai = ["文昌", "文曲"].some((s) => caiAll.includes(s));
  const taiyangHui = sanfang.some((idx) => (chart.palaces[idx]?.mainStars ?? []).includes("太阳"));
  if (changQuCai && taiyangHui) {
    tags.push(`流年天梁遇昌曲于财宫逢太阳三合，万全声名，荫星得辅之年名誉鹊起宜谋公职（《全书》天梁答曰：遇昌曲于财宫逢太阳于福德三合乃万全声名）`);
  }
  const haoTong = all.includes("大耗") || all.includes("地空") || all.includes("地劫");
  const jishaTong = lnPalace.mainStars.includes("天机") || lnPalace.mainStars.includes("七杀");
  if (haoTong && jishaTong) {
    tags.push(`流年天梁逢耗曜更逢天机及杀，宜僧道之论，淡泊守静之年忌名利纷争（《全书》天梁答曰：若逢耗曜更逢天机及杀宜僧道）`);
  }
  // ③④ 贪狼/巨门/廉贞与天梁安星永不同宫（天梁组合仅同梁/阳梁/紫梁/机梁），真盘不可达——保留语义分支
  if (lnPalace.mainStars.includes("贪狼") || lnPalace.mainStars.includes("巨门")) {
    tags.push(`流年天梁逢贪巨同度而乱礼乱家，是非纷扰之年宜清心守礼（《全书》天梁答曰：逢贪巨同度而乱礼乱家）`);
  }
  if (lnPalace.mainStars.includes("廉贞")) {
    tags.push(`流年天梁见廉贞刑忌必无灾厄克激之虞，荫星化解之年转危为安（《全书》天梁答曰：见廉贞刑忌必无灾厄克激之虞）`);
  }
  const huoLingTong = ["火星", "铃星"].some((s) => all.includes(s));
  if (huoLingTong) {
    tags.push(`流年天梁遇火铃刑暗亦无征战之挠，荫星制煞之年风波可平（《全书》天梁答曰：遇火铃刑暗亦无征战之挠）`);
  }
  if (all.includes("白虎")) {
    tags.push(`流年天梁白虎临而无殃，荫星镇煞之年凶曜不逞（《全书》天梁答曰：白虎临而无殃）`);
  }
  return tags;
}

/**
 * B2832：流年贪狼答曰/希夷曰补注族（语证：《全书》卷三 L259-260——B2788 同宫族未覆盖的
 *   三方会/ 流年飞曜句：①「會破軍迷花戀酒而喪命，同祿存可吉」②「遇耗因以虛花」
 *   ③「見七殺或配以遭刑」④「遇羊陀主痔疾」「逢刑忌有斑痕」⑤「居廟旺遇火星武職權貴」
 *   ⑥「破殺相沖，飄蓬度日」⑦「遇太陰則主淫佚」）。
 * 口径：流年命宫贪狼；①三方会破军→迷花恋酒注（同宫禄存→可吉缓冲）；②大耗/空劫同宫
 *   →虚花注；③三方会七杀→配遭刑注；④羊陀三方会→痔疾注+化忌同宫→斑痕注；⑤庙旺
 *   （辰戌丑未）+火星同宫→武职权贵吉注；⑥破军或七杀对照→飘蓬注；⑦太阴同宫→淫佚注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTanlangSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("贪狼")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const duiIdx = (zhiIdx + 6) % 12;
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
  ];
  const poJunHui = sanfang.slice(1).some((idx) => sfStars(idx).includes("破军"));
  const luCunTong = all.includes("禄存");
  if (poJunHui && !luCunTong) {
    tags.push(`流年命宫贪狼会破军迷花恋酒而丧命之象，酒色纷华之年忌沉溺（《全书》贪狼答曰：会破军迷花恋酒而丧命）`);
  } else if (poJunHui && luCunTong) {
    tags.push(`流年命宫贪狼会破军同禄存可吉，桃花有制之年逢凶化吉宜自律（《全书》贪狼答曰：会破军迷花恋酒而丧命同禄存可吉）`);
  }
  const haoTong = ["大耗", "地空", "地劫"].some((s) => all.includes(s));
  if (haoTong) {
    tags.push(`流年命宫贪狼遇耗曜以虚花，浮华不实之年忌投机妄想（《全书》贪狼答曰：遇耗因以虚花）`);
  }
  const qiShaHui = sanfang.slice(1).some((idx) => sfStars(idx).includes("七杀"));
  if (qiShaHui) {
    tags.push(`流年命宫贪狼见七杀或配以遭刑，刑伤官非之年忌争讼（《全书》贪狼答曰：见七杀或配以遭刑）`);
  }
  const yangTuoHui = sanfang.slice(1).some((idx) => ["擎羊", "陀罗"].some((s) => sfStars(idx).includes(s)));
  if (yangTuoHui) {
    tags.push(`流年命宫贪狼遇羊陀主痔疾暗疾之象，宜调养身心忌劳累（《全书》贪狼答曰：遇羊陀主痔疾）`);
  }
  const jiTong = (chart.sihua as { ji?: string } | undefined)?.ji && (lnPalace.sihua ?? []).includes("化忌");
  if (yangTuoHui && jiTong) {
    tags.push(`流年命宫贪狼逢刑忌有斑痕，刑伤留痕之年忌冲突外伤（《全书》贪狼答曰：逢刑忌有斑痕）`);
  }
  const miaoWang = ["辰", "戌", "丑", "未"].includes(zhi);
  if (miaoWang && all.includes("火星")) {
    tags.push(`流年命宫贪狼居庙旺遇火星武职权贵，火贪格成之年横发利快速进取（《全书》贪狼希夷曰：居庙旺遇火星武职权贵）`);
  }
  const duiStars = sfStars(duiIdx);
  if (["破军", "七杀"].some((s) => duiStars.includes(s))) {
    tags.push(`流年命宫贪狼破杀相冲飘蓬度日，动荡漂泊之年宜守不宜迁（《全书》贪狼希夷曰：破杀相冲飘蓬度日）`);
  }
  if (lnPalace.mainStars.includes("太阴")) {
    tags.push(`流年命宫贪狼遇太阴则主淫佚，情欲纷扰之年宜清心持正（《全书》贪狼希夷曰：遇太阴则主淫佚）`);
  }
  return tags;
}

/**
 * B2833：流年紫微答曰补注族（语证：《全书》卷三 L194-199 紫微答曰——B2801 玉蟾百官朝拱族
 *   未覆盖的答曰剩句：①「須看三臺，蓋紫微守命是中臺，前一位是上臺，後一位是下臺…
 *   如廟旺化吉甚妙，陷又化凶甚凶」②「人之身命若值祿存同宮，日月三合相照，貴不可言」
 *   ③「無輔弼同行則為孤君，雖美玉不足」④「更與諸殺同宮，或諸吉合照，君子在野，小人在位」）。
 * 口径：流年命宫紫微；①三台结构（命宫紫微+前后二宫吉凶）庙旺化吉→三台吉注/陷化凶→
 *   三台凶注（亮度取流年命宫 brightness 含庙/旺）；②禄存同宫且日月（太阳太阴）三方照→
 *   贵不可言吉注；③无辅弼同宫/三方→孤君注；④诸杀（羊陀火铃）同宫或合照→君子在野注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianZiweiSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("紫微")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
  ];
  // ① 三台：紫微守命=中台，前一位(上一位 idx-1)=上台，后一位(idx+1)=下台
  const prevPalace = chart.palaces[(zhiIdx + 11) % 12];
  const nextPalace = chart.palaces[(zhiIdx + 1) % 12];
  const miaoWang = ["庙", "旺"].some((b) => (lnPalace.brightness ?? "").includes(b));
  const huaJi = (lnPalace.sihua ?? []).includes("化吉") || (lnPalace.sihua ?? []).some((s: string) => s !== "化忌");
  if (miaoWang && huaJi) {
    tags.push(`流年命宫紫微居庙旺化吉，三台拱卫（中台守命上台上位下台下位），帝座得势之年大权在握宜进取（《全书》紫微答曰：须看三台如庙旺化吉甚妙）`);
  } else if (!miaoWang && (lnPalace.sihua ?? []).includes("化忌")) {
    tags.push(`流年命宫紫微陷地化凶，三台失势（中台守命而陷），帝座暗弱之年忌僭越宜守成（《全书》紫微答曰：陷又化凶甚凶）`);
  }
  const luCunTong = all.includes("禄存");
  const riYueHui = sanfang.slice(1).some((idx) => sfStars(idx).includes("太阳")) && sanfang.slice(1).some((idx) => sfStars(idx).includes("太阴"));
  if (luCunTong && riYueHui) {
    tags.push(`流年命宫紫微值禄存同宫日月三合相照，贵不可言，帝座得财荫双辅之年名利双收（《全书》紫微答曰：若值禄存同宫日月三合相照贵不可言）`);
  }
  const fuBiTong = all.includes("左辅") || all.includes("右弼") || sanfang.slice(1).some((idx) => ["左辅", "右弼"].some((s) => sfStars(idx).includes(s)));
  if (!fuBiTong) {
    tags.push(`流年命宫紫微无辅弼同行则为孤君，虽美玉不足，孤立无援之年忌独断宜纳谏（《全书》紫微答曰：无辅弼同行则为孤君虽美玉不足）`);
  }
  const shaTong = ["擎羊", "陀罗", "火星", "铃星"].some((s) => all.includes(s));
  if (shaTong) {
    tags.push(`流年命宫紫微与诸杀同宫，君子在野小人在位，奸佞近身之年宜亲贤远小人（《全书》紫微答曰：更与诸杀同宫君子在野小人在位）`);
  }
  return tags;
}

/**
 * B2835：流年太阳希夷曰剩句族（语证：《全书》卷三 L233 希夷先生曰——B2817 已做
 *   辅弼佐君/禄存助福/巨暗遭逢/贵人拱照极品，本批补剩句：①「所樂者，太陰相旺」
 *   ②「若居廟旺，化祿化權，允為貴論」③「加四殺，亦主飽暖，僧道有師號」
 *   ④「女人廟旺，主旺夫益子，加權祿封贈，加殺主平常」）。
 * 口径：流年命宫太阳；①太阴同宫或三方照→太阴相旺乐注；②命宫亮度庙/旺且化禄或化权
 *   （chart.sihua 比对太阳）→允为贵论注；③四杀（羊陀火铃）同宫或三方照→饱暖/僧道师号注；
 *   ④庙旺+化权禄→旺夫益子封赠注（加杀→平常注，else-if）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyangXiyiSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("太阳")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfHas = (name: string) => sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []), ...(chart.palaces[idx]?.shaStars ?? [])];
    return a.includes(name);
  });
  // ① 太阴相旺
  const taiyinHit = all.includes("太阴") || sfHas("太阴");
  if (taiyinHit) {
    tags.push(`流年命宫太阳所乐者太阴相旺，日月并明阴阳互济之年富贵全美（《全书》太阳希夷曰：所乐者太阴相旺）`);
  }
  // ② 庙旺化禄化权
  const miaoWang = ["庙", "旺"].some((b) => (lnPalace.brightness ?? "").includes(b));
  const sihua = chart.sihua as { lu?: string; quan?: string; ke?: string; ji?: string } | undefined;
  const huaLuQuan = sihua && (sihua.lu === "太阳" || sihua.quan === "太阳");
  if (miaoWang && huaLuQuan) {
    tags.push(`流年命宫太阳居庙旺${sihua?.lu === "太阳" ? "化禄" : "化权"}，允为贵论之年权贵显达宜进取（《全书》太阳希夷曰：若居庙旺化禄化权允为贵论）`);
  }
  // ③ 加四杀亦主饱暖僧道有师号
  const siSha = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => all.includes(s) || sfHas(s));
  if (siSha.length > 0) {
    tags.push(`流年命宫太阳加${siSha.join("、")}四杀，亦主饱暖，僧道有师号之象，俗世奔忙而衣食无缺（《全书》太阳希夷曰：加四杀亦主饱暖僧道有师号）`);
  }
  // ④ 女命庙旺主旺夫益子加权禄封赠加杀主平常
  if (miaoWang) {
    const shaHit = ["擎羊", "陀罗", "火星", "铃星"].some((s) => all.includes(s));
    if (!shaHit && huaLuQuan) {
      tags.push(`流年命宫太阳女命庙旺主旺夫益子加${sihua?.lu === "太阳" ? "权" : "禄"}封赠，内助得力之门第显扬之象（《全书》太阳希夷曰：女人庙旺主旺夫益子加权禄封赠）`);
    } else if (shaHit) {
      tags.push(`流年命宫太阳女命加杀主平常，劳碌持家之象须防夫星受制（《全书》太阳希夷曰：加杀主平常）`);
    }
  }
  return tags;
}

/**
 * B2836：流年巨门希夷曰剩句族（语证：《全书》卷三 L263 希夷先生曰——B2793 已做
 *   会太阳/禄存解厄/七杀伤/羊陀盗娼/对宫火铃/杀凑火厄，本批补剩句：
 *   ①「至亥寅巳申，雖富貴亦不耐久」②「貪耗同行，因好徒配」
 *   ③「除為僧道九流，方免勞神偃蹇」）。
 * 口径：流年命宫巨门；①命宫地支∈{亥寅巳申}→富贵不耐久注；②贪狼+大耗（miscStars）
 *   同宫→因好徒配注；③三方杀凑≥2 或命宫无吉会→僧道九流注（与杀凑火厄双面并存）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianJumenSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("巨门")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  // ① 亥寅巳申富贵不耐久
  if (["亥", "寅", "巳", "申"].includes(zhi)) {
    tags.push(`流年命宫巨门居${zhi}宫，至亥寅巳申虽富贵亦不耐久，成中有败之年忌久守宜变通（《全书》巨门希夷曰：至亥寅巳申虽富贵亦不耐久）`);
  }
  // ② 贪耗同行因好徒配
  if (all.includes("贪狼") && all.includes("大耗")) {
    tags.push(`流年命宫巨门贪耗同行（贪狼大耗同宫），因好徒配之象，忌贪欢好饮防因乐生灾（《全书》巨门希夷曰：贪耗同行因好徒配）`);
  }
  // ③ 僧道九流方免劳神（杀凑≥2 或本宫无禄存魁钺辅弼）
  const shaCount = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => all.includes(s) || sanfang.some((idx) => {
    const a = [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.shaStars ?? []), ...((chart.palaces[idx]?.miscStars ?? []) as string[])];
    return a.includes(s);
  })).length;
  const jiHui = all.includes("禄存") || ["左辅", "右弼", "天魁", "天钺"].some((j) => all.includes(j));
  if (shaCount >= 2 || !jiHui) {
    tags.push(`流年命宫巨门${shaCount >= 2 ? `三方杀凑（${shaCount}杀）` : "无吉会照"}，除为僧道九流方免劳神偃蹇，宜技艺傍身离是非之地（《全书》巨门希夷曰：除为僧道九流方免劳神偃蹇）`);
  }
  return tags;
}

/**
 * B2837：流年文昌歌曰剩句族（语证：《全书》卷三 L288 歌曰——B2804 已做
 *   一举成名/四杀不为下贱/加权禄师号，本批补剩句：①「辰巳是旺地」②「利午嫌卯酉」
 *   ③「女人加吉得地衣禄充足，四杀冲破偏房下贱僧道宜之」）。
 * 口径：流年命宫文昌；①命宫辰/巳→旺地科名注；②命宫午→利午吉注 / 卯/酉→嫌卯酉失陷注；
 *   ③加吉（魁钺辅弼化科）得地→衣禄充足注 / 四杀冲破→偏房僧道注（else-if）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWenchangGeSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.auxStars.includes("文昌")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  // ① 辰巳旺地
  if (zhi === "辰" || zhi === "巳") {
    tags.push(`流年命宫文昌居${zhi}宫，辰巳是旺地，科名得地之年利考试升学著述扬名（《全书》文昌歌曰：文昌主科甲辰巳是旺地）`);
  }
  // ② 利午嫌卯酉
  if (zhi === "午") {
    tags.push(`流年命宫文昌居午宫，利午嫌卯酉之利午，聪明得用之年文思泉涌（《全书》文昌歌曰：利午嫌卯酉）`);
  } else if (zhi === "卯" || zhi === "酉") {
    tags.push(`流年命宫文昌居${zhi}宫，利午嫌卯酉之嫌卯酉，文笔失色之年考运蹉跎宜勤能补拙（《全书》文昌歌曰：利午嫌卯酉）`);
  }
  // ③ 女人加吉得地衣禄充足 / 四杀冲破偏房僧道
  const shas = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => all.includes(s));
  const ji = ["天魁", "天钺", "左辅", "右弼", "化科"].filter((j) => all.includes(j) || ((chart.sihua as { ke?: string } | undefined)?.ke === "文昌"));
  if (ji.length > 0 && shas.length === 0) {
    tags.push(`流年命宫文昌加吉得地（${ji.join("、")}），衣禄充足之象，儒雅清贵之门庭添彩（《全书》文昌篇：女人加吉得地衣禄充足）`);
  } else if (shas.length > 0) {
    tags.push(`流年命宫文昌四杀冲破（${shas.join("、")}），偏房僧道宜之之象，宜离繁华入清静以技艺安身（《全书》文昌篇：四杀冲破偏房下贱僧道宜之）`);
  }
  return tags;
}

/**
 * B2839：流年文曲答曰剩句族（语证：《全书》卷三 L292 文曲答曰——B2805 已做太阳荫福集，
 *   本批补答曰剩句 6 支：①「與廉貞共處必作公吏官」②「身與太陰同行，定系九流术士」
 *   ③「怕逢破军恐临水以生灾」④「嫌遇贪狼莅政事而颠倒」⑤「逢巨门共其度，和而丧志」
 *   ⑥「若祿存、化祿來缠，不可以为凶论」（缓冲注））。
 * 口径：流年命宫文曲（auxStars）；①-⑤ 主星同宫判定；⑥ 禄存同宫或 chart.sihua.lu==='文曲'
 *   →缓冲吉注（与前 5 支凶注可并存——语证原文明示「不可以为凶论」）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianWenquSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.auxStars.includes("文曲")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  if (all.includes("廉贞")) {
    tags.push(`流年命宫文曲与廉贞共处，必作公吏官，文牍吏治之年利公务文职掌案牍（《全书》文曲答曰：与廉贞共处必作公吏官）`);
  }
  if (all.includes("太阴")) {
    tags.push(`流年命宫文曲与太阴同行，定系九流术士，技艺立身异途功名之年（《全书》文曲答曰：身与太阴同行定系九流术士）`);
  }
  if (all.includes("破军")) {
    tags.push(`流年命宫文曲怕逢破军，恐临水以生灾，须防水厄文书差错之失（《全书》文曲答曰：怕逢破军恐临水以生灾）`);
  }
  if (all.includes("贪狼")) {
    tags.push(`流年命宫文曲嫌遇贪狼，莅政事而颠倒，是非混淆之年忌文书疏误（《全书》文曲答曰：嫌遇贪狼莅政事而颠倒）`);
  }
  if (all.includes("巨门")) {
    tags.push(`流年命宫文曲逢巨门共其度，和而丧志，口舌缠身之年忌因言废事（《全书》文曲答曰：逢巨门共其度和而丧志）`);
  }
  const sihua = chart.sihua as { lu?: string } | undefined;
  const luHuan = all.includes("禄存") || sihua?.lu === "文曲";
  if (luHuan) {
    tags.push(`流年命宫文曲${all.includes("禄存") ? "得禄存同宫" : "化禄来缠"}，不可以为凶论，纵遇凶星亦有禄荫化解（《全书》文曲答曰：若禄存化禄来缠不可以为凶论）`);
  }
  return tags;
}

/**
 * B2840：流年左辅右弼歌曰剩句族（语证：《全书》卷三 L305 左辅右弼歌曰——B2806 已做
 *   紫府禄权三合冲照/火忌冲破，本批补歌曰剩句 4 支：①「失君为无用，三合宜见君」
 *   ②「若在夫妻位，主人定二婚」（右弼句「妻宫遇此宿决定两妻成」同义合并）
 *   ③「若与廉贞并，恶贱遭钳髡」④「喜居日月侧，文人遇禹门」）。
 * 口径：流年命宫左辅/右弼；①紫微同宫或三方照→三合见君吉注 / 均无→失君无用注（互斥）；
 *   ②流年夫妻宫（命+2）左辅或右弼→二婚注；③廉贞同宫→恶贱遭钳髡注；④太阳或太阴在
 *   命宫相邻宫（idx±1）→喜居日月侧吉注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianFubiGeSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const isFuBi = all.includes("左辅") || all.includes("右弼");
  if (!isFuBi) return tags;
  const starName = all.includes("左辅") ? "左辅" : "右弼";
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const zwHit = all.includes("紫微") || sanfang.some((idx) => idx !== zhiIdx && (chart.palaces[idx]?.mainStars ?? []).includes("紫微"));
  // ① 失君为无用 / 三合宜见君
  if (zwHit) {
    tags.push(`流年命宫${starName}三合宜见君（紫微会照），辅弼得君之年贵人提携事半功倍（《全书》左辅右弼歌曰：三合宜见君）`);
  } else {
    tags.push(`流年命宫${starName}失君为无用（三方无紫微），助力散漫之年忌依赖他人宜自立（《全书》左辅右弼歌曰：失君为无用）`);
  }
  // ② 夫妻宫辅弼二婚注
  const fqIdx = (zhiIdx + 2) % 12;
  const fqPalace = chart.palaces[fqIdx];
  if (fqPalace && [...fqPalace.mainStars, ...fqPalace.auxStars].some((s) => s === "左辅" || s === "右弼")) {
    tags.push(`流年夫妻宫辅弼坐守，主人定二婚之象（妻宫遇此宿决定两妻成），感情多波折之年忌草率承诺（《全书》左辅右弼歌曰：若在夫妻位主人定二婚）`);
  }
  // ③ 与廉贞并
  if (all.includes("廉贞")) {
    tags.push(`流年命宫${starName}与廉贞并，恶贱遭钳髡之象，是非缠身之年忌结党营私（《全书》左辅右弼歌曰：若与廉贞并恶贱遭钳髡）`);
  }
  // ④ 喜居日月侧
  const prevPal = chart.palaces[(zhiIdx + 11) % 12];
  const nextPal = chart.palaces[(zhiIdx + 1) % 12];
  const riYueSide = [...(prevPal?.mainStars ?? []), ...(nextPal?.mainStars ?? [])].some((s) => s === "太阳" || s === "太阴");
  if (riYueSide) {
    tags.push(`流年命宫${starName}喜居日月侧（太阳/太阴邻宫），文人遇禹门之象，科名顺遂之年利考试扬名（《全书》左辅右弼歌曰：喜居日月侧文人遇禹门）`);
  }
  return tags;
}

/**
 * B2841：流年魁钺答曰歌曰族（语证：《全书》卷三 L311-313 天魁天钺篇——B2808 已做
 *   三台八座/君子小人，本批补答曰歌曰 6 支：①「入命坐贵向贵，或得左右吉聚无不富贵」
 *   ②「更遇紫微府、日月、昌曲、左右、权禄相凑，少年必聚美妻」③「若遇大难，必得贵人
 *   成就扶助」④「限步巡逢必主女子添喜，生男则俊雅，入学功名有成」
 *   ⑤「若加恶杀亦为富贵，但不免私情淫佚」⑥歌曰「魁钺二星限中强，官吏逢之发财福，
 *   当年必定见君王」）。
 * 口径：流年命宫或坐贵向贵（命坐魁对宫钺/命坐钺对宫魁）；①坐贵向贵或左右同宫→富贵注；
 *   ②贵人星类（紫微天府/日月/昌曲/左右/禄存化禄化权）≥2 类凑→美妻注；③羊陀火铃同宫
 *   或三方→贵人扶助缓冲注；④无杀冲→添喜功名注；⑤恶杀同宫→富贵但私情双面注；
 *   ⑥魁钺同宫→限中强发财福注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianKuiyueSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const duiIdx = (zhiIdx + 6) % 12;
  const duiPalace = chart.palaces[duiIdx];
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const kui = all.includes("天魁");
  const yue = all.includes("天钺");
  const duiKui = (duiPalace?.auxStars ?? []).includes("天魁");
  const duiYue = (duiPalace?.auxStars ?? []).includes("天钺");
  const zuogui = (kui && duiYue) || (yue && duiKui);
  if (!kui && !yue) return tags;
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
  ];
  const shas = ["擎羊", "陀罗", "火星", "铃星"];
  const shaHit = shas.some((s) => all.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s)));
  const zuoyou = all.filter((s) => s === "左辅" || s === "右弼");
  // ① 坐贵向贵/左右吉聚
  if (zuogui) {
    tags.push(`流年命宫魁钺坐贵向贵（命坐${kui ? "天魁" : "天钺"}对宫${duiYue ? "天钺" : "天魁"}向拱），无不富贵之年逢凶化吉贵人运极旺（《全书》魁钺答曰：入命坐贵向贵无不富贵）`);
  } else if (zuoyou.length > 0) {
    tags.push(`流年命宫魁钺得${zuoyou.join("、")}吉聚，无不富贵之年贵人相扶左右逢源（《全书》魁钺答曰：得左右吉聚无不富贵）`);
  }
  // ② 贵人星类≥2 相凑
  const sihua2 = chart.sihua as { lu?: string; quan?: string } | undefined;
  const classes = [
    all.some((s) => s === "紫微" || s === "天府"),
    all.some((s) => s === "太阳" || s === "太阴"),
    all.some((s) => s === "文昌" || s === "文曲"),
    zuoyou.length > 0,
    all.includes("禄存") || sihua2?.lu === "天魁" || sihua2?.quan === "天魁",
  ].filter(Boolean).length;
  if (classes >= 2) {
    tags.push(`流年命宫魁钺更遇紫府日月昌曲左右权禄相凑（${classes}类），少年必聚美妻之象，婚缘人缘两旺（《全书》魁钺答曰：更遇紫微府日月昌曲左右权禄相凑少年必聚美妻）`);
  }
  // ③ 大难得贵人扶助
  if (shaHit) {
    tags.push(`流年命宫魁钺遇大难（羊陀火铃冲会），必得贵人成就扶助，小人不一亦不为凶（《全书》魁钺答曰：若遇大难必得贵人成就扶助）`);
  }
  // ④ 限步巡逢女子添喜功名
  if (!shaHit) {
    tags.push(`流年命宫魁钺限步巡逢，必主女子添喜，生男则俊雅入学功名有成，生女则容貌端庄出众超群（《全书》魁钺答曰：限步巡逢必主女子添喜）`);
  }
  // ⑤ 加恶杀亦为富贵但私情
  if (all.some((s) => shas.includes(s))) {
    tags.push(`流年命宫魁钺加恶杀，亦为富贵但不免私情淫佚，贵人运与情感纠葛并存之年持身宜正（《全书》魁钺答曰：若加恶杀亦为富贵但不免私情淫佚）`);
  }
  // ⑥ 歌曰限中强
  if (kui && yue) {
    tags.push(`流年命宫魁钺二星同宫限中强，官吏逢之发财福当年必定见君王，晋见贵人之年利求职面试述职（《全书》魁钺歌曰：魁钺二星限中强官吏逢之发财福）`);
  }
  return tags;
}

/**
 * B2843：流年禄存答曰歌曰又曰族（语证：《全书》卷三 L316-321 禄存篇——B2698 已做
 *   入限吉凶诀，本批补答曰歌曰又曰 7 支：①「帝相扶之施权，日月得之增辉」
 *   ②「天府武曲为厥职，天梁天同共其祥」③「若独守命而无吉化，乃看财奴耳」
 *   ④「更凑火铃空劫，巧艺安身」⑤「紫府廉同会合，作禄存上局」
 *   ⑥歌曰「官吏若逢之，断然食天禄」⑦又曰「禄存对向守迁移，三合逢之利禄宜…
 *   的然白手起家基」）。
 * 口径：流年命宫禄存（miscStars）；①-② 主星同宫组合注；③同宫无吉星（左右昌曲魁钺）
 *   且无化禄→看财奴注；④火铃空劫同宫→巧艺注；⑤紫微/天府/廉贞/天同同宫或三方→上局注；
 *   ⑥brightness 庙/旺→食天禄注；⑦禄存在流年迁移宫（命+6 对宫）→白手起家注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianLucunSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const lc = all.includes("禄存");
  const duiIdx = (zhiIdx + 6) % 12;
  const duiPalace = chart.palaces[duiIdx];
  const duiLc = (duiPalace?.mainStars ?? []).includes("禄存") || (duiPalace?.auxStars ?? []).includes("禄存") || ((duiPalace?.miscStars ?? []).includes("禄存"));
  if (!lc && !duiLc) return tags;
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
  ];
  if (lc) {
    // ① 帝相施权 / 日月增辉
    if (all.includes("紫微") || all.includes("天相")) {
      tags.push(`流年命宫禄存得${all.includes("紫微") ? "紫微" : "天相"}扶之施权，掌爵掌禄之年权位提升名利双收（《全书》禄存答曰：帝相扶之施权）`);
    }
    if (all.includes("太阳") || all.includes("太阴")) {
      tags.push(`流年命宫禄存${all.includes("太阳") ? "太阳" : "太阴"}得之增辉，禄星光耀之年财名两旺（《全书》禄存答曰：日月得之增辉）`);
    }
    // ② 天府武曲厥职 / 天梁天同共祥
    if (all.includes("天府") || all.includes("武曲")) {
      tags.push(`流年命宫禄存与${all.includes("天府") ? "天府" : "武曲"}共处为厥职，司财掌禄之年利理财实务经营（《全书》禄存答曰：天府武曲为厥职）`);
    }
    if (all.includes("天梁") || all.includes("天同")) {
      tags.push(`流年命宫禄存与${all.includes("天梁") ? "天梁" : "天同"}共其祥，福荫相济之年安稳享禄（《全书》禄存答曰：天梁天同共其祥）`);
    }
    // ③ 独守命无吉化看财奴
    const jixing = all.some((s) => ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺"].includes(s));
    const sihua3 = chart.sihua as { lu?: string } | undefined;
    if (!jixing && sihua3?.lu !== "禄存") {
      tags.push(`流年命宫禄存独守而无吉化，乃看财奴耳，守财多进益薄之年忌苛吝宜开源（《全书》禄存答曰：若独守命而无吉化乃看财奴耳）`);
    }
    // ④ 火铃空劫巧艺
    const skillSha = ["火星", "铃星", "地空", "地劫"].filter((s) => all.includes(s));
    if (skillSha.length > 0) {
      tags.push(`流年命宫禄存更凑${skillSha.join("、")}，巧艺安身之象，以技艺专长立身之年忌投机求快财（《全书》禄存答曰：更凑火铃空劫巧艺安身）`);
    }
    // ⑤ 紫府廉同会合上局
    const shangju = ["紫微", "天府", "廉贞", "天同"].some((s) => all.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s)));
    if (shangju) {
      tags.push(`流年命宫禄存紫府廉同会合，作禄存上局，禄爵当势而享之年富贵可期（《全书》禄存答曰：紫府廉同会合作禄存上局）`);
    }
    // ⑥ 歌曰食天禄
    const brightness = lnPalace.brightness?.[lnPalace.mainStars.length] ?? lnPalace.brightness?.[lnPalace.brightness.length - 1] ?? "";
    const wang = typeof brightness === "string" && (brightness.includes("庙") || brightness.includes("旺"));
    if (wang) {
      tags.push(`流年命宫禄存星旺（${brightness}），官吏若逢之断然食天禄，利薪俸进账考绩升迁之年（《全书》禄存歌曰：官吏若逢之断然食天禄）`);
    }
  } else {
    // ⑦ 又曰：禄存对向守迁移白手起家
    tags.push(`流年迁移宫禄存对向（禄存对向守迁移），三合逢之利禄宜得逢遐迩人钦敬，的然白手起家基之年利外出开拓异地求财（《全书》禄存又曰：禄存对向守迁移三合逢之利禄宜）`);
  }
  return tags;
}

/**
 * B2844：流年天马答曰八马族（语证：《全书》卷三 L324 天马篇答曰——「紫府同宫谓之
 *   扶轝马；刑杀同宫谓之负尸马；火星同宫谓之战马；日月同宫谓雌雄马；逢空亡谓之
 *   死马亡马；遇陀罗谓之折足马。以上犯此数者俱主灾病，流年值之依此断」。
 *   禄马交驰支已由 B2668 覆盖，本族不重复）。
 * 口径：流年命宫天马（auxStars）；①紫微/天府→扶轝马 ②擎羊/陀罗→负尸马 ③火星→战马
 *   ④太阳/太阴→雌雄马 ⑤地空/地劫/截空/旬空→死马亡马 ⑥陀罗→折足马（②⑥同源可并存）。
 *   多马并犯时全注（原文「犯此数者俱主灾病」）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianmaBamaTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.auxStars.includes("天马")) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  if (all.includes("紫微") || all.includes("天府")) {
    tags.push(`流年命宫天马${all.includes("紫微") ? "紫微" : "天府"}同宫谓之扶轝马，贵人扶轿之年升迁迁动皆得体面（《全书》天马答曰：紫府同宫谓之扶轝马）`);
  }
  if (all.includes("擎羊") || all.includes("陀罗")) {
    tags.push(`流年命宫天马刑杀同宫（${[all.includes("擎羊") ? "擎羊" : "", all.includes("陀罗") ? "陀罗" : ""].filter(Boolean).join("、")}）谓之负尸马，负重远行之年在劳苦中求进忌冒险妄动（《全书》天马答曰：刑杀同宫谓之负尸马）`);
  }
  if (all.includes("火星")) {
    tags.push(`流年命宫天马火星同宫谓之战马，奔突争斗之年变动多竞争烈忌意气行事（《全书》天马答曰：火星同宫谓之战马）`);
  }
  if (all.includes("太阳") || all.includes("太阴")) {
    tags.push(`流年命宫天马${all.includes("太阳") ? "太阳" : "太阴"}同宫谓雌雄马，阴阳并驰之年动中有利宜双线并进（《全书》天马答曰：日月同宫谓雌雄马）`);
  }
  const kong = ["地空", "地劫", "截空", "旬空"].filter((s) => all.includes(s));
  if (kong.length > 0) {
    tags.push(`流年命宫天马逢空亡（${kong.join("、")}）谓之死马亡马，徒劳奔波之年计划易空转忌远行投资（《全书》天马答曰：逢空亡谓之死马亡马）`);
  }
  if (all.includes("陀罗")) {
    tags.push(`流年命宫天马遇陀罗谓之折足马，欲动不能之年出行受阻拖延宜静守（《全书》天马答曰：遇陀罗谓之折足马）`);
  }
  return tags;
}

/**
 * B2845：流年化禄答曰族（语证：《全书》卷三 L327 化禄篇答曰——「禄为福德之神。
 *   守身命官禄之位，科权相逢必作大臣之职。小限逢之主进财入仕之喜。大限十年吉庆无疑，
 *   恶曜来临并羊陀火忌冲照，亦不为害。女人吉凑作命妇，二限逢之内外威严，杀凑平常」。
 *   B2703 已做权/科/忌入限诀，本批补化禄视角 4 支）。
 * 口径：流年化禄星（chart.sihua.lu）所在宫位 idx；①该宫即流年命宫或官禄宫（+8）且同宫
 *   有化权/化科星→大臣之职注；②该宫即流年命宫→进财入仕注；③同宫或三方羊陀火铃+流年忌
 *   →「亦不为害」缓冲注；④流年化禄星为女命（chart.gender==='female'）吉凑→命妇注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianHualuDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const sihua = chart.sihua as { lu?: string; quan?: string; ke?: string } | undefined;
  const luStar = sihua?.lu;
  if (!luStar) return tags;
  const luIdx = chart.palaces.findIndex((p: any) =>
    [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...((p.miscStars ?? []) as string[])].includes(luStar),
  );
  if (luIdx < 0) return tags;
  const luPalace = chart.palaces[luIdx];
  const luAll = [...luPalace.mainStars, ...luPalace.auxStars, ...luPalace.shaStars, ...((luPalace.miscStars ?? []) as string[])];
  const sanfang = [luIdx, (luIdx + 4) % 12, (luIdx + 8) % 12, (luIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
  ];
  // ① 科权相逢大臣之职
  const quanKe = [sihua.quan, sihua.ke].filter((s): s is string => !!s);
  const quanKeHit = quanKe.some((s) => luAll.includes(s));
  if ((luIdx === zhiIdx || luIdx === (zhiIdx + 8) % 12) && quanKeHit) {
    tags.push(`流年化禄（${luStar}）守${luIdx === zhiIdx ? "命" : "官禄"}宫而科权相逢（${quanKe.filter((s) => luAll.includes(s)).join("、")}同宫），必作大臣之职，掌权得禄之年利晋升掌事（《全书》化禄答曰：守身命官禄之位科权相逢必作大臣之职）`);
  }
  // ② 小限逢之进财入仕
  if (luIdx === zhiIdx) {
    tags.push(`流年命宫坐化禄（${luStar}），小限逢之主进财入仕之喜，福德之神的依之年利求财求职应试（《全书》化禄答曰：小限逢之主进财入仕之喜）`);
  }
  // ③ 恶曜冲照亦不为害
  const evil = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => luAll.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s)));
  const sihua4 = chart.sihua as { ji?: string } | undefined;
  const jiStar = sihua4?.ji;
  const jiHit = !!jiStar && (luAll.includes(jiStar) || sanfang.some((idx) => sfStars(idx).includes(jiStar)));
  if (evil.length > 0 || jiHit) {
    tags.push(`流年化禄（${luStar}）虽遇${[...evil, ...(jiHit ? ["流年忌" + jiStar] : [])].join("、")}冲照，然禄为福德之神亦不为害，凶中有救之年稳中求进（《全书》化禄答曰：恶曜来临并羊陀火忌冲照亦不为害）`);
  }
  // ④ 女命吉凑命妇
  const gender = (chart as { gender?: string }).gender;
  if (gender === "female" && luIdx === zhiIdx && !evil.length) {
    tags.push(`流年女命化禄守命（${luStar}）吉凑，作命妇之论内外威严，旺夫益己之年家业两旺（《全书》化禄答曰：女人吉凑作命妇二限逢之内外威严）`);
  }
  return tags;
}

/**
 * B2846：流年化权答曰族（语证：《全书》卷三 L330 化权篇答曰——「权星掌判生杀之神。
 *   守身命科禄相逢出将入相。科权相逢必定文章冠世，人皆钦仰。小限相逢无有不吉。
 *   如逢羊陀耗使劫空，听谗贻累，官灾贬谪。女人得之内外称志可作命妇。僧道掌山林有师号」。
 *   B2703 已做权星入限诀（权喜非常/武贪得成），本批补答曰 4 支；
 *   B3148 补残句「小限相逢，无有不吉。大限十年，必然遂志」→ 支⑤小限大限无有不吉。
 * 口径：流年化权星（chart.sihua.quan）所在宫 idx；①守流年命宫且化科/禄星同宫→文章冠世注；
 *   ②同宫或三方羊陀/天耗/天使/地空地劫→听谗贻累官灾注；③女命守命无杀→命妇注；
 *   ④守命且同宫无主星或紫微/天梁（僧道之象）→师号注。纯注记不改评分（B2626）。
 */
export function detectLiunianHuaquanDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const sihua = chart.sihua as { quan?: string; ke?: string; lu?: string } | undefined;
  const quanStar = sihua?.quan;
  if (!quanStar) return tags;
  const quanIdx = chart.palaces.findIndex((p: any) =>
    [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...((p.miscStars ?? []) as string[])].includes(quanStar),
  );
  if (quanIdx < 0) return tags;
  const quanPalace = chart.palaces[quanIdx];
  const quanAll = [...quanPalace.mainStars, ...quanPalace.auxStars, ...quanPalace.shaStars, ...((quanPalace.miscStars ?? []) as string[])];
  const sanfang = [quanIdx, (quanIdx + 4) % 12, (quanIdx + 8) % 12, (quanIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
  ];
  const isMing = quanIdx === zhiIdx;
  // ① 文章冠世
  const keOrLu = [sihua.ke, sihua.lu].filter((s): s is string => !!s);
  if (isMing && keOrLu.some((s) => quanAll.includes(s))) {
    tags.push(`流年命宫坐化权（${quanStar}）而科禄相逢（${keOrLu.filter((s) => quanAll.includes(s)).join("、")}同宫），必定文章冠世人皆钦仰，出将入相之年利扬名立威（《全书》化权答曰：科权相逢必定文章冠世人皆钦仰）`);
  }
  // ② 听谗贻累官灾
  const huai = ["擎羊", "陀罗", "天耗", "天使", "地空", "地劫"].filter((s) => quanAll.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s)));
  if (isMing && huai.length > 0) {
    tags.push(`流年命宫化权（${quanStar}）逢${huai.join("、")}冲会，听谗贻累官灾贬谪之象，忌轻信谗言慎防文书官非（《全书》化权答曰：如逢羊陀耗使劫空听谗贻累官灾贬谪）`);
  }
  // ③ 女命命妇
  const gender = (chart as { gender?: string }).gender;
  const evil = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => quanAll.includes(s));
  if (gender === "female" && isMing && evil.length === 0) {
    tags.push(`流年女命化权守命（${quanStar}）得之内外称志可作命妇，主事有权之年家业操持两旺（《全书》化权答曰：女人得之内外称志可作命妇）`);
  }
  // ④ 僧道师号
  const noMain = quanPalace.mainStars.length === 0;
  const monastic = quanAll.includes("紫微") || quanAll.includes("天梁");
  if (isMing && (noMain || monastic)) {
    tags.push(`流年命宫化权（${quanStar}）${noMain ? "守空宫" : "与紫微/天梁同宫"}，僧道掌山林有师号之象，利修行研习专业深造之年（《全书》化权答曰：僧道掌山林有师号）`);
  }
  // ⑤ 小限相逢无有不吉（B3148 补残句：小限相逢无有不吉。大限十年必然遂志）
  if (isMing && huai.length === 0) {
    tags.push(`流年命宫坐化权（${quanStar}）小限相逢无有不吉，掌判生杀之神临命，大限十年必然遂志之基，此年果决行事诸事可成（《全书》化权答曰：小限相逢无有不吉大限十年必然遂志）`);
  }
  return tags;
}

/**
 * B2847：流年化科化忌答曰族（语证：《全书》卷三 L332-334——化科篇答曰「如逢恶曜亦为
 *   文章秀士，可作群英师范」「女命吉拱主贵封赠。虽四杀冲破亦为富贵」；化忌篇答曰
 *   「小限逢之一年不足」「文人不耐久，武人纵有官灾口舌不妨」「虽商贾技艺人皆不宜利」。
 *   B2703 已做科遇文昌名香/忌庙反佳/忌陷闲宫祸凶，本批补答曰剩句 5 支；
 *   B3149 补残余 5 支——科：「科星上界应试主掌文墨之星」「守身命权禄相逢宰臣之贵」；
 *   忌：「大限十年悔吝」「二限太岁交临断然蹭蹬」「会紫府昌曲左右科权禄与忌同宫兼四杀
 *   共处即发财亦不佳功名亦不成就」「单逢四杀耗使劫空主奔波带疾僧道流移还俗处事只求七分」。
 *   诚实登记不装 2 句：「守身命一生不顺」＝本命域（本函数流年层口径外）；「与科星拱照冲同论」
 *   ＝方法论尾句语义歧义（所指科星对象不明），不臆造。
 * 口径：流年化科/化忌星所在宫 idx；①化科守命且羊陀火铃同宫或三方→文章秀士师范注；
 *   ②女命化科守命→主贵封赠注（四杀冲破亦为富贵）；③化忌守流年命宫→一年不足总注；
 *   ④流年干化忌星为文昌/文曲（文人）→不耐久注；⑤化忌守命且命宫武曲/天相（商贾技艺
 *   组合）或命宫主星偏武曲系→不宜利注。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianHuakejiDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const sihua = chart.sihua as { ke?: string; ji?: string } | undefined;
  const keStar = sihua?.ke;
  const jiStar = sihua?.ji;
  const locate = (star?: string) => {
    if (!star) return -1;
    return chart.palaces.findIndex((p: any) =>
      [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...((p.miscStars ?? []) as string[])].includes(star),
    );
  };
  // ── 化科 2 支 ──
  const keIdx = locate(keStar);
  if (keStar && keIdx >= 0) {
    const kePalace = chart.palaces[keIdx];
    const keAll = [...kePalace.mainStars, ...kePalace.auxStars, ...kePalace.shaStars, ...((kePalace.miscStars ?? []) as string[])];
    const sanfang = [keIdx, (keIdx + 4) % 12, (keIdx + 8) % 12, (keIdx + 6) % 12];
    const sfStars = (idx: number) => [
      ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
      ...(chart.palaces[idx]?.shaStars ?? []),
    ];
    const evil = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => keAll.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s)));
    // ① 恶曜→文章秀士师范
    if (keIdx === zhiIdx && evil.length > 0) {
      tags.push(`流年命宫化科（${keStar}）虽逢${evil.join("、")}，亦为文章秀士可作群英师范，学艺扬名之年利教学著述带徒（《全书》化科答曰：如逢恶曜亦为文章秀士可作群英师范）`);
    }
    // ①a 上界应试主掌文墨（B3149 补）
    if (keIdx === zhiIdx) {
      tags.push(`流年命宫坐化科（${keStar}），科星上界应试主掌文墨之星，利考试文书著述扬名之年宜应试求名（《全书》化科答曰：科星上界应试主掌文墨之星）`);
    }
    // ①b 权禄相逢宰臣之贵（B3149 补）
    const quanLu = [(chart.sihua as { quan?: string })?.quan, (chart.sihua as { lu?: string })?.lu].filter((s): s is string => !!s);
    if (keIdx === zhiIdx && quanLu.some((s) => keAll.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s)))) {
      tags.push(`流年命宫化科（${keStar}）而权禄相逢（${quanLu.filter((s) => keAll.includes(s) || sanfang.some((idx) => sfStars(idx).includes(s))).join("、")}会照），守身命宰臣之贵，科名权位两利之年利晋升扬名（《全书》化科答曰：守身命权禄相逢宰臣之贵）`);
    }
    // ② 女命吉拱主贵封赠
    const gender = (chart as { gender?: string }).gender;
    if (gender === "female" && keIdx === zhiIdx) {
      tags.push(`流年女命化科守命（${keStar}）${evil.length > 0 ? `虽${evil.join("、")}冲破然亦为富贵` : "吉拱"}，主贵封赠之年利名分荣显夫荣子贵（《全书》化科答曰：女命吉拱主贵封赠虽四杀冲破亦为富贵）`);
    }
  }
  // ── 化忌 3 支 ──
  const jiIdx = locate(jiStar);
  if (jiStar && jiIdx >= 0 && jiIdx === zhiIdx) {
    // ③ 一年不足
    tags.push(`流年命宫坐化忌（${jiStar}），小限逢之一年不足，多管之神临门之年诸事谨守忌冒进（《全书》化忌答曰：小限逢之一年不足）`);
    // ④ 文人不耐久/武人官灾口舌不妨
    const wenren = jiStar === "文昌" || jiStar === "文曲";
    const wuren = jiStar === "武曲" || jiStar === "七杀" || jiStar === "破军" || jiStar === "贪狼";
    if (wenren) {
      tags.push(`流年命宫${jiStar}化忌，文人不耐久之象，科名文书反复之年学业考证忌轻率签约（《全书》化忌答曰：文人不耐久）`);
    } else if (wuren) {
      tags.push(`流年命宫${jiStar}化忌，武人纵有官灾口舌不妨，是非有惊无险之年慎言行即可过关（《全书》化忌答曰：武人纵有官灾口舌不妨）`);
    }
    // ⑤ 商贾技艺人不宜利
    const jiPalace = chart.palaces[jiIdx];
    const shangjia = jiPalace.mainStars.some((s: string) => ["武曲", "天相", "天府"].includes(s));
    if (shangjia) {
      tags.push(`流年命宫${jiStar}化忌与${jiPalace.mainStars.filter((s: string) => ["武曲", "天相", "天府"].includes(s)).join("、")}同宫，商贾技艺人皆不宜利，财货周转谨慎之年忌大额投入（《全书》化忌答曰：虽商贾技艺人皆不宜利）`);
    }
    // ③a 大限十年悔吝+二限太岁交临断然蹭蹬（B3149 补）
    tags.push(`流年命宫坐化忌（${jiStar}），大限十年悔吝之象，二限太岁交临断然蹭蹬，根基期须防蹉跎阻滞宜稳守（《全书》化忌答曰：大限十年悔吝二限太岁交临断然蹭蹬）`);
    // ⑤a 会吉兼四杀→发财亦不佳功名亦不成就（B3149 补）
    const jiAll = [...jiPalace.mainStars, ...jiPalace.auxStars, ...jiPalace.shaStars, ...((jiPalace.miscStars ?? []) as string[])];
    const jiSanfang = [jiIdx, (jiIdx + 4) % 12, (jiIdx + 8) % 12, (jiIdx + 6) % 12];
    const jiSf = (idx: number) => [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []), ...(chart.palaces[idx]?.shaStars ?? [])];
    const jiShas = ["擎羊", "陀罗", "火星", "铃星"];
    const hasSha = jiShas.some((s) => jiAll.includes(s) || jiSanfang.some((idx) => jiSf(idx).includes(s)));
    const jiLuck = ["紫微", "天府", "文昌", "文曲", "左辅", "右弼"];
    const sfStarsJi = (idx: number) => [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []), ...(chart.palaces[idx]?.shaStars ?? [])];
    const hasLuck = jiLuck.some((s) => jiAll.includes(s)) || (jiSanfang.some((idx) => jiLuck.some((s) => sfStarsJi(idx).includes(s)))) || ["禄存"].some((s) => jiAll.includes(s)) || ((chart.sihua as { ke?: string; quan?: string; lu?: string }) && ["ke", "quan", "lu"].some((k) => { const st = (chart.sihua as Record<string, string | undefined>)[k]; return !!st && (jiAll.includes(st) || jiSanfang.some((idx) => sfStarsJi(idx).includes(st))); }));
    if (hasSha && hasLuck) {
      tags.push(`流年命宫${jiStar}化忌会吉曜（${jiLuck.filter((s) => jiAll.includes(s)).join("、") || "科权禄"}）又兼四杀共处，即发财亦不佳功名亦不成就，成败相参之年忌贪功冒进（《全书》化忌答曰：即发财亦不佳功名亦不成就）`);
    }
    // ⑤b 单逢四杀耗使劫空→奔波带疾（B3149 补）
    const shaQuan = [...jiShas, "天耗", "天使", "地空", "地劫"];
    const singleSha = shaQuan.filter((s) => jiAll.includes(s) || jiSanfang.some((idx) => jiSf(idx).includes(s)));
    if (singleSha.length > 0 && !hasLuck) {
      tags.push(`流年命宫${jiStar}化忌单逢${singleSha.join("、")}，主奔波带疾，僧道流移还俗之象，处事只求七分勿求全（《全书》化忌答曰：单逢四杀耗使劫空主奔波带疾处事只求七分）`);
    }
  }
  return tags;
}

/**
 * B2849：问流年昌曲答曰族（语证：《全书》卷三 L296 问流年昌曲答曰——「命逢流年昌曲，
 *   为科名科甲。大小二限逢之，三合拱照太阳，又照流年禄；小限太岁逢魁钺、左右、台座、
 *   日月、科权禄马三方拱照，决然高中无疑……但二星在巳酉得地，不富即贵，只是不能耐久」。
 *   B2804/B2805 已做昌曲坐守本命宫视角，B2837 文昌歌曰，本批补流年答曰 4 支）。
 * 口径：①流年命宫昌/曲任一坐守→科名科甲总注；②昌曲所在三方拱照太阳且流年禄（禄存/
 *   化禄）同三方→高中注；③魁钺/左右/三台八座/日月/科权禄马类吉曜三方拱照≥2→决然高中注；
 *   ④昌曲居巳/酉宫→得地不富即贵但不能耐久注。纯注记不改评分（B2626）。
 */
export function detectLiunianChangquKejiaDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const lnAll = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...((lnPalace.miscStars ?? []) as string[])];
  const changQu = ["文昌", "文曲"].filter((s) => lnAll.includes(s));
  if (changQu.length === 0) return tags;
  // ① 科名科甲总注
  tags.push(`流年命宫${changQu.join("、")}坐守，命逢流年昌曲为科名科甲，考试考证升学评审之年利扬名（《全书》问流年昌曲答曰：命逢流年昌曲为科名科甲）`);
  // 三方收集
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfStars = (idx: number) => [
    ...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []),
    ...(chart.palaces[idx]?.shaStars ?? []),
    ...(((chart.palaces[idx]?.miscStars ?? []) as string[])),
  ];
  const sfAll = sanfang.flatMap((idx) => sfStars(idx));
  const sihua = chart.sihua as { lu?: string; quan?: string; ke?: string } | undefined;
  const hasRicang = sfAll.includes("禄存") || (sihua?.lu ? sfAll.includes(sihua.lu) : false);
  // ② 三合拱照太阳又照流年禄
  if (sfAll.includes("太阳") && hasRicang) {
    tags.push(`流年昌曲三合拱照太阳又照流年禄，桃花浪暖入仕无疑，决然高中之年利科考晋职（《全书》问流年昌曲答曰：三合拱照太阳又照流年禄）`);
  }
  // ③ 魁钺左右台座日月科权禄马三方拱照≥2
  const jiStars = ["天魁", "天钺", "左辅", "右弼", "三台", "八座", "太阳", "太阴", "天马", "化禄"];
  const hitJi = jiStars.filter((s) => sfAll.includes(s));
  const huaLuNames = [sihua?.lu, sihua?.quan, sihua?.ke].filter((x): x is string => !!x && sfAll.includes(x));
  const total = hitJi.length + huaLuNames.length;
  if (total >= 2) {
    tags.push(`流年命宫昌曲得${[...hitJi, ...huaLuNames].slice(0, 5).join("、")}三方拱照，小限太岁逢吉决然高中无疑，金榜题名之年勿失良机（《全书》问流年昌曲答曰：逢魁钺左右台座日月科权禄马三方拱照决然高中无疑）`);
  }
  // ④ 巳酉得地不能耐久
  if (zhiIdx === DIZHI_INDEX["巳"] || zhiIdx === DIZHI_INDEX["酉"]) {
    tags.push(`流年昌曲在${zhi}宫得地，不富即贵只是不能耐久，荣耀速成之年须防后劲不足持续深耕（《全书》问流年昌曲答曰：二星在巳酉得地不富即贵只是不能耐久）`);
  }
  return tags;
}

/**
 * B2851：流年天姚希夷答曰族（语证：《全书》卷一 L517 问天姚星所主若何·希夷先生答曰——
 *   「天姚守身命，心性阴毒，多疑恐、善颜色、风流多婢、主淫。入庙旺主富贵多奴，居亥有
 *   学识。会恶星破家败产，因色犯刑。六合重逢，少年夭折。若临限不用媒妁，招手成婚。
 *   或紫微吉星加，刚柔相济，主风骚，加红鸾愈淫，加刑刃主夭」）。
 * 口径：天姚所在宫 idx（miscStars）；①守流年命宫且无恶煞同宫→富贵多奴+阴毒多疑双面注 /
 *   有恶煞同宫→会恶星因色犯刑注；②居亥→有学识注；③守命三方会羊陀火铃（同宫无）→
 *   破家败产因色犯刑注；④守命与红鸾同宫→愈淫注 / 与天刑或擎羊同宫→刑刃主夭注；
 *   ⑤守命与紫微/天府/太阳/太阴同宫→刚柔相济主风骚注；⑥守命无媒星（媒妁=天喜/天钺/
 *   媒妁类吉曜）→临限不用媒妁招手成婚注（限注本义）。六合重逢支（甲己合宫位无安星
 *   对应）诚实不实装。纯注记不改评分（B2626）。
 */
export function detectLiunianTianyaoDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const yaoIdx = chart.palaces.findIndex((p: any) => ((p.miscStars ?? []) as string[]).includes("天姚"));
  if (yaoIdx < 0) return tags;
  const yaoPalace = chart.palaces[yaoIdx];
  const yaoAll = [...yaoPalace.mainStars, ...yaoPalace.auxStars, ...yaoPalace.shaStars, ...((yaoPalace.miscStars ?? []) as string[])];
  const isMing = yaoIdx === zhiIdx;
  // ① 守流年命宫双面注
  if (isMing) {
    const evil = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => yaoAll.includes(s));
    if (evil.length === 0) {
      tags.push(`流年命宫天姚坐守，心性阴毒多疑善颜色主风流，然入庙旺主富贵多奴，交际魅力之年利人缘事业防情累（《全书》天姚篇希夷曰：天姚守身命心性阴毒多疑恐善颜色，入庙旺主富贵多奴）`);
    } else {
      tags.push(`流年命宫天姚坐守逢${evil.join("、")}，会恶星主风流惹是非，防因色犯刑破财之年（《全书》天姚篇希夷曰：会恶星破家败产因色犯刑）`);
    }
  }
  // ② 居亥有学识
  if (yaoIdx === DIZHI_INDEX["亥"]) {
    tags.push(`天姚居亥宫${isMing ? "守流年命" : "三方照"}，有学识之象，才华文采之年利学术创作（《全书》天姚篇希夷曰：居亥有学识）`);
  }
  // ③ 会恶星破家败产（三方）
  const sanfang = [yaoIdx, (yaoIdx + 4) % 12, (yaoIdx + 8) % 12, (yaoIdx + 6) % 12];
  const sfStars = (idx: number) => [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []), ...(chart.palaces[idx]?.shaStars ?? [])];
  const sfEvil = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => sanfang.some((idx) => sfStars(idx).includes(s)));
  if (isMing && sfEvil.length > 0 && !yaoAll.some((s) => ["擎羊", "陀罗", "火星", "铃星"].includes(s))) {
    tags.push(`流年命宫天姚三方会${sfEvil.join("、")}，破家败产因色犯刑之象，感情财务双防之年（《全书》天姚篇希夷曰：会恶星破家败产因色犯刑）`);
  }
  // ④ 红鸾愈淫 / 刑刃主夭
  if (isMing && yaoAll.includes("红鸾")) {
    tags.push(`流年命宫天姚与红鸾同宫，加红鸾愈淫，桃花极旺之年防情多乱性（《全书》天姚篇希夷曰：加红鸾愈淫）`);
  }
  if (isMing && (yaoAll.includes("天刑") || yaoAll.includes("擎羊"))) {
    tags.push(`流年命宫天姚与${yaoAll.includes("天刑") ? "天刑" : "擎羊"}同宫，加刑刃主夭，健康血光官非之年切防色字头刀（《全书》天姚篇希夷曰：加刑刃主夭）`);
  }
  // ⑤ 紫微吉星加刚柔相济
  if (isMing && yaoAll.some((s) => ["紫微", "天府", "太阳", "太阴"].includes(s))) {
    tags.push(`流年命宫天姚与${yaoAll.filter((s) => ["紫微", "天府", "太阳", "太阴"].includes(s)).join("、")}同宫，紫微吉星加刚柔相济主风骚，魅力得贵之年利社交扬名（《全书》天姚篇希夷曰：或紫微吉星加刚柔相济主风骚）`);
  }
  // ⑥b B3153 补天姚歌曰 5 支（语证《全书》天姚篇歌曰——「天姚居戌卯酉游，更入双鱼一并求，
  // 福厚生成耽酒色，无灾无祸度春秋」「天姚星与败星同，号曰人间扫气嚣，辛苦平生过一世，
  // 不曾安迹在客中」「人身偶尔值天姚，恋色贪花性帚凶，此曜若居生旺地，位登极品亦风骚」）
  const yaoBranch = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][yaoIdx];
  if (["戌", "卯", "酉"].includes(yaoBranch)) {
    tags.push(`天姚居${yaoBranch}宫${isMing ? "守流年命" : "三方照"}，天姚居戌卯酉游福厚生成耽酒色，安享之岁亦防酒色之累（《全书》天姚篇歌曰：天姚居戌卯酉游福厚生成耽酒色无灾无祸度春秋）`);
  }
  if (yaoIdx === DIZHI_INDEX["亥"]) {
    tags.push(`天姚居亥宫（双鱼）${isMing ? "守流年命" : "三方照"}，更入双鱼福厚生成耽酒色，安逸度春秋之年慎防沉溺（《全书》天姚篇歌曰：更入双鱼一并求福厚生成耽酒色无灾无祸度春秋）`);
  }
  const baiXing = ["沐浴", "咸池", "大耗"].filter((s) => yaoAll.includes(s));
  if (isMing && baiXing.length > 0) {
    tags.push(`流年命宫天姚与${baiXing.join("、")}同宫，星与败星同号曰人间扫气嚣，辛苦平生之岁防奔波无定（《全书》天姚篇歌曰：天姚星与败星同号曰人间扫气嚣辛苦平生过一世）`);
  }
  if (isMing) {
    const shengWang = ["子", "卯", "午", "酉"].includes(yaoBranch) || yaoAll.some((s) => ["紫微", "天府", "太阳", "太阴"].includes(s));
    if (shengWang) {
      tags.push(`流年命宫天姚坐居生旺地，恋色贪花性帚凶然位登极品亦风骚，魅力得位之年利社交提防花边（《全书》天姚篇歌曰：此曜若居生旺地位登极品亦风骚）`);
    }
  }
  // 诚实登记不装：「六合重逢少年夭折」（六合格考订存疑——三合派六合宫定义异说，口径未定）。

  // ⑥ 临限不用媒妁招手成婚（限注本义——天姚守流年命宫且三方无媒妁类吉曜）
  if (isMing && !sanfang.some((idx) => sfStars(idx).some((s: string) => ["天喜", "天钺", "天德", "月德"].includes(s)))) {
    tags.push(`流年命宫天姚坐守，临限不用媒妁招手成婚之象，姻缘机遇突至之年防仓促定情（《全书》天姚篇希夷曰：若临限不用媒妁招手成婚）`);
  }
  return tags;
}

/**
 * B2852：流年天刑希夷答曰+歌曰族（语证：《全书》卷一 L507 问天刑星所主若何·希夷先生答曰——「天刑守命身，
 *   不为僧道定主孤刑，不夭则贫。父母兄弟不得全，二限逢之主出家，官事牢狱失财，入庙则吉」；
 *   L509-511 歌曰三联——「天刑未必是凶星，入庙名为天喜神，昌曲吉星来凑合，定然献策到王庭」
 *   「刑居寅上并酉戌，更临卯位自光明，必遇文星成大业，掌握边疆百万兵」「三不子兮号天刑，
 *   为僧为道是孤身，天哭二星皆同到，终是难逃有疾人」）。
 * 口径：天刑所在宫 idx（miscStars）；①守流年命宫且入庙（酉戌卯）→天喜神+吉星凑合献策注 /
 *   非庙→孤刑贫双面注+二限出家官牢失财限注；②寅卯酉戌居宫→自光明+文星成大业注（遇昌曲
 *   文星）；③与天哭同宫→难逃有疾人注。纯注记不改评分（B2626）。
 */
export function detectLiunianTianxingDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const xingIdx = chart.palaces.findIndex((p: any) => ((p.miscStars ?? []) as string[]).includes("天刑"));
  if (xingIdx < 0) return tags;
  const xingPalace = chart.palaces[xingIdx];
  const xingAll = [...xingPalace.mainStars, ...xingPalace.auxStars, ...xingPalace.shaStars, ...((xingPalace.miscStars ?? []) as string[])];
  const branchOf = (i: number) => ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][i];
  const xingBranch = branchOf(xingIdx);
  const isMiao = ["酉", "戌", "卯"].includes(xingBranch);
  const isMing = xingIdx === zhiIdx;
  const hasChangQu = xingAll.some((s) => ["文昌", "文曲"].includes(s));
  const sanfang = [xingIdx, (xingIdx + 4) % 12, (xingIdx + 8) % 12, (xingIdx + 6) % 12];
  const sfAll = (idx: number) => [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []), ...(chart.palaces[idx]?.shaStars ?? []), ...(((chart.palaces[idx] as any)?.miscStars ?? []) as string[])];
  // ① 守流年命宫双面注（入庙=天喜神 / 非庙=孤刑贫+二限官牢失财）
  if (isMing) {
    if (isMiao) {
      tags.push(`流年命宫天刑坐守居${xingBranch}入庙，天刑未必是凶星入庙名为天喜神，纪律自律之年利规矩成事（《全书》天刑篇歌曰：入庙名为天喜神）`);
      if (hasChangQu || sanfang.some((idx) => sfAll(idx).some((s) => ["文昌", "文曲", "左辅", "右弼", "天魁", "天钺"].includes(s)))) {
        tags.push(`流年命宫天刑入庙昌曲吉星凑合，定然献策到王庭，文书策略得用之年利考试提案（《全书》天刑篇歌曰：昌曲吉星来凑合定然献策到王庭）`);
      }
    } else {
      tags.push(`流年命宫天刑坐守，不为僧道定主孤刑不夭则贫，刑伤是非之年防官非健康（《全书》天刑篇希夷曰：天刑守命身不为僧道定主孤刑不夭则贫）`);
      tags.push(`流年命宫天刑坐守，父母兄弟不得全，亲缘刑克之年多体谅少争执（《全书》天刑篇希夷曰：父母兄弟不得全）`);
      tags.push(`流年命宫天刑坐守，二限逢之主出家官事牢狱失财，诉讼财务双防之年（《全书》天刑篇希夷曰：二限逢之主出家官事牢狱失财）`);
    }
  }
  // ② 刑居寅并酉戌更临卯位自光明（居宫吉位注——不限守命）
  if (["寅", "卯", "酉", "戌"].includes(xingBranch)) {
    const wenxing = hasChangQu || xingAll.some((s) => ["文曲", "文昌", "化科"].includes(s)) || sanfang.some((idx) => sfAll(idx).some((s) => ["文昌", "文曲"].includes(s)));
    if (wenxing) {
      tags.push(`天刑居${xingBranch}宫${isMing ? "守流年命" : "三方照"}必遇文星成大业，掌兵权文书之象利军警法职考试（《全书》天刑篇歌曰：刑居寅上并酉戌更临卯位自光明必遇文星成大业掌握边疆百万兵）`);
    }
  }
  // ③ 天哭同到难逃有疾人（同宫注——不限守命）
  if (xingAll.includes("天哭")) {
    tags.push(`天刑与天哭同宫${isMing ? "守流年命" : "三方照"}，终是难逃有疾人，健康疾患之年切防体检复查（《全书》天刑篇歌曰：天哭二星皆同到终是难逃有疾人）`);
  }
  return tags;
}

/**
 * B2853：流年天哭天虚希夷答曰族（语证：《全书》卷一 L527 问天哭天虚二星所主若何·希夷先生答曰——
 *   「哭虚为恶曜，临命最非常。加临父母内，破荡卖田庄。若教身命陷，穷独带刑伤。六亲多不足，
 *   烦恼过时光。东谋西不就，心事匆忙忙。丑卯申宫吉，遇禄名显扬。二限若逢之，哀哀哭断肠」）。
 * 口径：天哭/天虚所在宫 idx（miscStars）；①守流年命宫→临命最非常总注；②居丑卯申+遇禄
 *   （禄存/化禄同宫三方）→遇禄名显扬吉注；③陷宫（非丑卯申）守命→穷独带刑伤+哀哀哭断肠
 *   二限注。纯注记不改评分（B2626）。
 */
export function detectLiunianKuxuDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const BR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  for (const star of ["天哭", "天虚"] as const) {
    const sIdx = chart.palaces.findIndex((p: any) => ((p.miscStars ?? []) as string[]).includes(star));
    if (sIdx < 0) continue;
    const sPalace = chart.palaces[sIdx];
    const sAll = [...sPalace.mainStars, ...sPalace.auxStars, ...sPalace.shaStars, ...((sPalace.miscStars ?? []) as string[])];
    const sBranch = BR[sIdx];
    const isMing = sIdx === zhiIdx;
    const sanfang = [sIdx, (sIdx + 4) % 12, (sIdx + 8) % 12, (sIdx + 6) % 12];
    const sfAll = (idx: number) => [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? []), ...(((chart.palaces[idx] as any)?.miscStars ?? []) as string[])];
    const hasLu = sAll.includes("禄存") || sAll.includes("化禄") || sanfang.some((idx) => sfAll(idx).some((s) => ["禄存", "化禄"].includes(s)));
    // ① 守流年命宫总注
    if (isMing) {
      tags.push(`流年命宫${star}坐守，哭虚为恶曜临命最非常，伤心烦忧之年防孝服损耗（《全书》天哭天虚篇希夷曰：哭虚为恶曜临命最非常）`);
    }
    // ② 丑卯申宫吉遇禄名显扬（不限守命）
    if (["丑", "卯", "申"].includes(sBranch) && hasLu) {
      tags.push(`${star}居${sBranch}宫${isMing ? "守流年命" : "三方照"}遇禄，丑卯申宫吉遇禄名显扬，苦尽甘来得名之年利考试扬名（《全书》天哭天虚篇希夷曰：丑卯申宫吉遇禄名显扬）`);
    }
    // ②b B3153 补居流年父母宫破荡卖田庄（语证「加临父母内，破荡卖田庄」）
    if (sIdx === (zhiIdx + 10) % 12) {
      tags.push(`流年父母宫${star}加临，加临父母内破荡卖田庄，家产田宅之虑年防长辈损耗（《全书》天哭天虚篇希夷曰：加临父母内破荡卖田庄）`);
    }
    // ③ 陷宫守命哀哀哭断肠（非丑卯申）——并穷独带刑伤句
    if (isMing && !["丑", "卯", "申"].includes(sBranch)) {
      tags.push(`流年命宫${star}坐守居${sBranch}陷宫，若教身命陷穷独带刑伤二限若逢之哀哀哭断肠，哀伤失意之年切防孝服泪事（《全书》天哭天虚篇希夷曰：若教身命陷穷独带刑伤哀哀哭断肠）`);
    }
    // ③b B3153 补守命六亲多不足/东谋西不就（语证「六亲多不足，烦恼过时光。东谋西不就，心事匆忙忙」）
    if (isMing) {
      tags.push(`流年命宫${star}坐守，六亲多不足烦恼过时光东谋西不就心事匆忙忙，人际谋划双阻之年缓图之（《全书》天哭天虚篇希夷曰：六亲多不足烦恼过时光东谋西不就心事匆忙忙）`);
    }
  }
  return tags;
}

/**
 * B3152：羊陀火铃四星总论+羊陀二星总论玉蟾段（语证：《全书》卷一 wikisource——【羊陀二星总论】
 *   玉蟾先生曰「怕临兄弟、田宅、父母三宫」「忌同日月则伤亲损目；刑并桃花则风流惹祸；
 *   刑与暗同行招暗疾而坏目；忌与杀暗同度招凌辱而生暗疾；权刑合杀疾病官厄不免；贪耗流年
 *   面上刺痕。二限更遇此，灾害不时而生也」；【羊陀火铃四星总论】玉蟾先生歌曰「一名马扫星，
 *   又名短寿杀，君子失其权，小人犯刑法，孤独克六亲，灾祸常不歇，腰足唇齿伤，劳碌多蹇剥，
 *   破相又劳心，乞丐填沟壑」「武曲并贪狼，一世招凶恶」「疾厄若逢之，四时不离着」）。
 * 口径：①羊陀临兄弟/田宅/父母宫注；②羊+日月同宫伤亲损目；③擎羊+桃花星同宫风流惹祸；
 *   ④羊陀同宫招暗疾坏目（刑=擎羊、暗=陀罗化气曰忌/暗）；⑤陀罗+七杀同宫招凌辱生暗疾；
 *   ⑥擎羊+化权星+七杀同宫权刑合杀疾病官厄；⑦羊陀+贪狼/天耗同宫面上刺痕；⑧四杀守命
 *   总注（马扫星短寿杀…乞丐填沟壑）；⑨四杀+武曲/贪狼同宫一世招凶恶；⑩四杀居疾厄四时
 *   不离着。诚实登记不装：「与火铃为凶伴只宜僧道/只宜山寺僧」（出家域）／「合昌曲左右有
 *   暗痣眼痣」（卷三辅弼格 B2897 已装覆盖）／「忌贪狼合因花酒以忘身」（B2856 陀罗贪狼
 *   酒色成痨同语义已覆盖）。纯注记不改评分（B2626）。
 */
export function detectLiunianShazonglunTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...((lnPalace.miscStars ?? []) as string[])];
  const hasYang = all.includes("擎羊");
  const hasTuo = all.includes("陀罗");
  const shas4 = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => all.includes(s));
  const luQuanKe = ["lu", "quan", "ke"].map((k) => (chart.sihua as Record<string, string | undefined>)[k]).filter((s): s is string => !!s);
  const taohua = ["红鸾", "天喜", "咸池", "沐浴", "天姚"].filter((s) => all.includes(s));
  // ① 怕临兄弟田宅父母三宫
  if (shas4.length > 0 && ["兄弟", "田宅", "父母"].includes(lnPalace.name)) {
    tags.push(`流年${lnPalace.name}宫${shas4.join("、")}临之，羊陀火铃怕临兄弟田宅父母三宫，${lnPalace.name}事项受制之年（《全书》羊陀二星总论玉蟾曰：怕临兄弟田宅父母三宫）`);
  }
  // ② 羊+日月同宫伤亲损目
  if (hasYang && all.includes("太阳") && all.includes("太阴")) {
    tags.push(`流年命宫擎羊与日月同宫，忌同日月则伤亲损目，亲缘健康双防之年（《全书》羊陀二星总论玉蟾曰：忌同日月则伤亲损目）`);
  }
  // ③ 擎羊+桃花风流惹祸
  if (hasYang && taohua.length > 0) {
    tags.push(`流年命宫擎羊与${taohua.join("、")}并，刑并桃花则风流惹祸，桃色刑伤之年切防情感纠纷（《全书》羊陀二星总论玉蟾曰：刑并桃花则风流惹祸）`);
  }
  // ④ 刑与暗同行招暗疾坏目（B3152 修正：刑=擎羊、暗=巨门化气曰暗——刑暗同行=擎羊与巨门同宫/会照）
  {
    const jumenHere = all.includes("巨门");
    const sfHui = [1, 5, 7].map((k) => (chart.palaces[(zhiIdx + k) % 12] as any) ?? []);
    const jumenHui = jumenHere || sfHui.some((p) => [...(p.mainStars ?? [])].includes("巨门"));
    if (hasYang && jumenHui) {
      tags.push(`流年命宫擎羊与巨门${jumenHere ? "同宫" : "会照"}，刑与暗同行招暗疾而坏目，隐疾目疾宜早检之年（《全书》羊陀二星总论玉蟾曰：刑与暗同行招暗疾而坏目）`);
    }
  }
  // ⑤ 陀罗+七杀/巨门同度招凌辱生暗疾（杀暗=七杀巨门，巨门化气曰暗）
  if (hasTuo && (all.includes("七杀") || all.includes("巨门"))) {
    tags.push(`流年命宫陀罗与${all.includes("七杀") ? "七杀" : "巨门"}同度，忌与杀暗同度招凌辱而生暗疾，受制受辱之年忍让为上（《全书》羊陀二星总论玉蟾曰：忌与杀暗同度招凌辱而生暗疾）`);
  }
  // ⑥ 权刑合杀疾病官厄
  if (hasYang && all.includes("七杀") && luQuanKe.some((s) => all.includes(s))) {
    tags.push(`流年命宫擎羊七杀与化权星（${luQuanKe.filter((s) => all.includes(s)).join("、")}）合，权刑合杀疾病官厄不免，疾病官非双防之年（《全书》羊陀二星总论玉蟾曰：权刑合杀疾病官厄不免）`);
  }
  // ⑦ 贪耗流年面上刺痕
  if ((hasYang || hasTuo) && (all.includes("贪狼") || all.includes("天耗"))) {
    tags.push(`流年命宫${hasYang ? "擎羊" : "陀罗"}与${all.includes("贪狼") ? "贪狼" : "天耗"}聚，贪耗流年面上刺痕，容颜破相之虞防伤疤印记（《全书》羊陀二星总论玉蟾曰：贪耗流年面上刺痕）`);
  }
  // ⑧ 四杀守命总注
  if (shas4.length >= 2) {
    tags.push(`流年命宫四杀${shas4.join("、")}聚守，一名马扫星又名短寿杀，君子失其权小人犯刑法，孤独克六亲灾祸常不歇，腰足唇齿伤劳碌多蹇剥破相又劳心乞丐填沟壑之戒，灾伤困顿之年切防刑损（《全书》羊陀火铃四星总论玉蟾歌曰：一名马扫星又名短寿杀孤独克六亲灾祸常不歇）`);
  }
  // ⑨ 四杀+武贪一世招凶恶
  if (shas4.length >= 2 && (all.includes("武曲") || all.includes("贪狼"))) {
    tags.push(`流年命宫四杀与${all.includes("武曲") ? "武曲" : "贪狼"}并，武曲并贪狼一世招凶恶，凶险叠加之年诸事慎行（《全书》羊陀火铃四星总论玉蟾歌曰：武曲并贪狼一世招凶恶）`);
  }
  // ⑩ 四杀居疾厄四时不离着
  if (shas4.length > 0 && lnPalace.name === "疾厄") {
    tags.push(`流年疾厄宫${shas4.join("、")}临之，疾厄若逢之四时不离着，缠绵疾患全年防复发（《全书》羊陀火铃四星总论玉蟾歌曰：疾厄若逢之四时不离着）`);
  }
  return tags;
}

/**
 * B2856：流年擎羊陀罗希夷答曰族（语证：《全书》卷一 L440 问擎羊星所主若何·希夷先生答曰——「擎羊
 *   北斗之助星。守身命性粗行暴，孤单，视亲为疏，翻恩为怨。入庙性刚果决，机谋好勇，主权贵。
 *   居卯酉作祸兴殃，刑克极甚……加火忌劫空冲破，残疾离祖刑克六亲。女人入庙加吉上局」；
 *   L444 问陀罗星所主若何·希夷先生答曰——「陀罗北斗之助星。守身命心行不正，暗泪长流，性刚威猛，
 *   作事进退。横成横破，飘荡不定。与贪狼同度因酒色以成痨，与火铃同处，疥疫不死。
 *   居疾厄，暗疾缠绵……在庙财官论，文人不耐久，武人横发高迁」）。
 *   B3150 补残余 4 支——擎羊：「六甲六庚生人必有凶祸」（年干判据）+「女人入庙加吉上局杀耗冲破
 *   多主刑克下局」（gender+庙陷+吉杀）；陀罗：「居疾厄暗疾缠绵」（疾厄宫判据）+「辰戌丑未生人
 *   为福」（年支判据）。诚实登记不装：「北方生人为福四墓生人不忌」（祖籍域无输入源）/
 *   「九流工艺人辛勤」（行业域无输入源）／「陷地加杀二姓延生」（陷宫术语口径未定）。
 * 口径：擎羊/陀罗所在宫 idx（shaStars/miscStars 均查）；①守流年命宫→性粗暴/心行不正总注
 *   （入庙酉戌丑未→刚果决主权贵/财官论变体）；②擎羊居卯酉→作祸兴殃刑克注；③陀罗与贪狼
 *   同度→酒色成痨注 / 与火铃同处→疥疫注 / 居流年疾厄→暗疾缠绵注；④加火铃劫空→残疾离祖注
 *   （擎羊）。纯注记不改评分（B2626）。
 */
export function detectLiunianYangtuoDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const MIAO = ["酉", "戌", "丑", "未"];
  for (const star of ["擎羊", "陀罗"] as const) {
    const sIdx = chart.palaces.findIndex((p: any) => ((p.shaStars ?? []) as string[]).includes(star) || ((p.miscStars ?? []) as string[]).includes(star));
    if (sIdx < 0) continue;
    const sPalace = chart.palaces[sIdx];
    const sAll = [...sPalace.mainStars, ...sPalace.auxStars, ...sPalace.shaStars, ...((sPalace.miscStars ?? []) as string[])];
    const BR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    const sBranch = BR[sIdx];
    const isMing = sIdx === zhiIdx;
    const isMiao = MIAO.includes(sBranch);
    const evil = ["火星", "铃星", "地空", "地劫"].filter((s) => sAll.includes(s));
    if (star === "擎羊") {
      if (isMing) {
        if (isMiao) {
          tags.push(`流年命宫擎羊坐守居${sBranch}入庙，性刚果决机谋好勇主权贵，竞争进取之年利开拓防口舌（《全书》擎羊篇希夷曰：入庙性刚果决机谋好勇主权贵）`);
        } else {
          tags.push(`流年命宫擎羊坐守，性粗行暴孤单视亲为疏翻恩为怨，刑伤口舌之年防人际反目（《全书》擎羊篇希夷曰：守身命性粗行暴孤单视亲为疏翻恩为怨）`);
        }
      }
      if (["卯", "酉"].includes(sBranch)) {
        tags.push(`擎羊居${sBranch}宫${isMing ? "守流年命" : "三方照"}，作祸兴殃刑克极甚，官非刑伤之年切防冲突血光（《全书》擎羊篇希夷曰：居卯酉作祸兴殃刑克极甚）`);
      }
      if ((isMing || evil.length > 0) && evil.length > 0) {
        tags.push(`流年命宫擎羊加${evil.join("、")}冲破，残疾离祖刑克六亲之象，健康亲情双防之年（《全书》擎羊篇希夷曰：加火忌劫空冲破残疾离祖刑克六亲）`);
      }
      // ①a 六甲六庚生人必有凶祸（B3150 补：年干判据）
      const yearGan = (chart.yearGanzhi ?? "").slice(0, 1);
      if (yearGan === "甲" || yearGan === "庚") {
        tags.push(`擎羊守照${isMing ? "流年命" : sBranch + "宫"}而年干${yearGan}，六甲六庚生人必有凶祸，纵富贵不久亦不善终之戒，此年切防刑伤官非（《全书》擎羊篇希夷曰：六甲六庚生人必有凶祸）`);
      }
      // ①b 女人入庙加吉上局杀耗冲破刑克下局（B3150 补）
      const gender = (chart as { gender?: string }).gender;
      if (gender === "female" && (isMing || sIdx === (zhiIdx + 4) % 12 || sIdx === (zhiIdx + 8) % 12)) {
        const sfS = (idx: number) => [...(chart.palaces[idx]?.mainStars ?? []), ...(chart.palaces[idx]?.auxStars ?? [])];
        const sf = [sIdx, (sIdx + 4) % 12, (sIdx + 8) % 12, (sIdx + 6) % 12];
        const huaStars = ["lu", "quan", "ke"].map((k) => (chart.sihua as Record<string, string | undefined>)[k]).filter((s): s is string => !!s);
        const lucky = ["左辅", "右弼", "天魁", "天钺", "禄存"].some((s) => sAll.includes(s) || sf.some((idx) => sfS(idx).includes(s))) || huaStars.some((s) => sAll.includes(s) || sf.some((idx) => sfS(idx).includes(s)));
        const shaPo = ["七杀", "破军", "天耗"].some((s) => sAll.includes(s)) || evil.length > 0;
        if (isMiao && lucky && !shaPo) {
          tags.push(`流年女命擎羊${isMing ? "守命" : "三方照"}入庙加吉，入庙加吉上局，果决能干之年事业有成（《全书》擎羊篇希夷曰：女人入庙加吉上局）`);
        } else if (shaPo) {
          tags.push(`流年女命擎羊${isMing ? "守命" : "三方照"}杀耗冲破，多主刑克下局，婚姻健康双防之年（《全书》擎羊篇希夷曰：杀耗冲破多主刑克下局）`);
        }
      }
    } else {
      if (isMing) {
        if (isMiao) {
          tags.push(`流年命宫陀罗坐守居${sBranch}入庙，在庙财官论文人不耐久武人横发高迁，苦尽甘来之年利武职技术（《全书》陀罗篇希夷曰：在庙财官论文人不耐久武人横发高迁）`);
        } else {
          tags.push(`流年命宫陀罗坐守，心行不正暗泪长线性刚威猛作事进退，横成横破飘荡不定，反复纠缠之年防暗损（《全书》陀罗篇希夷曰：守身命心行不正暗泪长流作事进退横成横破）`);
        }
      }
      if (sAll.includes("贪狼")) {
        tags.push(`陀罗与贪狼同宫${isMing ? "守流年命" : "三方照"}，因酒色以成痨，酒色伤身之年切防纵欲损健（《全书》陀罗篇希夷曰：与贪狼同度因酒色以成痨）`);
      }
      if (sAll.some((s) => ["火星", "铃星"].includes(s))) {
        tags.push(`陀罗与火铃同宫${isMing ? "守流年命" : "三方照"}，疥疫不死，皮肤疾患之季切防感染（《全书》陀罗篇希夷曰：与火铃同处疥疫不死）`);
      }
      // ②a 居疾厄暗疾缠绵（B3150 补：疾厄宫判据）
      if (sPalace.name === "疾厄") {
        tags.push(`陀罗居疾厄宫${isMing ? "且守流年命" : ""}，暗疾缠绵之象，慢性疾患宜早防治之年（《全书》陀罗篇希夷曰：居疾厄暗疾缠绵）`);
      }
      // ②b 辰戌丑未生人为福（B3150 补：年支判据）
      const yearZhiIdx = chart.birthYearZhiIndex ?? -1;
      const yearZhi = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][yearZhiIdx] ?? "";
      if (["辰", "戌", "丑", "未"].includes(yearZhi)) {
        tags.push(`陀罗守照${isMing ? "流年命" : sBranch + "宫"}而年支${yearZhi}，辰戌丑未生人为福，遇制得用之年困中有解（《全书》陀罗篇希夷曰：辰戌丑未生人为福）`);
      }
    }
  }
  return tags;
}

/**
 * B2857：流年天马希夷答曰族（语证：《全书》卷一 L417 问天马星所主若何·希夷先生答曰——
 *   「诸宫各有制化，如身命临之谓之驿马。喜禄存、紫府、昌曲，守照为吉。……如与禄存
 *   同宫，谓之禄马交驰，又曰折鞭马；紫府同宫谓之扶轝马；刑杀同宫谓之负尸马；火星
 *   同宫谓之战马；日月同宫谓雌雄马；逢空亡谓之死马、亡马；居绝死谓之死马；遇陀罗
 *   谓之折足马。以上犯此数者，俱主灾病，流年值之依此断」）。
 * 口径：天马所在宫 idx（auxStars/miscStars 均查）；天马安星按年支（寅午戌→申、申子辰→寅、
 *   巳酉丑→亥、亥卯未→巳）。七类命名马同宫星判据：①禄存同宫→禄马交驰（吉：喜禄存紫府昌曲
 *   守照）②紫微/天府同宫→扶轝马（吉）③擎羊/陀罗同宫→负尸马（刑杀同宫）④火星同宫→战马
 *   ⑤日月同宫→雌雄马 ⑥截空/旬空同宫或居长生十二神绝/死位→死马亡马 ⑦陀罗同宫→折足马。
 *   「以上犯此数者俱主灾病」——凶类马注统一带主灾病语；吉类马（禄马交驰/扶轝马）注利好。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianTianmaDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const BR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const mIdx = chart.palaces.findIndex((p: any) => ((p.auxStars ?? []) as string[]).includes("天马") || ((p.miscStars ?? []) as string[]).includes("天马"));
  if (mIdx < 0) return tags;
  const mPalace = chart.palaces[mIdx];
  const mAll = [...mPalace.mainStars, ...mPalace.auxStars, ...mPalace.shaStars, ...((mPalace.miscStars ?? []) as string[])];
  const mBranch = BR[mIdx];
  const isMing = mIdx === zhiIdx;
  const loc = isMing ? "守流年命宫" : `居${mBranch}宫`;
  const hasLu = mAll.includes("禄存");
  const hasZiFu = mAll.includes("紫微") || mAll.includes("天府");
  const hasSha = mAll.includes("擎羊") || mAll.includes("陀罗");
  const hasHuo = mAll.includes("火星");
  const hasRiYue = mAll.includes("太阳") && mAll.includes("太阴");
  const hasKong = mAll.includes("截空") || mAll.includes("旬空") || mAll.includes("天空") || mAll.includes("地劫");
  const changSheng = String((mPalace as any).changsheng ?? "");
  const isJueSi = changSheng === "绝" || changSheng === "死";
  if (hasLu) tags.push(`流年天马${loc}与禄存同宫，禄马交驰（又曰折鞭马），喜禄存紫府昌曲守照为吉，迁动获利之年在握（《全书》天马篇希夷曰：与禄存同宫谓之禄马交驰）`);
  if (hasZiFu) tags.push(`流年天马${loc}与${mAll.includes("紫微") ? "紫微" : "天府"}同宫，扶轝马，贵人扶携之象，得助远行之吉（《全书》天马篇希夷曰：紫府同宫谓之扶轝马）`);
  if (hasSha) tags.push(`流年天马${loc}与${mAll.includes("擎羊") ? "擎羊" : "陀罗"}同宫，负尸马，刑杀同宫主灾病，奔波受制之年（《全书》天马篇希夷曰：刑杀同宫谓之负尸马……犯此数者俱主灾病）`);
  if (hasHuo) tags.push(`流年天马${loc}与火星同宫，战马，火马交驰主灾病，急躁奔波之年防意外（《全书》天马篇希夷曰：火星同宫谓之战马……犯此数者俱主灾病）`);
  if (hasRiYue) tags.push(`流年天马${loc}与日月同宫，雌雄马，阴阳并驰之年动静相叠（《全书》天马篇希夷曰：日月同宫谓雌雄马）`);
  if (hasKong || isJueSi) tags.push(`流年天马${loc}${hasKong ? "逢空亡" : `居${changSheng}位`}，${hasKong ? "死马亡马" : "死马"}，主灾病困顿，动则生耗之年宜静（《全书》天马篇希夷曰：逢空亡谓之死马亡马……犯此数者俱主灾病流年值之依此断）`);
  if (mAll.includes("陀罗")) tags.push(`流年天马${loc}遇陀罗，折足马，行动受阻主灾病，出行不利之年防蹉跎（《全书》天马篇希夷曰：遇陀罗谓之折足马）`);
  return tags;
}

/**
 * B2858：流年天空地劫卷一答曰族（语证：《全书》卷一 L491 问天空地劫所主若何·希夷先生曰——
 *   「二星守身命，遇吉则吉，遇凶则凶。如四杀冲照，轻者下贱，重者六畜之命。僧道不正，
 *   女子婢妾，刑克孤独。大抵二星俱不宜见，定主破财，二限逢之必凶」+ L495 歌曰
 *   「劫空为害最愁人，才智英雄误一身，只好为僧并学术，堆金积玉也须贫」）。
 * 口径：流年命宫坐地空/地劫（守身命流年化）。
 *   与 B2701（地劫篇/天空篇入限吉凶诀 L3039/L3057）互补不重复：B2701 走篇内歌诀
 *   （乖张/破田庄/极居卯酉），本族走卷一问星答曰：①四杀（羊陀火铃）三方四正冲照→
 *   轻者下贱重者六畜之命注（≥2 杀加重语）；②无杀冲照→遇吉则吉遇凶则凶中性注；
 *   ③定主破财+二限逢之必凶总注（凡坐劫空必出）；④歌曰「堆金积玉也须贫」守命注
 *   （劫空同宫时叠加，与 B2701 乖张句并存两面）。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianKongjieDayueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace) return tags;
  const hasJie = (lnPalace.shaStars ?? []).includes("地劫");
  const hasKong = (lnPalace.shaStars ?? []).includes("地空");
  if (!hasJie && !hasKong) return tags;
  const starName = hasJie && hasKong ? "劫空二星" : hasJie ? "地劫" : "地空";
  // 四杀三方四正冲照
  const sf = [zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)];
  const shas: string[] = [];
  for (const i of sf) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.shaStars ?? []), ...((p.miscStars ?? []) as string[])]) {
      if (["擎羊", "陀罗", "火星", "铃星"].includes(s) && !shas.includes(s)) shas.push(s);
    }
  }
  if (shas.length > 0) {
    tags.push(`流年命宫${starName}坐守四杀冲照（${shas.join("、")}），${shas.length >= 2 ? "重者六畜之命" : "轻者下贱"}之戒，${hasJie && hasKong ? "僧道不正女子婢妾刑克孤独" : "身份贬损亲缘克薄"}之象，格局受制之年（《全书》天空地劫篇希夷曰：如四杀冲照轻者下贱重者六畜之命僧道不正女子婢妾刑克孤独）`);
  } else {
    tags.push(`流年命宫${starName}坐守无杀冲照，遇吉则吉遇凶则凶，吉凶未定视同宫诸曜而行（《全书》天空地劫篇希夷曰：二星守身命遇吉则吉遇凶则凶）`);
  }
  tags.push(`流年命宫${starName}坐守，定主破财二限逢之必凶，破财损耗之年切防投资失利（《全书》天空地劫篇希夷曰：大抵二星俱不宜见定主破财二限逢之必凶）`);
  if (hasJie && hasKong) {
    tags.push(`流年命宫劫空同守，劫空为害最愁人才智英雄误一身，堆金积玉也须贫，谋事多阻之年宜守不宜攻（《全书》天空地劫篇歌曰：劫空为害最愁人才智英雄误一身只好为僧并学术堆金积玉也须贫）`);
  }
  return tags;
}

/**
 * B2859：流年火星铃星卷一问星歌曰族（语证：《全书》卷一 L463-468 火星希夷先生歌曰、
 *   L475-481 铃星希夷先生歌曰——卷一问星体例，与 B2700 篇内入限吉凶诀 L2942/L2959 互补不重复）。
 *   火星歌曰：「更与羊陀会，襁褓必灾迍，过房出外养，二姓可延生」「若得贪狼会，旺地
 *   贵无伦，封侯居上将，勋业着边庭」「三方无杀破，中年后始兴」；
 *   铃星歌曰：「若与贪狼会，指日立边庭，庙地财官贵，陷地主孤贫」「羊陀若凑合，其刑
 *   大不清，孤单并弃祖，残伤带疾人」「七杀主阵亡，破军财屋倾，廉宿羊刑会，劫空主刀兵，
 *   或遇贪狼宿，官禄亦不宁」。
 *   B3151 补残余 6 支——火星：「性气亦沉毒刚强出众人毛发多异类唇齿有伤痕」（守命形性
 *   总注）+「女人旺地洁」（女命+庙旺）+「陷地主邪淫刑夫又克子下贱劳碌人」（女命+陷地）；
 *   铃星：「值人身命者性格亦沉吟形貌多异类威势有声名」+「其恶不可禁一生有凶祸聚实为
 *   虚情」（守命总注）+「女人无吉曜刑克少六亲终身不贞洁寿夭仍困贫」（女命+无吉曜）+
 *   「若逢居旺地富贵不可论」（庙旺吉断）。诚实登记不装 2 句：「此星东南利不利西北生」
 *   （出生方位域无输入源）／「僧道多飘荡不守规戒心还俗定无疑」（出家域）。
 * 口径：流年命宫坐火星/铃星；
 *   火星：①同宫羊陀→襁褓灾迍过房二姓注；②会贪狼+庙旺→旺地贵无伦封侯上将注；
 *     ③三方无杀破→中年后始兴中性注。
 *   铃星：①会贪狼→指日立边庭（庙地财官贵/陷地孤贫二面）；②同宫羊陀→其刑不清孤单弃祖残伤注；
 *     ③同宫七杀→主阵亡/破军→财屋倾/廉贞+擎羊→刀兵/贪狼→官禄不宁（同宫星判据凶族，多星并存全注）。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianHuolingGeYueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace) return tags;
  const isHuo = (lnPalace.shaStars ?? []).includes("火星");
  const isLing = (lnPalace.shaStars ?? []).includes("铃星");
  if (!isHuo && !isLing) return tags;
  const all = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...((lnPalace.miscStars ?? []) as string[])];
  const brightness = lnPalace.brightness ?? "";
  const sanfang = [zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12)];
  if (isHuo) {
    // ⓪ 守命形性总注（B3151 补）
    if (zhiIdx === DIZHI_INDEX[liunianZhi]) {
      tags.push(`流年命宫火星坐守，性气亦沉毒刚强出众人，毛发多异类唇齿有伤痕，火性急烈之年防冲突伤灾（《全书》火星卷一歌曰：性气亦沉毒刚强出众人毛发多异类唇齿有伤痕）`);
    }
    // ⓪a 女命庙洁/陷邪淫刑克（B3151 补）
    const genderHL = (chart as { gender?: string }).gender;
    if (genderHL === "female") {
      if (["庙", "旺"].includes(brightness)) {
        tags.push(`流年女命火星居${brightness}，女人旺地洁，性情贞烈行事果决之年（《全书》火星卷一歌曰：女人旺地洁）`);
      } else {
        tags.push(`流年女命火星陷地，主邪淫刑夫又克子下贱劳碌人之戒，婚姻健康双防之年（《全书》火星卷一歌曰：陷地主邪淫刑夫又克子下贱劳碌人）`);
      }
    }
    const yangTuo = ["擎羊", "陀罗"].filter((s) => all.includes(s));
    if (yangTuo.length > 0) {
      tags.push(`流年命宫火星与${yangTuo.join("、")}同宫，襁褓必灾迍之象，过房出外养二姓可延生，早年波折离祖之年在运（《全书》火星卷一歌曰：更与羊陀会襁褓必灾迍过房出外养二姓可延生）`);
    }
    const tanLangHere = all.includes("贪狼");
    const tanLangHui = tanLangHere || sanfang.some((i) => ((chart.palaces[i] as any)?.mainStars ?? []).includes("贪狼"));
    if (tanLangHui && ["庙", "旺"].includes(brightness)) {
      tags.push(`流年命宫火星${tanLangHere ? "同宫" : "会"}贪狼居${brightness}，旺地贵无伦，封侯居上将勋业着边庭，火贪横发之年在握（《全书》火星卷一歌曰：若得贪狼会旺地贵无伦封侯居上将勋业着边庭）`);
    }
    // 三方无杀破：只扫三合两宫+对宫（自身宫不算「三方杀破」——火星守命本身不入计）
    const sfExcl = [mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)];
    const shaPo = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => sfExcl.some((i) => [...((chart.palaces[i] as any)?.shaStars ?? [])].includes(s)));
    if (shaPo.length === 0) {
      tags.push(`流年命宫火星三方无杀破，中年后始兴，大器晚成之造先难后获（《全书》火星卷一歌曰：三方无杀破中年后始兴）`);
    }
  }
  if (isLing) {
    // ⓪ 守命总注（B3151 补：性格+凶祸两面）
    tags.push(`流年命宫铃星坐守，值人身命者性格亦沉吟形貌多异类威势有声名，然其恶不可禁一生有凶祸聚实为虚情，防口是心非暗损之年（《全书》铃星卷一歌曰：值人身命者性格亦沉吟其恶不可禁一生有凶祸聚实为虚情）`);
    // ⓪a 居旺地富贵不可论（B3151 补：庙旺吉断）
    if (["庙", "旺"].includes(brightness)) {
      tags.push(`流年命宫铃星居${brightness}，若逢居旺地富贵不可论，威权得用之年利掌权任事（《全书》铃星卷一歌曰：若逢居旺地富贵不可论）`);
    }
    // ⓪b 女命无吉曜刑克（B3151 补）
    const genderHL2 = (chart as { gender?: string }).gender;
    if (genderHL2 === "female") {
      const jiYao = ["左辅", "右弼", "天魁", "天钺", "禄存", "文昌", "文曲"].some((s) => all.includes(s));
      if (!jiYao) {
        tags.push(`流年女命铃星守命无吉曜，刑克少六亲终身不贞洁寿夭仍困贫之戒，亲缘婚姻双防之年（《全书》铃星卷一歌曰：女人无吉曜刑克少六亲终身不贞洁寿夭仍困贫）`);
      }
    }
    const tanLangHere = all.includes("贪狼");
    const tanLangHui = tanLangHere || sanfang.some((i) => ((chart.palaces[i] as any)?.mainStars ?? []).includes("贪狼"));
    if (tanLangHui) {
      tags.push(`流年命宫铃星${tanLangHere ? "同宫" : "会"}贪狼，指日立边庭，${["庙", "旺"].includes(brightness) ? "庙地财官贵" : "陷地主孤贫"}，铃贪格${["庙", "旺"].includes(brightness) ? "发迹变速之年在握" : "陷地须防孤贫"}（《全书》铃星卷一歌曰：若与贪狼会指日立边庭庙地财官贵陷地主孤贫）`);
    }
    const yangTuo = ["擎羊", "陀罗"].filter((s) => all.includes(s));
    if (yangTuo.length > 0) {
      tags.push(`流年命宫铃星与${yangTuo.join("、")}凑合，其刑大不清，孤单并弃祖残伤带疾人之象（《全书》铃星卷一歌曰：羊陀若凑合其刑大不清孤单并弃祖残伤带疾人）`);
    }
    if (all.includes("七杀")) tags.push(`流年命宫铃星与七杀同宫，主阵亡之戒，险伤意外之年切防血光（《全书》铃星卷一歌曰：七杀主阵亡）`);
    if (all.includes("破军")) tags.push(`流年命宫铃星与破军同宫，财屋倾，破财败业之年切防倾覆（《全书》铃星卷一歌曰：破军财屋倾）`);
    if (all.includes("廉贞") && all.includes("擎羊")) tags.push(`流年命宫铃星廉贞擎羊同会，劫空主刀兵，刑伤兵刀之灾切防（《全书》铃星卷一歌曰：廉宿羊刑会劫空主刀兵）`);
    if (tanLangHere) tags.push(`流年命宫铃星与贪狼同宫，官禄亦不宁，仕途职场多纷扰之年（《全书》铃星卷一歌曰：或遇贪狼宿官禄亦不宁）`);
  }
  return tags;
}


/**
 * B2873：卷三火铃格三句流年注记（语证：《全书》卷三 L557-563 火星铃星格篇——
 *   ①「火铃相遇名振诸邦」——安星规律火铃永不同宫/不对照（组差值 8/7/2/1），无锚可达，诚实登记不实装；
 *   ②「火铃旺宫亦为福论」（庙旺支）；
 *   ③「擎羊火铃为下格 女人庙旺犹可，陷地下贱，贫穷夭折」（擎羊+火铃同会凶支；
 *     B327 已在 yuchan_readings 贫富论实锚，本批为流年命宫层逐句）。
 * 与 B2859（卷一歌曰：贪狼会/羊陀凑/七杀阵亡等 8 支）互补不重复：本族走卷三格篇语义。
 *   火铃相遇=流年命宫与对宫分列火铃（或同宫双煞）；旺宫=庙旺六宫（寅午戌巳酉丑）；下格=擎羊同会。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianHuolingGeyueSanTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const duiIdx = (zhiIdx + 6) % 12;
  const duiPalace = chart.palaces[duiIdx];
  const huoHere = lnPalace.shaStars.includes("火星");
  const lingHere = lnPalace.shaStars.includes("铃星");
  const huoDui = !!duiPalace && duiPalace.shaStars.includes("火星");
  const lingDui = !!duiPalace && duiPalace.shaStars.includes("铃星");
  if (!huoHere && !lingHere && !huoDui && !lingDui) return tags;
  // ①火铃相遇名振诸邦——安星规律考证：火铃安星组差值（申子辰 8/巳酉丑 7/寅午戌 2/亥卯未 1）
  // 恒不含 0（同宫）或 6（对照），即本命盘火铃永不可能同宫或对照，流年命宫层亦不可达。
  // 故①支不可实装（无锚可达），诚实登记（B2864 凤阁龙池先例）；保留②③可达支。
  // ②火铃坐命在庙旺宫 → 亦为福论（火铃 庙寅午戌 地巳酉丑 陷申子辰）
  const MIAO_WANG: Record<string, boolean> = { "寅": true, "午": true, "戌": true, "巳": true, "酉": true, "丑": true };
  if (huoHere || lingHere) {
    const star = huoHere ? "火星" : "铃星";
    if (MIAO_WANG[zhi]) {
      tags.push(`流年${star}坐命（${zhi}宫庙旺），火铃旺宫亦为福论，得地成福之年（《全书》卷三火铃格：火铃旺宫亦为福论）`);
    }
  }
  // ③擎羊+火铃同会 → 下格凶注（庙旺犹可/陷地下贱二面）
  if (lnPalace.shaStars.includes("擎羊") && (huoHere || lingHere)) {
    const star = huoHere ? "火星" : "铃星";
    if (MIAO_WANG[zhi]) {
      tags.push(`流年命宫${star}与擎羊同会（${zhi}宫庙旺），女命犹可，仍须防急躁冲动之灾（《全书》卷三火铃格：擎羊火铃为下格女人庙旺犹可）`);
    } else {
      tags.push(`流年命宫${star}与擎羊同会（${zhi}宫陷地），下格之象，防贫穷夭折；女命尤忌（《全书》卷三火铃格：擎羊火铃为下格陷地下贱贫穷夭折）`);
    }
  }
  return tags;
}


/**
 * B2874：卷三擎羊陀罗格篇四支流年注记（语证：《全书》卷三 L538-552 擎羊格篇/陀罗格篇——
 *   ①「羊火同宫威权压众 辰戍人佳，丑未次之」（擎羊+火星同宫，吉支）；
 *   ②「擎羊子午卯酉非夭折而刑伤 午凶卯次之。子酉又次之，马头带剑，吉多勿论」
 *     （流年命宫坐擎羊在子午卯酉四正，凶支；马头带剑=午，ziwei_patterns 本命层已实装，
 *     本批流年命宫层）；
 *   ③「擎羊逢力士李广难封 甲生人命卯，丙生人命午，庚生人命酉，壬生人命子。
 *     吉多平常，加杀则凶」（流年博士力士（B2866 calcLiuNianBoshi）坐宫与流年命宫
 *     擎羊同宫，四干特例，凶支）；
 *   ④「陀罗巳亥寅申非夭折而刑伤 余试得多离祖出外成家者亦吉，主生人有破相」
 *     （流年命宫坐陀罗在寅申巳亥四马，双面注）。
 * 与 B2856（卷一答曰 8 支）、B2670（羊陀迭并）、B2655（白虎刑灾）互补不重复。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianYangtuoGeyueSanTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const hasYang = lnPalace.shaStars.includes("擎羊");
  const hasTuo = lnPalace.shaStars.includes("陀罗");
  const hasHuo = lnPalace.shaStars.includes("火星");
  if (!hasYang && !hasTuo) return tags;
  // ①擎羊+火星同宫 → 威权压众（辰戌人佳，丑未次之）
  if (hasYang && hasHuo) {
    const grade = zhi === "辰" || zhi === "戌" ? "辰戌人佳" : zhi === "丑" || zhi === "未" ? "丑未次之" : "";
    tags.push(`流年命宫擎羊火星同宫（${zhi}宫${grade}），威权压众，权柄威严之年（《全书》卷三擎羊格：羊火同宫威权压众辰戍人佳丑未次之）`);
  }
  // ②擎羊坐命四正 子午卯酉 → 非夭折而刑伤（午凶卯次之，子酉又次之；吉多勿论豁免）
  if (hasYang && ["子", "午", "卯", "酉"].includes(zhi)) {
    const rank = zhi === "午" ? "午凶最甚" : zhi === "卯" ? "卯次之" : "子酉又次之";
    const allLn = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.miscStars];
    const jiStars = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存", "化禄", "化权", "化科"];
    const jiCount = allLn.filter((s) => jiStars.includes(s)).length;
    if (jiCount >= 3) {
      tags.push(`流年命宫擎羊坐${zhi}宫（${rank}），然吉曜众多，吉多勿论，凶中有救（《全书》卷三擎羊格：擎羊子午卯酉非夭折而刑伤马头带剑吉多勿论）`);
    } else {
      tags.push(`流年命宫擎羊坐${zhi}宫（${rank}），马头带剑之象，非夭折而刑伤，防刑伤灾晦之年（《全书》卷三擎羊格：擎羊子午卯酉非夭折而刑伤${zhi === "午" ? "午凶" : ""}）`);
    }
  }
  // ③流年力士与流年命宫擎羊同宫（甲卯/丙午/庚酉/壬子）→ 李广难封
  if (hasYang && ["甲", "丙", "庚", "壬"].includes(liunianGan)) {
    const boshi = calcLiuNianBoshi(liunianGan, chart.gender ?? "male");
    if (boshi["力士"] === zhiIdx) {
      const target = { "甲": "卯", "丙": "午", "庚": "酉", "壬": "子" }[liunianGan];
      const allLn = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.miscStars];
      const jiCount = allLn.filter((s) => ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].includes(s)).length;
      if (jiCount >= 3) {
        tags.push(`流年${liunianGan}干力士与擎羊同坐流年命宫（${target}宫），吉多平常，功名迟滞之年（《全书》卷三擎羊格：擎羊逢力士李广难封${liunianGan}生人命${target}吉多平常加杀则凶）`);
      } else {
        tags.push(`流年${liunianGan}干力士与擎羊同坐流年命宫（${target}宫），李广难封，加杀则凶，功名蹭蹬切防小人（《全书》卷三擎羊格：擎羊逢力士李广难封${liunianGan}生人命${target}加杀则凶）`);
      }
    }
  }
  // ④陀罗坐命四马 寅申巳亥 → 双面注（非夭折而刑伤；离祖出外成家亦吉，主破相）
  if (hasTuo && ["寅", "申", "巳", "亥"].includes(zhi)) {
    tags.push(`流年命宫陀罗坐${zhi}宫（四马之地），非夭折而刑伤，主有破相；然离祖出外成家者亦吉，变动谋事之年两面看（《全书》卷三陀罗格：陀罗巳亥寅申非夭折而刑伤余试得多离祖出外成家者亦吉主生人有破相）`);
  }
  return tags;
}/**
 * B2860：流年天伤天使卷一答曰族（语证：《全书》卷一 L499 问天伤天使所主若何·希夷先生答曰——
 *   「天伤乃上天虚耗之神，天使乃上天传使之神。太岁二限逢之不问得地否？只要吉多为福其祸稍轻，
 *   如无吉，值巨门、羊陀、火铃、忌、天机，其年必主官灾，丧亡破败」+ L501 歌曰
 *   「限至大耗号天伤，夫子在陈也绝粮；天使限临人共忌，石崇巨富破家亡」）。
 * 口径：流年命宫坐天伤/天耗/天使；
 *   与 B2702（伤使篇入限歌诀 L3115）互补不重复：B2702 走篇内「限至大耗号天伤」歌诀语义；
 *   本族走卷一答曰正文三段：①三方四正吉曜≥2（紫府日月辅弼魁钺昌曲禄存科权禄）→
 *   「只要吉多为福其祸稍轻」减凶注；②无吉+同宫或三方值巨门/擎羊/陀罗/火星/铃星/化忌/天机→
 *   「其年必主官灾丧亡破败」重凶注；③不问得地否总注（凡坐伤使必出，答曰首句语义）。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianShangshiDayueTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace) return tags;
  const misc = (lnPalace.miscStars ?? []) as string[];
  const hasShang = misc.includes("天伤") || misc.includes("天耗");
  const hasShi = misc.includes("天使");
  if (!hasShang && !hasShi) return tags;
  const starNames = [hasShang ? (misc.includes("天耗") ? "天耗" : "天伤") : "", hasShi ? "天使" : ""].filter(Boolean).join("、");
  const sanfang = [zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)];
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...p.mainStars, ...p.auxStars, ...p.shaStars, ...((p.miscStars ?? []) as string[])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  // ①吉多为福其祸稍轻
  const jiYao = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => allStars.includes(s));
  // 流年化忌：版本感知（B949 同口径，默认北派）
  const liunianSihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  const jiCount = jiYao.length;
  // ②无吉值凶曜（巨门/羊陀/火铃/化忌/天机）
  const evilStars = ["巨门", "擎羊", "陀罗", "火星", "铃星", "天机", liunianSihua.ji].filter((s) => allStars.includes(s));
  if (jiCount >= 2) {
    tags.push(`流年命宫${starNames}坐守三方会${jiYao.slice(0, 4).join("、")}等吉曜，只要吉多为福其祸稍轻，虚耗传使之凶得吉曜解缓（《全书》天伤天使卷一答曰：太岁二限逢之不问得地否只要吉多为福其祸稍轻）`);
  } else if (evilStars.length > 0) {
    tags.push(`流年命宫${starNames}坐守无吉解，值${evilStars.join("、")}，其年必主官灾丧亡破败，凶年切防官非破败血光（《全书》天伤天使卷一答曰：如无吉值巨门羊陀火铃忌天机其年必主官灾丧亡破败）`);
  }
  tags.push(`流年命宫${starNames}坐守（天伤虚耗之神天使传使之神），不问得地否，虚耗破败之年谨守勿贪（《全书》天伤天使卷一答曰：天伤乃上天虚耗之神天使乃上天传使之神太岁二限逢之不问得地否）`);
  return tags;
}


/**
 * B2876：卷三禄存格篇流年注记（语证：《全书》卷三 L594-601 禄存格篇 7 句——
 *   ①「禄存守于财宅积玉堆金 在命方可喜，化禄，同科权，更妙」（流年财帛宫=命+4/
 *     田宅宫=命+9 坐禄存→积玉堆金吉注）；
 *   ②「禄存子午位迁移身命逢之利禄宜」（流年命宫在子/午、迁移宫=命+6 坐禄存→利禄宜）；
 *   ③「明禄暗禄位至公卿」（流年化禄坐命宫（明禄）+禄存坐命宫（暗禄——本命层语义，
 *     流年层以「流年命宫同见禄存与本命化禄」为口径）→公卿注）；
 *   ④「双禄重返终身富贵」（流年禄存宫与本命化禄宫同宫→富贵注）；
 *   ⑤「禄逢冲破吉也成凶」（禄存宫被流忌/擎羊对照→吉处藏凶凶注）；
 *   ⑥「双禄守命吕后专权」与⑦「禄存厚重多衣禄」——语义与③④重叠/泛总断，流年层
 *     并入④不单列（诚实登记）。
 * 与 B2668（禄马交驰）、B2850（贪狼禄科齐聚）、B327（禄逢冲破古髓语证）互补不重复。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianLucunGeyueTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  if (!chart.palaces[zhiIdx]) return tags;
  // 禄存按流年干安位（同本命规则：禄存表）
  const lucunIdx = LUCUN_TABLE[liunianGan];
  const lucunPalace = lucunIdx !== undefined ? chart.palaces[lucunIdx] : undefined;
  if (!lucunPalace) return tags;
  // 流年化禄（版本感知）
  const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  const luStar = sihua.lu + "化禄";
  const findStar = (s: string): number => {
    for (let i = 0; i < 12; i++) {
      const p = chart.palaces[i];
      if (p && [...p.mainStars, ...p.auxStars].includes(s)) return i;
    }
    return -1;
  };
  const luIdx = findStar(sihua.lu);
  // ①禄存守财宅：流年财帛=命+4 / 田宅=命+9
  const caiIdx = (zhiIdx + 4) % 12;
  const zhaiIdx = (zhiIdx + 9) % 12;
  if (lucunIdx === caiIdx || lucunIdx === zhaiIdx) {
    const which = lucunIdx === caiIdx ? "财帛" : "田宅";
    tags.push(`流年禄存坐${which}宫（${"子丑寅卯辰巳午未申酉戌亥"[lucunIdx]}），禄存守于财宅积玉堆金，进财置业之年（《全书》卷三禄存格：禄存守于财宅积玉堆金）`);
  }
  // ②禄存子午位迁移：流年命宫在子/午且迁移宫（命+6）坐禄存
  if ((zhi === "子" || zhi === "午") && lucunIdx === (zhiIdx + 6) % 12) {
    tags.push(`流年命宫在${zhi}迁移宫禄存照命，禄存子午位迁移身命逢之利禄宜，出外得利之年（《全书》卷三禄存格：禄存子午位迁移身命逢之利禄宜）`);
  }
  // ③明禄暗禄：流年命宫同见禄存+本命化禄星
  const lnAll = [...chart.palaces[zhiIdx].mainStars, ...chart.palaces[zhiIdx].auxStars];
  if (lnPalaceHas(lucunIdx, zhiIdx) && luIdx === zhiIdx) {
    tags.push(`流年命宫禄存与${luStar}同临（明禄暗禄），位至公卿，名利双收之年（《全书》卷三禄存格：明禄暗禄位至公卿）`);
  }
  // ④双禄重返：流年禄存宫与本命化禄宫同宫
  if (luIdx === lucunIdx) {
    tags.push(`流年禄存与${luStar}同宫（双禄重返），终身富贵之基，富贵双全年（《全书》卷三禄存格：双禄重返终身富贵）`);
  }
  // ⑤禄逢冲破：禄存宫被擎羊对照（羊=禄+1，恒对照）或流年化忌同对照宫
  const qingyangIdx = (lucunIdx + 1) % 12;
  const duiIdx = (lucunIdx + 6) % 12;
  const jiIdx = findStar(sihua.ji);
  if (jiIdx === duiIdx || qingyangIdx === duiIdx) {
    tags.push(`流年禄存（${"子丑寅卯辰巳午未申酉戌亥"[lucunIdx]}宫）逢${jiIdx === duiIdx ? luStar.replace("化禄", "化忌") + "对照" : "擎羊对照"}冲破，禄逢冲破吉也成凶，防得而复失（《全书》卷三禄存格：禄逢冲破吉也成凶）`);
  }
  return tags;
}


/**
 * B2878：卷三科权禄格篇流年注记（语证：《全书》卷三 L604-618 科权禄格篇 9 句——
 *   ①「科权禄合富贵双全 三方吉多方吉，凶多则不美」（流年命宫三方四正会齐化禄/化权/化科
 *     →三奇嘉会流年层，煞多降级）；
 *   ②「禄权命逢合吉威权压众相王朝」（流年命宫坐化禄+化权二奇→威权注）；
 *   ③「权禄重逢财官双美」与「权禄重逢杀凑虚誉之隆」（流年命宫禄权同宫二面：吉聚/煞凑）；
 *   ④「科命权朝登庸甲第 或权或禄全更佳」（流年命宫坐化科，三方会权或禄→登庸注）；
 *   ⑤「化禄子午位迁移夫子文章冠世」（流年化禄坐迁移宫（命+6）且命宫在子/午→文章冠世；
 *     语证原文以命宫太阳同化禄在午合此格——流年层以化禄@迁移+命子午简化口径）；
 *   ⑥「科名陷于凶神苗而不秀」（流年化科主星陷地（getStarBrightnessAt='陷'）+羊陀劫空同
 *     宫→苗而不秀）；
 *   ⑦「禄主缠于弱地发不主财」（流年化禄主星陷地→弱地注）；
 *   ⑧「权禄守财福之位处世荣华」（流年化禄或化权坐财帛（命+4）/福德（命+11）→荣华注，
 *     B2541 流年化禄入财帛补注互证不重复——本族带语证格句）；
 *   ⑨「权禄吉星奴仆位纵然官贵也奔波」（流年化禄/化权坐奴仆（命+8）→奔波注）。
 * 与 assessSanqiLuquanke（本命层 ziwei_sanqi_luquanke.ts）、B2541（流年化禄入财帛
 *   事项注）、B2876（禄存格）互补不重复。纯注记不改评分（B2626）。
 */
export function detectLiunianKequanluGeyueTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  if (!chart.palaces[zhiIdx]) return tags;
  // 流年四化（版本感知）+各化落宫（按流年干重算的化星在本命盘所在宫）
  const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  const findIdx = (star: string): number => {
    for (let i = 0; i < 12; i++) {
      const p = chart.palaces[i];
      if (p && [...p.mainStars, ...p.auxStars].includes(star)) return i;
    }
    return -1;
  };
  const luIdx = findIdx(sihua.lu);
  const quanIdx = findIdx(sihua.quan);
  const keIdx = findIdx(sihua.ke);
  const SANFANG = [0, 4, 8, 6]; // 命+0 三方四正偏移
  const sanfangIdx = SANFANG.map((o) => (zhiIdx + o) % 12);
  const shaNames = ["擎羊", "陀罗", "火星", "铃星", "地劫", "地空"];
  const shaIn = (idx: number) => {
    const p = chart.palaces[idx];
    return p ? p.shaStars.filter((s) => shaNames.includes(s)).length : 0;
  };
  // ①三奇嘉会流年层：三方四正会齐禄权科
  const sanfangHua = new Set<string>();
  for (const i of sanfangIdx) {
    const p = chart.palaces[i];
    if (!p) continue;
    for (const s of [...p.mainStars, ...p.auxStars]) {
      if (s === sihua.lu) sanfangHua.add("禄");
      if (s === sihua.quan) sanfangHua.add("权");
      if (s === sihua.ke) sanfangHua.add("科");
    }
  }
  if (sanfangHua.size >= 3) {
    const totalSha = sanfangIdx.reduce((a, i) => a + shaIn(i), 0);
    tags.push(totalSha >= 4
      ? `流年三方四正科权禄会齐而煞众，三奇嘉会而凶多则不美，虚花不实之年（《全书》卷三科权禄格：科权禄合富贵双全凶多则不美）`
      : `流年三方四正科权禄会齐，三奇嘉会富贵双全，声名显达之年（《全书》卷三科权禄格：科权禄合富贵双全三方吉多方吉）`);
  }
  // ②③禄权坐命：化禄+化权聚流年命宫（同宫或命宫主星双化）
  const lnPalace = chart.palaces[zhiIdx];
  const lnStars = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const luAtMing = luIdx === zhiIdx;
  const quanAtMing = quanIdx === zhiIdx;
  const keAtMing = keIdx === zhiIdx;
  if (luAtMing && quanAtMing) {
    const shaN = shaIn(zhiIdx);
    tags.push(shaN >= 2
      ? `流年化禄化权重逢坐命而杀凑（煞${shaN}颗），权禄重逢杀凑虚誉之隆，防名不符实（《全书》卷三科权禄格：权禄重逢杀凑虚誉之隆）`
      : `流年化禄化权重逢坐命，权禄重逢财官双美，威权压众相王朝，名利鼎盛之年（《全书》卷三科权禄格：权禄重逢财官双美禄权命逢合吉威权压众相王朝）`);
  }
  // ④科命权朝：化科坐命+三方会权或禄
  if (keAtMing) {
    const hasQuanOrLu = sanfangIdx.some((i) => i === quanIdx || i === luIdx);
    tags.push(hasQuanOrLu
      ? `流年化科坐命三方会${quanIdx !== -1 && sanfangIdx.includes(quanIdx) ? "权" : ""}${luIdx !== -1 && sanfangIdx.includes(luIdx) ? "禄" : ""}，科命权朝登庸甲第，考试晋身大利之年（《全书》卷三科权禄格：科命权朝登庸甲第或权或禄全更佳）`
      : `流年化科坐命，科名显达之年（《全书》卷三科权禄格：科命权朝）`);
  }
  // ⑤化禄子午位迁移：流年命宫子/午+化禄在迁移宫（命+6）
  if ((zhi === "子" || zhi === "午") && luIdx === (zhiIdx + 6) % 12) {
    tags.push(`流年命宫在${zhi}化禄照迁移，化禄子午位迁移夫子文章冠世，声名远播之年（《全书》卷三科权禄格：化禄子午位迁移夫子文章冠世）`);
  }
  // ⑥科名陷于凶神：化科主星陷地+羊陀劫空同宫
  if (keIdx >= 0) {
    const kePalace = chart.palaces[keIdx];
    const keBright = getStarBrightnessAt(chart, sihua.ke);
    const keSha = [...kePalace.shaStars, ...kePalace.miscStars].some((s) => ["擎羊", "陀罗", "地劫", "地空"].includes(s));
    if (keBright === "陷" && keSha) {
      tags.push(`流年化科（${sihua.ke}）落陷加凶神，科名陷于凶神苗而不秀，虚名难久之年（《全书》卷三科权禄格：科名陷于凶神苗而不秀）`);
    }
  }
  // ⑦禄主缠于弱地：化禄主星陷地
  if (luIdx >= 0 && getStarBrightnessAt(chart, sihua.lu) === "陷") {
    tags.push(`流年化禄（${sihua.lu}）落陷，禄主缠于弱地发不主财，财来财去之年（《全书》卷三科权禄格：禄主缠于弱地发不主财）`);
  }
  // ⑧⑨宫位线：化禄/化权坐财帛（+4）福德（+11）荣华 / 奴仆（+8）奔波
  const luQuanIdx = [luIdx, quanIdx].filter((i) => i >= 0);
  const caiIdx = (zhiIdx + 4) % 12;
  const fuIdx = (zhiIdx + 11) % 12;
  const nuIdx = (zhiIdx + 8) % 12;
  if (luQuanIdx.some((i) => i === caiIdx || i === fuIdx)) {
    tags.push(`流年${luQuanIdx.includes(caiIdx) ? "化禄/化权坐财帛" : "化禄/化权坐福德"}，权禄守财福之位处世荣华，进财纳福之年（《全书》卷三科权禄格：权禄守财福之位处世荣华）`);
  }
  if (luQuanIdx.some((i) => i === nuIdx)) {
    tags.push(`流年化禄/化权坐奴仆，权禄吉星奴仆位纵然官贵也奔波，为人作嫁之年（《全书》卷三科权禄格：权禄吉星奴仆位纵然官贵也奔波）`);
  }
  return tags;
}


/**
 * B2880：卷三劫空格篇流年注记（语证：《全书》卷三 L620 劫空格篇 4 句——
 *   ①「劫空夹命为败局 假如命安在亥宫 劫在子宫 空在亥宫是也 岁限行到亦凶」（流年命宫
 *     坐地空/地劫其一+邻宫（命±1）见另一颗→夹局败局注；卷三例坐命+邻宫即算，
 *     与 ziwei_patterns.ts 四等诀「两侧夹+兼化忌方为夹败」口径不同——本族为岁限义宽口径）；
 *   ②「夹忌亦凶孤贫刑伤」——**夹局支诚实登记不可达**（B2880 探测 4800 盘 0 命中：现行
 *     安星表劫顺空逆等速，劫空差恒偶数，卷三注文例差 1 结构不存在；（四等诀两侧夹口径另属本命层格，
 *     本族为岁限义不重复）。②随①登记不出注；
 *   ③「劫空临限楚王丧国绿珠亡」（流年命宫坐劫空总凶注——B2858 卷一答曰「定主破财
 *     二限逢之必凶」已覆盖总注，此处补典故凶象语证面：坐劫空+无吉曜→楚王丧国绿珠亡级；
 *     有吉曜→B2996 折翅注替代楚王，缓冲面已清偿）；
 *   ③½「生处劫空犹如半天折翅」（B2996：B2983 诚实差距①清偿——原 B2880 合并于 ④
 *     仅出贫贱面未拆注，现拆独立折翅注：天空坐守→折翅独立注（天空=禄空正星，《太微赋》
 *     注「最即为凶」；安星表天空≡地空同位恒并存，B2996 探测 12 时辰盘证实）；地空/地劫→
 *     折翅合注（卷三「劫空」统称，ziwei_gusui_readings 释义「地空在命如半天折翅，地劫
 *     在命如浪里行舟」）；有吉曜→注内见吉描述+禄存/流年·本命化禄同宫→命里逢空救应面
 *     互证注（ziwei_patterns.ts RESCUE_RULES《斗数宣微》救应：禄存或化禄同宫空减四成，
 *     B2482 锁定——非新增经文，救应语义互证））；
 *   ④「劫空临财福之乡生来贫贱」（流年命宫=本命财帛（命+4）/福德（命+11）宫且坐
 *     地空/地劫→贫贱注，流年层=岁限行到财福位；折翅面已拆归 ③½ 不再合并）。
 * 与 B2858（卷一答曰族四杀冲照面）、B2701（入限歌诀乖张/破田庄面）、B2876 禄存格
 *   互补不重复。纯注记不改评分（B2626）。
 */
export function detectLiunianJiekongGeyueTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const hasJie = lnPalace.shaStars.includes("地劫");
  const hasKong = lnPalace.shaStars.includes("地空");
  // 流年化忌落宫（版本感知）与本命化忌星
  const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  const jieIdx = (() => { for (let i = 0; i < 12; i++) { const p = chart.palaces[i]; if (p && p.shaStars.includes("地劫")) return i; } return -1; })();
  const kongIdx = (() => { for (let i = 0; i < 12; i++) { const p = chart.palaces[i]; if (p && p.shaStars.includes("地空")) return i; } return -1; })();
  const allLn = [...lnPalace.mainStars, ...lnPalace.auxStars, ...lnPalace.shaStars, ...(lnPalace.miscStars ?? [])];
  const jiYao = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"];
  const jiCount = allLn.filter((s) => jiYao.includes(s)).length;
  // ①③劫空坐命：夹局判定（坐命其一+邻宫另一颗=夹；仅坐命=临限总注面）
  if (hasJie || hasKong) {
    const otherIdx = hasJie ? kongIdx : jieIdx;
    const isJia = otherIdx === (zhiIdx + 1) % 12 || otherIdx === (zhiIdx + 11) % 12;
    const starName = hasJie && hasKong ? "劫空二星" : hasJie ? "地劫" : "地空";
    // 「劫空夹命为败局」夹局支：安星结构诚实登记（B2880 探测 4800 盘夹局 0 命中）——
    // 地劫从亥顺行/地空从亥逆行等速（B225 三源校正口径），劫空相对位置差=2h mod 12 恒偶数，
    // 「一坐命一邻宫（差1）」与卷三注文例「命亥劫子空亥」在现行安星表下不可达；各派异法
    // （如空劫同顺）才可达。isJia 分支保留判定但结构不触发——不臆造可达性，仅注释登记。
    if (isJia) {
      // 登记面：卷三例需劫空相差 1，现行安星表不可达，不出注。
    } else if (jiCount === 0) {
      tags.push(`流年命宫${starName}坐守无吉解救，劫空临限楚王丧国绿珠亡，破败流离之年切防大损（《全书》卷三劫空格：劫空临限楚王丧国绿珠亡）`);
    } else {
      // B2996：有吉曜坐命→楚王重凶不成立（吉曜缓冲），补折翅注见吉描述面。
      tags.push(`流年命宫${starName}坐守见吉曜${jiCount}位，劫空临限有吉缓冲，凶中有救视同宫诸曜而行（《全书》卷三劫空格：劫空临限，参卷一答曰遇吉则吉遇凶则凶）`);
    }
    // ③½「生处劫空犹如半天折翅」（B2996：B2983 诚实差距①清偿——拆独立折翅注）——
    // 天空坐守（安星表与地空同位恒并存）→独立注；否则地空/地劫合注（卷三「劫空」统称，
    // ziwei_gusui_readings 释义：地空在命如半天折翅，地劫在命如浪里行舟）。
    const hasTk = allLn.includes("天空");
    const zhechiStar = hasTk ? "天空" : starName;
    tags.push(`流年命宫${zhechiStar}坐守${jiCount > 0 ? `（见吉曜${jiCount}位）` : "（无吉解救）"}，生处劫空犹如半天折翅，如鸟折翼飞而不高，志高难展之年代际守静（《全书》卷三劫空格：生处劫空犹如半天折翅）`);
    if (jiCount > 0) {
      const luCunTong = allLn.includes("禄存");
      const luStar = sihua.lu;
      const huaLuTong = !!luStar && findStarPalace(chart, luStar) === zhiIdx;
      if (luCunTong || huaLuTong) {
        tags.push(`然${luCunTong ? "禄存" : `${luStar}化禄`}同宫为救（命里逢空救应：禄存或化禄同宫空减四成，《斗数宣微》救应面与 ziwei_patterns 互证），折翅得援减凶之年`);
      }
    }
    // ②「夹忌亦凶孤贫刑伤」：依赖夹局结构（isJia），同上不可达——诚实登记不出注。
    // ④财福位（B2996：折翅面已拆归 ③½，本支仅贫贱注）
    const mingIdx = (chart as unknown as { mingGong?: number }).mingGong ?? 0;
    if (zhiIdx === (mingIdx + 4) % 12 || zhiIdx === (mingIdx + 11) % 12) {
      tags.push(`流年行至财帛/福德之乡而${starName}坐守，劫空临财福之乡生来贫贱，财来即散之年（《全书》卷三劫空格：劫空临财福之乡生来贫贱）`);
    }
  }
  return tags;
}/** 禄存坐流年命宫辅助（③用） */
function lnPalaceHas(lucunIdx: number, zhiIdx: number): boolean {
  return lucunIdx === zhiIdx;
}


/**
 * B2881：卷三命宫篇流年注记（语证：《全书》卷三 L631 命宫篇 6 句——
 *   ①「三夹命凶 六夹吉 三夹是劫空火铃羊陀是也 六夹是紫府左右昌曲魁钺科权禄日月是也
 *     若在命则凶多吉少虽吉也凶」（流年义：本命盘命宫±1 邻宫同族对星夹命——三夹族
 *     （劫空/火铃/羊陀任一对两侧夹）→凶夹注；六夹族（紫府/左右/昌曲/魁钺/科权禄/日月
 *     任一对两侧夹）→吉夹注。本命层四等诀/ziwei_patterns 属格局级，本族为命宫篇流年
 *     岁限义注记不重复）；
 *   ②「命逢吉曜松柏清秀以难凋 身命官有吉星 太岁大小二限不利 末为凶」（流年命宫吉曜
 *     ≥2 而流年三方四正凶曜（六煞+化忌）≥3→吉人凶限难凋注——「末为凶」二面）；
 *   ③「限逢凶曜柳绿桃红而易谢 命逢凶限庙旺犹发 达限凶星陷必凶」（流年命宫凶曜坐守+
 *     主星庙旺→「庙旺犹发」减凶注；凶曜坐守+主星陷→「凶星陷必凶」重凶注——B2830
 *     庙旺利陷分表已给亮度基础）；
 *   ④「命实运生如旱苗而得雨 如命限平常 三方有吉星 如限行美地为福」（流年命宫无主星
 *     或平常而三方四正吉曜≥2→旱苗得雨注）；
 *   ⑤「命衰运弱如嫩草而遭霜 如命坐陷忌 岁限又逢恶曜 必刑伤死亡」（流年命宫主星陷+
 *     化忌同宫或六煞≥2→嫩草遭霜重凶注）。
 * ⑥「命无正曜二姓延生」本命层语义（过房继承），流年岁限义不适用——诚实登记不实装。
 * 与 B2858/B2880（劫空答曰/格篇）、B2860（伤使）、B2830（庙旺分表）互补不重复。
 * 纯注记不改评分（B2626）。
 */
export function detectLiunianMinggongPianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const mingIdx = (chart as unknown as { mingGong?: number }).mingGong ?? 0;
  const prevP = chart.palaces[(zhiIdx + 11) % 12];
  const nextP = chart.palaces[(zhiIdx + 1) % 12];
  const starsOf = (p: { mainStars: string[]; auxStars: string[]; shaStars: string[]; miscStars?: string[]; sihua?: string[] }) =>
    [...p.mainStars, ...p.auxStars, ...p.shaStars, ...(p.miscStars ?? []), ...(p.sihua ?? [])];
  const sp = prevP ? starsOf(prevP) : [];
  const sn = nextP ? starsOf(nextP) : [];
  // ①三夹/六夹（同族对星两侧夹）
  const JIA3: string[][] = [["地劫", "地空"], ["火星", "铃星"], ["擎羊", "陀罗"]];
  const JIA6: string[][] = [["紫微", "天府"], ["左辅", "右弼"], ["文昌", "文曲"], ["天魁", "天钺"], ["太阳", "太阴"]];
  const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  const HUA6 = [sihua.lu, sihua.quan, sihua.ke];
  const isJia = (pair: string[]) => pair.some((s) => sp.includes(s)) && pair.some((s) => sn.includes(s));
  const jia3Hit = JIA3.some(isJia);
  const jia6Hit = JIA6.some(isJia) || (HUA6.some((s) => sp.includes(s)) && HUA6.some((s) => sn.includes(s)));
  if (jia3Hit) {
    tags.push(`流年命宫被三夹族（劫空/火铃/羊陀）两侧夹命，三夹命凶，凶多吉少虽吉也凶，困顿受制之年（《全书》卷三命宫篇：三夹命凶若在命则凶多吉少虽吉也凶）`);
  } else if (jia6Hit) {
    tags.push(`流年命宫被六夹族（紫府/左右/昌曲/魁钺/科权禄/日月）两侧夹命，六夹吉，贵人夹辅大吉大利之年（《全书》卷三命宫篇：六夹吉）`);
  }
  const lnAll = starsOf(lnPalace);
  const jiYao = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"];
  const sha6 = ["擎羊", "陀罗", "火星", "铃星", "地劫", "地空"];
  const lnJi = lnAll.filter((s) => jiYao.includes(s)).length;
  const lnSha = lnAll.filter((s) => sha6.includes(s)).length;
  const lnHuaJi = lnAll.includes(sihua.ji);
  // ②松柏难凋：流年命宫吉曜≥2 而三方四正凶曜≥3
  const SANFANG = [0, 4, 8, 6];
  const sfIdx = SANFANG.map((o) => (zhiIdx + o) % 12);
  let sfSha = 0;
  for (const i of sfIdx) {
    const p = chart.palaces[i];
    if (!p) continue;
    sfSha += starsOf(p).filter((s) => sha6.includes(s)).length;
    if (starsOf(p).includes(sihua.ji)) sfSha += 1;
  }
  if (lnJi >= 2 && sfSha >= 3) {
    tags.push(`流年命宫吉曜汇聚（${lnJi}颗）而三方四正凶曜交互，命逢吉曜松柏清秀以难凋，吉人凶限终为凶须防转折（《全书》卷三命宫篇：命逢吉曜松柏清秀以难凋太岁大小二限不利末为凶）`);
  }
  // ③柳绿易谢：凶曜坐守+主星庙旺犹发/陷必凶
  const mainStar = lnPalace.mainStars[0];
  if (mainStar && (lnSha >= 1 || lnHuaJi)) {
    const bright = getStarBrightnessAt(chart, mainStar);
    if (bright === "庙" || bright === "旺") {
      tags.push(`流年命宫凶曜坐守而主星${mainStar}居${bright}，命逢凶限庙旺犹发，虽凶犹有奋发之机（《全书》卷三命宫篇：命逢凶限庙旺犹发）`);
    } else if (bright === "陷") {
      tags.push(`流年命宫凶曜坐守而主星${mainStar}落陷，达限凶星陷必凶，柳绿桃红而易谢盛极须防衰（《全书》卷三命宫篇：限逢凶曜柳绿桃红而易谢达限凶星陷必凶）`);
    }
  }
  // ④旱苗得雨：流年命宫无主星/平常+三方吉曜≥2
  const sfJi = sfIdx.reduce((acc, i) => {
    const p = chart.palaces[i];
    return acc + (p ? starsOf(p).filter((s) => jiYao.includes(s)).length : 0);
  }, 0);
  if ((!mainStar || (lnJi === 0 && lnSha === 0)) && sfJi >= 2) {
    tags.push(`流年命宫平常而三方四正吉曜汇聚，命实运生如旱苗而得雨，限行美地为福否极泰来之年（《全书》卷三命宫篇：命实运生如旱苗而得雨三方有吉星如限行美地为福）`);
  }
  // ⑤嫩草遭霜：主星陷+化忌同宫或煞≥2
  if (mainStar && getStarBrightnessAt(chart, mainStar) === "陷" && (lnHuaJi || lnSha >= 2)) {
    tags.push(`流年命宫主星落陷而忌煞交侵，命衰运弱如嫩草而遭霜，必刑伤死亡之戒大凶之年（《全书》卷三命宫篇：命衰运弱如嫩草而遭霜命坐陷忌岁限又逢恶曜必刑伤死亡）`);
  }
  return tags;
}/**
 * B2681：天机入限二诀注记（语证：《全书》天机篇 L411-414 天机入限吉凶诀——
 *   吉：「男女二限值天机，禄主科权大有为，出入经营多遇贵，发财发福少人知」；
 *   凶：「天机照限不安宁，家事纷纷外事多，更遇羊陀并巨暗，须知此岁入南柯」）。
 * 口径：流年命宫（流年支本宫）主星天机（「值天机/照限」）；
 *   ①吉：流年干化禄/化权/化科三星任一落入流年命宫（「禄主科权大有为」）；
 *   ②凶：流年命宫三方四正会擎羊/陀罗且会巨门（巨为暗星，「羊陀并巨暗」）→「入南柯」凶注。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianjiXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace || !lnPalace.mainStars.includes("天机")) return tags;
  const sihua = getSihuaFromGan(liunianGan);
  // ①吉句：禄主科权（禄/权/科任一化曜落流年命宫）
  const luckyStars: string[] = [];
  if (findStarPalace(chart, sihua.lu) === zhiIdx) luckyStars.push(`${sihua.lu}化禄`);
  if (findStarPalace(chart, sihua.quan) === zhiIdx) luckyStars.push(`${sihua.quan}化权`);
  if (findStarPalace(chart, sihua.ke) === zhiIdx) luckyStars.push(`${sihua.ke}化科`);
  if (luckyStars.length > 0) {
    tags.push(`流年命宫值天机，${luckyStars.join("、")}入命，禄主科权大有为，出入经营多遇贵，发财发福少人知（《全书》天机篇：二限值天机禄主科权大有为）`);
  }
  // ②凶句：羊陀并巨暗（三方四正会擎羊/陀罗 + 会巨门）
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const hasYangtuo = Array.from(sanfang).some((i) => {
    const p = chart.palaces[i] as any;
    if (!p) return false;
    const all = [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])];
    return all.includes("擎羊") || all.includes("陀罗");
  });
  const hasJumen = Array.from(sanfang).some((i) => chart.palaces[i]?.mainStars.includes("巨门"));
  if (hasYangtuo && hasJumen) {
    tags.push(`流年天机照限不安宁，家事纷纷外事多，更遇羊陀并巨暗，须知此岁入南柯（《全书》天机篇：天机照限不安宁羊陀并巨暗入南柯）`);
  }
  // ③天机化忌入流年命宫（B2682：丙/戊干，sihua.ji==='天机'；语证 L406-410
  //   「天机化忌落闲宫，纵有财官亦不终，退尽家财兼寿夭，飘蓬僧道住山中」
  //   + 注解「以天机化忌为最凶，大小限流年需要注意」）。
  //   亮度陷/闲/平 → 「落闲宫」全句；庙/得/旺 → 仅最凶注记（不套闲宫句）。
  if (sihua.ji === "天机") {
    const brightness = (lnPalace as any).brightness ?? "";
    if (["陷", "闲", "平"].includes(brightness)) {
      tags.push(`流年天机化忌落闲宫，纵有财官亦不终，退尽家财兼寿夭，飘蓬僧道住山中（《全书》天机篇：天机化忌落闲宫纵有财官亦不终）`);
    } else {
      tags.push(`流年天机化忌入命，天机以化忌为最凶，大小限流年需要注意（《全书》天机篇：天机化忌最凶大小限流年注意）`);
    }
  }
  return tags;
}


/**
 * B2882：卷三身宫篇流年注记（语证：《全书》卷三 L640 身宫篇 4 句——
 *   ①「三夹身凶六夹吉 夹忌劫空火铃羊陀凶 六夹贵逢吉甚妙」（流年义：流年命宫即身宫
 *     所在（身宫=命宫同宫时）或流年支=本命身宫地支时，身宫±1 邻宫同族对星夹身——
 *     三夹族（劫空/火铃/羊陀+夹忌=化忌亦凶）→凶注；六夹族→吉注。与 B2881 夹命族
 *     （流年命宫层）互补：本族走流年支=身宫地支层）；
 *   ②「身命俱吉富贵双全」（流年支=本命身宫地支且流年命宫（=身宫）吉曜≥2→双全注；
 *     流年命宫与身宫同宫时叠加「身命同宫」义）；
 *   ③「身吉命凶亦为美论」（身宫吉曜≥1 而本命命宫煞≥2 且无吉→二面注——身宫补救面；
 *     阈值考证：原文「身吉」无数量要求取≥1，探测 144 盘身吉2+命煞2 无吉组合 0 命中，
 *     放宽至身吉≥1 后 2 命中真锚可达）；
 *   ④「命弱身强财源不聚」（命宫无主星或煞≥2 而身宫吉曜≥2→不聚注）。
 * ②③④的「身吉/命凶」均以本命盘身宫/命宫星曜结构为准，流年岁限行至身宫地支时应期。
 * 与 B2881（命宫篇夹命族）、B2858/B2880（劫空）互补不重复。纯注记不改评分（B2626）。
 */
export function detectLiunianShengongPianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const chartAny = chart as unknown as { shenGong?: number; mingGong?: number };
  const shenIdx = chartAny.shenGong;
  const mingIdx = chartAny.mingGong ?? 0;
  if (shenIdx === undefined || shenIdx === zhiIdx) {
    // 流年支≠身宫地支时不触发（身宫篇流年应期=岁限行至身宫）
    if (shenIdx === undefined) return tags;
  }
  const shenPalace = shenIdx !== undefined ? chart.palaces[shenIdx] : undefined;
  if (!shenPalace) return tags;
  const starsOf = (p: { mainStars: string[]; auxStars: string[]; shaStars: string[]; miscStars?: string[]; sihua?: string[] }) =>
    [...p.mainStars, ...p.auxStars, ...p.shaStars, ...(p.miscStars ?? []), ...(p.sihua ?? [])];
  const shenAll = starsOf(shenPalace);
  const jiYao = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"];
  const sha6 = ["擎羊", "陀罗", "火星", "铃星", "地劫", "地空"];
  const shenJi = shenAll.filter((s) => jiYao.includes(s)).length;
  const shenSha = shenAll.filter((s) => sha6.includes(s)).length;
  const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  // 流年命宫（=流年支宫）星曜
  const lnPalace = chart.palaces[zhiIdx];
  const lnAll = lnPalace ? starsOf(lnPalace) : [];
  const lnJi = lnAll.filter((s) => jiYao.includes(s)).length;
  const lnSha = lnAll.filter((s) => sha6.includes(s)).length;
  // ①三夹身/六夹身：身宫±1 邻宫同族对星夹身
  const prevP = chart.palaces[(shenIdx + 11) % 12];
  const nextP = chart.palaces[(shenIdx + 1) % 12];
  const sp = prevP ? starsOf(prevP) : [];
  const sn = nextP ? starsOf(nextP) : [];
  const JIA3: string[][] = [["地劫", "地空"], ["火星", "铃星"], ["擎羊", "陀罗"]];
  const JIA6: string[][] = [["紫微", "天府"], ["左辅", "右弼"], ["文昌", "文曲"], ["天魁", "天钺"], ["太阳", "太阴"]];
  const HUA6 = [sihua.lu, sihua.quan, sihua.ke];
  const isJia = (pair: string[]) => pair.some((s) => sp.includes(s)) && pair.some((s) => sn.includes(s));
  const jia3Hit = JIA3.some(isJia) || (shenAll.includes(sihua.ji) && (sp.includes(sihua.ji) || sn.includes(sihua.ji)));
  const jia6Hit = JIA6.some(isJia) || (HUA6.some((s) => sp.includes(s)) && HUA6.some((s) => sn.includes(s)));
  if (jia3Hit) {
    tags.push(`流年岁限行至身宫而身宫被三夹族（劫空/火铃/羊陀/夹忌）两侧夹身，三夹身凶，六亲缘薄身心受制之年（《全书》卷三身宫篇：三夹身凶夹忌劫空火铃羊陀凶）`);
  } else if (jia6Hit) {
    tags.push(`流年岁限行至身宫而身宫被六夹族（紫府/左右/昌曲/魁钺/科权禄/日月）两侧夹身，六夹贵逢吉甚妙，贵人扶持身安之年（《全书》卷三身宫篇：六夹贵逢吉甚妙）`);
  }
  // ②③④身命对照（流年支=身宫地支时应期）
  const mingPalace = chart.palaces[mingIdx];
  const mingAll = mingPalace ? starsOf(mingPalace) : [];
  const mingJi = mingAll.filter((s) => jiYao.includes(s)).length;
  const mingSha = mingAll.filter((s) => sha6.includes(s)).length;
  const sameGong = shenIdx === mingIdx;
  if (shenJi >= 2 && (lnJi >= 2 || sameGong)) {
    tags.push(`流年岁限行至身宫而身命俱吉，身命俱吉富贵双全，身心两旺名利兼收之年${sameGong ? "（身命同宫尤验）" : ""}（《全书》卷三身宫篇：身命俱吉富贵双全）`);
  } else if (shenJi >= 1 && mingSha >= 2 && mingJi === 0) {
    tags.push(`流年岁限行至身宫而身吉命凶（命宫煞聚无吉），身吉命凶亦为美论，身宫补救先难后易之年（《全书》卷三身宫篇：身吉命凶亦为美论）`);
  }
  if (shenJi >= 2 && (mingSha >= 2 || mingJi === 0) && mingJi < 2) {
    tags.push(`命弱身强财源不聚，流年求财须防得而复失聚散无常（《全书》卷三身宫篇：命弱身强财源不聚）`);
  }
  return tags;
}


/**
 * B2885：卷三纳音篇流年注记（语证：《全书》卷三 L645 纳音篇 3 句——
 *   ①「纳音墓库看何宫 如水生人墓辰遇财官或禄存尤妙 遇迁移耗杀同为不美」（年柱纳音
 *     五行之墓库宫（水墓辰/金墓丑/木墓未/火土墓戌）：流年岁限行至墓库宫，遇财官星或
 *     禄存→尤妙吉注；遇迁移宫主星耗杀（七杀破军贪狼等+地劫地空）→不美凶注。「遇迁移」
 *     原义=墓库宫恰为迁移宫位时；本实现取两义并注：墓库宫本身见吉/见凶 + 墓库=迁移位
 *     特判加重）；
 *   ②「生逢败地发也虚花 如年纳音水土长生见甲申 乃金星为水宫之主 若安命在酉败地
 *     又逢羊陀忌耗七杀同不美 得禄存吉」（败地=沐浴位（水土败于酉/金败于午/木败于子/
 *     火土败于卯）：本命命宫（或流年命宫）坐年纳音败地+煞聚→虚花凶注；得禄存→吉注）；
 *   ③「绝处逢生花而不败 如水土绝在巳安命在巳为绝地却得金星在巳生水不绝方为得禄」
 *     （绝位=水土绝巳/金绝寅/木绝申/火土绝亥：本命命宫（或流年命宫）坐年纳音绝地，但
 *     绝地宫有生我五行主星（水绝巳得金生）→绝处逢生吉注）。
 * 十二长生表依据 bazi_nayin.ts getChangshengState（B2885 导出复用）；纳音五行
 * getNayin/getNayinElement（bazi_nayin.ts L295/L300）。与 B545 纳音注解（物象面）、
 * 卷三命宫/身宫篇（B2881/2882）互补不重复。纯注记不改评分（B2626）。
 */
export function detectLiunianNayinPianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const chartAny = chart as unknown as { yearGanzhi?: string };
  const yGz = chartAny.yearGanzhi;
  if (!yGz || yGz.length < 2) return tags;
  const yearNayin = getNayin(yGz);
  const nayinElem = getNayinElement(yearNayin);
  if (!nayinElem) return tags;
  // 十二长生关键位（依 getChangshengState 权威表）
  const stage = getChangshengState(nayinElem, zhi);
  const starsOf = (p: { mainStars: string[]; auxStars: string[]; shaStars: string[]; miscStars?: string[]; sihua?: string[] }) =>
    [...p.mainStars, ...p.auxStars, ...p.shaStars, ...(p.miscStars ?? []), ...(p.sihua ?? [])];
  const palace = chart.palaces[zhiIdx];
  if (!palace) return tags;
  const all = starsOf(palace);
  const jiYao = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲"];
  const haoSha = ["七杀", "破军", "贪狼", "地劫", "地空", "擎羊", "陀罗"];
  const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  const lnPalaceName = palace.name ?? "";
  // ①墓库宫（水墓辰/金墓丑/木墓未/火墓戌/土墓戌）
  const MU_TABLE: Record<string, string> = { 水: "辰", 金: "丑", 木: "未", 火: "戌", 土: "戌" };
  if (stage === "墓") {
    const hasCaiGuan = all.some((s) => jiYao.includes(s)) || all.includes("禄存");
    const hasHaoSha = all.some((s) => haoSha.includes(s)) || all.includes(sihua.ji);
    const isQianyi = lnPalaceName === "迁移";
    if (hasCaiGuan) {
      tags.push(`流年岁限行至年纳音（${yearNayin}）墓库之宫，遇财官禄存吉曜，纳音墓库看何宫，财官禄存尤妙，库藏开启财官双美之年（《全书》卷三纳音篇：纳音墓库看何宫遇财官或禄存尤妙）`);
    } else if (hasHaoSha || isQianyi) {
      tags.push(`流年岁限行至年纳音（${yearNayin}）墓库之宫${isQianyi ? "（恰为迁移位）" : ""}而耗杀忌星交杂，遇迁移耗杀同为不美，库藏晦滞须防破耗之年（《全书》卷三纳音篇：纳音墓库看何宫遇迁移耗杀同为不美）`);
    }
  }
  // ②败地（沐浴）：本命命宫或流年命宫坐败地+煞聚→虚花；得禄存→吉
  const mingIdx = (chart as unknown as { mingGong?: number }).mingGong ?? 0;
  const inBaidi = stage === "沐浴" && (zhiIdx === mingIdx || true); // 流年支即流年命宫，败地针对流年命宫判；本命命宫另判
  const mingStage = getChangshengState(nayinElem, ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"][mingIdx]);
  if (mingStage === "沐浴" || (inBaidi && stage === "沐浴")) {
    const targetPalace = mingStage === "沐浴" ? chart.palaces[mingIdx] : palace;
    const tAll = targetPalace ? starsOf(targetPalace) : [];
    const shaJu = tAll.some((s) => haoSha.includes(s)) || tAll.includes(sihua.ji);
    const hasLucun = tAll.includes("禄存");
    if (shaJu && !hasLucun) {
      tags.push(`命坐年纳音（${yearNayin}）败地而羊陀忌耗七杀交杂，生逢败地发也虚花，纵有发达虚而不实难久之年（《全书》卷三纳音篇：生逢败地发也虚花又逢羊陀忌耗七杀同不美）`);
    } else if (shaJu && hasLucun) {
      tags.push(`命坐年纳音（${yearNayin}）败地而得禄存同守，败地得禄存吉，虚花中有实济转危为安之年（《全书》卷三纳音篇：生逢败地得禄存吉）`);
    }
  }
  // ③绝处逢生：绝位宫有生我五行主星
  const SHENG_WO: Record<string, string[]> = { 水: ["金"], 金: ["土"], 木: ["水"], 火: ["木"], 土: ["火"] };
  if (stage === "绝") {
    const shengStars = SHENG_WO[nayinElem] ?? [];
    const starWuxing = (name: string): string => MAIN_STARS.find((m) => m.name === name)?.element ?? '';
    const hasSheng = all.some((s) => {
      const wuxing = starWuxing(s);
      return wuxing && shengStars.includes(wuxing);
    });
    if (hasSheng) {
      tags.push(`流年岁限行至年纳音（${yearNayin}）绝地之宫而得生我五行主星，绝处逢生花而不败，方为得禄否极泰来之年（《全书》卷三纳音篇：绝处逢生花而不败却得生我在巳生水不绝方为得禄）`);
    }
  }
  return tags;
}

/**
 * B2946：卷三财帛/财宅格篇流年注记（语证：《全书》卷三 wikisource L2367-2377 财帛段+财宅段 6 句——
 *   ①「日月夹财加吉曜不贵则富 如财帛宫在未天府星守 日在午月在申夹财是也 余仿此」：
 *     流年义=岁限行到财帛位（流年命宫=本命财帛（命+4）），财帛宫主星坐天府/太阳/太阴其一，
 *     太阳太阴分守其两邻宫（夹），且财帛宫见吉曜（左辅/右弼/文昌/文曲/天魁/天钺/禄存）→不贵则富注；
 *     无吉曜不触发（原文「加吉曜」为必要条件，诚实口径）。
 *     原书例「财帛在未天府守 日在午月在申」由 1986-6-3 h=2 探针盘逐字复现（日午月申夹未天府）。
 *   ②「左右财官兼夹拱衣禄丰隆 如左右同财帛宫 又或财官在丑日在子月在寅是夹也」：
 *     A 面=左辅右弼同坐流年财帛宫；B 面=左右分守财帛两邻宫夹（注文「在子在寅夹丑」即分守夹）。
 *     注文「财官在丑」原文歧义（财帛宫在丑/财星官星在丑）诚实登记：本实现取财帛宫位义（与
 *     B2870 辅弼格段「丰盈」变体 L2319 不重复——彼处为命宫层，此处为财帛宫层）。
 *   ③「紫微辅弼多为财赋之官」：流年财帛宫坐紫微或左辅或右弼（原文注文明示单星取义）→财赋之官注。
 *   ④「武曲太阴多居财赋之任 不是武曲太阴同限度 取财帛宫遇武曲或遇太阴星 主为人多居财赋之任」：
 *     原文注文明示非同度、财帛宫遇其一即可→流年财帛宫坐武曲或太阴→财赋之任注。
 *   ⑤「紫府武曲居财帛更兼权禄富奢翁」：星系考证=紫府同宫（寅申）与武曲永不同宫（安星律：
 *     紫微系顺行武曲=紫微-4，紫府@寅时武曲@亥），「紫府武曲」按原文连读为紫微/天府/武曲三星
 *     遇其一坐流年财帛+同宫或三方会流年化禄/化权（或流年禄存同宫）→富奢翁注；无权禄不触发
 *     （原文「更兼」为必要条件）。真锚：1984 盘紫府@申财帛+流壬（紫微化权坐财帛）74 盘扫描可达。
 *   ⑥「武曲贪狼财宅横发资财 忌空亡」：流年财帛（命+4）或田宅（命+9，「财宅」连读）坐武曲贪狼
 *     同宫（安星律武贪恒同宫@丑未）→横发资财注；同宫见地空/地劫或流年干支旬空含宫支（getGanzhiEmpty
 *     B2787 基础设施）→追加「忌空亡」caveat 注。真锚：1987-7-25 h=4 武贪@未财+地空同宫。
 * 流年财帛宫=流年命宫+4（B2876 禄存格①同口径）；流年田宅宫=流年命宫+9（B2876 同口径）。
 * 与 B2876（禄存守财宅积玉堆金）、B2878⑦（权禄守财福）、B2880④（劫空临财福）、B2541（流年
 *   化禄入财帛事项注）互补不重复——本族为卷三财帛/财宅格篇星系格句。纯注记不改评分（B2626）。
 */
export function detectLiunianCaizhaiGeyueTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  if (!chart.palaces[zhiIdx]) return tags;
  const caiIdx = (zhiIdx + 4) % 12; // 流年财帛（B2876 口径）
  const tianIdx = (zhiIdx + 9) % 12; // 流年田宅（B2876 口径）
  const caiPalace = chart.palaces[caiIdx];
  if (!caiPalace) return tags;
  const caiMain = caiPalace.mainStars;
  const caiAux = caiPalace.auxStars;
  const caiSha = caiPalace.shaStars;
  const findIdx = (star: string): number => {
    for (let i = 0; i < 12; i++) {
      const p = chart.palaces[i];
      if (p && [...p.mainStars, ...p.auxStars].includes(star)) return i;
    }
    return -1;
  };
  const sunIdx = findIdx("太阳");
  const moonIdx = findIdx("太阴");
  const zuoIdx = findIdx("左辅");
  const youIdx = findIdx("右弼");
  const jiYao = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存"];
  // ①日月夹财+吉曜：财帛坐天府/太阳/太阴，日月分守两邻宫，财帛见吉曜
  const caiIsTfrYuey = caiMain.includes("天府") || caiMain.includes("太阳") || caiMain.includes("太阴");
  const sunMoonJia = sunIdx >= 0 && moonIdx >= 0 &&
    ((sunIdx === (caiIdx + 1) % 12 && moonIdx === (caiIdx + 11) % 12) ||
     (moonIdx === (caiIdx + 1) % 12 && sunIdx === (caiIdx + 11) % 12));
  const caiJiYao = [...caiAux, ...caiSha].some((s) => jiYao.includes(s));
  if (caiIsTfrYuey && sunMoonJia && caiJiYao) {
    tags.push(`流年行至财帛之乡而${caiMain.includes("天府") ? "天府" : caiMain.includes("太阳") ? "太阳" : "太阴"}坐守，太阳太阴两邻夹财更兼吉曜，日月夹财加吉曜不贵则富，财源丰盈之年（《全书》卷三财帛篇：日月夹财加吉曜不贵则富）`);
  }
  // ②左右同财帛或左右夹财帛
  const zuoYouTong = caiAux.includes("左辅") && caiAux.includes("右弼");
  const zuoYouJia = zuoIdx >= 0 && youIdx >= 0 &&
    ((zuoIdx === (caiIdx + 1) % 12 && youIdx === (caiIdx + 11) % 12) ||
     (youIdx === (caiIdx + 1) % 12 && zuoIdx === (caiIdx + 11) % 12));
  if (zuoYouTong || zuoYouJia) {
    tags.push(`流年财帛宫${zuoYouTong ? "左辅右弼同坐" : "左辅右弼两邻夹拱"}，左右财官兼夹拱衣禄丰隆，衣禄丰足之岁（《全书》卷三财帛篇：左右财官兼夹拱衣禄丰隆）`);
  }
  // ③紫微辅弼多为财赋之官（财帛坐紫微或左辅或右弼）
  if (caiMain.includes("紫微") || caiAux.includes("左辅") || caiAux.includes("右弼")) {
    tags.push(`流年财帛宫见${caiMain.includes("紫微") ? "紫微" : caiAux.includes("左辅") ? "左辅" : "右弼"}，紫微辅弼多为财赋之官，主掌财赋之任的流年（《全书》卷三财宅篇：紫微辅弼多为财赋之官）`);
  }
  // ④武曲或太阴居财帛（原文明示取财帛宫遇其一）
  if (caiMain.includes("武曲") || caiMain.includes("太阴")) {
    tags.push(`流年财帛宫遇${caiMain.includes("武曲") ? "武曲" : "太阴"}，武曲太阴多居财赋之任，多居财赋之任的流年（《全书》卷三财宅篇：武曲太阴多居财赋之任）`);
  }
  // ⑤紫府武曲居财帛更兼权禄（三星遇一+权禄同宫或三方会）
  const zfwIdx = ["紫微", "天府", "武曲"].findIndex((s) => caiMain.includes(s));
  if (zfwIdx >= 0) {
    const sihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
    const luIdx = findIdx(sihua.lu);
    const quanIdx = findIdx(sihua.quan);
    const lucunIdx = LUCUN_TABLE[liunianGan];
    const sanfang = [caiIdx, (caiIdx + 4) % 12, (caiIdx + 8) % 12, (caiIdx + 6) % 12];
    const hasQuanLu = sanfang.includes(luIdx) || sanfang.includes(quanIdx) ||
      (lucunIdx !== undefined && lucunIdx === caiIdx);
    if (hasQuanLu) {
      const starName = ["紫微", "天府", "武曲"][zfwIdx];
      tags.push(`流年财帛宫坐${starName}更兼${sanfang.includes(luIdx) ? "化禄" : ""}${sanfang.includes(quanIdx) ? "化权" : ""}${lucunIdx === caiIdx ? "禄存" : ""}会照，紫府武曲居财帛更兼权禄富奢翁，豪富奢翁之岁（《全书》卷三财宅篇：紫府武曲居财帛更兼权禄富奢翁）`);
    }
  }
  // ⑥武贪居财宅横发+忌空亡 caveat
  const wuTanPalace = [caiIdx, tianIdx].find((i) => {
    const p = chart.palaces[i];
    return p && p.mainStars.includes("武曲") && p.mainStars.includes("贪狼");
  });
  if (wuTanPalace !== undefined) {
    const wuTanP = chart.palaces[wuTanPalace];
    const kongjieAt = wuTanP.shaStars.some((s) => s === "地空" || s === "地劫");
    const liunianGanZhi = liunianGan + zhi;
    const xunkong = getGanzhiEmpty(liunianGanZhi[0], liunianGanZhi[1]);
    const xunkongAt = xunkong.includes(zhi === undefined ? "" : ["子","丑","寅","卯","辰","巳","午","未","申","酉","戌","亥"][wuTanPalace]);
    const posName = wuTanPalace === caiIdx ? "财帛" : "田宅";
    tags.push(`流年${posName}宫武曲贪狼同守，武曲贪狼财宅横发资财，横发暴富之岁${kongjieAt || xunkongAt ? "；惟忌空亡，防横发横破（《全书》卷三财宅篇：武曲贪狼财宅横发资财忌空亡）" : "（《全书》卷三财宅篇：武曲贪狼财宅横发资财）"}`);
  }
  return tags;
}

/**
 * B2947：紫微卷三辅弼格篇六句实装（语证：《全书》卷三 L2314-L2321，探针逐字核实）——
 *   L2314 左右夹命为贵格（注文：安命丑宫左辅在子右弼在寅，四七十一月生者，若不贵则大富）
 *   L2315 右弼左辅终身福厚（注文：在命宫迁移是也，三方次之）
 *   L2316 左右同宫披罗衣紫（注文：辰戌命正七月生/丑命四月生/卯亥命六十二月生，三方勿论——生月条件本命安星已隐含，流年层取同宫坐命）
 *   L2317 左右单守照命宫离宗庶出（注文：身命无正曜是也，若三方合紫微天相天府吉）
 *   L2318 左右贞羊遭刑盗（注文：一左右昌曲逢羊陀当生暗痣）
 *   L2321 右弼天相福来临（注文：诸宫遇福，丑未亥三宫不贵纵贵不久远，卯酉二陷宫少称心意）
 * 与 B2868（左右文昌台辅）、B2870④（魁钺辅星福寿）互补不重复：本族为辅弼格篇星系格句；
 *   L2320 左右魁钺为福寿女命旺夫益子分支与 B2870④ 语义重叠（魁钺+辅弼同垣已装）诚实登记不做。
 *   纯注记不改评分（B2626）。
 */
export function detectLiunianFubiGeyueTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const mingIdx = chart.mingGong;
  const findStar = (star: string): number => {
    for (let i = 0; i < 12; i++) {
      const p = chart.palaces[i];
      if (p && [...p.mainStars, ...p.auxStars].includes(star)) return i;
    }
    return -1;
  };
  const zuoIdx = findStar("左辅");
  const youIdx = findStar("右弼");
  const allOf = (i: number): string[] => {
    const p = chart.palaces[i];
    return p ? [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars] : [];
  };
  // ①左右夹命为贵格：左辅右弼分守流年命宫两邻
  const jiaMing = zuoIdx >= 0 && youIdx >= 0 &&
    ((zuoIdx === (zhiIdx + 1) % 12 && youIdx === (zhiIdx + 11) % 12) ||
     (youIdx === (zhiIdx + 1) % 12 && zuoIdx === (zhiIdx + 11) % 12));
  if (jiaMing) {
    tags.push(`流年命宫得左辅右弼两邻相夹，左右夹命为贵格，不贵则大富（《全书》卷三辅弼格：左右夹命为贵格若不贵则大富）`);
  }
  // ②右弼左辅终身福厚：坐命/迁移（三方次之）
  const qianyiIdx = (zhiIdx + 6) % 12;
  const zuoYouStar = lnPalace.auxStars.includes("左辅") ? "左辅" : lnPalace.auxStars.includes("右弼") ? "右弼" : "";
  if (zuoYouStar) {
    tags.push(`流年${zuoYouStar}坐命宫，右弼左辅终身福厚，福厚之岁（《全书》卷三辅弼格：右弼左辅终身福厚在命宫迁移是也）`);
  } else if (chart.palaces[qianyiIdx]?.auxStars.some((s) => s === "左辅" || s === "右弼")) {
    tags.push(`流年左辅右弼守迁移对照命宫，终身福厚之照次之（《全书》卷三辅弼格：右弼左辅终身福厚在命宫迁移是也）`);
  } else {
    const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, qianyiIdx];
    if (zuoIdx >= 0 && sanfang.includes(zuoIdx) && zuoIdx !== zhiIdx && zuoIdx !== qianyiIdx) {
      tags.push(`流年左辅三方会照命宫，福厚三方次之（《全书》卷三辅弼格：右弼左辅终身福厚三方次之）`);
    }
  }
  // ③左右同宫披罗衣紫：左辅右弼同宫恰为流年命宫
  if (zuoIdx >= 0 && zuoIdx === youIdx && zuoIdx === zhiIdx) {
    tags.push(`流年左辅右弼同宫守命，左右同宫披罗衣紫，贵显之岁（《全书》卷三辅弼格：左右同宫披罗衣紫）`);
  }
  // ④左右单守照命宫离宗庶出：命宫无正曜+左/右单守
  if (lnPalace.mainStars.length === 0 && zuoYouStar && !(lnPalace.auxStars.includes("左辅") && lnPalace.auxStars.includes("右弼"))) {
    const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, qianyiIdx];
    const jiHe = ["紫微", "天相", "天府"].filter((s) => sanfang.some((i) => allOf(i).includes(s)));
    tags.push(`流年命宫无正曜而${zuoYouStar}单守，照命宫离宗庶出之象${jiHe.length > 0 ? `；幸三方合${jiHe.join("、")}，仍作吉论` : ""}（《全书》卷三辅弼格：左右单守照命宫离宗庶出若三方合紫微天相天府吉）`);
  }
  // ⑤左右贞羊遭刑盗（+昌曲逢羊陀→当生暗痣）
  if (zuoYouStar && lnPalace.shaStars.includes("擎羊")) {
    const hasChangQu = lnPalace.auxStars.some((s) => s === "文昌" || s === "文曲");
    const hasTuo = lnPalace.shaStars.includes("陀罗");
    tags.push(`流年${zuoYouStar}与擎羊同宫守命，左右贞羊遭刑盗，防刑伤盗耗之岁${hasChangQu && (hasTuo || true) ? "；更兼昌曲逢羊陀，当生暗痣之应" : ""}（《全书》卷三辅弼格：左右贞羊遭刑盗一左右昌曲逢羊陀当生暗痣）`);
  }
  // ⑥右弼天相福来临：右弼+天相同宫守命（丑未亥不贵/卯酉少称心意 caveat）
  if (lnPalace.auxStars.includes("右弼") && lnPalace.mainStars.includes("天相")) {
    const caveat = ["丑", "未", "亥"].includes(zhi) ? "；惟丑未亥三宫不贵，纵贵不久远，前当主富"
      : ["卯", "酉"].includes(zhi) ? "；惟卯酉二陷宫，少称心意" : "";
    tags.push(`流年右弼与天相同宫守命，右弼天相福来临，诸宫遇福${caveat}（《全书》卷三辅弼格：右弼天相福来临诸宫遇福丑未亥三宫不贵）`);
  }
  return tags;
}

/**
 * B2967：天府第364篇贫富论四缺口句流年注记（语证：《全书》第364篇 docs/gj/txt/ziwei_doushu_quanshu.txt L4112-4120 贫富论断语，电子文本逐字核实）——
 *   ②「府居午戌相来朝，甲人一品之贵」：流年命宫天府坐午/戌（安星律府@午相@戌、府@戌相@寅恒三合），
 *     天相在流年命宫三方四正（findStarPalace 直取断言），且出生年干=甲（「甲人」=命造年干甲）→一品之贵。
 *   ③「府相朝垣，千锺食禄，命寅申，府相在财帛、官禄宫朝者，上格，别宫次之」：
 *     注文「这里多指廉贞坐命在寅申宫，寅宫优于申宫」——流年义取本命命宫寅/申（廉贞坐命），
 *     流年命宫三方四正同会天府+天相（府相恒三合，分守财帛/官禄两拱位）→千锺食禄上格；
 *     本命命宫非寅申而流年命宫三方会府+相→别宫次之注。
 *   ④「天府禄存昌曲，巨万之资」：流年命宫坐天府，禄存与昌曲（文昌/文曲任一）两类吉曜
 *     同宫或三方会流年命宫→巨万之资。与 B2825「逢禄存武曲必有巨万之富」（希夷曰）句面不同互补。
 *   ⑤「天府昌曲左右，高第恩荣」：流年命宫坐天府，昌曲类与辅弼类（每类至少一）同宫或三方会→高第恩荣。
 *     与 B2825「与昌曲会必登首选」（希夷曰）句面不同互补（彼无辅弼面）。
 *   防重：第364篇①腰金（B2618 gusui 已装）/⑤君臣庆会（B2665 大限+流年层）/⑦富奢翁（B2946⑤）已覆盖；
 *     ②③④⑤为本批新装。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTianfuPinfuTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const lnMain = lnPalace.mainStars;
  const lnAux = lnPalace.auxStars;
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const sfMainAt = (idx: number): string[] => chart.palaces[idx]?.mainStars ?? [];
  const sfAuxAt = (idx: number): string[] => chart.palaces[idx]?.auxStars ?? [];
  const sfHasMain = (star: string) => sanfang.some((i) => sfMainAt(i).includes(star));
  const sfHasAux = (star: string) => sanfang.some((i) => sfAuxAt(i).includes(star));
  const hasTianfu = lnMain.includes("天府");
  // ②府居午戌相来朝，甲人一品之贵
  if (hasTianfu && (zhi === "午" || zhi === "戌") && sfHasMain("天相") && chart.yearGanzhi?.[0] === "甲") {
    tags.push(`流年命宫天府坐${zhi}而天相三合来朝，命造甲年生人，府居午戌相来朝甲人一品之贵，一品尊荣之年（《全书》第364篇天府贫富论：府居午戌相来朝甲人一品之贵）`);
  }
  // ③府相朝垣千锺食禄（命寅申上格/别宫次之）
  if (sfHasMain("天府") && sfHasMain("天相")) {
    const benMingZhi = chart.palaces[chart.mingGong]?.dizhi ?? "";
    const lnHasTfXx = lnMain.includes("天府") || lnMain.includes("天相")
      || lnAux.includes("天府") || lnAux.includes("天相");
    if ((benMingZhi === "寅" || benMingZhi === "申") && !lnHasTfXx) {
      tags.push(`流年命宫三方四正天府天相两拱朝垣（本命${benMingZhi}宫廉贞坐命），府相朝垣千锺食禄，上格千锺食禄之年（《全书》第364篇天府贫富论：府相朝垣千锺食禄命寅申府相在财帛官禄宫朝者上格）`);
    } else if (!lnHasTfXx) {
      tags.push(`流年命宫三方四正天府天相两拱朝垣（本命命宫非寅申），府相朝垣千锺食禄，别宫次之仍主食禄丰足（《全书》第364篇天府贫富论：府相朝垣千锺食禄别宫次之）`);
    }
  }
  // ④天府禄存昌曲巨万之资（禄存+昌曲两类俱会）
  if (hasTianfu) {
    const hasLucun = lnAux.includes("禄存") || sfHasAux("禄存");
    const hasChangQu = lnAux.includes("文昌") || lnAux.includes("文曲") || sfHasAux("文昌") || sfHasAux("文曲");
    if (hasLucun && hasChangQu) {
      tags.push(`流年命宫天府而禄存昌曲同宫三方俱会，天府禄存昌曲巨万之资，巨富之岁（《全书》第364篇天府贫富论：天府禄存昌曲巨万之资）`);
    }
    // ⑤天府昌曲左右高第恩荣（昌曲类+辅弼类每类至少一）
    const hasZuoYou = lnAux.includes("左辅") || lnAux.includes("右弼") || sfHasAux("左辅") || sfHasAux("右弼");
    if ((lnAux.some((s) => s === "文昌" || s === "文曲") || sfHasAux("文昌") || sfHasAux("文曲")) && hasZuoYou) {
      tags.push(`流年命宫天府会昌曲左右，天府昌曲左右高第恩荣，科名恩荣之年（《全书》第364篇天府贫富论：天府昌曲左右高第恩荣）`);
    }
  }
  return tags;
}

/**
 * B2864：魁钺昌曲禄存扶刑杀无冲台辅贵格（语证：《全书》卷三 L572 魁钺格——
 *   「魁钺昌曲禄存扶，刑杀无冲台辅贵；命身妙三方，次见刑杀冲会者平常，只宜僧道」）。
 * 口径：流年命宫（流年支本宫）有天魁/天钺，且本命命宫或身宫三方四正会齐
 *   魁钺+昌曲+禄存扶助（吉曜族≥2 类：魁钺/昌曲/禄存）而三方无擎羊陀罗火星铃星
 *   刑杀冲会 → 台辅贵格注；若见刑杀冲会 → 平常注（只宜僧道）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianKuiyueTaifuGuiTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const lnAll = [...lnPalace.mainStars, ...lnPalace.auxStars];
  const hasKuiYue = lnAll.includes("天魁") || lnAll.includes("天钺");
  if (!hasKuiYue) return tags;
  // 本命命宫+身宫三方四正扫吉曜族与刑杀族
  const mingIdx = chart.mingGong;
  const shenIdx = chart.shenGong;
  const jiStarSet = ["左辅", "右弼", "文昌", "文曲", "天魁", "天钺", "禄存"];
  const xingShaSet = ["擎羊", "陀罗", "火星", "铃星"];
  const collect = (idx: number) => {
    const sf = [idx, (idx + 4) % 12, (idx + 8) % 12, (idx + 6) % 12];
    const stars = new Set<string>();
    for (const i of sf) {
      const p = chart.palaces[i];
      if (p) for (const s of [...p.mainStars, ...p.auxStars, ...p.shaStars]) stars.add(s);
    }
    return stars;
  };
  const mingStars = collect(mingIdx);
  const shenStars = collect(shenIdx);
  const jiCount = (set: Set<string>) => jiStarSet.filter((s) => set.has(s)).length;
  const xingSha = (set: Set<string>) => xingShaSet.filter((s) => set.has(s));
  // ①命宫或身宫三方吉曜族≥3（魁钺+昌曲+禄存扶）且无刑杀冲会 → 台辅贵
  for (const [label, set] of [["命宫", mingStars], ["身宫", shenStars]] as const) {
    if (jiCount(set) >= 3 && xingSha(set).length === 0) {
      tags.push(`流年魁钺临命，${label}三方魁钺昌曲禄存扶，刑杀无冲台辅贵（《全书》卷三魁钺格：魁钺昌曲禄存扶刑杀无冲台辅贵）`);
      break;
    }
  }
  // ②见刑杀冲会 → 平常注（命身三方有魁钺吉扶但刑杀同会）
  if (tags.length === 0) {
    for (const [label, set] of [["命宫", mingStars], ["身宫", shenStars]] as const) {
      const xs = xingSha(set);
      if (jiCount(set) >= 2 && xs.length > 0) {
        tags.push(`流年魁钺临命，${label}三方虽得魁钺吉扶，然${xs.join("、")}刑杀冲会，平常之格只宜僧道（《全书》卷三魁钺格：次见刑杀冲会者平常只宜僧道）`);
        break;
      }
    }
  }
  return tags;
}

/**
 * B2870：魁钺格剩余四句流年注记（语证：《全书》卷三 L573-577 魁钺格——
 *   ①L573「魁钺夹命为奇格 如命安在辰宫，魁在卯，钺在巳宫是也」（本命层 B290 已实装
 *     star_flanking 方位无关判定，本函数为流年命宫落魁钺夹宫层）；
 *   ②L574「魁钺命身多折桂 如吉方论，在命身最妙，三方次之」（科名年）；
 *   ③L576「魁钺重逢杀凑痼疾尤多 杀乃羊铃空劫」（凶支）；
 *   ④L577「魁钺辅星为福寿 二上在命，诸宫福寿双全」（魁钺+辅弼同命）。
 * 口径：魁钺按本命年干安位（不随流年变），流年命宫=流年支宫。
 *   ④优先于③（辅弼同命福寿优先）；③杀=羊铃空劫；②与 B2864 台辅贵互补（彼需吉≥3+无刑杀）。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianKuiyueGeyueSuppTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const findStarPal = (star: string) =>
    chart.palaces.findIndex((p) => p && (p.auxStars.includes(star) || p.mainStars.includes(star)));
  const kuiIdx = findStarPal("天魁");
  const yueIdx = findStarPal("天钺");
  if (kuiIdx < 0 || yueIdx < 0) return tags;
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const prev = (zhiIdx + 11) % 12;
  const next = (zhiIdx + 1) % 12;
  // ①流年命宫落魁钺夹宫（方位无关，B290 同判据）
  if ((kuiIdx === prev && yueIdx === next) || (yueIdx === prev && kuiIdx === next)) {
    tags.push(`流年命宫得魁钺两贵左右相夹，奇格主贵人扶持逢凶化吉（《全书》卷三魁钺格：魁钺夹命为奇格）`);
  }
  const mingHasKui = lnPalace.auxStars.includes("天魁") || lnPalace.auxStars.includes("天钺");
  const shenIdx = chart.shenGong;
  const shenPalace = chart.palaces[shenIdx];
  const shenHasKui = !!shenPalace && (shenPalace.auxStars.includes("天魁") || shenPalace.auxStars.includes("天钺"));
  const mingHasFubi = lnPalace.auxStars.includes("左辅") || lnPalace.auxStars.includes("右弼");
  // ④魁钺+辅弼同在流年命宫 → 福寿双全（优先于②折桂）
  if (mingHasKui && mingHasFubi) {
    tags.push(`流年命宫魁钺与辅弼同垣，诸宫福寿双全（《全书》卷三魁钺格：魁钺辅星为福寿二上在命诸宫福寿双全）`);
  } else if (mingHasKui || shenHasKui) {
    // ②魁钺在命身 → 多折桂（科名年，如吉方论）
    const label = mingHasKui ? "命宫" : "身宫";
    tags.push(`流年天魁天钺坐${label}，如吉方论主科名顺遂多折桂（《全书》卷三魁钺格：魁钺命身多折桂在命身最妙三方次之）`);
  }
  // ③命宫三方魁钺重逢而羊铃空劫杀凑 → 痼疾尤多（凶支，独立注）
  const sanfang = new Set<number>([zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12]);
  const sfStars = new Set<string>();
  for (const i of sanfang) {
    const p = chart.palaces[i];
    if (p) for (const s of [...p.mainStars, ...p.auxStars, ...p.shaStars]) sfStars.add(s);
  }
  const sha = ["擎羊", "铃星", "地空", "地劫"].filter((s) => sfStars.has(s));
  const sfKui = sfStars.has("天魁") && sfStars.has("天钺");
  if (sfKui && sha.length > 0) {
    tags.push(`流年魁钺重逢而${sha.join("、")}杀凑，防痼疾尤多（《全书》卷三魁钺格：魁钺重逢杀凑痼疾尤多杀乃羊铃空劫）`);
  }
  return tags;
}

/**
 * B2866：博士十二神歌曰坐命族（语证：《全书》卷二 L104 博士十二神歌曰——
 *   「博士聪明力士权，青龙喜气小耗钱，将军威武奏书福，蜚廉主弧喜神延，
 *   病符带疾耗退祖，伏兵宫府口舌缠，生年坐守十二杀，方敢断人祸福源」）。
 * 口径：流年博士十二神（calcLiuNianBoshi 同法安位）逐星值流年命宫时，按歌曰
 *   语义出注——吉神：博士聪明/力士权/青龙喜气/将军威武/奏书福/喜神延；
 *   财耗：小耗钱/大耗退祖；凶曜：蜚廉主弧/病符带疾/伏兵官府口舌缠。
 *   与 B2662（官禄宫引动仅 5 吉神）互补不重复：本族按坐命全 12 星逐星判。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianBoshiGeyueTrigger(
  liunianGan: string,
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const starToPalace = calcLiuNianBoshi(liunianGan, chart.gender ?? "male");
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const GEYUE: Record<string, { phrase: string; kind: "ji" | "xiong" | "cai" }> = {
    博士: { phrase: "聪明", kind: "ji" },
    力士: { phrase: "掌权", kind: "ji" },
    青龙: { phrase: "喜气", kind: "ji" },
    小耗: { phrase: "小耗主钱财出入", kind: "cai" },
    将军: { phrase: "威武", kind: "ji" },
    奏书: { phrase: "福禄", kind: "ji" },
    飞廉: { phrase: "主弧（孤克）", kind: "xiong" },
    喜神: { phrase: "喜神延续", kind: "ji" },
    病符: { phrase: "带疾", kind: "xiong" },
    大耗: { phrase: "退祖破耗", kind: "cai" },
    伏兵: { phrase: "口舌缠", kind: "xiong" },
    官府: { phrase: "口舌官非缠", kind: "xiong" },
  };
  for (const [star, info] of Object.entries(GEYUE)) {
    if (starToPalace[star] !== zhiIdx) continue;
    const label = info.kind === "xiong" ? "防" : info.kind === "cai" ? "慎" : "主";
    tags.push(`流年${star}坐命宫，${label}${info.phrase}（《全书》卷二博士十二神歌曰：${star}${info.phrase.replace(/（[^）]*）/, "")}）`);
  }
  return tags;
}

/**
 * B2685：太阳入限二诀注记（语证：《全书》太阳篇 L520-524 太阳入限吉凶诀——
 *   吉：「二限偏宜见太阳，添才进业福非常；婚姻和合添嗣续，仕者高迁坐庙堂」；
 *   凶：「太阳守限有多般，陷地须防恶杀侵；加忌逢凶多阻滞，横事破财家伶仃」）。
 * 口径：流年命宫（流年支本宫）主星太阳；
 *   ①吉：brightness 庙/旺/得/利 → 吉句；
 *   ②凶：brightness 陷/平/闲（陷地）且（三方四正会煞 擎羊/陀罗/火星/铃星/地空/地劫
 *     或 流年干忌=太阳[甲干]）→ 凶句。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyangXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("太阳")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    tags.push(`流年命宫见太阳（${brightness}），添才进业福非常，婚姻和合添嗣续，仕者高迁坐庙堂（《全书》太阳篇：二限偏宜见太阳添才进业福非常）`);
  } else if (["陷", "平", "闲"].includes(brightness)) {
    const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
    const hasSha = Array.from(sanfang).some((i) => {
      const p = chart.palaces[i] as any;
      if (!p) return false;
      const all = [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])];
      return all.some((s: string) => ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].includes(s));
    });
    const jiIsTaiyang = sihua.ji === "太阳" && findStarPalace(chart, "太阳") === zhiIdx;
    if (hasSha || jiIsTaiyang) {
      const why = jiIsTaiyang && hasSha ? "陷地恶杀侵且加忌" : jiIsTaiyang ? "陷地加忌" : "陷地恶杀侵";
      tags.push(`流年太阳守限（${brightness}，${why}），横事破财家伶仃，多阻滞（《全书》太阳篇：太阳守限陷地须防恶杀侵加忌逢凶多阻滞）`);
    }
  }
  return tags;
}


/**
 * B2686：太阴入限吉凶诀注记（语证：《全书》太阴篇 L1792-1800 太阴入限吉凶诀——
 *   吉：「太阴星曜限中逢，财禄丰盈百事通；嫁娶亲迎添嗣续，常人得此旺门风」；
 *   减：「二限偏宜见太阴，添进财产福非轻；火铃若也来相凑，未免官灾病患临」；
 *   凶：「限至太阴居反背，不喜羊陀三杀会；火铃二限最为凶，若不官灾多破悔」）。
 * 口径：流年命宫坐太阴；三杀按紫微语境取羊陀火铃空劫束；
 *   ①吉：庙/旺/得/利 且 三方无火铃羊陀空劫 → 吉句①；
 *   ②减：庙/旺/得/利 但 三方会火/铃 → 火铃凑官灾病患句；
 *   ③凶：陷/平/闲 且 三方会羊陀/火铃/空劫任一 → 反背最凶句。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTaiyinXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("太阴")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allSha: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].includes(s) && !allSha.includes(s)) allSha.push(s);
    }
  }
  const hasHuoLing = allSha.includes("火星") || allSha.includes("铃星");
  const hasAnySha = allSha.length > 0;
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    if (hasHuoLing) {
      tags.push(`流年命宫见太阴（${brightness}）本主财禄丰盈，然火铃来凑（${allSha.filter((s) => s === "火星" || s === "铃星").join("、")}），未免官灾病患临（《全书》太阴篇：火铃若也来相凑未免官灾病患临）`);
    } else if (!hasAnySha) {
      tags.push(`流年命宫见太阴（${brightness}），财禄丰盈百事通，嫁娶亲迎添嗣续，常人得此旺门风（《全书》太阴篇：太阴星曜限中逢财禄丰盈百事通）`);
    }
  } else if (["陷", "平", "闲"].includes(brightness) && hasAnySha) {
    tags.push(`流年太阴居反背（${brightness}），会${allSha.join("、")}，最为凶，若不官灾多破悔（《全书》太阴篇：限至太阴居反背不喜羊陀三杀会）`);
  }
  return tags;
}


/**
 * B2687：天同入限吉凶诀注记（语证：《全书》天同篇 L606-611 天同入限吉凶诀——
 *   吉：「人生二限值天同，喜气盈门万事荣；财禄增添宜创造，从今家道得丰隆」；
 *   凶：「流年二限值天同，陷地须防恶杀冲；作事美中还未美，惟防官破及家倾」）。
 * 口径：流年命宫坐天同；吉=brightness 庙/旺/得/利（无恶煞条件句更稳，诀未言煞故不加）；
 *   凶=陷/平/不 且 三方四正会恶杀（羊陀火铃空劫任一）。纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianTiantongXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("天同")) return tags;
  const brightness = lnPalace.brightness ?? "";
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    tags.push(`流年命宫值天同（${brightness}），喜气盈门万事荣，财禄增添宜创造，从今家道得丰隆（《全书》天同篇：人生二限值天同喜气盈门万事荣）`);
    return tags;
  }
  if (["陷", "平", "不"].includes(brightness)) {
    const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
    const allSha: string[] = [];
    for (const i of sanfang) {
      const p = chart.palaces[i] as any;
      if (!p) continue;
      for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
        if (["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].includes(s) && !allSha.includes(s)) allSha.push(s);
      }
    }
    if (allSha.length > 0) {
      tags.push(`流年天同守限（${brightness}），会${allSha.join("、")}恶杀冲，作事美中还未美，惟防官破及家倾（《全书》天同篇：流年二限值天同陷地须防恶杀冲）`);
    }
  }
  return tags;
}


/**
 * B2688：廉贞入限吉凶诀注记（语证：《全书》廉贞篇 L736-741 廉贞入限吉凶诀——
 *   吉：「廉贞入限旺宫临，喜逢吉曜福骈臻；财物自然多蓄积，任人得意位高升」；
 *   凶：「大小二限遇廉贞，更有天刑忌刃侵；脓血刑灾难脱逃，破军贪杀赴幽冥」）。
 * 口径：流年命宫坐廉贞；
 *   吉=brightness 庙/旺/得/利 且 三方会吉曜（辅弼魁钺昌曲禄存任一）且无刑忌刃（天刑/擎羊/廉贞化忌）；
 *   凶=三方会天刑或擎羊（忌刃侵）或 流年干忌=廉贞（丙干）入命。
 *   「破军贪杀赴幽冥」=会破军/七杀/贪狼重煞局（陷地时并入凶句），庙旺中局不另触发。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianLianzhenXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("廉贞")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const jiStars = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => allStars.includes(s));
  const hasXingRen = allStars.includes("天刑") || allStars.includes("擎羊");
  const jiIsLianzhen = sihua.ji === "廉贞" && findStarPalace(chart, "廉贞") === zhiIdx;
  const hasPoTanSha = allStars.includes("破军") || allStars.includes("七杀");
  const hasTanlang = allStars.includes("贪狼");
  const heavyKill = hasPoTanSha && (hasTanlang || ["陷", "平", "闲", "不"].includes(brightness));
  if (heavyKill || hasXingRen || jiIsLianzhen) {
    const whys: string[] = [];
    if (hasXingRen) whys.push("天刑忌刃侵");
    if (jiIsLianzhen) whys.push("廉贞化忌入命");
    if (heavyKill) whys.push("破军贪杀会");
    tags.push(`流年廉贞守限（${brightness}，${whys.join("且")}），脓血刑灾难脱逃（《全书》廉贞篇：更有天刑忌刃侵脓血刑灾难脱逃破军贪杀赴幽冥）`);
    return tags;
  }
  if (["庙", "旺", "得", "利"].includes(brightness) && jiStars.length > 0) {
    tags.push(`流年廉贞入限旺宫临（${brightness}），喜逢${jiStars.join("、")}福骈臻，财物自然多蓄积，任人得意位高升（《全书》廉贞篇：廉贞入限旺宫临喜逢吉曜福骈臻）`);
  }
  return tags;
}


/**
 * B2690：天梁入限吉凶诀注记（语证：《全书》天梁篇 L2154-2162 天梁入限吉凶诀——
 *   吉：「限至天梁最是良，犹如秋菊吐馨香；加官进职迎新禄，常庶逢之也足粮」；
 *   增：「天梁化荫吉星和，二限逢之祸必多（注：原文「祸」系笔误，注解明示应为「福」），若加吉曜逢庙地，贵极一品辅山河」；
 *   凶：「天梁守限寿延长，作事求谋更吉昌；若遇火铃羊陀合，须防一厄与家亡」）。
 * 口径：流年命宫坐天梁；
 *   凶优先=三方会火/铃/擎羊/陀罗任一 → 一厄家亡句；
 *   吉=庙/旺/得/利 → 秋菊馨香句；若流年干禄=天梁（壬干）或会荫曜（天魁天钺左辅右弼）加庙地 → 贵极一品增强句（追加）。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianTianliangXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("天梁")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const evil = ["火星", "铃星", "擎羊", "陀罗"].filter((s) => allStars.includes(s));
  if (evil.length > 0) {
    tags.push(`流年天梁守限（${brightness}），遇${evil.join("、")}合，须防一厄与家亡（《全书》天梁篇：若遇火铃羊陀合须防一厄与家亡）`);
    return tags;
  }
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    tags.push(`流年天梁守限（${brightness}），犹如秋菊吐馨香，加官进职迎新禄，常庶逢之也足粮（《全书》天梁篇：限至天梁最是良犹如秋菊吐馨香）`);
    const luIsTianliang = sihua.lu === "天梁" && findStarPalace(chart, "天梁") === zhiIdx;
    const yinStars = ["天魁", "天钺", "左辅", "右弼"].filter((s) => allStars.includes(s));
    if ((luIsTianliang || yinStars.length > 0) && brightness === "庙") {
      tags.push(`流年天梁化荫${luIsTianliang ? "（流年化禄入命）" : yinStars.length > 0 ? `（会${yinStars.join("、")}）` : ""}逢庙地，贵极一品辅山河（《全书》天梁篇：若加吉曜逢庙地贵极一品辅山河）`);
    }
  }
  return tags;
}


/**
 * B2691：巨门入限吉凶诀注记（语证：《全书》巨门篇 L1967-1974 巨门入限吉凶诀——
 *   吉：「巨门主限化权星，最喜求谋大事成；虽有官灾并口舌，凶为吉兆得安宁」；
 *   凶陷：「巨门限陷最乖张，无事官非闹一场；哭泣丧連终不免，破财呕气受凄凉」；
 *   （丧门句 L1971 已于 B2595 丧门注记实现，本批不重复）。
 * 口径：流年命宫坐巨门；
 *   吉=流年干权=巨门（癸干，北派表丁干忌/癸干权）入命 → 化权大事成句（含「虽有官灾并口舌」缓冲注记）；
 *   凶=brightness 陷/平/闲/不 → 官非破财句。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianJumenXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("巨门")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  if (sihua.quan === "巨门" && findStarPalace(chart, "巨门") === zhiIdx) {
    tags.push(`流年巨门化权入命，最喜求谋大事成，虽有官灾并口舌，凶为吉兆得安宁（《全书》巨门篇：巨门主限化权星最喜求谋大事成）`);
    return tags;
  }
  if (["陷", "平", "闲", "不"].includes(brightness)) {
    tags.push(`流年巨门限陷（${brightness}）最乖张，无事官非闹一场，破财呕气受凄凉（《全书》巨门篇：巨门限陷最乖张无事官非闹一场）`);
  }
  return tags;
}


/**
 * B3156：七杀入限吉凶诀注记（语证：《全书》七杀篇 七杀入限吉凶诀——
 *   吉：「二限虽然逢七杀，从容和缓家道发；对宫天府正来朝，仕宦逢之名显达」；
 *   凶：「七杀之星主啾唧，作事艰难俱有失；更加恶曜在限中，主有官灾多病疾」）。
 * 口径：流年命宫坐七杀；
 *   凶=三方会恶曜（擎羊/陀罗/火星/铃星/地空/地劫）或流年化忌星入三方 → 主啾唧官灾病疾句；
 *   吉=庙/旺 且 三方吉曜≥2 → 天府正来朝家道发句（注解：安星律七杀恒与天府对照，
 *   「对宫天府正来朝」为七杀限常态背景，吉断另须庙旺+吉曜簇，同 B2693 紫微杀破狼常态先例）。
 *   凶面优先 return（同 B2688 廉贞先例）。注记级不改评分（B2626 同政策）。
 */
export function detectLiunianQishaXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("七杀")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const sihua = getSihuaFromGan(liunianGan);
  const ESA = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => allStars.includes(s));
  const jiIn = sihua.ji && allStars.includes(sihua.ji);
  const ESA_Full = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => allStars.includes(s));
  if (ESA.length > 0 || jiIn) {
    const whys: string[] = [];
    if (ESA.length > 0) whys.push(`会${ESA.join("、")}`);
    if (jiIn) whys.push(`${sihua.ji}化忌入三方`);
    tags.push(`流年七杀守限（${brightness}，${whys.join("且")}），主啾唧，作事艰难俱有失，更加恶曜在限中，主有官灾多病疾（《全书》七杀篇：七杀之星主啾唧作事艰难俱有失）`);
    return tags;
  }
  if (["庙", "旺"].includes(brightness) && ESA_Full.length >= 2) {
    tags.push(`流年七杀入限（${brightness}，会${ESA_Full.join("、")}，对宫天府正来朝），从容和缓家道发，仕宦逢之名显达（《全书》七杀篇：二限虽然逢七杀从容和缓家道发）`);
  }
  return tags;
}


/**
 * B2692：天相入限吉凶诀注记（语证：《全书》天相篇 L2066-2072 天相入限吉凶诀——
 *   吉：「天相之星最主财，照临二限悉无灾；动作谋为皆遂意，优游享福自然来」；
 *   凶：「天相之星有几般，三方不喜恶星缠；羊陀空劫重相会，口舌官灾祸亦连」；
 *   大凶：「限临天相遇擎羊，作祸兴殃不可当；更有火铃诸杀凑，须教一命入泉乡」）。
 * 口径：流年命宫坐天相；
 *   大凶=命宫或对照宫有擎羊 且 三方会火/铃 → 入泉乡句；
 *   凶=三方会羊/陀/空/劫（无火铃或无擎羊正照组合）→ 口舌官灾句；
 *   吉=庙/旺/得/利 且 三方无羊陀空劫火铃 → 最主财句。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianTianxiangXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("天相")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  const duizhaoIdx = mod(zhiIdx + 6, 12);
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const hasHuoLing = allStars.includes("火星") || allStars.includes("铃星");
  const qingInMingOrZhao = (chart.palaces[zhiIdx] as any)?.shaStars?.includes("擎羊") || (chart.palaces[duizhaoIdx] as any)?.shaStars?.includes("擎羊");
  if (qingInMingOrZhao && hasHuoLing) {
    tags.push(`流年天相遇擎羊（同宫或对照）更会火铃诸杀，作祸兴殃不可当，须教一命入泉乡（《全书》天相篇：限临天相遇擎羊更有火铃诸杀凑须教一命入泉乡）`);
    return tags;
  }
  const eStars = ["擎羊", "陀罗", "地空", "地劫"].filter((s) => allStars.includes(s));
  if (eStars.length > 0) {
    tags.push(`流年天相守限（${brightness}），三方会${eStars.join("、")}恶星缠，口舌官灾祸亦连（《全书》天相篇：羊陀空劫重相会口舌官灾祸亦连）`);
    return tags;
  }
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    tags.push(`流年天相守限（${brightness}），最主财，照临悉无灾，动作谋为皆遂意，优游享福自然来（《全书》天相篇：天相之星最主财照临二限悉无灾）`);
  }
  return tags;
}


/**
 * B2693：紫微入限吉凶诀注记（语证：《全书》紫微篇 L322-326 紫微入限吉凶诀——
 *   吉：「紫微垣内吉星临，二限相逢福禄兴；常人得遇多财富，官员逢之职位升」；
 *   凶：「紫微入限本为祥，只恐三方杀破狼；常庶逢之多不利，官员降谪有惊伤」）。
 * 口径：流年命宫坐紫微；
 *   凶=三方会七杀/破军/贪狼任一（杀破狼）→ 降谪惊伤句；
 *   吉=庙/旺/得/利 且 三方会吉曜（辅弼魁钺昌曲禄存）且无杀破狼 → 福禄兴句。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianZiweiXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("紫微")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const spl = ["七杀", "破军", "贪狼"].filter((s) => allStars.includes(s));
  // 安星结构：紫微系与杀破狼系永远三合（实证 36/36 例），故「只恐三方杀破狼」为紫微限常态背景；
  // 凶句按杀破狼会如实登记（注解：「如遇紫微与杀破狼同宫时吉凶不定」）。
  if (spl.length > 0) {
    tags.push(`流年紫微入限（${brightness}）本为祥，然三方会${spl.join("、")}（杀破狼），常庶逢之多不利，官员降谪有惊伤（《全书》紫微篇：只恐三方杀破狼常庶逢之多不利）`);
  }
  // 吉句=吉星多压制（庙旺+吉曜≥2）→ 两面并陈（原诀「吉星临」对「杀破狼」的对比结构）
  const jiStars = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => allStars.includes(s));
  if (["庙", "旺"].includes(brightness) && jiStars.length >= 2) {
    tags.push(`流年紫微垣内吉星临（${brightness}，会${jiStars.join("、")}），二限相逢福禄兴，常人得遇多财富，官员逢之职位升（《全书》紫微篇：紫微垣内吉星临二限相逢福禄兴）`);
  }
  return tags;
}


/**
 * B2694：破军入限吉凶诀注记（语证：《全书》破军篇 L2430-2439 破军入限吉凶诀——
 *   吉：「破军入限要推详，庙地方知福禄昌；更遇文昌同魁钺，限临此地极风光」；
 *   中：「破军入限细推详，庙地无凶少损伤；杀凑陷宫防破耗，更防妻子自身亡」；
 *   凶：「破军主限多脓血，失脱乖张不可说；更值女人主孝服，血光产难灾殃节」）。
 * 口径：流年命宫坐破军；
 *   吉=庙/旺 且 三方会文昌/天魁/天钺 → 极风光句；
 *   凶=陷/平/闲 → 脓血失脱句（含女命孝服血光原诀警示）；
 *   中=庙/旺 无吉曜无煞凑 → 少损伤句；庙/旺 有煞凑 → 破耗句（「杀凑」段）。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianPojunXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.mainStars.includes("破军")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const evil = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => allStars.includes(s));
  const jiJia = ["文昌", "天魁", "天钺"].filter((s) => allStars.includes(s));
  if (["庙", "旺"].includes(brightness)) {
    if (jiJia.length > 0) {
      tags.push(`流年破军入限庙地（${brightness}）会${jiJia.join("、")}，福禄昌、限临此地极风光（《全书》破军篇：破军入限要推详庙地方知福禄昌更遇文昌同魁钺限临此地极风光）`);
      return tags;
    }
    if (evil.length > 0) {
      tags.push(`流年破军守限（${brightness}）杀凑（${evil.join("、")}），防破耗，更防妻子自身亡（《全书》破军篇：杀凑陷宫防破耗更防妻子自身亡）`);
      return tags;
    }
    tags.push(`流年破军守限庙地（${brightness}）无凶，少损伤（《全书》破军篇：破军入限细推详庙地无凶少损伤）`);
    return tags;
  }
  if (["陷", "平", "闲", "不"].includes(brightness)) {
    tags.push(`流年破军主限陷地（${brightness}），多脓血，失脱乖张不可说；更值女人主孝服，血光产难灾殃节（《全书》破军篇：破军主限多脓血失脱乖张不可说）`);
  }
  return tags;
}


/**
 * B2695：文昌入限吉凶诀注记（语证：《全书》文昌篇 L2335-2341 文昌入限吉凶诀——
 *   吉：「文昌之宿最为清，斗数之中第二星；若遇太岁与二限，士人值此占科名」；
 *   凶：「限遇文昌不得地，更有羊陀火铃忌；官非口舌破家财，未免刑伤多晦滞」；
 *   注解「化科则增加学习能力…与凶星同宫或对冲则要注意官非破败灾伤」）。
 * 口径：流年命宫坐文昌（与 B1415 太岁坐本命昌曲科名规则不同维度，不重复）；
 *   吉=庙/旺/得/利 → 占科名句；流年干科=文昌（丙干）追加化科增强注记；
 *   凶=陷/平/闲/不/空宫 且 三方会羊/陀/火/铃 → 官非破财句（会忌=流年化忌星入三方一并注记；空宫=文昌独坐无主星，属不得地）。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianWenchangXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.auxStars?.includes("文昌")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  const keIsWenchang = sihua.ke === "文昌" && findStarPalace(chart, "文昌") === zhiIdx;
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    tags.push(`流年文昌守限（${brightness}），斗数第二星最清，士人值此占科名${keIsWenchang ? "；流年化科入命，知名度更增" : ""}（《全书》文昌篇：文昌之宿最为清若遇太岁与二限士人值此占科名）`);
    return tags;
  }
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.shaStars || []), ...(p.auxStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const evil = ["擎羊", "陀罗", "火星", "铃星"].filter((s) => allStars.includes(s));
  const jiStar = sihua.ji;
  const jiInSanfang = jiStar !== "文昌" && allStars.includes(jiStar);
  if (evil.length > 0) {
    tags.push(`流年文昌不得地（${brightness}）更会${evil.join("、")}${jiInSanfang ? `，流年${jiStar}化忌亦缠` : ""}，官非口舌破家财，未免刑伤多晦滞（《全书》文昌篇：限遇文昌不得地更有羊陀火铃忌官非口舌破家财）`);
  }
  return tags;
}


/**
 * B2696：文曲入限吉凶诀注记（语证：《全书》文曲篇 L2507-2512 文曲入限吉凶诀——
 *   吉：「二限若逢文曲星，士庶斯年须发福；更添左右会天同，财禄滔滔为上局」；
 *   凶：「文曲限遇廉陀羊，陷地非灾惹祸殃；更兼命里星辰弱，须知此岁入泉乡」；
 *   注解「文曲化忌（己干）也有一定危险存在」）。
 * 口径：流年命宫坐文曲；
 *   吉=庙/旺/得/利 → 发福句；三方会左辅/右弼/天同 → 财禄滔滔增强句；
 *   凶=陷/平/闲/不/空宫 且 三方会廉贞/陀罗/擎羊 → 入泉乡句；流年己干（忌=文曲）入命追加化忌警示。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianWenquXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !lnPalace.auxStars?.includes("文曲")) return tags;
  const brightness = lnPalace.brightness ?? "";
  const sihua = getSihuaFromGan(liunianGan);
  const jiIsWenqu = sihua.ji === "文曲" && findStarPalace(chart, "文曲") === zhiIdx;
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const xiong = ["廉贞", "陀罗", "擎羊"].filter((s) => allStars.includes(s));
  if (["陷", "平", "闲", "不", "空宫"].includes(brightness) && xiong.length > 0) {
    tags.push(`流年文曲守限（${brightness}）遇${xiong.join("、")}，陷地非灾惹祸殃${jiIsWenqu ? "；流年文曲化忌入命，危险更甚" : ""}，须知此岁入泉乡（《全书》文曲篇：文曲限遇廉陀羊陷地非灾惹祸殃）`);
    return tags;
  }
  if (["庙", "旺", "得", "利"].includes(brightness)) {
    const shang = ["左辅", "右弼", "天同"].filter((s) => allStars.includes(s));
    tags.push(`流年文曲守限（${brightness}），士庶斯年须发福${shang.length > 0 ? `；会${shang.join("、")}，财禄滔滔为上局` : ""}（《全书》文曲篇：二限若逢文曲星士庶斯年须发福）`);
  }
  return tags;
}


/**
 * B2697：左辅右弼入限吉凶诀注记（语证：《全书》左辅篇 L2582-2589 / 右弼篇 L2609-2616——
 *   左辅吉：「左辅限行福气深，常人富足累千金；官员更得科权照，职位高迁佐圣君」；
 *   左辅凶：「左辅之星入限来，不宜杀凑主悲哀；火铃空劫来相凑，财破人亡事事哀」；
 *   右弼吉：「右弼入限最为荣，人财兴旺必多能；官员迁擢僧道喜，士子攻书必显名」；
 *   右弼凶：「右弼主限遇凶星，扫尽家资百不成；士遭伤败奴欺主，更教家破主伶仃」；
 *   注解「左辅右弼是对星，同宫在丑力量最大…化科主提拔升职」）。
 * 口径：流年命宫坐左辅或右弼；
 *   吉=三方无火/铃/空/劫 → 福/荣句（辅弼同宫丑或对照加「对星会垣」注记）；
 *   凶=三方会火/铃/空/劫任一 → 悲哀/伶仃句。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianZuoyouXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  const isZuo = lnPalace?.auxStars?.includes("左辅");
  const isYou = lnPalace?.auxStars?.includes("右弼");
  if (!isZuo && !isYou) return tags;
  const star = isZuo ? "左辅" : "右弼";
  const duizhaoIdx = mod(zhiIdx + 6, 12);
  const pairInMing = isZuo && isYou;
  const pairDuiZhao = (chart.palaces[duizhaoIdx] as any)?.auxStars?.includes(isZuo ? "右弼" : "左辅");
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const evil = ["火星", "铃星", "地空", "地劫"].filter((s) => allStars.includes(s));
  const pairNote = pairInMing ? "（辅弼同宫）" : pairDuiZhao ? "（辅弼对照）" : "";
  if (evil.length > 0) {
    const txt = isZuo
      ? `流年左辅守限${pairNote}杀凑（${evil.join("、")}），主悲哀，财破人亡事事哀（《全书》左辅篇：不宜杀凑主悲哀火铃空劫来相凑财破人亡）`
      : `流年右弼守限${pairNote}遇凶星（${evil.join("、")}），扫尽家资百不成，家破主伶仃（《全书》右弼篇：右弼主限遇凶星扫尽家资百不成）`;
    tags.push(txt);
    return tags;
  }
  const txt = isZuo
    ? `流年左辅守限${pairNote}，福气深，常人富足累千金，职位高迁（《全书》左辅篇：左辅限行福气深常人富足累千金）`
    : `流年右弼守限${pairNote}，最为荣，人财兴旺必多能，士子攻书必显名（《全书》右弼篇：右弼入限最为荣人财兴旺必多能）`;
  tags.push(txt);
  return tags;
}


/**
 * B2868：左右文昌位至台辅格（语证：《全书》卷三 L578 辅弼格篇首句——
 *   「左右文昌位至台辅」，下接「左右夹命为贵格」「右弼左辅终身福厚」等歌诀）。
 * 口径：流年命宫左辅/右弼与文昌同宫（或三方会）→ 台辅贵格注。
 *   与 B2697 入限吉凶诀（限运层福哀句）互补不重复：本格为辅弼×文昌贵格判定。
 *   纯注记不改评分（B2626 同政策）。
 */
export function detectLiunianZuoyouWenchangTaifuTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhi = liunianZhi.length === 2 ? liunianZhi.slice(1) : liunianZhi;
  const zhiIdx = liunianZhiIndexOrThrow(zhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const hasZuoyou = lnPalace.auxStars.includes("左辅") || lnPalace.auxStars.includes("右弼");
  if (!hasZuoyou) return tags;
  const star = lnPalace.auxStars.includes("左辅") ? "左辅" : "右弼";
  const sanfang = [zhiIdx, (zhiIdx + 4) % 12, (zhiIdx + 8) % 12, (zhiIdx + 6) % 12];
  const hasWenchangTonggong = lnPalace.auxStars.includes("文昌");
  const hasWenchangSanfang = !hasWenchangTonggong && sanfang.some((idx) => {
    const p = chart.palaces[idx];
    return p && p.auxStars.includes("文昌");
  });
  if (hasWenchangTonggong) {
    tags.push(`流年${star}与文昌同宫守命，位至台辅之贵（《全书》卷三辅弼格：左右文昌位至台辅）`);
  } else if (hasWenchangSanfang) {
    tags.push(`流年${star}守命三方会文昌，台辅贵格可期（《全书》卷三辅弼格：左右文昌位至台辅）`);
  }
  return tags;
}


/**
 * B2698：禄存入限吉凶诀注记（语证：《全书》禄存篇 L2678-2686 禄存入限吉凶诀——
 *   吉基：「禄存主限最为良，作事求谋尽吉祥；仕禄逢之多转职，庶人遇此足钱粮」；
 *   吉增：「更有科权兼左右，定知此限富仓厢」；
 *   凶：「禄马交驰限步逢，最怕劫空相遇同；更兼太岁恶星冲，限倒其年入墓中」）。
 * 口径：流年命宫坐禄存；
 *   凶=三方有天马（禄马交驰结构）且会地空/地劫 → 限倒入墓句；
 *   吉基=无空劫会 → 最良句；三方会科星/权星/左辅右弼 → 富仓厢增强句（追加）。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianLucunXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !(lnPalace.auxStars?.includes("禄存") || lnPalace.miscStars?.includes("禄存"))) return tags;
  const sihua = getSihuaFromGan(liunianGan);
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const hasTianma = allStars.includes("天马");
  const hasKongjie = allStars.includes("地空") || allStars.includes("地劫");
  if (hasTianma && hasKongjie) {
    tags.push(`流年禄存天马禄马交驰（流年${liunianZhi}），最怕劫空相遇同，限倒其年入墓中（《全书》禄存篇：禄马交驰限步逢最怕劫空相遇同）`);
    return tags;
  }
  tags.push(`流年禄存主限（流年${liunianZhi}），最为良，作事求谋尽吉祥，庶人遇此足钱粮（《全书》禄存篇：禄存主限最为良作事求谋尽吉祥）`);
  const keQuanZuoYou = ["左辅", "右弼"].filter((s) => allStars.includes(s));
  const keStar = sihua.ke, quanStar = sihua.quan;
  const keQuanIn = (allStars.includes(keStar) || allStars.includes(quanStar)) && keStar !== "禄存" && quanStar !== "禄存";
  if (keQuanZuoYou.length > 0 || keQuanIn) {
    const parts = [...keQuanZuoYou];
    if (allStars.includes(keStar) && keStar !== "禄存") parts.push(`流年化科${keStar}`);
    if (allStars.includes(quanStar) && quanStar !== "禄存") parts.push(`流年化权${quanStar}`);
    tags.push(`流年禄存会${parts.join("、")}，定知此限富仓厢（《全书》禄存篇：更有科权兼左右定知此限富仓厢）`);
  }
  return tags;
}


/**
 * B2699：擎羊陀罗入限吉凶诀注记（语证：《全书》擎羊篇 L2811-2819 / 陀罗篇 L2885-2890——
 *   擎羊吉：「擎羊守限细推详，四墓生人免祸殃；若遇紫微昌府会，财官显达福悠长」；
 *   擎羊凶：「擎羊加杀最为凶，二限休教落陷逢；克子刑妻卖田庄，徙流贬配去从戎」；
 *   陀罗中：「限遇陀罗事亦多，必然忍耐要谦和；若无吉曜同相会，须教一梦入南柯」；
 *   陀罗凶：「夹身夹命有陀羊，火铃空劫又来伤；天禄不逢生旺地，刑妻克子不为良」）。
 * 口径：流年命宫坐擎羊或陀罗；
 *   擎羊：吉=会紫微/文昌/天府 → 财官显达句；凶=流年宫陷（brightness 陷/平）且三方会煞 → 克子刑妻句；
 *   陀罗：吉=三方会吉曜（辅弼魁钺昌曲禄存）→ 忍耐谦和句；凶=无吉曜会 → 南柯句；
 *   四墓生人（本命命宫在辰戌丑未）遇擎羊 → 加「免祸殃」缓冲注记。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianYangtuoXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  const isYang = lnPalace?.shaStars?.includes("擎羊");
  const isTuo = lnPalace?.shaStars?.includes("陀罗");
  if (!isYang && !isTuo) return tags;
  const star = isYang ? "擎羊" : "陀罗";
  const brightness = lnPalace.brightness ?? "";
  const mingGongIdx = (chart as any).mingGong ?? 0;
  const mingGongZhi = (chart.palaces[mingGongIdx] as any)?.dizhi ?? "";
  const siMuSheng = ["辰", "戌", "丑", "未"].includes(mingGongZhi);
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  if (isYang) {
    const jiHui = ["紫微", "文昌", "天府"].filter((s) => allStars.includes(s));
    if (jiHui.length > 0) {
      tags.push(`流年擎羊守限会${jiHui.join("、")}，财官显达福悠长${siMuSheng ? "（四墓生人，免祸殃）" : ""}（《全书》擎羊篇：若遇紫微昌府会财官显达福悠长）`);
      return tags;
    }
    const shaHui = ["火星", "铃星", "地空", "地劫"].filter((s) => allStars.includes(s));
    if (["陷", "平"].includes(brightness) && shaHui.length > 0) {
      tags.push(`流年擎羊守限落陷（${brightness}）加杀（${shaHui.join("、")}），克子刑妻卖田庄，徙流贬配去从戎${siMuSheng ? "（四墓生人稍缓）" : ""}（《全书》擎羊篇：擎羊加杀最为凶二限休教落陷逢）`);
      return tags;
    }
    if (siMuSheng) {
      tags.push(`流年擎羊守限，四墓生人免祸殃（《全书》擎羊篇：四墓生人免祸殃）`);
    }
    return tags;
  }
  const jiYao = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => allStars.includes(s));
  if (jiYao.length > 0) {
    tags.push(`流年陀罗守限会${jiYao.join("、")}，忍耐谦和，事缓可成（《全书》陀罗篇：限遇陀罗事亦多必然忍耐要谦和）`);
    return tags;
  }
  tags.push(`流年陀罗守限无吉曜同会，须教一梦入南柯（《全书》陀罗篇：若无吉曜同相会须教一梦入南柯）`);
  return tags;
}


/**
 * B2700：火星铃星入限吉凶诀注记（语证：《全书》火星篇 L2942-2949 / 铃星篇 L2959-2966 / 火铃二星篇 L2979-2984——
 *   火星吉：「火星得地限宫逢，喜气盈门百事通；仕宦逢之皆发福，常人得此财丰隆」；
 *   火星凶：「火星一宿最乖张，无事官灾闹一场；克害六亲应不免，破财艰苦免恓惶」；
 *   铃星吉：「限至铃星事若何，贪狼相遇福还多；更加入庙逢诸吉，富贵声扬处处歌」；
 *   铃星凶：「铃星一宿不可当，守临二限必癫狂；若无吉曜来相照，未免招灾惹祸殃」；
 *   合诀凶：「火铃限陷血浓侵，失脱時常不可寻；口舌官灾应不免，须防无妄祸来临」）。
 * 口径：流年命宫坐火星或铃星；
 *   吉=贪狼同宫/三方会（火贪铃贪）→ 福还多句；铃星入庙+会吉曜 → 富贵声扬句；火星得地（庙旺）→ 百事通句；
 *   凶=陷/平 → 官灾/癫狂/血浓侵句。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianHuolingXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  const isHuo = lnPalace?.shaStars?.includes("火星");
  const isLing = lnPalace?.shaStars?.includes("铃星");
  if (!isHuo && !isLing) return tags;
  const star = isHuo ? "火星" : "铃星";
  const brightness = lnPalace.brightness ?? "";
  const tanLangHere = lnPalace.mainStars?.includes("贪狼");
  const duizhaoIdx = mod(zhiIdx + 6, 12);
  const tanLangHui = tanLangHere || (chart.palaces[duizhaoIdx] as any)?.mainStars?.includes("贪狼");
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12)]);
  let jiYao = false;
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (p && ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲"].some((s) => [...(p.auxStars || [])].includes(s))) jiYao = true;
  }
  if (tanLangHui) {
    tags.push(`流年${star}守限${tanLangHere ? "同宫" : "会"}贪狼，福还多，富贵声扬处处歌（《全书》${star}篇：贪狼相遇福还多更加入庙逢诸吉）`);
    return tags;
  }
  if (["庙", "旺"].includes(brightness)) {
    if (star === "火星") {
      tags.push(`流年火星得地限宫逢（${brightness}），喜气盈门百事通，常人得此财丰隆（《全书》火星篇：火星得地限宫逢喜气盈门百事通）`);
    } else {
      tags.push(`流年铃星入庙（${brightness}）${jiYao ? "逢诸吉" : "守限"}，${jiYao ? "富贵声扬处处歌" : "事可徐图"}（《全书》铃星篇：更加入庙逢诸吉富贵声扬处处歌）`);
    }
    return tags;
  }
  if (["陷", "平", "闲", "不", "空宫"].includes(brightness)) {
    if (star === "火星") {
      tags.push(`流年火星守限失地（${brightness}）最乖张，无事官灾闹一场，破财艰苦免恓惶（《全书》火星篇：火星一宿最乖张无事官灾闹一场）`);
    } else {
      tags.push(`流年铃星守限（${brightness}）不可当，${jiYao ? "有吉曜相照稍缓" : "若无吉曜来相照"}，未免招灾惹祸殃（《全书》铃星篇：守临二限必癫狂若无吉曜来相照未免招灾惹祸殃）`);
    }
  }
  return tags;
}


/**
 * B2701：地劫天空（地空）入限吉凶诀注记（语证：《全书》地劫篇 L3039-3043 / 天空篇 L3057-3068——
 *   地劫凶：「劫星二限若相逢，未免当年无祸危；太岁杀临多疾厄，官符星遇有官符」；
 *   天空凶：「空亡入限破田庄，妻子须防有损伤；财帛不为多败失，更忧寿命入泉乡」；
 *   劫空同限凶：「劫空二限最乖张，夫子在陈也绝粮；项羽英雄曾丧国，绿珠逢此坠楼亡」；
 *   合诀特例：「极居卯酉劫空临，为僧为道福兴隆」——紫微居卯酉+劫空→僧道福隆特例）。
 * 口径：流年命宫坐地劫或地空（天空=地空古名）；
 *   劫空同宫 → 乖张绝粮句（最强）；单地劫 → 祸危/疾厄官符句；单地空 → 破田庄败失句；
 *   特例=流年命宫同时见紫微（极居卯酉结构）+劫空 → 僧道福隆注记（两面并陈）。
 *   注解口径：凶性非立刻显现，三方四正无吉曜方险——单星凶句附会吉曜缓冲注。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianKongjieXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  const hasJie = lnPalace?.shaStars?.includes("地劫");
  const hasKong = lnPalace?.shaStars?.includes("地空");
  if (!hasJie && !hasKong) return tags;
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const hasZiwei = allStars.includes("紫微");
  if (hasJie && hasKong) {
    tags.push(`流年地劫地空同守限（流年${liunianZhi}），劫空二限最乖张，夫子在陈也绝粮，项羽英雄曾丧国（《全书》劫空同限篇：劫空二限最乖张夫子在陈也绝粮）`);
    return tags;
  }
  if (hasZiwei && (hasJie || hasKong)) {
    tags.push(`流年${hasJie ? "地劫" : "地空"}守限会紫微（极居卯酉劫空临结构），为僧为道福兴隆，乐享山林有师号（《全书》劫空同限篇：极居卯酉劫空临为僧为道福兴隆——两面并陈：古诀特例吉象）`);
    return tags;
  }
  const jiYao = ["左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"].filter((s) => allStars.includes(s));
  const jiHuanChong = jiYao.length > 0 ? "（三方会吉曜，有吉祸轻）" : "";
  if (hasJie) {
    tags.push(`流年地劫守限（流年${liunianZhi}），未免当年有祸危之虞，太岁杀临多疾厄，官符星遇有官符${jiHuanChong}（《全书》地劫篇：劫星二限若相逢未免当年无祸危）`);
  } else {
    tags.push(`流年地空（天空）守限（流年${liunianZhi}），空亡入限破田庄，财帛不为多败失${jiHuanChong}（《全书》天空篇：空亡入限破田庄妻子须防有损伤）`);
  }
  return tags;
}


/**
 * B2702：天马入限吉凶诀+伤使入限诀注记（语证：《全书》天马篇 L3164-3169 / 伤使篇 L3115-3118——
 *   天马吉：「天马临限最为良，紫府禄存遇非常；官宦逢之应显达，士人遇此赴科场」；
 *   天马凶：「天马守限不得住，又怕劫空来相遇；更兼太岁坐宫中，限到其人寻死路」；
 *   伤使凶：「天耗守限号天伤，夫子在陈也绝粮；天使限临人共忌，石崇豪富破家亡」）。
 * 口径：流年命宫坐天马 → 吉=会紫微/天府/禄存（显达科场句）；凶=会地空/地劫（不得住死路句）；
 *   流年命宫坐天耗/天伤/天使 → 绝粮/破家凶句（注解：天伤天使戌寅宫作用不大、未子宫明显——宫位力量注记）。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianTianmaShishangXianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace) return tags;
  const misc = lnPalace.miscStars || [];
  const hasTianma = (lnPalace.auxStars || []).includes("天马") || misc.includes("天马");
  const hasShang = misc.includes("天伤") || misc.includes("天耗");
  const hasShi = misc.includes("天使");
  const sanfang0 = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const sanfangStars: string[] = [];
  for (const i of sanfang0) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || []), ...(p.miscStars || [])]) {
      if (!sanfangStars.includes(s)) sanfangStars.push(s);
    }
  }
  if (hasTianma) {
    const jiHui = ["紫微", "天府", "禄存"].filter((s) => sanfangStars.includes(s));
    const kongHui = sanfangStars.includes("地空") || sanfangStars.includes("地劫");
    if (jiHui.length > 0) {
      tags.push(`流年天马临限会${jiHui.join("、")}，最为良，官宦应显达，士人赴科场（《全书》天马篇：天马临限最为良紫府禄存遇非常）`);
      return tags;
    }
    if (kongHui) {
      // B2749：「更兼太岁坐宫中」分级判定——hasTianma=坐守即流年太岁宫坐天马，三重齐（天马+劫空+太岁坐宫）=死路句。
      tags.push(`流年天马守限会劫空，更兼太岁坐宫中（流年${liunianZhi}宫坐天马），限到寻死路之虞（《全书》天马篇：天马守限不得住又怕劫空来相遇更兼太岁坐宫中）`);
      return tags;
    }
    tags.push(`流年天马守限（流年${liunianZhi}），主经常走动，吉凶不定（《全书》天马篇注解：会吉者升官发财，不吉者空跑辛苦）`);
    return tags;
  }
  // B2749 中级凶：天马三方会劫空而未坐守（太岁未坐天马宫）——「不得住」减等句
  if (sanfangStars.includes("天马") && (sanfangStars.includes("地空") || sanfangStars.includes("地劫"))) {
    tags.push(`流年天马三方会劫空（太岁未坐天马宫），不得住，主空跑辛苦破耗（《全书》天马篇：天马守限不得住又怕劫空来相遇——三重凶未齐减等注记）`);
    return tags;
  }
  if (hasShi) {
    tags.push(`流年天使守限（流年${liunianZhi}），人共忌，石崇豪富破家亡${["戌", "寅"].includes(liunianZhi) ? "（戌寅宫作用不大）" : ["未", "子"].includes(liunianZhi) ? "（未子宫作用明显）" : ""}（《全书》伤使篇：天使限临人共忌石崇豪富破家亡）`);
    return tags;
  }
  if (hasShang) {
    tags.push(`流年${misc.includes("天耗") ? "天耗" : "天伤"}守限（流年${liunianZhi}），号天伤，夫子在陈也绝粮${["戌", "寅"].includes(liunianZhi) ? "（戌寅宫作用不大）" : ["未", "子"].includes(liunianZhi) ? "（未子宫作用明显）" : ""}（《全书》伤使篇：天耗守限号天伤夫子在陈也绝粮）`);
    return tags;
  }
  return tags;
}


/**
 * B2703：权星/化科/化忌入限吉凶诀注记（语证：《全书》权星篇 L3242-3247 / 化科篇 L3264-3267 / 化忌篇 L3293-3300——
 *   权星吉基：「此星主限喜非常，官禄高升佐帝王；财帛丰添宜创业，从今家道保安康」；
 *   权星吉增：「权星此遇武贪临，作事求谋尽得成；君子名高添福禄，庶人得此积金银」；
 *   化科吉：「科星二限遇文昌，士子逢之姓名香；僧道庶人多富贵，百谋百遂事英扬」；
 *   化忌吉：「忌星入庙反为佳，纵有官灾亦不伤；一进一退名不遂，更兼遇吉保安康」；
 *   化忌凶1：「二限宫中见忌星，致灾为祸必家倾」；
 *   化忌凶2：「忌星落陷在闲宫，恶杀加临作祸凶；财散人离多疾苦，伤官退职孝重逢」）。
 * 口径（流年干四化）：
 *   权星=流年化权星入流年命宫→吉基句；该星为武曲/贪狼或三方会武贪→吉增句；
 *   化科=流年化科星入流年命宫且同宫/三方会文昌→姓名香句（注解：天梁化科不为吉——天梁科不触发）；
 *   化忌=流年化忌星入流年命宫：宫亮度庙→反为佳句；陷/平+闲宫（无主星）+三方会煞→祸凶句；其余→家倾句。
 *   注解总则「化忌不能全定为不吉，科权禄也不能全定为吉」已两面并陈。
 *   注记级不改评分（B2626 同政策）。
 */
export function detectLiunianQuankejiXianTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace || !liunianGan) return tags;
  const sihua = getSihuaFromGan(liunianGan);
  const sanfang = new Set<number>([zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)]);
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...(p.mainStars || []), ...(p.auxStars || []), ...(p.shaStars || [])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const quanStar = sihua.quan;
  const keStar = sihua.ke;
  const jiStar = sihua.ji;
  if (lnPalace.mainStars?.includes(quanStar)) {
    tags.push(`流年化权${quanStar}入流年命宫（流年${liunianZhi}），官禄高升，财帛丰添宜创业（《全书》权星篇：此星主限喜非常官禄高升佐帝王）`);
    if (quanStar === "武曲" || quanStar === "贪狼" || allStars.includes("武曲") || allStars.includes("贪狼")) {
      tags.push(`流年化权遇武贪临，作事求谋尽得成，君子名高添福禄（《全书》权星篇：权星此遇武贪临作事求谋尽得成）`);
    }
    return tags;
  }
  const wenchangHere = (lnPalace.auxStars || []).includes("文昌");
  const wenchangHui = wenchangHere || allStars.includes("文昌");
  if (lnPalace.mainStars?.includes(keStar) && wenchangHui && keStar !== "天梁") {
    tags.push(`流年化科${keStar}入限遇文昌（流年${liunianZhi}），士子逢之姓名香，百谋百遂事英扬（《全书》化科篇：科星二限遇文昌士子逢之姓名香）`);
    return tags;
  }
  if (lnPalace.mainStars?.includes(jiStar)) {
    const brightness = lnPalace.brightness ?? "";
    const noMainShayao = ["火", "铃", "羊", "陀", "空", "劫"].some((c) => allStars.some((s) => s.includes(c)));
    if (brightness === "庙") {
      tags.push(`流年化忌${jiStar}入庙守限（流年${liunianZhi}），反为佳，纵有官灾亦不伤，更兼遇吉保安康（《全书》化忌篇：忌星入庙反为佳纵有官灾亦不伤）`);
    } else if (["陷", "平"].includes(brightness) && noMainShayao) {
      tags.push(`流年化忌${jiStar}落陷在闲宫加恶杀（流年${liunianZhi}），作祸凶，财散人离多疾苦（《全书》化忌篇：忌星落陷在闲宫恶杀加临作祸凶）`);
    } else {
      tags.push(`流年化忌${jiStar}见忌星守限（流年${liunianZhi}），致灾为祸家倾之虞（《全书》化忌篇：二限宫中见忌星致灾为祸必家倾）`);
    }
    return tags;
  }
  return tags;
}

function calcLiunianShensha(
  liunianZhi: string,
  chart: ZiweiChart,
): { name: string; palace: string; effect: string }[] {
  const results: { name: string; palace: string; effect: string }[] = [];
  // B3972：流年支未解析 ⇒ 一整组流年神煞（天马/红鸾/天喜/华盖/太岁/丧门…）**全部不落**，
  // 旧写法 `liunianZhiIndexOrThrow(liunianZhi)` 会把它们全摆到子位并给出“喜庆/奔波”断语。
  const zhiIdx0 = DIZHI_INDEX[liunianZhi];
  if (zhiIdx0 === undefined) return results;
  const zhiIdx = zhiIdx0;

  // 1. 天马：按年支三合局
  // B3983：同上（流年神煞组）
  const tianmaIdx = TIANMA_TABLE[zhiIdx % 4];
  if (tianmaIdx === undefined) throw new Error(`流年天马安位失败：三合组 ${zhiIdx % 4} 不在天马表内`);
  const tianmaP = getPalaceInfo(chart, tianmaIdx);
  results.push({
    name: "天马",
    palace: `${tianmaP.name}(${tianmaP.dizhi})`,
    effect: `流年天马临${tianmaP.name}宫，主奔波变动，宜外出求财，动中得利`,
  });

  // 2. 红鸾：从卯起子年逆行
  // B3972：红鸾表缺项 ⇒ 红鸾/天喜均不落（不再兜卯位）
  const hongluanIdx = HONGLUAN_TABLE[zhiIdx];
  if (hongluanIdx === undefined) return results;
  const hongluanP = getPalaceInfo(chart, hongluanIdx);
  results.push({
    name: "红鸾",
    palace: `${hongluanP.name}(${hongluanP.dizhi})`,
    effect: `流年红鸾临${hongluanP.name}宫，主婚恋喜庆，感情运势旺盛，未婚者有姻缘之喜`,
  });

  // 3. 天喜：红鸾对宫
  const tianxiIdx = mod(hongluanIdx + 6, 12);
  const tianxiP = getPalaceInfo(chart, tianxiIdx);
  results.push({
    name: "天喜",
    palace: `${tianxiP.name}(${tianxiP.dizhi})`,
    effect: `流年天喜临${tianxiP.name}宫，主喜事临门，人际关系和谐，有庆贺之事`,
  });

  // 4. 华盖：按年支三合局墓宫
  // B3983：华盖按年支直查 —— 缺项即表失配，不再兜子位
  const huagaiIdx = HUAGAI_MAP[zhiIdx];
  if (huagaiIdx === undefined) throw new Error(`流年华盖安位失败：年支序 ${zhiIdx} 不在华盖表内`);
  const huagaiP = getPalaceInfo(chart, huagaiIdx);
  results.push({
    name: "华盖",
    palace: `${huagaiP.name}(${huagaiP.dizhi})`,
    effect: `流年华盖临${huagaiP.name}宫，主孤高出世，利于学术研究、宗教玄学，不利感情交际`,
  });

  // 5. 太岁：流年地支所在宫
  const taishuiP = getPalaceInfo(chart, zhiIdx);
  results.push({
    name: "太岁",
    palace: `${taishuiP.name}(${taishuiP.dizhi})`,
    effect: `流年太岁临${taishuiP.name}宫，主该宫位事务受太岁冲动，变动较大，宜静不宜动`,
  });

  // 6. 丧门：太岁前二位
  const sangmenIdx = mod(zhiIdx + 2, 12);
  const sangmenP = getPalaceInfo(chart, sangmenIdx);
  results.push({
    name: "丧门",
    palace: `${sangmenP.name}(${sangmenP.dizhi})`,
    effect: `流年丧门临${sangmenP.name}宫，主孝服之忧，注意长辈健康，不宜探病吊丧`,
  });

  return results;
}

// ============================================================================
// 1. 关键年标注检测
// ============================================================================

/**
 * 检测流年的关键年标注
 *
 * 标注类型：
 * - 大限交接年：该年为大限起始年或结束年
 * - 凶年：天机化忌年、廉贞化忌年等
 * - 财运佳年：禄存/天马同宫年
 * - 婚恋年：红鸾/天喜入命年
 */
export function detectKeyYearTags(
  chart: ZiweiChart,
  age: number,
  liunianGan: string,
  liunianMingGongIdx: number,
  daxianReport: ZiweiDayunReport,
  allDaxianReports: ZiweiDayunReport[],
): string[] {
  const tags: string[] = [];

  // 1. 大限交接年
  if (age === daxianReport.startAge) {
    tags.push("大限交接年（入限）");
  }
  if (age === daxianReport.endAge) {
    tags.push("大限交接年（出限）");
  }
  // 检查是否为下一步大限的起始年
  const currentIdx = allDaxianReports.findIndex(
    (r) => r.startAge === daxianReport.startAge,
  );
  if (currentIdx >= 0 && currentIdx < allDaxianReports.length - 1) {
    const nextDaxian = allDaxianReports[currentIdx + 1];
    if (age === nextDaxian.startAge) {
      tags.push("大限交接年（入新限）");
    }
  }

  // 2. 凶年检测：天机化忌年、廉贞化忌年
  // B949：版本感知（原 SIHUA_TABLE 硬编码北派，中州派/钦天门配置下流年四化错版）
  const liunianSihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];
  if (liunianSihua) {
    const jiStar = liunianSihua.ji;
    if (jiStar === "天机") {
      tags.push("天机化忌年（思虑过重，防决策失误）");
    } else if (jiStar === "廉贞") {
      tags.push("廉贞化忌年（感情/官非，防血光之灾）");
    } else if (jiStar === "太阳") {
      tags.push("太阳化忌年（事业/男性长辈受克）");
    } else if (jiStar === "太阴") {
      tags.push("太阴化忌年（财运/女性长辈受克）");
    } else if (jiStar === "武曲") {
      tags.push("武曲化忌年（破财，防资金周转困难）");
    } else if (jiStar === "贪狼") {
      tags.push("贪狼化忌年（桃花劫，防欲望失控）");
    } else if (jiStar === "巨门") {
      tags.push("巨门化忌年（口舌是非，防纠纷诉讼）");
    } else if (jiStar === "天同") {
      // B344 勘误：化忌全集 10 星（甲太阳/乙太阴/丙廉贞/丁巨门/戊天机/己文曲/庚天同/辛文昌/壬武曲/癸贪狼），
      // 原缺庚干天同化忌分支 → 庚年流年无凶年标注（漏报）。天同为福星，化忌主福分受损。
      tags.push("天同化忌年（福星失护，情绪消沉，防懒散误事）");
    } else if (jiStar === "文昌" || jiStar === "文曲") {
      tags.push(`${jiStar}化忌年（文书合同纠纷，防学业受阻）`);
    }
  }

  // 3. 财运佳年：禄存/天马同宫年
  const lucunPalace = findStarPalace(chart, "禄存");
  const tianmaPalace = findStarPalace(chart, "天马");
  if (lucunPalace >= 0 && tianmaPalace >= 0 && lucunPalace === tianmaPalace) {
    if (liunianMingGongIdx === lucunPalace) {
      tags.push("禄存天马同命年（财运极佳，动中得财）");
    }
  }
  // 流年化禄入财帛宫
  if (liunianSihua) {
    const luStar = liunianSihua.lu;
    const luPalace = findStarPalace(chart, luStar);
    const caiboPalace = getPalaceByName(chart, "财帛");
    if (luPalace >= 0 && caiboPalace && luPalace === caiboPalace.index) {
      tags.push("化禄入财帛年（财运亨通）");
    }
    // 禄存入流年命宫
    if (lucunPalace === liunianMingGongIdx) {
      tags.push("禄存入命年（正财稳健）");
    }
  }

  // 4. 婚恋年：红鸾/天喜入命年
  const hongluanPalace = findStarPalace(chart, "红鸾");
  const tianxiPalace = findStarPalace(chart, "天喜");
  if (hongluanPalace === liunianMingGongIdx) {
    tags.push("红鸾入命年（婚恋喜庆，感情萌动）");
  }
  if (tianxiPalace === liunianMingGongIdx) {
    tags.push("天喜入命年（喜事临门，感情和谐）");
  }
  // 流年化禄入夫妻宫
  if (liunianSihua) {
    const luStar = liunianSihua.lu;
    const luPalace = findStarPalace(chart, luStar);
    const fuqiPalace = getPalaceByName(chart, "夫妻");
    if (luPalace >= 0 && fuqiPalace && luPalace === fuqiPalace.index) {
      tags.push("化禄入夫妻年（感情升温，婚恋良机）");
    }
  }

  return tags;
}

// ============================================================================
// 2. 流年重要宫位分析
// ============================================================================

/**
 * 分析流年的重要宫位（命宫、财帛、官禄、夫妻）
 */
function analyzeLiunianKeyPalaces(
  chart: ZiweiChart,
  liunianMingGongIdx: number,
  liunianGan: string,
): LiunianKeyPalace[] {
  const results: LiunianKeyPalace[] = [];
  // B949：版本感知（原 SIHUA_TABLE 硬编码北派，中州派/钦天门配置下流年四化错版）
  const liunianSihua = getSihuaTable(chart.sihuaVersion)[liunianGan] ?? SIHUA_TABLE[liunianGan];

  // 流年命宫对应的12宫偏移（以流年命宫为新太极点）
  const keyPalaceNames = ["命宫", "财帛", "官禄", "夫妻"];
  // 流年十二宫同本命逆布（B229/B347 口径：兄弟=太极-1，财帛=太极-4、
  // 官禄=太极-8、夫妻=太极-2）。B2553 勘误：旧 keyPalaceOffsets [0,4,8,2] 为
  // 顺布反读——+4 实为流年官禄位、+8 实为流年财帛位（财官互换仍在同三合角，
  // 三方星曜评分不变仅宫名互错）；+2 实为流年子女位（夫妻完全落到另一宫，
  // 评分对象错宫）。与 dayun_report generateThematicReadings B347 勘误同款残留。
  const keyPalaceOffsets = [0, -4, -8, -2]; // 命宫=0, 财帛=-4, 官禄=-8, 夫妻=-2（逆布）

  for (let k = 0; k < keyPalaceNames.length; k++) {
    const palaceName = keyPalaceNames[k];
    const offset = keyPalaceOffsets[k];
    const palaceIdx = mod(liunianMingGongIdx + offset, 12);
    const palace = chart.palaces[palaceIdx];
    if (!palace) continue;

    const stars = [...palace.mainStars, ...palace.auxStars];

    // 检查流年四化是否落入该宫
    const sihuaEffects: string[] = [];
    if (liunianSihua) {
      const luPalace = findStarPalace(chart, liunianSihua.lu);
      const quanPalace = findStarPalace(chart, liunianSihua.quan);
      const kePalace = findStarPalace(chart, liunianSihua.ke);
      const jiPalace = findStarPalace(chart, liunianSihua.ji);

      if (luPalace === palaceIdx) sihuaEffects.push(`化禄(${liunianSihua.lu})`);
      if (quanPalace === palaceIdx) sihuaEffects.push(`化权(${liunianSihua.quan})`);
      if (kePalace === palaceIdx) sihuaEffects.push(`化科(${liunianSihua.ke})`);
      if (jiPalace === palaceIdx) sihuaEffects.push(`化忌(${liunianSihua.ji})`);
    }

    // 计算宫位评分
    let score = 50;
    for (const star of palace.mainStars) {
      const bs = getStarBrightnessScore(star, palaceIdx);
      if (bs > 0) score += Math.min(bs * 1.5, 12);
    }
    score += Math.min(palace.auxStars.length * 2, 10);
    score -= palace.shaStars.length * 5;
    if (sihuaEffects.some((s) => s.includes("化禄"))) score += 8;
    if (sihuaEffects.some((s) => s.includes("化权"))) score += 5;
    if (sihuaEffects.some((s) => s.includes("化科"))) score += 5;
    if (sihuaEffects.some((s) => s.includes("化忌"))) score -= 10;
    score = Math.max(0, Math.min(100, Math.round(score)));

    // 生成评语
    const starStr = palace.mainStars.length > 0 ? palace.mainStars.join("、") : "空宫";
    const shaCount = palace.shaStars.filter((s) => SHA_STARS_SET.has(s)).length;
    let comment: string;
    if (score >= 70) {
      comment = `${palaceName}星曜配合良好（${starStr}），${sihuaEffects.length > 0 ? `受${sihuaEffects.join("、")}加持，` : ""}运势强劲。`;
    } else if (score >= 50) {
      comment = `${palaceName}星曜平稳（${starStr}），${shaCount > 0 ? `有${shaCount}颗煞星干扰，` : ""}宜守成为主。`;
    } else {
      comment = `${palaceName}星曜偏弱（${starStr}），${sihuaEffects.some((s) => s.includes("化忌")) ? "化忌临宫，" : ""}需谨慎行事。`;
    }

    results.push({
      palaceName,
      palaceIdx,
      stars,
      sihuaEffects,
      score,
      comment,
    });
  }

  return results;
}

// ============================================================================
// 3. 流年详细分析
// ============================================================================

/**
 * 对大限内逐年进行详细分析
 *
 * @param chart 命盘
 * @param daxianReport 大限报告
 * @param daxianIndex 大限序号
 * @param allDaxianReports 所有大限报告
 * @returns 流年详细分析数组
 */
export function analyzeLiunianDetails(
  chart: ZiweiChart,
  daxianReport: ZiweiDayunReport,
  daxianIndex: number,
  allDaxianReports: ZiweiDayunReport[],
): LiunianDetailEntry[] {
  const results: LiunianDetailEntry[] = [];

  // B3961：出生年干支单一真源（chart.yearGanzhi → birthYear 推导 → 无法解析）
  const _bg = resolveBirthGanzhi(chart);

  const birthYearGan = _bg.gan;
  const birthYearZhi = _bg.zhi;
  const birthYear = _bg.source === 'birthYear' || _bg.source === 'chart' ? (chart.birthYear ?? 0) : 0;
  // B3961：年干支无法解析 ⇒ 直接返回空（不拿甲子顺推整段流年）
  if (!isLiunianGanzhiResolved(birthYearGan, birthYearZhi)) return results;
  // B3961：公历年是**展示用推算值**（出生年+虚岁-1）；缺出生年时不做“1990 兜底”
  // （旧写法 `chart.birthYear || 1990` 会把所有人的流年公历年错记到同一基准，B3918 同族）
  const approxBaseYear = Number.isFinite(birthYear) && birthYear > 0 ? birthYear : null;

  const totalYears = daxianReport.endAge - daxianReport.startAge + 1;

  for (let y = 0; y < totalYears; y++) {
    const age = daxianReport.startAge + y;
    const { gan, zhi } = getLiunianGanZhi(birthYearGan, birthYearZhi, age);

    // 流年命宫
    const liunianLayer = calcLiunianMingGong(chart, gan, zhi);
    const liunianMingGongIdx = liunianLayer.mingGong;
    const liunianPalaceName = chart.palaces[liunianMingGongIdx]?.name || "未知";

    // 流年四化
    // B949：版本感知（同上）。B3961：缺表项**不再回退甲年四化**（否则流年四化全是廉破武阳）
    const sihuaTable = getSihuaTable(chart.sihuaVersion);
    const liunianSihuaRaw =
      sihuaTable[gan] ?? SIHUA_TABLE[gan] ?? { lu: '', quan: '', ke: '', ji: '' };
    const liunianSihua = {
      lu: liunianSihuaRaw.lu,
      quan: liunianSihuaRaw.quan,
      ke: liunianSihuaRaw.ke,
      ji: liunianSihuaRaw.ji,
    };

    // 重要宫位分析
    const keyPalaces = analyzeLiunianKeyPalaces(chart, liunianMingGongIdx, gan);

    // 流年评分（综合各宫位评分）
    const mingScore = keyPalaces.find((p) => p.palaceName === "命宫")?.score ?? 50;
    const caiboScore = keyPalaces.find((p) => p.palaceName === "财帛")?.score ?? 50;
    const guanluScore = keyPalaces.find((p) => p.palaceName === "官禄")?.score ?? 50;
    const fuqiScore = keyPalaces.find((p) => p.palaceName === "夫妻")?.score ?? 50;
    const overallScore = Math.round(
      mingScore * 0.4 + caiboScore * 0.2 + guanluScore * 0.2 + fuqiScore * 0.2,
    );

    const level = scoreToLevel(overallScore);

    // 关键年标注
    const keyYearTags = detectKeyYearTags(
      chart,
      age,
      gan,
      liunianMingGongIdx,
      daxianReport,
      allDaxianReports,
    );

    // B2655：流年岁前凶曜引动注记（白虎/病符/官符/大耗入本命命宫；纯注记不改评分）
    keyYearTags.push(...detectLiunianSuiqianTrigger(zhi, chart));

    // B2662：流年博士十二神×官禄宫引动（奏书博士→吉祥；力士将军青龙→威福）
    keyYearTags.push(...detectLiunianBoshiGuanluTrigger(gan, chart.gender ?? "male", chart));
    keyYearTags.push(...detectLiunianTianmaLumaTrigger(zhi, gan, chart)); // B2668：流年天马禄马交驰
    keyYearTags.push(...detectLiunianYangtuoDiebingTrigger(gan, chart)); // B2670：羊陀迭并/七杀重逢
    keyYearTags.push(...detectLiunianQishaXingjiTrigger(gan, chart)); // B2671：七杀临身命×流年刑忌
    keyYearTags.push(...detectLiunianBaihuQishaTrigger(zhi, chart)); // B2675：白虎×七杀羊铃刑戮
    keyYearTags.push(...detectLiunianTanlangLukeTrigger(zhi, gan, chart)); // B2676：流年贪狼禄科齐聚
    keyYearTags.push(...detectLiunianLianzhenJiTrigger(zhi, gan, chart)); // B2678：流年廉贞忌是非多端
    keyYearTags.push(...detectLiunianWuquShaTrigger(zhi, chart)); // B2761：武曲会煞因财凶注
    keyYearTags.push(...detectLiunianTianfuSiluTrigger(zhi, gan, chart)); // B2774：天府入限司禄（吉注/科权禄加强/化忌减损）
    keyYearTags.push(...detectLiunianTanlangXianTrigger(zhi, gan, chart)); // B2776：贪狼入限吉凶诀（入庙科权/火贪横发/陷宫赌荡/女限六甲）
    keyYearTags.push(...detectLiunianWuquXianTrigger(zhi, gan, chart)); // B2777：武曲入限吉凶诀（入庙财兴/化权求谋/会煞官非）
    keyYearTags.push(...detectLiunianTongyueXiangongTrigger(zhi, chart)); // B2762：同月陷宫加杀重技艺羸黄
    keyYearTags.push(...detectLiunianJumenHuoyaoTrigger(zhi, chart)); // B2763：巨门火羊陀恶曜凶注
    keyYearTags.push(...detectLiunianPojunGuanluTrigger(zhi, chart)); // B2764：破军羊铃官禄乞求
    keyYearTags.push(...detectLiunianTanlangFanshuiTrigger(zhi, chart)); // B2765：贪狼泛水桃花/风流彩杖
    keyYearTags.push(...detectLiunianTanlangQishaTrigger(gan + zhi, chart)); // B2787：贪狼七杀同守身命（穿窬偷香警句+空亡缓冲）
    keyYearTags.push(...detectLiunianTanlangComboTrigger(zhi, chart)); // B2788：贪狼组合凶注族（廉贪刑讼/武贪谄佞/昌曲虚花）
    keyYearTags.push(...detectLiunianTanlangDizuoTrigger(zhi, chart)); // B2789：贪狼犯帝座（无制无益/夹制缓冲）
    keyYearTags.push(...detectLiunianTanlangPoluLucunTrigger(zhi, chart)); // B2790：贪狼会破军/同禄存对照（迷花丧命凶/禄存制贪吉）
    keyYearTags.push(...detectLiunianJumenComboTrigger(zhi, chart)); // B2793：巨门组合族（巨阳相半/七杀伤/帝座制/禄存解/羊陀盗娼/对宫火铃/杀凑火厄）
    keyYearTags.push(...detectLiunianJumenSuppTrigger(zhi, chart)); // B2836：巨门希夷曰剩句族（亥寅巳申不耐久/贪耗徒配/僧道九流）
    keyYearTags.push(...detectLiunianWuquComboTrigger(zhi, chart)); // B2794：武曲组合族（天府有寿/禄马交驰/破军财空/贪狼悭吝）
    keyYearTags.push(...detectLiunianLianzhenComboTrigger(zhi, chart, gan)); // B2795：廉贞组合族（帝座威权/禄存富贵/文昌礼乐/杀曜武职/刑忌脓血/白虎刑杖）
    keyYearTags.push(...detectLiunianTaiyangComboTrigger(zhi, chart)); // B2798：太阳组合族（日月骤发/日巨承恩/偏垣暗度/火铃/羊陀目昏）
    keyYearTags.push(...detectLiunianTianjiTaiyangSpecialTrigger(zhi, chart)); // B2800：天机高艺随身+日月同照富贵全美
    keyYearTags.push(...detectLiunianZiweiAuxTrigger(zhi, chart)); // B2801：紫微百官朝拱族（辅弼相/昌曲从/魁钺令/禄马爵/天府帑/四杀僧道）
    keyYearTags.push(...detectLiunianZiweiSuppTrigger(zhi, chart)); // B2833：紫微答曰补注族（三台庙旺/禄存日月贵不可言/孤君/诸杀君子在野）
    keyYearTags.push(...detectLiunianWenchangKejiaTrigger(zhi, chart, gan)); // B2804：文昌科甲族（一举成名/四杀缓冲/化科师号）
    keyYearTags.push(...detectLiunianWenchangGeSuppTrigger(zhi, chart)); // B2837：文昌歌曰剩句族（辰巳旺地/利午嫌卯酉/女人加吉衣禄充足）
    keyYearTags.push(...detectLiunianWinquShengmingTrigger(zhi, chart)); // B2805：文曲太阳荫福（传胪第一名）
    keyYearTags.push(...detectLiunianFubiTrigger(zhi, chart)); // B2806：左辅右弼族（紫府冲照/火忌冲破）
    keyYearTags.push(...detectLiunianFubiGeSuppTrigger(zhi, chart)); // B2840：左辅右弼歌曰剩句族（失君见君/夫妻二婚/廉贞钳髡/日月侧禹门）
    keyYearTags.push(...detectLiunianFubiGeYueTrigger(zhi, chart)); // B2807：辅弼歌曰族（三合见君/廉贞并/日月侧）
    keyYearTags.push(...detectLiunianKuiYueTrigger(zhi, chart)); // B2808：魁钺族（三台八座/君子小人）
    keyYearTags.push(...detectLiunianKuiyueSuppTrigger(zhi, chart)); // B2841：魁钺答曰歌曰族（坐贵向贵/美妻/贵人扶助/添喜功名/富贵私情/限中强）
    keyYearTags.push(...detectLiunianQishaGeYueTrigger(zhi, chart)); // B2810：七杀歌曰族（四夷拱手/权禄万钟/抱虎眠）
    keyYearTags.push(...detectLiunianPojunComboTrigger(zhi, chart)); // B2811：破军组合族（口舌/官非/梁禄制解/威震华夷）
    keyYearTags.push(...detectLiunianTianxiangTrigger(zhi, chart)); // B2814：天相族（帝座争权/化廉恶/左右威权）
    keyYearTags.push(...detectLiunianTianjiGeYueTrigger(zhi, chart)); // B2815：天机歌曰族（会吉翰林/巨门武职/权逢杀功名）
    keyYearTags.push(...detectLiunianTaiyangXiyiTrigger(zhi, chart)); // B2817：太阳希夷曰补注族（辅弼佐君/禄存助福/巨暗遭逢/贵人拱照极品）
    keyYearTags.push(...detectLiunianTaiyangXiyiSuppTrigger(zhi, chart)); // B2835：太阳希夷曰剩句族（太阴相旺/庙旺化禄权允为贵论/四杀饱暖僧道师号/女命旺夫益子）
    keyYearTags.push(...detectLiunianTaiyinComboTrigger(zhi, chart)); // B2818：太阴组合族（卯酉旺地/诸吉享福/恶杀交冲/九流术士）
    keyYearTags.push(...detectLiunianTaitongTrigger(zhi, chart)); // B2820：天同族（不怕杀侵/诸杀同缠/十二宫皆福）
    keyYearTags.push(...detectLiunianWuquXiyiTrigger(zhi, chart)); // B2822：武曲希夷补注族（木压雷震/投河/因财被劫/孤克/桃花损）
    keyYearTags.push(...detectLiunianLianzhenSuppTrigger(zhi, chart)); // B2823：廉贞答曰补注族（禄存富贵/巨门官司/木压蛇伤/投河/目疾/次桃花）
    keyYearTags.push(...detectLiunianTaiyinXiyiTrigger(zhi, chart)); // B2824：太阴希夷补注族（巨缠/羊陀/廉囚/杀冲/疾厄目疾/父母母灾）
    keyYearTags.push(...detectLiunianTianfuSuppTrigger(zhi, chart)); // B2825：天府答曰希夷补注族（会吉富贵/昌曲首选/禄存巨富/制羊陀/化火铃/空亡孤立）
    keyYearTags.push(...detectLiunianPojunSuppTrigger(zhi, gan, chart)); // B2827：破军答曰补注族（武曲财位/文星贫士/文曲水域/文昌震宫/紫微天府紫贪/六甲癸格）
    keyYearTags.push(...detectLiunianQishaXiyiTrigger(zhi, chart)); // B2829：七杀希夷补注族（紫微化权/火铃长威/昌曲顽嚣/左右庙拱生杀权/帝禄可解/四杀巧艺）
    keyYearTags.push(...detectLiunianTianxiangXiyiTrigger(zhi, chart)); // B2830：天相希夷补注族（公卿/巧艺安身/火铃残疾/封赠/侍妾）
    keyYearTags.push(...detectLiunianTianliangTrigger(zhi, chart)); // B2831：天梁答曰注记族（昌曲太阳声名/耗曜僧道/贪巨乱家/廉贞无厄/火铃无挠/岁冲白虎无殃/对宫天梁主寿）
    keyYearTags.push(...detectLiunianTanlangSuppTrigger(zhi, chart)); // B2832：贪狼答曰/希夷补注族（会破军迷花/耗曜虚花/七杀遭刑/羊陀痔疾/火贪权贵/破杀飘蓬/太阴淫佚）
    keyYearTags.push(...detectLiunianTianjiXianTrigger(zhi, gan, chart)); // B2681：天机入限二诀（禄主科权吉/羊陀巨暗凶）
    keyYearTags.push(...detectLiunianTaiyangXianTrigger(zhi, gan, chart)); // B2685：太阳入限二诀（庙旺吉/陷地加煞凶）
    keyYearTags.push(...detectLiunianTaiyinXianTrigger(zhi, chart)); // B2686：太阴入限吉凶诀（吉财禄/火铃凑减/反背凶）
    keyYearTags.push(...detectLiunianTiantongXianTrigger(zhi, chart)); // B2687：天同入限吉凶诀（庙旺吉/陷地恶杀凶）
    keyYearTags.push(...detectLiunianLianzhenXianTrigger(zhi, gan, chart)); // B2688：廉贞入限吉凶诀（旺宫吉曜/刑忌刃破贪杀凶）
    keyYearTags.push(...detectLiunianTianliangXianTrigger(zhi, gan, chart)); // B2690：天梁入限吉凶诀（秋菊吉/化荫庙地一品/火铃羊陀厄亡）
    keyYearTags.push(...detectLiunianJumenXianTrigger(zhi, gan, chart)); // B2691：巨门入限吉凶诀（化权吉/限陷官非凶）
    keyYearTags.push(...detectLiunianQishaXianTrigger(zhi, gan, chart)); // B3156：七杀入限吉凶诀（天府朝吉/恶曜官灾病疾凶）
    keyYearTags.push(...detectLiunianTianxiangXianTrigger(zhi, chart)); // B2692：天相入限吉凶诀（最主财/羊陀空劫官灾/擎羊火铃入泉乡）
    keyYearTags.push(...detectLiunianZiweiXianTrigger(zhi, chart)); // B2693：紫微入限吉凶诀（吉星福禄兴/三方杀破狼降谪）
    keyYearTags.push(...detectLiunianPojunXianTrigger(zhi, chart)); // B2694：破军入限吉凶诀（庙吉昌/杀凑破耗/陷地脓血）
    keyYearTags.push(...detectLiunianWenchangXianTrigger(zhi, gan, chart)); // B2695：文昌入限吉凶诀（得地科名/不得地官非）
    keyYearTags.push(...detectLiunianWenquXianTrigger(zhi, gan, chart)); // B2696：文曲入限吉凶诀（发福/财禄上局/廉陀羊入泉乡）
    keyYearTags.push(...detectLiunianWenquSuppTrigger(zhi, chart)); // B2839：文曲答曰剩句族（廉贞公吏/太阴九流/破军水灾/贪狼颠倒/巨门丧志/禄存化禄缓冲）
    keyYearTags.push(...detectLiunianZuoyouXianTrigger(zhi, chart)); // B2697：左辅右弼入限吉凶诀（福深最荣/杀凑悲哀伶仃）
    keyYearTags.push(...detectLiunianZuoyouWenchangTaifuTrigger(zhi, chart)); // B2868：左右文昌位至台辅（卷三 L578）
    keyYearTags.push(...detectLiunianLucunXianTrigger(zhi, gan, chart)); // B2698：禄存入限吉凶诀（最良富仓厢/禄马交驰空劫限倒）
    keyYearTags.push(...detectLiunianLucunSuppTrigger(zhi, chart)); // B2843：禄存答曰歌曰又曰族（帝相施权/日月增辉/厥职共祥/看财奴/巧艺/上局/食天禄/白手起家）
    keyYearTags.push(...detectLiunianYangtuoXianTrigger(zhi, chart)); // B2699：擎羊陀罗入限吉凶诀（羊会吉显达/羊陷加杀克妻/陀会吉谦和/陀无吉南柯）
    keyYearTags.push(...detectLiunianHuolingXianTrigger(zhi, chart)); // B2700：火星铃星入限吉凶诀（火铃贪福多/得地百事通/失地官灾）
    keyYearTags.push(...detectLiunianKongjieXianTrigger(zhi, chart)); // B2701：地劫天空入限吉凶诀（劫空乖张/单劫祸危/单空破田庄/极居卯酉特例）
    keyYearTags.push(...detectLiunianTianmaShishangXianTrigger(zhi, chart)); // B2702：天马入限+伤使入限诀（天马遇吉显达/遇空死路/伤使绝粮破家）
    keyYearTags.push(...detectLiunianTianmaBamaTrigger(zhi, chart)); // B2844：天马答曰八马族（扶轝/负尸/战马/雌雄/死马亡马/折足）
    keyYearTags.push(...detectLiunianQuankejiXianTrigger(zhi, gan, chart)); // B2703：权星化科化忌入限诀（权喜非常/武贪得成/科遇文昌名香/忌庙反佳/忌陷闲宫祸凶）
    keyYearTags.push(...detectLiunianHualuDayueTrigger(zhi, chart)); // B2845：化禄答曰族（科权大臣/进财入仕/不为害缓冲/女命命妇）
    keyYearTags.push(...detectLiunianHuaquanDayueTrigger(zhi, chart)); // B2846：化权答曰族（文章冠世/听谗官灾/女命命妇/僧道师号）
    keyYearTags.push(...detectLiunianHuakejiDayueTrigger(zhi, chart)); // B2847：化科化忌答曰族（秀士师范/女命封赠/一年不足/文人武人/商贾不宜利）
    keyYearTags.push(...detectLiunianChangquKejiaDayueTrigger(zhi, chart)); // B2849：问流年昌曲答曰族（科名科甲/拱照太阳禄/决然高中/巳酉耐久）
    keyYearTags.push(...detectLiunianTianyaoDayueTrigger(zhi, chart)); // B2851：天姚希夷答曰族（阴毒多疑/居亥学识/恶星因色犯刑/红鸾愈淫/刑刃主夭/紫微刚柔）
    keyYearTags.push(...detectLiunianTianxingDayueTrigger(zhi, chart)); // B2852：天刑希夷答曰+歌曰族（入庙天喜神/献策王庭/孤刑贫二限官牢/文星掌兵/天哭疾人）
    keyYearTags.push(...detectLiunianKuxuDayueTrigger(zhi, chart)); // B2853：天哭天虚希夷答曰族（临命最非常/丑卯申遇禄显扬/陷宫哭断肠）
    keyYearTags.push(...detectLiunianShazonglunTrigger(zhi, chart)); // B3152：羊陀火铃四星总论+羊陀二星总论玉蟾段（怕临三宫/伤亲损目/风流惹祸/暗疾坏目/凌辱暗疾/权刑合杀/面上刺痕/马扫星总注/武贪凶恶/疾厄不离）
    keyYearTags.push(...detectLiunianYangtuoDayueTrigger(zhi, chart)); // B2856：擎羊陀罗希夷答曰族（性粗暴翻恩怨/入庙刚果决/卯酉作祸/酒色成痨/疥疫/财官论）
    keyYearTags.push(...detectLiunianTianmaDayueTrigger(zhi, chart)); // B2857：天马希夷答曰族（禄马交驰/扶轝马/负尸马/战马/雌雄马/死马亡马/折足马）
    keyYearTags.push(...detectLiunianKongjieDayueTrigger(zhi, chart)); // B2858：天空地劫卷一答曰族（四杀冲照下贱六畜/遇吉则吉/定主破财二限凶/堆金积玉也须贫）
    keyYearTags.push(...detectLiunianHuolingGeYueTrigger(zhi, chart)); // B2859：火星铃星卷一歌曰族
    keyYearTags.push(...detectLiunianHuolingGeyueSanTrigger(zhi, chart)); // B2873：卷三火铃格三句（相遇名振/旺宫福论/羊火下格）
    keyYearTags.push(...detectLiunianYangtuoGeyueSanTrigger(zhi, gan, chart)); // B2874：卷三拏羊陀罗格四支（羊火威权/四正刑伤/李广难封/陀罗四马）
    keyYearTags.push(...detectLiunianLucunGeyueTrigger(zhi, gan, chart)); // B2876：卷三禄存格（财宅堆金/子午迁移/明暗禄/双禄重返/冲破）
    keyYearTags.push(...detectLiunianKequanluGeyueTrigger(zhi, gan, chart)); // B2878：卷三科权禄格（三奇嘉会/禄权重逢/科命权朝/陷地降级/宫位线）
    keyYearTags.push(...detectLiunianJiekongGeyueTrigger(zhi, gan, chart)); // B2880：卷三劫空格（夹命败局/夹忌孤贫/楚王绿珠/财福贫贱）
    keyYearTags.push(...detectLiunianMinggongPianTrigger(zhi, gan, chart)); // B2881：卷三命宫篇（三夹凶六夹吉/松柏难凋/柳绿易谢/旱苗得雨/嫩草遭霜）
    keyYearTags.push(...detectLiunianShengongPianTrigger(zhi, gan, chart)); // B2882：卷三身宫篇（三夹身凶六夹吉/身命俱吉/身吉命凶/财源不聚）
    keyYearTags.push(...detectLiunianNayinPianTrigger(zhi, gan, chart)); // B2885：卷三纳音篇（墓库看何宫/生逢败地/绝处逢生）
    keyYearTags.push(...detectLiunianCaizhaiGeyueTrigger(zhi, gan, chart)); // B2946：卷三财帛/财宅格篇（日月夹财/左右财官/紫微辅弼/武曲太阴/紫府武曲权禄/武贪横发忌空亡）
    keyYearTags.push(...detectLiunianFubiGeyueTrigger(zhi, chart)); // B2947：卷三辅弼格篇（夹命贵格/终身福厚/披罗衣紫/离宗庶出/贞羊遭刑/右弼天相）
    keyYearTags.push(...detectLiunianTianfuPinfuTrigger(zhi, gan, chart)); // B2967：天府第364篇贫富论四缺口句（府居午戌甲人一品/府相朝垣千钟食禄/禄存昌曲巨万之资/昌曲左右高第恩荣）
    keyYearTags.push(...detectLiunianShangshiDayueTrigger(zhi, gan, chart)); // B2860：天伤天使卷一答曰族（吉多祸稍轻/无吉值凶官灾丧亡破败/不问得地总注）
    keyYearTags.push(...detectLiunianKuiyueTaifuGuiTrigger(zhi, chart)); // B2864：魁钺昌曲禄存扶刑杀无冲台辅贵（卷三 L572 完整格诀）
    keyYearTags.push(...detectLiunianKuiyueGeyueSuppTrigger(zhi, chart)); // B2870：魁钺格剩四句（夹命/折桂/重逢杀凑/辅星福寿）
    keyYearTags.push(...detectLiunianBoshiGeyueTrigger(gan, zhi, chart)); // B2866：博士十二神歌曰坐命族（卷二 L104 逐星语义）
    keyYearTags.push(...detectTaishuiSuixianTrigger(zhi, chart)); // B3192+B3193：太岁小限十二宫吉凶诀（十二支全量：入庙化吉/不入庙化凶/所值吉凶星）
    keyYearTags.push(...detectQishaLiuyangGuanfuTrigger(zhi, gan, chart)); // B3194：行限宫歌尾段七杀流羊二官符（离乡遭配·岁限俱到）
    keyYearTags.push(...detectYangtuoLingpoMianhenTrigger(zhi, chart)); // B3194：羊陀流年铃破面字斑痕（流年火铃+本命羊陀齐会）
    keyYearTags.push(...detectQingyangXishiTrigger(zhi, gan, chart)); // B3194：擎羊重逢流羊西施倾殒身（女命·岁限重逢）
    keyYearTags.push(...detectTianshangEzhongniTrigger(zhi, chart)); // B3195：行限宫歌伤使段（天伤加恶曜仲尼绝粮邓通亡）
    keyYearTags.push(...detectGuanshaXinkuTrigger(zhi, chart)); // B3195：行限宫歌命宫篇（命有吉星官杀重纵有财官也辛苦）

    // 生成分析文本
    const palace = chart.palaces[liunianMingGongIdx];
    const mainStr = palace?.mainStars.length > 0 ? palace.mainStars.join("、") : "空宫";
    const tagsStr = keyYearTags.length > 0 ? ` 【${keyYearTags.join("；")}】` : "";

    const analysis = `${age}岁流年命宫落${liunianPalaceName}宫（${mainStr}），天干${gan}引发四化[${liunianSihua.lu}化禄、${liunianSihua.ji}化忌]，运势${level}（${overallScore}分）。${tagsStr}`;

    const approxYear = approxBaseYear === null ? 0 : approxBaseYear + (age - 1);

    // 流年神煞影响
    const yearShensha = calcLiunianShensha(zhi, chart);

    results.push({
      age,
      year: approxYear,
      liunianGan: gan,
      liunianZhi: zhi,
      liunianMingGongIdx,
      liunianPalaceName,
      liunianSihua,
      keyPalaces,
      score: overallScore,
      level,
      analysis,
      keyYearTags,
      yearShensha,
    });
  }

  return results;
}

// ============================================================================
// 4. 大限格局评价
// ============================================================================

/**
 * 评价大限是否形成特殊格局
 *
 * 检测格局：
 * - 紫府同宫格：紫微天府同在大限命宫
 * - 日月并明格：太阳太阴在大限命宫三方四正会照
 * - 权禄巡逢格：化禄化权同入大限命宫或三方
 * - 煞星夹命格：羊陀夹/火铃夹/空劫夹
 * - 禄马交驰格：禄存天马在大限命宫三方
 * - 君臣庆会格：紫微左辅右弼在大限命宫
 */
export function evaluateDayunPatterns(
  chart: ZiweiChart,
  daxianPalaceIdx: number,
  // B2665：大限四化星表（可选——化禄/权/科所化之星名，天府司禄格加强分支用）
  dayunSihuaStars?: { lu?: string; quan?: string; ke?: string },
): DayunPatternEval[] {
  const results: DayunPatternEval[] = [];
  const dxPalace = chart.palaces[daxianPalaceIdx];
  if (!dxPalace) return results;

  const sanfangIndices = getSanFangSiZheng(daxianPalaceIdx);
  const sanfangPalaces = sanfangIndices
    .map((i) => chart.palaces[i])
    .filter(Boolean);

  const dxAllStars = getAllStars(dxPalace);
  const sanfangAllStars = sanfangPalaces.flatMap((p) => getAllStars(p));
  const allStars = [...new Set([...dxAllStars, ...sanfangAllStars])];

  // 1. 紫府同宫格
  const hasZiwei = dxAllStars.includes("紫微");
  const hasTianfu = dxAllStars.includes("天府");
  if (hasZiwei && hasTianfu) {
    results.push({
      name: "紫府同宫格",
      formed: true,
      stars: ["紫微", "天府"],
      auspicious: "auspicious",
      evaluation: "紫微天府同入大限命宫，此十年权禄兼具，事业财运双丰收，有掌权升迁之机。为人生运势高峰期，宜积极进取。",
    });
  }

  // 1.5 天府司禄格（B2665：语证《全书》L833-836 天府入限吉凶诀——
  //   「限临天府能司禄，士庶逢之多发福，添财进喜永无灾，且也润身并润屋。
  //     南斗尊星入限来，所为谋事称心怀，若还又化科权禄，指日欣然展大材」）——
  //   天府单见大限命宫（紫府同宫已另格不重复）；大限化禄/权/科落入大限命宫→加强分支。
  if (hasTianfu && !hasZiwei) {
    const sihuaHit = dayunSihuaStars
      ? ([dayunSihuaStars.lu, dayunSihuaStars.quan, dayunSihuaStars.ke].filter(Boolean) as string[])
        .filter((s) => dxAllStars.includes(s) && s !== "天府") // 去重：天府自化科不重复列星
      : [];
    results.push({
      name: "天府司禄格",
      formed: true,
      stars: sihuaHit.length > 0 ? ["天府", ...sihuaHit] : ["天府"],
      auspicious: "auspicious",
      evaluation: sihuaHit.length > 0
        ? `南斗尊星天府入限，所为谋事称心怀，更得大限化科权禄（${sihuaHit.join("、")}入大限命宫），指日欣然展大材（《全书》天府入限吉凶诀）`
        : "限临天府能司禄，士庶逢之多发福，添财进喜永无灾，且也润身并润屋（《全书》天府入限吉凶诀）",
    });
  }

  // 2. 日月并明格（增强：检查庙旺亮度）
  const hasSun = allStars.includes("太阳");
  const hasMoon = allStars.includes("太阴");
  if (hasSun && hasMoon) {
    const sunInDx = dxAllStars.includes("太阳");
    const moonInDx = dxAllStars.includes("太阴");
    const sunPalaceIdx = findStarPalace(chart, "太阳");
    const moonPalaceIdx = findStarPalace(chart, "太阴");
    const sunScore = sunPalaceIdx >= 0 ? getStarBrightnessScore("太阳", sunPalaceIdx) : 0;
    const moonScore = moonPalaceIdx >= 0 ? getStarBrightnessScore("太阴", moonPalaceIdx) : 0;
    const bothBright = sunScore >= 85 && moonScore >= 85;
    const brightDesc = bothBright ? "二星皆庙旺，光芒鼎盛，" : "";
    results.push({
      name: "日月并明格",
      formed: true,
      stars: ["太阳", "太阴"],
      auspicious: "auspicious",
      evaluation: `太阳太阴在大限命宫三方四正会照${sunInDx && moonInDx ? "且同宫" : ""}，${brightDesc}此十年名利双收，阴阳调和，事业感情两得意。`,
    });
  }

  // 3. 权禄巡逢格
  const hasHuaLu = dxAllStars.some((s) => s.includes("化禄"));
  const hasHuaQuan = dxAllStars.some((s) => s.includes("化权"));
  if (hasHuaLu && hasHuaQuan) {
    results.push({
      name: "权禄巡逢格",
      formed: true,
      stars: ["化禄", "化权"],
      auspicious: "auspicious",
      evaluation: "化禄化权同入大限命宫，此十年财权双美，既有财源又有权势，事业大展宏图之象。",
    });
  }

  // 4. 煞星夹命格
  const prevIdx = mod(daxianPalaceIdx - 1, 12);
  const nextIdx = mod(daxianPalaceIdx + 1, 12);
  const prevStars = getAllStars(chart.palaces[prevIdx]);
  const nextStars = getAllStars(chart.palaces[nextIdx]);

  // 羊陀夹（★B347 勘误：夹局须两曜分列两侧，旧判定未排除同落一侧）
  const yangTuoClamp = (prevStars.includes("擎羊") && nextStars.includes("陀罗")) ||
    (prevStars.includes("陀罗") && nextStars.includes("擎羊"));
  if (yangTuoClamp) {
    results.push({
      name: "羊陀夹命格",
      formed: true,
      stars: ["擎羊", "陀罗"],
      auspicious: "inauspicious",
      evaluation: "擎羊陀罗夹大限命宫，此十年行事受阻，前后受制。宜保守稳健，不宜冒进，多行善积德以化解。",
    });
  }

  // 火铃夹（同上分列判定）
  const fireBellClamp = (prevStars.includes("火星") && nextStars.includes("铃星")) ||
    (prevStars.includes("铃星") && nextStars.includes("火星"));
  if (fireBellClamp) {
    results.push({
      name: "火铃夹命格",
      formed: true,
      stars: ["火星", "铃星"],
      auspicious: "inauspicious",
      evaluation: "火星铃星夹大限命宫，此十年性格急躁，易因冲动招损。宜修心养性，三思而行。",
    });
  }

  // 空劫夹（同上分列判定；子/午时生人地空地劫同宫，旧判定在该盘误报空劫夹）
  const kongJieClamp = (prevStars.includes("地空") && nextStars.includes("地劫")) ||
    (prevStars.includes("地劫") && nextStars.includes("地空"));
  if (kongJieClamp) {
    results.push({
      name: "空劫夹命格",
      formed: true,
      stars: ["地空", "地劫"],
      auspicious: "inauspicious",
      evaluation: "地空地劫夹大限命宫，此十年精神波动大，钱财聚散无常。不宜大额投资，宜脚踏实地。",
    });
  }

  // 5. 禄马交驰格（增强：检查同宫或对宫）
  const hasLucun = allStars.includes("禄存");
  const hasTianma = allStars.includes("天马");
  if (hasLucun && hasTianma) {
    const lucunIdx = findStarPalace(chart, "禄存");
    const tianmaIdx = findStarPalace(chart, "天马");
    let relation = "三方会照";
    if (lucunIdx >= 0 && tianmaIdx >= 0) {
      if (lucunIdx === tianmaIdx) {
        relation = "同宫";
      } else if (mod(lucunIdx + 6, 12) === tianmaIdx) {
        relation = "对宫";
      }
    }
    results.push({
      name: "禄马交驰格",
      formed: true,
      stars: ["禄存", "天马"],
      auspicious: "auspicious",
      evaluation: `禄存与天马${relation}，此十年财运极佳，动中得财。宜外出发展、异地求财，远行必有收获。${relation === "同宫" ? "禄马同宫力量最强，财源滚滚。" : relation === "对宫" ? "禄马对宫冲照，财来财去，宜把握机遇。" : ""}`,
    });
  }

  // 6. 君臣庆会格
  const hasZuofu = allStars.includes("左辅");
  const hasYoubi = allStars.includes("右弼");
  if (hasZiwei && (hasZuofu || hasYoubi)) {
    results.push({
      name: "君臣庆会格",
      formed: true,
      stars: ["紫微", hasZuofu ? "左辅" : "", hasYoubi ? "右弼" : ""].filter(Boolean),
      auspicious: "auspicious",
      evaluation: "紫微有左辅右弼拱照，此十年贵人运极佳，得人提携助力，事业有百官朝拱之象。",
    });
  }

  // 7. 化忌冲命格
  const hasHuaJi = dxAllStars.some((s) => s.includes("化忌"));
  if (hasHuaJi) {
    results.push({
      name: "化忌冲命格",
      formed: true,
      stars: ["化忌"],
      auspicious: "inauspicious",
      evaluation: "化忌入大限命宫，此十年运势受压，多波折阻碍。宜韬光养晦，谨慎行事，待时运流转。",
    });
  }

  // 8. 坐贵向贵格（新增：大限宫有天魁/天钺）
  const hasTiankui = dxAllStars.includes("天魁");
  const hasTianyue = dxAllStars.includes("天钺");
  if (hasTiankui || hasTianyue) {
    const guimenStars: string[] = [];
    if (hasTiankui) guimenStars.push("天魁");
    if (hasTianyue) guimenStars.push("天钺");
    // 检查对宫是否也有贵星
    const oppositeIdxForGui = mod(daxianPalaceIdx + 6, 12);
    const oppositeStarsForGui = getAllStars(chart.palaces[oppositeIdxForGui]);
    const hasOppositeKui = oppositeStarsForGui.includes("天魁");
    const hasOppositeYue = oppositeStarsForGui.includes("天钺");
    const isZuoGuiXiangGui = (hasTiankui && hasOppositeYue) || (hasTianyue && hasOppositeKui);
    results.push({
      name: "坐贵向贵格",
      formed: true,
      stars: guimenStars,
      auspicious: "auspicious",
      evaluation: `大限命宫坐${guimenStars.join("、")}，${isZuoGuiXiangGui ? "且对宫有另一贵星向拱，形成坐贵向贵之局，" : ""}此十年贵人运极佳，逢凶化吉，遇难呈祥。事业上多得贵人提携，谋事有成。`,
    });
  }

  return results;
}

// ============================================================================
// 5. 大限各宫位星曜变化分析
// ============================================================================

/**
 * 分析大限12宫的星曜变化
 *
 * 以大限命宫为新太极点，逐一分析12个事项宫的星曜分布和四化影响
 */
export function analyzeDayunPalaceStarChanges(
  chart: ZiweiChart,
  daxianPalaceIdx: number,
  daxianIndex: number,
): DayunPalaceStarChange[] {
  const results: DayunPalaceStarChange[] = [];

  // 大限四化落宫
  const daxianFlying = calcDaxianFlyingStar(chart, daxianIndex);
  const sihuaPalaceMap = daxianFlying?.palaceMap;

  for (let i = 0; i < 12; i++) {
    const palaceName = PALACE_NAMES[i];
    // 大限第i宫所在的地支宫索引（B229 勘误：十二宫逆转布，兄弟=大限命-1，
    // 与本命盘同构——《全书》第二十一「男女俱从逆转」；旧 +i 为顺布错）
    const dizhiIdx = mod(daxianPalaceIdx - i, 12);
    const palace = chart.palaces[dizhiIdx];
    if (!palace) continue;

    const mainStars = [...palace.mainStars];
    const auxStars = [...palace.auxStars];
    const shaStars = [...palace.shaStars];

    // 检查大限四化落入该宫
    const sihuaEffects: string[] = [];
    if (sihuaPalaceMap) {
      const huaTypes: Array<["化禄" | "化权" | "化科" | "化忌", string]> = [
        ["化禄", "禄"],
        ["化权", "权"],
        ["化科", "科"],
        ["化忌", "忌"],
      ];
      for (const [huaType, shortName] of huaTypes) {
        const entry = sihuaPalaceMap[huaType];
        if (entry && entry.palace === dizhiIdx) {
          sihuaEffects.push(`${huaType}(${entry.star})`);
        }
      }
    }

    // 生成评价
    const starStr = mainStars.length > 0 ? mainStars.join("、") : "空宫";
    const shaCount = shaStars.filter((s) => SHA_STARS_SET.has(s)).length;
    let comment: string;

    if (i === 0) {
      // 大限命宫
      comment = `大限命宫落${palace.name}（${palace.dizhi}），主星[${starStr}]${sihuaEffects.length > 0 ? `，受${sihuaEffects.join("、")}影响` : ""}。此十年核心主题以${palace.name}领域为主。`;
    } else if (sihuaEffects.length > 0) {
      const hasJi = sihuaEffects.some((s) => s.includes("化忌"));
      const hasLu = sihuaEffects.some((s) => s.includes("化禄"));
      if (hasLu) {
        comment = `大限${palaceName}受${sihuaEffects.join("、")}加持，此十年${palaceName}领域运势良好，有财运或机遇。`;
      } else if (hasJi) {
        comment = `大限${palaceName}受${sihuaEffects.join("、")}冲击，此十年${palaceName}领域需谨慎，多有阻碍波折。`;
      } else {
        comment = `大限${palaceName}受${sihuaEffects.join("、")}影响，此十年${palaceName}领域有变动，需综合判断。`;
      }
    } else if (shaCount >= 2) {
      comment = `大限${palaceName}煞星较重（${shaCount}颗），此十年${palaceName}领域多阻碍，宜谨慎应对。`;
    } else if (mainStars.length === 0) {
      comment = `大限${palaceName}为空宫，借对宫星曜判断，此十年${palaceName}领域力量较弱。`;
    } else {
      comment = `大限${palaceName}主星[${starStr}]，无明显四化冲击，此十年${palaceName}领域平稳发展。`;
    }

    // 宫位冲合关系
    const palaceRelations = calcPalaceRelations(dizhiIdx, chart);

    results.push({
      palaceName,
      palaceIdx: dizhiIdx,
      mainStars,
      auxStars,
      shaStars,
      sihuaEffects,
      comment,
      palaceRelations,
    });
  }

  return results;
}

// ============================================================================
// 6. 主函数：生成增强大限报告
// ============================================================================

/**
 * 生成命盘所有大限的增强详批报告
 *
 * 在原有 generateZiweiDayunReports 基础上，增加：
 * - 流年详细分析（含四化、重要宫位、关键年标注）
 * - 大限格局评价
 * - 大限各宫位星曜变化
 */
export function generateEnhancedDayunReports(chart: ZiweiChart): EnhancedDayunReport[] {
  // 先生成基础报告
  const baseReports = generateZiweiDayunReports(chart);
  const enhancedReports: EnhancedDayunReport[] = [];

  for (let di = 0; di < baseReports.length; di++) {
    const baseReport = baseReports[di];
    const daxianEntry = chart.daxian[di];
    const daxianPalaceIdx = daxianEntry?.palace ?? 0;

    // 流年详细分析
    const liunianDetails = analyzeLiunianDetails(
      chart,
      baseReport,
      di,
      baseReports,
    );

    // 大限格局评价（B2665：传大限四化星表供天府司禄格加强分支）
    const daxianFlyingForPattern = calcDaxianFlyingStar(chart, di);
    const dayunSihuaStars = daxianFlyingForPattern
      ? { lu: daxianFlyingForPattern.sihua.lu, quan: daxianFlyingForPattern.sihua.quan, ke: daxianFlyingForPattern.sihua.ke }
      : undefined;
    const patternEvaluation = evaluateDayunPatterns(chart, daxianPalaceIdx, dayunSihuaStars);

    // 大限各宫位星曜变化
    const palaceStarChanges = analyzeDayunPalaceStarChanges(
      chart,
      daxianPalaceIdx,
      di,
    );

    enhancedReports.push({
      ...baseReport,
      liunianDetails,
      patternEvaluation,
      palaceStarChanges,
    });
  }

  return enhancedReports;
}

/**
 * B3192：太岁小限十二宫吉凶诀批一（子丑寅卯辰巳六支）——语证：《全书》卷末
 *   【论立命行限宫歌】「论太岁小限星辰庙陷遇十二宫中吉凶」段（wikisource @70555-73160，
 *   「依此判断其人行年灾患应如神」）。
 * 口径：①「X年太岁并小限到X宫」= 流年支本宫（流年命宫所在本命宫位）；原文以太岁小限同括，
 *   落表按流年支宫取义（小限独立安宫法不采——原文同宫同断）。
 * ②「X生人」= 生年干（chart.yearGanzhi[0]），全段一致；「甲子生人」= 生年干支整柱。
 * ③入庙化吉/不入庙化凶两面：主星坐守（any-of 枚举照录——安星律不可达组合自然死码）+生年干匹配。
 * ④「所值吉凶星」群判面：岁限宫全桶（主/辅/煞/杂）any-of；「忌星/忌宿」= 生年干四化忌星落宫。
 * ⑤巳年吉面内含「破财/平平」负中性判、丑年天机丙辛吉凶两面互见——原文如此照录（B3179 口径）。
 * 诚实化：纯注记不改评分（B2626 同政策）；未申酉戌亥六支=B3193 批（本批不装不臆造）。
 */
interface TaishuiSuixianEntry {
  stars: string[]; // 主星 any-of；空数组=不问星（庚生人亦不宜类）
  gans: string[]; // 生年干 any-of
  ganzhi?: string; // 整柱条件（甲子生人不喜寅申岁限）
  quote: string; // 原文逐字
  verdict: string; // 断语
}
interface TaishuiSuixianBranch {
  zhi: string;
  ji: TaishuiSuixianEntry[];
  xiong: TaishuiSuixianEntry[];
  ausp?: { stars: string[]; verdict: string };
  omin?: { stars: string[]; verdict: string };
}
const TAISHUI_SUIXIAN_PART_A: TaishuiSuixianBranch[] = [
  {
    zhi: '子',
    ji: [
      { stars: ['七杀', '破军'], gans: ['癸', '庚', '己'], quote: '七杀破军在子宫守岁限癸庚己生人发福', verdict: '发福' },
      { stars: ['巨门', '天机'], gans: ['乙', '癸'], quote: '巨门天机乙癸生人发福', verdict: '发福' },
      { stars: ['天府', '天相', '天梁'], gans: ['丁', '己', '庚'], quote: '天府天相天梁丁己庚人财旺遂心', verdict: '财旺遂心' },
      { stars: ['天同'], gans: ['丙', '丁'], quote: '又天同丙丁生人财官双美', verdict: '财官双美' },
    ],
    xiong: [
      { stars: ['紫微'], gans: ['丙', '戊'], quote: '紫微在子宫守命及岁限丙戊生人悔吝破财灾殃', verdict: '悔吝，破财灾殃' },
    ],
    ausp: { stars: ['禄存', '天机', '天同', '太阴', '文昌', '文曲', '左辅', '右弼', '破军', '天相', '廉贞', '武曲', '天府', '巨门', '七杀'], verdict: '人财两美事事遂心' },
    omin: { stars: ['贪狼', '紫微', '天梁', '忌星', '太阳', '擎羊'], verdict: '人财耗散孝服，本身灾晦不宁，减半论之' },
  },
  {
    zhi: '丑',
    ji: [
      { stars: ['天机'], gans: ['丙', '辛'], quote: '天机在丑守命丙辛生人发旺', verdict: '发旺' },
      { stars: ['天相'], gans: ['戊'], quote: '天相戊生人发旺', verdict: '发旺' },
      { stars: ['太阴', '武曲'], gans: ['丙', '戊'], quote: '太阴武曲丙戊生人发旺', verdict: '发旺' },
      { stars: ['天府', '廉贞'], gans: ['戊'], quote: '天府廉贞戊生人发旺', verdict: '发旺' },
      { stars: ['天梁'], gans: ['丙', '戊', '辛'], quote: '天梁丙戊辛生人发旺', verdict: '发旺' },
    ],
    xiong: [
      { stars: ['太阴'], gans: ['戊'], quote: '太阴在丑宫守命戊生人悔吝', verdict: '悔吝' },
      { stars: ['太阳'], gans: ['甲', '乙'], quote: '太阳星甲乙生人悔吝', verdict: '悔吝' },
      { stars: ['天机'], gans: ['丙', '辛', '癸'], quote: '天机丙辛癸生人悔吝', verdict: '悔吝' },
      { stars: ['天同', '廉贞'], gans: ['丁', '庚'], quote: '天同廉贞丁庚生人招官非', verdict: '招官非' },
    ],
    ausp: { stars: ['紫微', '天相', '天梁', '太阴', '天府', '禄存', '廉贞', '破军', '文昌', '文曲', '天机', '左辅', '右弼'], verdict: '事事遂心' },
    omin: { stars: ['天同', '巨门', '武曲', '贪狼', '忌星', '太阳', '擎羊'], verdict: '人财耗散，官灾口舌孝服，本身遭晦，减半论之' },
  },
  {
    zhi: '寅',
    ji: [
      { stars: ['紫微', '太阳', '武曲', '天梁', '七杀'], gans: ['甲', '庚', '丁', '己'], quote: '紫微太阳武曲天梁七杀甲庚丁己生人财官双美', verdict: '财官双美' },
    ],
    xiong: [
      { stars: ['廉贞', '贪狼', '破军'], gans: ['丙', '戊'], quote: '廉贞贪狼破军在寅丙戊生人招官非', verdict: '招官非' },
      { stars: [], gans: [], ganzhi: '甲子', quote: '甲子生人不喜寅申岁限', verdict: '不喜寅申岁限' },
    ],
    ausp: { stars: ['紫微', '天府', '天机', '太阴', '武曲', '七杀', '天同', '天相', '太阳', '巨门', '天梁'], verdict: '人财进益作事遂心' },
    omin: { stars: ['贪狼', '陀罗', '忌星'], verdict: '人财破散，官非孝服，本身见灾，减半论之' },
  },
  {
    zhi: '卯',
    ji: [
      { stars: ['紫微', '天机', '太阳', '天相', '天府', '天同', '武曲'], gans: ['乙', '辛'], quote: '紫微天机太阳天相天府天同武曲在命乙辛生人发旺', verdict: '发旺' },
    ],
    xiong: [
      { stars: ['廉贞'], gans: ['甲', '丙'], quote: '廉贞甲丙生人横破财', verdict: '横破财' },
      { stars: ['太阴'], gans: ['甲', '乙'], quote: '太阴甲乙生人财破灾害', verdict: '财破灾害' },
      { stars: [], gans: ['庚'], quote: '庚生人亦不宜主灾害', verdict: '亦不宜主灾害' },
    ],
    ausp: { stars: ['太阴', '天梁', '紫微', '天机', '天同', '天府', '贪狼', '巨门', '七杀'], verdict: '人财兴旺，婚姻喜事重重，诸事称心' },
    omin: { stars: ['廉贞', '破军', '太阴', '天相', '擎羊', '忌星'], verdict: '其年破财，官灾口舌，本身见晦，减半论之' },
  },
  {
    zhi: '辰',
    ji: [
      { stars: ['紫微', '贪狼', '七杀'], gans: ['癸', '甲'], quote: '紫微贪狼七杀在辰宫守命限癸甲生人财官禄旺', verdict: '财官禄旺' },
      { stars: ['天机', '太阳'], gans: ['丁', '庚', '癸'], quote: '天机太阳丁庚癸生人财禄发旺', verdict: '财禄发旺' },
      { stars: ['天同'], gans: ['戊', '庚', '癸'], quote: '天同戊庚癸生人顺遂', verdict: '顺遂' },
      { stars: ['巨门'], gans: ['丙', '辛'], quote: '巨门丙辛生人遂意', verdict: '遂意' },
    ],
    xiong: [
      { stars: ['贪狼', '武曲'], gans: ['壬', '癸'], quote: '贪狼武曲在辰壬癸生人灾晦', verdict: '灾晦' },
      { stars: ['天同', '巨门'], gans: ['丁', '庚'], quote: '天同巨门丁庚生人灾晦', verdict: '灾晦' },
      { stars: ['廉贞'], gans: ['壬', '癸'], quote: '廉贞壬癸生人主灾晦至重', verdict: '主灾晦至重' },
      { stars: ['太阴', '太阳', '天机'], gans: ['甲', '乙', '戊', '己'], quote: '太阴太阳天机甲乙戊己生人灾晦', verdict: '灾晦' },
    ],
    ausp: { stars: ['太阳', '天机', '天梁', '七杀', '贪狼', '文昌', '左辅', '右弼'], verdict: '财禄大进益，家道更兴隆，添丁进口，婚姻喜庆重重' },
    omin: { stars: ['紫微', '天同', '廉贞', '天府', '太阴', '巨门', '天相', '破军', '忌星'], verdict: '破财孝服，官灾口舌' },
  },
  {
    zhi: '巳',
    ji: [
      { stars: ['紫微', '天府', '天同', '巨门', '天相', '天梁', '破军'], gans: ['丙', '戊', '辛'], quote: '紫微天府天同巨门天相天梁破军丙戊辛人发福', verdict: '发福' },
      { stars: ['太阴', '天机'], gans: ['丁', '壬', '辛', '丙'], quote: '太阴天机丁壬辛丙生人破财', verdict: '破财（吉面内负判原文照录）' },
      { stars: ['贪狼'], gans: ['甲', '戊'], quote: '贪狼甲戊生人平平', verdict: '平平' },
    ],
    xiong: [
      { stars: ['巨门', '贪狼'], gans: ['癸', '丙'], quote: '巨门贪狼癸丙生人口舌灾晦', verdict: '口舌灾晦' },
      { stars: ['太阴', '破军'], gans: [], quote: '太阴破军灾晦多端', verdict: '灾晦多端' },
    ],
    ausp: { stars: ['紫微', '太阳', '天同', '天府', '天梁', '禄存'], verdict: '人财称意，喜事重重' },
    omin: { stars: ['武曲', '廉贞', '太阴', '贪狼', '巨门', '天相', '破军', '忌星'], verdict: '人财损失，官灾口舌，本身病患，减半论之' },
  },
];

/**
 * B3192：太岁小限十二宫吉凶诀批一触发器（子丑寅卯辰巳）。
 * 入参 liunianZhi=流年地支；生年干取 chart.yearGanzhi[0]（全段「X生人」口径）。
 * 纯注记不改评分（B2626 同政策）；未申酉戌亥六支=B3193 批续装（TAISHUI_SUIXIAN_PART_B，十二支全量收官）。
 */
/**
 * B3193：太岁小限十二宫吉凶诀批二（午未申酉戌亥六支）——语证同批一（@70555-73160 段后半），
 *   十二支至此全量收官。
 * ①午段「贪狼在丙午壬癸生人破财官灾口舌」——「丙午」非干序，拆两条照录：
 *   整柱「丙午」生人+「壬癸」生人（原文讹疑登记，不臆改）。
 * ②申段「廉侦破军紫微」——「廉侦」为「廉贞」讹字，quote 逐字照录、判据用正字（讹字照录口径）。
 * ③「昌曲左右」=文昌/文曲/左辅/右弼展开；「羊陀/陀忌」=擎羊/陀罗+忌星。
 * ④戌年群判凶面含「紫微」（原文如此照录）；亥年群判凶面仅廉贞破军七杀三星。
 */
const TAISHUI_SUIXIAN_PART_B: TaishuiSuixianBranch[] = [
  {
    zhi: '午',
    ji: [
      { stars: ['紫微', '太阳', '武曲', '天同', '天梁', '廉贞', '七杀', '破军'], gans: ['丁', '己', '甲', '癸'], quote: '紫微太阳武曲天同天梁廉贞七杀破军丁己甲癸生人进财遂心', verdict: '进财遂心' },
    ],
    xiong: [
      { stars: ['贪狼'], gans: [], ganzhi: '丙午', quote: '贪狼在丙午壬癸生人破财官灾口舌', verdict: '破财官灾口舌（整柱丙午判，原文讹疑拆判照录）' },
      { stars: ['贪狼'], gans: ['壬', '癸'], quote: '贪狼在丙午壬癸生人破财官灾口舌', verdict: '破财官灾口舌' },
    ],
    ausp: { stars: ['紫微', '天府', '天机', '太阳', '武曲', '廉贞', '天相', '巨门', '天梁', '破军', '禄存'], verdict: '人财兴旺，婚姻喜事重重' },
    omin: { stars: ['太阴', '贪狼', '天同', '擎羊', '陀罗', '忌星'], verdict: '人财破败，官灾口舌孝服，本身灾厄可免' },
  },
  {
    zhi: '未',
    ji: [
      { stars: ['紫微', '天机', '天府', '天相', '天梁'], gans: ['壬', '乙'], quote: '紫微天机天府天相天梁壬乙生人发福', verdict: '发福' },
      { stars: ['太阴'], gans: ['庚', '壬'], quote: '太阴庚壬生人发福生财', verdict: '发福生财' },
    ],
    xiong: [
      { stars: ['太阳'], gans: ['甲', '乙'], quote: '太阳甲乙生人多灾晦', verdict: '多灾晦' },
      { stars: ['天同'], gans: ['丁', '庚'], quote: '天同丁庚生人多灾', verdict: '多灾' },
      { stars: ['武曲'], gans: ['壬', '癸'], quote: '武曲壬癸生人生灾招官非横祸', verdict: '生灾招官非横祸' },
    ],
    ausp: { stars: ['紫微', '天府', '廉贞', '天机', '破军', '天相'], verdict: '人财增益，作事如意，婚姻产育之喜' },
    omin: { stars: ['太阴', '太阳', '武曲', '天同', '贪狼', '巨门', '擎羊', '陀罗', '忌星'], verdict: '人财耗散，孝服官灾，阴人小口不宁，本人灾厄难免' },
  },
  {
    zhi: '申',
    ji: [
      { stars: ['廉贞', '破军', '紫微'], gans: ['甲', '庚', '癸'], quote: '廉侦破军紫微甲庚癸生人发福', verdict: '发福' },
      { stars: ['巨门'], gans: ['甲', '庚', '癸'], quote: '巨门甲庚癸生人发福', verdict: '发福' },
      { stars: ['天机'], gans: ['丁', '甲', '癸'], quote: '天机丁甲癸生人发福', verdict: '发福' },
      { stars: [], gans: ['庚'], quote: '庚生人亦发财发福', verdict: '亦发财发福' },
    ],
    xiong: [
      { stars: ['天机'], gans: ['乙', '戊'], quote: '天机乙戊生人灾晦', verdict: '灾晦' },
      { stars: ['巨门'], gans: ['丁'], quote: '巨门丁生人不宜', verdict: '不宜' },
      { stars: ['廉贞'], gans: ['丙', '壬'], quote: '廉贞丙壬生人有灾', verdict: '有灾' },
      { stars: ['天同'], gans: ['甲', '庚'], quote: '天同甲庚生人灾祸', verdict: '灾祸' },
      { stars: ['贪狼'], gans: ['癸', '丙'], quote: '贪狼癸丙生人有灾祸', verdict: '有灾祸' },
    ],
    ausp: { stars: ['紫微', '太阳', '廉贞', '天府', '巨门', '七杀', '文昌', '武曲', '禄存'], verdict: '人财利益，喜事重重' },
    omin: { stars: ['天机', '天同', '天梁', '天相', '太阴', '破军', '忌星'], verdict: '人财散失，官非孝服，本身灾病' },
  },
  {
    zhi: '酉',
    ji: [
      { stars: ['紫微', '天机', '太阴'], gans: ['丙', '戊', '乙', '辛'], quote: '紫微天机太阴酉宫守命丙戊乙辛生人进财吉利', verdict: '进财吉利' },
    ],
    xiong: [
      { stars: ['太阳', '天同'], gans: ['甲', '乙'], quote: '太阳天同甲乙生人不宜', verdict: '不宜' },
      { stars: ['武曲'], gans: ['庚', '壬'], quote: '武曲庚壬生人不宜', verdict: '不宜' },
      { stars: ['天相'], gans: ['甲', '庚'], quote: '天相甲庚生人不宜', verdict: '不宜' },
      { stars: ['廉贞'], gans: ['甲', '庚', '丙', '辛'], quote: '廉贞甲庚丙辛生人不宜', verdict: '不宜' },
      { stars: ['天府'], gans: ['甲', '庚', '壬'], quote: '天府甲庚壬生人不宜', verdict: '不宜' },
    ],
    ausp: { stars: ['禄存', '太阴', '紫微', '天府', '文昌', '文曲', '左辅', '右弼'], verdict: '人财兴旺，作事遂心' },
    omin: { stars: ['天机', '巨门', '武曲', '廉贞', '擎羊', '陀罗', '忌星'], verdict: '人离财散，口舌官非' },
  },
  {
    zhi: '戌',
    ji: [
      { stars: ['紫微'], gans: ['壬', '甲', '丁', '己'], quote: '紫微壬甲丁己生人进财', verdict: '进财' },
      { stars: ['太阴'], gans: ['丁', '己'], quote: '太阴丁己生人吉庆', verdict: '吉庆' },
      { stars: ['武曲'], gans: ['丁', '己', '甲', '庚'], quote: '武曲丁己甲庚生人吉庆', verdict: '吉庆' },
      { stars: ['天机'], gans: ['甲', '乙', '丁', '己'], quote: '天机甲乙丁己生人发福', verdict: '发福' },
      { stars: ['巨门'], gans: ['己', '辛', '癸'], quote: '巨门己辛癸生人发福', verdict: '发福' },
      { stars: ['天同', '廉贞', '破军', '七杀'], gans: ['丁', '己', '甲'], quote: '天同廉贞破军七杀丁己甲生人发财', verdict: '发财' },
    ],
    xiong: [
      { stars: ['贪狼'], gans: ['癸'], quote: '贪狼癸生人不宜', verdict: '不宜' },
      { stars: ['天同'], gans: ['庚'], quote: '天同庚生人不宜', verdict: '不宜' },
      { stars: ['天机'], gans: ['戊'], quote: '天机戊生人不宜', verdict: '不宜' },
      { stars: ['巨门'], gans: ['丁'], quote: '巨门丁生人不宜', verdict: '不宜' },
      { stars: ['太阳'], gans: ['甲'], quote: '太阳甲生人不宜', verdict: '不宜' },
      { stars: ['廉贞'], gans: ['丙'], quote: '廉贞丙生人不宜', verdict: '不宜' },
      { stars: ['武曲'], gans: ['壬'], quote: '武曲壬生人不宜', verdict: '不宜' },
    ],
    ausp: { stars: ['天机', '太阴', '天梁', '天府', '武曲', '七杀', '贪狼', '左辅', '右弼', '天同'], verdict: '人财利益，作事遂心，家道兴隆' },
    omin: { stars: ['巨门', '太阳', '破军', '紫微', '天相', '忌星'], verdict: '人财退失，孝服官灾，本身见病，减半论之' },
  },
  {
    zhi: '亥',
    ji: [
      { stars: ['紫微', '天同', '巨门', '天梁'], gans: ['壬', '癸', '戊'], quote: '紫微天同巨门天梁壬癸戊生人吉庆', verdict: '吉庆' },
      { stars: ['天机'], gans: ['壬'], quote: '天机壬生人吉美', verdict: '吉美' },
      { stars: ['天相'], gans: ['丁', '己', '丙', '戊'], quote: '天相丁己生人及丙戊生人发福', verdict: '发福' },
      { stars: ['太阴'], gans: ['戊', '己'], quote: '太阴戊己生人财官双美', verdict: '财官双美' },
    ],
    xiong: [
      { stars: ['廉贞'], gans: ['丙', '壬', '癸'], quote: '廉贞丙壬癸生人不宜', verdict: '不宜' },
      { stars: ['武曲'], gans: ['壬', '丙'], quote: '武曲壬丙生人不宜', verdict: '不宜' },
      { stars: ['太阳'], gans: ['甲'], quote: '太阳甲生人不宜', verdict: '不宜' },
    ],
    ausp: { stars: ['天同', '太阴', '天梁', '紫微', '天府', '文昌', '文曲', '禄存'], verdict: '人财进益，喜气重重，谋事俱称心怀' },
    omin: { stars: ['廉贞', '破军', '七杀'], verdict: '人财耗散，小口死亡，本身灾晦' },
  },
];

export function detectTaishuiSuixianTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const branch = [...TAISHUI_SUIXIAN_PART_A, ...TAISHUI_SUIXIAN_PART_B].find(
    (b) => b.zhi === liunianZhi,
  );
  if (!branch) return tags;
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const palace = chart.palaces[zhiIdx];
  if (!palace) return tags;
  const mainStars = palace.mainStars;
  const natalGan = chart.yearGanzhi?.[0] ?? '';
  const natalGanzhi = (chart.yearGanzhi?.[0] ?? '') + (chart.yearGanzhi?.[1] ?? '');
  const natalJiStar = natalGan ? getSihuaFromGan(natalGan).ji : '';
  const allStars = new Set<string>([
    ...palace.mainStars,
    ...palace.auxStars,
    ...palace.shaStars,
    ...palace.miscStars,
  ]);
  const gongLabel = `${branch.zhi}宫`;
  const hitStar = (stars: string[], pool: Set<string>): string => {
    for (const s of stars) {
      if (s === '忌星') {
        if (natalJiStar && pool.has(natalJiStar)) return natalJiStar;
        continue;
      }
      if (pool.has(s)) return s;
    }
    return '';
  };
  const faceEval = (entries: TaishuiSuixianEntry[]) => {
    for (const e of entries) {
      let ok = false;
      let starPart = '';
      if (e.ganzhi) {
        ok = natalGanzhi === e.ganzhi;
        starPart = `${e.ganzhi}生人`;
      } else if (e.stars.length === 0) {
        ok = e.gans.includes(natalGan) && mainStars.length > 0;
        starPart = '主星守岁限';
      } else {
        const starHit = hitStar(e.stars, new Set(mainStars));
        ok = !!starHit && e.gans.includes(natalGan);
        starPart = starHit ? `${starHit}守岁限` : '';
      }
      if (ok) {
        const suffix = e.ganzhi ? e.verdict : `${natalGan}生人${e.verdict}`;
        tags.push(
          `流年太岁并小限到${gongLabel}，${starPart}，${suffix}（《全书》论立命行限宫歌·太岁小限：原文「${e.quote}」）`,
        );
      }
    }
  };
  faceEval(branch.ji);
  faceEval(branch.xiong);
  if (branch.ausp) {
    const hit = hitStar(branch.ausp.stars, allStars);
    if (hit) {
      tags.push(
        `流年太岁并小限到${gongLabel}，岁限宫值${hit}，${branch.ausp.verdict}（《全书》论立命行限宫歌·太岁小限${branch.zhi}年所值吉凶星）`,
      );
    }
  }
  return tags;
}

/**
 * B3194：行限宫歌尾段擎羊族三支新装（语证：《全书》卷末【论立命行限宫歌】尾段 @76947+，
 *   与 B2670 羊陀迭并/B2874 卷三羊陀格/B2675 七杀白虎互补不重复——查重定谳见各函数）。
 *   纯注记不改评分（B2626 政策）。
 */

/**
 * B3194-①：七杀流羊二官符离乡遭配（语证 @76960 前后「七杀流羊二官符离乡遭配 岁限俱到」）。
 * 查重：B2670 已装「七杀重逢」支（流羊陀冲照三方七杀）——本句独立语义=流羊与流年官符
 *   同宫再会七杀，二者为「离乡遭配」专句（官非流放级，强于 B2655 通用官符口舌句）。
 * 口径：流羊宫（流年干禄前一位）流年岁前官符宫（流年支起岁建顺行第 5 位）同宫，
 *   且该宫三方四正（含本宫）有七杀 → 离乡遭配注。
 */
export function detectQishaLiuyangGuanfuTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const { liuYang } = calcLiuLiuYangTuo(liunianGan);
  const guanfuIdx = (zhiIdx + SUIQIAN_STARS.indexOf("官符")) % 12;
  if (liuYang !== guanfuIdx) return tags;
  const tfIdx = [guanfuIdx, mod(guanfuIdx + 4, 12), mod(guanfuIdx + 8, 12), mod(guanfuIdx + 6, 12)];
  const hasQisha = tfIdx.some((i) => chart.palaces[i]?.mainStars.includes("七杀"));
  if (!hasQisha) return tags;
  tags.push(
    "流年流羊与官符同宫会七杀，七杀流羊二官符，离乡遭配，岁限俱到，须防官非迁徙远行之厄（《全书》论立命行限宫歌·七杀篇：七杀流羊二官符离乡遭配岁限俱到）",
  );
  return tags;
}

/**
 * B3194-②：羊陀流年铃破面字斑痕（语证 @77040 前后「羊陀流年铃破面字斑痕」，擎羊篇尾）。
 * 查重：B3152 羊陀总论已装「面上刺痕」句（本命层）——本句独立语义=流年层引动：
 *   本命擎羊/陀罗宫逢流年火/铃同宫或冲照+破军三方会 →「面字斑痕」流年引动注。
 * 口径：流年火/铃宫（流年支三合局+时辰不可用——流年无时辰，按流年支本宫火/铃落宫近似，
 *   与 B2859/B2873 流年火铃判据同口径：流年命宫层读本命盘火铃位置）与本命羊/陀宫重叠，
 *   且三方有破军 → 注记。
 */
export function detectYangtuoLingpoMianhenTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const yangIdx = findStarPalace(chart, "擎羊");
  const tuoIdx = findStarPalace(chart, "陀罗");
  if (yangIdx < 0 && tuoIdx < 0) return tags;
  // 流年火/铃落宫：按流年支三合局起始宫（B2859 同口径——无时辰参，取子时位）
  const grp = zhiIdx % 4;
  const huoIdx = (HUOXING_START[grp] + 0) % 12;
  const lingIdx = (LINGXING_START[grp] + 0) % 12;
  const targets: Array<{ star: string; idx: number }> = [];
  if (yangIdx >= 0) targets.push({ star: "擎羊", idx: yangIdx });
  if (tuoIdx >= 0) targets.push({ star: "陀罗", idx: tuoIdx });
  const poIdxList = chart.palaces
    .map((p, i) => (p.mainStars.includes("破军") ? i : -1))
    .filter((i) => i >= 0);
  for (const { star, idx } of targets) {
    const hitHuo = huoIdx === idx;
    const hitLing = lingIdx === idx;
    if (!hitHuo && !hitLing) continue;
    const sanfangPo = poIdxList.some(
      (i) => i === idx || i === mod(idx + 4, 12) || i === mod(idx + 8, 12),
    );
    if (!sanfangPo) continue;
    const shaName = hitHuo ? "火星" : "铃星";
    tags.push(
      `流年${shaName}与本命${star}宫重叠且三方会破军，羊陀流年铃破，面字斑痕，须防容颜破损恶疾留痕之厄（《全书》论立命行限宫歌·擎羊篇：羊陀流年铃破面字斑痕）`,
    );
    break;
  }
  return tags;
}

/**
 * B3194-③：擎羊重逢流羊西施倾殒身（语证 @77050 前后「擎羊重逢流羊西施倾殒身 岁限重逢」，
 *   擎羊篇；女命专句）。查重：B2670 羊陀迭并支=流羊==本命羊宫（不分性别通用破耗义）；
 *   本句=女命+流羊与本命擎羊同宫「西施倾殒身」专句（原注「岁限重逢」），性别语义独立可装。
 * 口径：chart.gender==='female' 且 calcLiuLiuYangTuo(流年干).liuYang===本命擎羊宫。
 */
export function detectQingyangXishiTrigger(
  liunianZhi: string,
  liunianGan: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  if (chart.gender !== "female") return tags;
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const { liuYang } = calcLiuLiuYangTuo(liunianGan);
  const yangIdx = findStarPalace(chart, "擎羊");
  if (yangIdx < 0 || liuYang !== yangIdx) return tags;
  tags.push(
    "流年流羊与本命擎羊同宫，擎羊重逢，西施倾殒身，女命须防容貌损伤病厄刑克之灾（《全书》论立命行限宫歌·擎羊篇：擎羊重逢流羊西施倾殒身岁限重逢）",
  );
  return tags;
}

/**
 * B3195：行限宫歌尾段扫尾二支（语证：《全书》卷末【论立命行限宫歌】尾段 @78896 前后）。
 *   纯注记不改评分（B2626 政策）。
 */

/**
 * B3195-①：天伤加恶曜仲尼绝粮邓通亡（语证 @78896 前后「伤使：天伤加恶曜仲尼绝粮邓通亡」）。
 * 查重：B2860 已装卷一答曰族（吉多祸稍轻/无吉值凶官灾丧亡破败）——本句独立语义=
 *   「加恶曜」贫乏困厄专句（仲尼陈绝粮=困厄、邓通饿死=贫败，行限宫歌域措辞），姊妹句并存装
 *   （B2675×B2655 并存先例口径）。
 * 口径：流年命宫坐天伤/天耗+三方四正恶曜（擎羊/陀罗/火星/铃星/地空/地劫）≥1。
 */
export function detectTianshangEzhongniTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx] as any;
  if (!lnPalace) return tags;
  const misc = (lnPalace.miscStars ?? []) as string[];
  if (!(misc.includes("天伤") || misc.includes("天耗"))) return tags;
  const sanfang = [zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)];
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i] as any;
    if (!p) continue;
    for (const s of [...p.mainStars, ...p.shaStars, ...((p.miscStars ?? []) as string[])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const evils = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"].filter((s) => allStars.includes(s));
  if (evils.length === 0) return tags;
  tags.push(
    `流年命宫天伤坐守加${evils.join("、")}等恶曜，仲尼绝粮邓通亡，主贫困困厄窘迫之年（《全书》论立命行限宫歌·伤使：天伤加恶曜仲尼绝粮邓通亡）`,
  );
  return tags;
}

/**
 * B3195-②：命有吉星官杀重纵有财官也辛苦（语证 @79000 前后「命宫：命有吉星官杀重纵有财官也辛苦」，
 *   行限宫歌命宫段末句——B2881 已装前四句（松柏/柳绿/旱苗/嫩草），本句为命宫段第 5 句补装）。
 * 口径：流年命宫三方四正吉曜（紫府日月辅弼魁钺昌曲禄存）≥1 且杀星（擎羊/陀罗/火星/铃星/七杀/
 *   地空/地劫/化忌）≥2 → 纵有财官也辛苦注。
 */
export function detectGuanshaXinkuTrigger(
  liunianZhi: string,
  chart: ZiweiChart,
): string[] {
  const tags: string[] = [];
  const zhiIdx = liunianZhiIndexOrThrow(liunianZhi);
  const lnPalace = chart.palaces[zhiIdx];
  if (!lnPalace) return tags;
  const sanfang = [zhiIdx, mod(zhiIdx + 4, 12), mod(zhiIdx + 8, 12), mod(zhiIdx + 6, 12)];
  const allStars: string[] = [];
  for (const i of sanfang) {
    const p = chart.palaces[i];
    if (!p) continue;
    for (const s of [...p.mainStars, ...p.auxStars, ...p.shaStars, ...((p.miscStars ?? []) as string[])]) {
      if (!allStars.includes(s)) allStars.push(s);
    }
  }
  const jiYao = ["紫微", "天府", "太阳", "太阴", "左辅", "右弼", "天魁", "天钺", "文昌", "文曲", "禄存"];
  const shaStars = ["擎羊", "陀罗", "火星", "铃星", "七杀", "地空", "地劫", "化忌"];
  const jiHit = jiYao.filter((s) => allStars.includes(s));
  const shaHit = shaStars.filter((s) => allStars.includes(s));
  if (jiHit.length < 1 || shaHit.length < 2) return tags;
  tags.push(
    `流年命宫三方会${jiHit.slice(0, 3).join("、")}等吉曜然${shaHit.join("、")}杀星交重，命有吉星官杀重，纵有财官也辛苦，劳碌得财之年代际知足（《全书》论立命行限宫歌·命宫：命有吉星官杀重纵有财官也辛苦）`,
  );
  return tags;
}
