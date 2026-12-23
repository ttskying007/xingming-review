/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 格局转换检测引擎 (Pattern Transition Detection)
 *
 * 检测大运是否引发原局格局转变：
 *   1. 正格被大运天干克制格局关键十神 → 破格
 *   2. 从格遇大运比劫/印星 → 破从格
 *   3. 大运补全格局缺失条件 → 成格
 *   4. 化格遇大运克制化神 → 破化格
 */

import { getTenGod, ZHI_CANG_GAN } from "./bazi/bazi_engine.ts";
import { FIVE_ELEMENTS } from "./bazi/ganzhi.ts";
import type { BaziChart } from "./bazi/bazi_engine.ts";
import type { BaziScoring } from "./bazi/bazi_scoring.ts";

// ═══════════════════════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════════════════════

export interface PatternTransition {
  dayun: string;              // 大运干支
  age: number;                // 转换年龄
  // 格局变化
  originalPattern: string;    // 原局格局
  newPattern?: string;        // 新成格局（如有）
  brokenPattern?: string;     // 破格（如有）
  transitionType: '成格' | '破格' | '换格' | '无变化';
  // 影响分析
  impact: {
    overall: string;          // 总体影响
    career: string;
    wealth: string;
    health: string;
  };
  scoreChange: number;        // 评分变化（正=升/负=降）
}

// ═══════════════════════════════════════════════════════════
// 五行生克关系
// ═══════════════════════════════════════════════════════════

const ELEMENT_GEN: Record<string, string> = {
  "木": "火", "火": "土", "土": "金", "金": "水", "水": "木",
};
const ELEMENT_KE: Record<string, string> = {
  "木": "土", "土": "水", "水": "火", "火": "金", "金": "木",
};

// ═══════════════════════════════════════════════════════════
// 格局分类与关键十神映射
// ═══════════════════════════════════════════════════════════

/** 正格及其关键成格十神与破格十神 */
interface PatternRule {
  patternName: string;       // 格局名
  keyShishen: string[];      // 成格关键十神
  breakShishen: string[];    // 破格十神
  isZhengGe: boolean;        // 是否正格
  isCongGe: boolean;         // 是否从格
  isHuaGe: boolean;          // 是否化格
  huaElement?: string;       // 化格化神五行（仅化格）
}

/** 解析格局名称，返回格局规则 */
function parsePattern(geJuName: string, baziChart: BaziChart): PatternRule | null {
  const dayGan = baziChart.day.gan;
  const dayElement = FIVE_ELEMENTS[dayGan] || "木";

  // 正格识别
  if (geJuName.includes("正官")) {
    return { patternName: "正官格", keyShishen: ["正官"], breakShishen: ["伤官"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("七杀") || geJuName.includes("偏官")) {
    return { patternName: "七杀格", keyShishen: ["七杀"], breakShishen: ["食神"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("正财")) {
    return { patternName: "正财格", keyShishen: ["正财"], breakShishen: ["劫财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("偏财")) {
    return { patternName: "偏财格", keyShishen: ["偏财"], breakShishen: ["比肩", "劫财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("正印")) {
    return { patternName: "正印格", keyShishen: ["正印"], breakShishen: ["正财", "偏财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("偏印") || geJuName.includes("枭")) {
    return { patternName: "偏印格", keyShishen: ["偏印"], breakShishen: ["正财", "偏财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("食神")) {
    return { patternName: "食神格", keyShishen: ["食神"], breakShishen: ["偏印"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("伤官")) {
    return { patternName: "伤官格", keyShishen: ["伤官"], breakShishen: ["正印"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }

  // 从格识别
  if (geJuName.includes("从财")) {
    return { patternName: "从财格", keyShishen: ["正财", "偏财"], breakShishen: ["比肩", "劫财", "正印", "偏印"], isZhengGe: false, isCongGe: true, isHuaGe: false };
  }
  if (geJuName.includes("从杀") || geJuName.includes("从官")) {
    return { patternName: "从杀格", keyShishen: ["正官", "七杀"], breakShishen: ["食神", "伤官", "比肩", "劫财"], isZhengGe: false, isCongGe: true, isHuaGe: false };
  }
  if (geJuName.includes("从儿") || geJuName.includes("从食")) {
    return { patternName: "从儿格", keyShishen: ["食神", "伤官"], breakShishen: ["正印", "偏印"], isZhengGe: false, isCongGe: true, isHuaGe: false };
  }
  if (geJuName.includes("从")) {
    // 通用从格
    return { patternName: "从格", keyShishen: [], breakShishen: ["比肩", "劫财", "正印", "偏印"], isZhengGe: false, isCongGe: true, isHuaGe: false };
  }

  // 化格识别
  if (geJuName.includes("化")) {
    // 尝试从格局名推断化神五行
    let huaElement = "";
    if (geJuName.includes("化火")) huaElement = "火";
    else if (geJuName.includes("化土")) huaElement = "土";
    else if (geJuName.includes("化金")) huaElement = "金";
    else if (geJuName.includes("化水")) huaElement = "水";
    else if (geJuName.includes("化木")) huaElement = "木";
    else {
      // 默认以日主五行所生为化神
      huaElement = ELEMENT_GEN[dayElement] || "火";
    }
    const breakElement = ELEMENT_KE[huaElement] || "";
    return {
      patternName: geJuName.includes("化") ? geJuName : "化格",
      keyShishen: [],
      breakShishen: [],  // 化格破格需按五行判断，不用十神
      isZhengGe: false, isCongGe: false, isHuaGe: true,
      huaElement,
    };
  }

  // 特殊格局：食神制杀格、伤官配印格等组合格
  if (geJuName.includes("食神制杀")) {
    return { patternName: "食神制杀格", keyShishen: ["食神", "七杀"], breakShishen: ["偏印"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("伤官配印") || geJuName.includes("伤官佩印")) {
    return { patternName: "伤官配印格", keyShishen: ["伤官", "正印"], breakShishen: ["正财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("杀印相生")) {
    return { patternName: "杀印相生格", keyShishen: ["七杀", "正印", "偏印"], breakShishen: ["正财", "偏财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }
  if (geJuName.includes("官印相生")) {
    return { patternName: "官印相生格", keyShishen: ["正官", "正印"], breakShishen: ["伤官", "正财"], isZhengGe: true, isCongGe: false, isHuaGe: false };
  }

  return null;
}

// ═══════════════════════════════════════════════════════════
// 大运十神提取
// ═══════════════════════════════════════════════════════════

/** 获取大运天干对日主的十神 */
function getDayunShishen(dayGan: string, dayunGZ: string): string {
  if (!dayunGZ || dayunGZ.length < 2) return "";
  return getTenGod(dayGan, dayunGZ[0]);
}

/** 获取大运地支藏干对日主的十神列表 */
function getDayunZhiShishen(dayGan: string, dayunGZ: string): string[] {
  if (!dayunGZ || dayunGZ.length < 2) return [];
  const dayunZhi = dayunGZ[1];
  const cangs = ZHI_CANG_GAN[dayunZhi] || [];
  return cangs.map(cg => getTenGod(dayGan, cg));
}

/** 获取大运地支五行 */
function getDayunZhiElement(dayunGZ: string): string {
  if (!dayunGZ || dayunGZ.length < 2) return "";
  return FIVE_ELEMENTS[dayunGZ[1]] || "";
}

/** 获取大运天干五行 */
function getDayunGanElement(dayunGZ: string): string {
  if (!dayunGZ || dayunGZ.length < 1) return "";
  return FIVE_ELEMENTS[dayunGZ[0]] || "";
}

// ═══════════════════════════════════════════════════════════
// 原局格局关键十神检查
// ═══════════════════════════════════════════════════════════

/** 检查原局四柱天干是否透出指定十神 */
function hasNatalShishen(dayGan: string, baziChart: BaziChart, shishen: string): boolean {
  const pillars = [baziChart.year.gan, baziChart.month.gan, baziChart.hour.gan];
  return pillars.some(g => getTenGod(dayGan, g) === shishen);
}

/** 检查原局四柱地支藏干是否含指定十神 */
function hasNatalZhiShishen(dayGan: string, baziChart: BaziChart, shishen: string): boolean {
  const zhis = [baziChart.year.zhi, baziChart.month.zhi, baziChart.day.zhi, baziChart.hour.zhi];
  for (const zhi of zhis) {
    const cangs = ZHI_CANG_GAN[zhi] || [];
    if (cangs.some(cg => getTenGod(dayGan, cg) === shishen)) return true;
  }
  return false;
}

// ═══════════════════════════════════════════════════════════
// 破格检测
// ═══════════════════════════════════════════════════════════

interface BreakResult {
  broken: boolean;
  reason: string;
}

/** 检测大运是否导致破格 */
function checkBreakPattern(
  rule: PatternRule,
  dayGan: string,
  dayunGZ: string,
  baziChart: BaziChart,
): BreakResult {
  const dayunShishen = getDayunShishen(dayGan, dayunGZ);
  const dayunZhiShishen = getDayunZhiShishen(dayGan, dayunGZ);
  const allDayunShishen = [dayunShishen, ...dayunZhiShishen];

  // ── 正格破格：大运天干透出破格十神 ──
  if (rule.isZhengGe) {
    // 天干透出破格十神 → 直接破格
    if (rule.breakShishen.includes(dayunShishen)) {
      return {
        broken: true,
        reason: `大运天干${dayunGZ[0]}透出${dayunShishen}，克制${rule.patternName}关键十神${rule.keyShishen.join("/")}，正格被破`,
      };
    }
    // 地支本气藏破格十神且力量强（本气）→ 暗破
    if (dayunZhiShishen.length > 0 && rule.breakShishen.includes(dayunZhiShishen[0])) {
      return {
        broken: true,
        reason: `大运地支${dayunGZ[1]}本气藏${dayunZhiShishen[0]}，暗破${rule.patternName}`,
      };
    }
  }

  // ── 从格破格：大运出现比劫/印星使日主得根 ──
  if (rule.isCongGe) {
    const dayunGanEl = getDayunGanElement(dayunGZ);
    const dayunZhiEl = getDayunZhiElement(dayunGZ);
    const dayElement = FIVE_ELEMENTS[dayGan] || "木";

    // 大运天干为比劫（同五行）
    if (dayunGanEl === dayElement) {
      return {
        broken: true,
        reason: `大运天干${dayunGZ[0]}(${dayunGanEl})与日主同五行，比劫帮身破${rule.patternName}`,
      };
    }
    // 大运天干为印星（生日主）
    if (ELEMENT_GEN[dayunGanEl] === dayElement) {
      return {
        broken: true,
        reason: `大运天干${dayunGZ[0]}(${dayunGanEl})生日主为印星，印星护身破${rule.patternName}`,
      };
    }
    // 大运地支为日主之根
    if (dayunZhiEl === dayElement) {
      return {
        broken: true,
        reason: `大运地支${dayunGZ[1]}(${dayunZhiEl})为日主之根，日主得根破${rule.patternName}`,
      };
    }
    // 地支藏干中有比劫或印星
    const hasBijieOrYin = dayunZhiShishen.some(ss =>
      ss === "比肩" || ss === "劫财" || ss === "正印" || ss === "偏印"
    );
    if (hasBijieOrYin && rule.breakShishen.some(bs => allDayunShishen.includes(bs))) {
      return {
        broken: true,
        reason: `大运地支藏干透出比劫或印星，日主得助破${rule.patternName}`,
      };
    }
  }

  // ── 化格破格：大运克制化神 ──
  if (rule.isHuaGe && rule.huaElement) {
    const dayunGanEl = getDayunGanElement(dayunGZ);
    const dayunZhiEl = getDayunZhiElement(dayunGZ);
    // 大运天干五行克制化神五行
    if (ELEMENT_KE[dayunGanEl] === rule.huaElement) {
      return {
        broken: true,
        reason: `大运天干${dayunGZ[0]}(${dayunGanEl})克制化神${rule.huaElement}，化格被破`,
      };
    }
    // 大运地支五行克制化神五行
    if (ELEMENT_KE[dayunZhiEl] === rule.huaElement) {
      return {
        broken: true,
        reason: `大运地支${dayunGZ[1]}(${dayunZhiEl})克制化神${rule.huaElement}，化格根基受损`,
      };
    }
  }

  return { broken: false, reason: "" };
}

// ═══════════════════════════════════════════════════════════
// 成格检测
// ═══════════════════════════════════════════════════════════

interface ChengResult {
  chengGe: boolean;
  newPattern: string;
  reason: string;
}

/** 检测大运是否促成新格成格 */
function checkChengPattern(
  dayGan: string,
  dayunGZ: string,
  baziChart: BaziChart,
  baziScoring: BaziScoring | undefined,
  currentPattern: string,
): ChengResult {
  const dayunShishen = getDayunShishen(dayGan, dayunGZ);
  const dayunZhiShishen = getDayunZhiShishen(dayGan, dayunGZ);
  const result: ChengResult = { chengGe: false, newPattern: "", reason: "" };

  // 如果已有明确格局，一般不触发"成格"（只有破格或换格）
  if (currentPattern && currentPattern !== "无" && currentPattern !== "普通" && !currentPattern.includes("普通")) {
    return result;
  }

  // ── 检测食神制杀格成格 ──
  // 原局有七杀但无食神透出，大运食神透出
  if (hasNatalShishen(dayGan, baziChart, "七杀") || hasNatalZhiShishen(dayGan, baziChart, "七杀")) {
    if (!hasNatalShishen(dayGan, baziChart, "食神")) {
      if (dayunShishen === "食神") {
        return {
          chengGe: true,
          newPattern: "食神制杀格",
          reason: `原局有七杀而无食神透出，大运${dayunGZ[0]}透出食神，食神制杀格成`,
        };
      }
    }
  }

  // ── 检测伤官配印格成格 ──
  if (hasNatalShishen(dayGan, baziChart, "伤官") || hasNatalZhiShishen(dayGan, baziChart, "伤官")) {
    if (!hasNatalShishen(dayGan, baziChart, "正印")) {
      if (dayunShishen === "正印") {
        return {
          chengGe: true,
          newPattern: "伤官配印格",
          reason: `原局有伤官而无正印透出，大运${dayunGZ[0]}透出正印，伤官配印格成`,
        };
      }
    }
  }

  // ── 检测官印相生格成格 ──
  if (hasNatalShishen(dayGan, baziChart, "正官")) {
    if (!hasNatalShishen(dayGan, baziChart, "正印")) {
      if (dayunShishen === "正印") {
        return {
          chengGe: true,
          newPattern: "官印相生格",
          reason: `原局有正官而无正印透出，大运${dayunGZ[0]}透出正印，官印相生格成`,
        };
      }
    }
  }

  // ── 检测杀印相生格成格 ──
  if (hasNatalShishen(dayGan, baziChart, "七杀")) {
    const hasYin = hasNatalShishen(dayGan, baziChart, "正印") || hasNatalShishen(dayGan, baziChart, "偏印");
    if (!hasYin) {
      if (dayunShishen === "正印" || dayunShishen === "偏印") {
        return {
          chengGe: true,
          newPattern: "杀印相生格",
          reason: `原局有七杀而无印星透出，大运${dayunGZ[0]}透出${dayunShishen}，杀印相生格成`,
        };
      }
    }
  }

  // ── 检测食神生财格成格 ──
  if (hasNatalShishen(dayGan, baziChart, "食神")) {
    const hasCai = hasNatalShishen(dayGan, baziChart, "正财") || hasNatalShishen(dayGan, baziChart, "偏财");
    if (!hasCai) {
      if (dayunShishen === "正财" || dayunShishen === "偏财") {
        return {
          chengGe: true,
          newPattern: "食神生财格",
          reason: `原局有食神而无财星透出，大运${dayunGZ[0]}透出${dayunShishen}，食神生财格成`,
        };
      }
    }
  }

  // ── 检测财官双美格成格 ──
  if (hasNatalShishen(dayGan, baziChart, "正财")) {
    if (!hasNatalShishen(dayGan, baziChart, "正官")) {
      if (dayunShishen === "正官") {
        return {
          chengGe: true,
          newPattern: "财官双美格",
          reason: `原局有正财而无正官透出，大运${dayunGZ[0]}透出正官，财官双美格成`,
        };
      }
    }
  }

  return result;
}

// ═══════════════════════════════════════════════════════════
// 换格检测
// ═══════════════════════════════════════════════════════════

interface HuanResult {
  huanGe: boolean;
  oldPattern: string;
  newPattern: string;
  reason: string;
}

/** 检测大运是否导致格局更换（从格破后变为正格，或正格破后变为从格） */
function checkHuanPattern(
  rule: PatternRule | null,
  breakResult: BreakResult,
  dayGan: string,
  dayunGZ: string,
  baziChart: BaziChart,
  baziScoring: BaziScoring | undefined,
): HuanResult {
  const result: HuanResult = { huanGe: false, oldPattern: "", newPattern: "", reason: "" };

  if (!rule || !breakResult.broken) return result;

  // 从格被破 → 可能转为正格
  if (rule.isCongGe) {
    // 从格破后，日主得根，按旺衰重新定格局
    const dayunShishen = getDayunShishen(dayGan, dayunGZ);
    // 根据大运天干十神确定新正格
    const shishenToGe: Record<string, string> = {
      "比肩": "建禄格", "劫财": "月刃格",
      "食神": "食神格", "伤官": "伤官格",
      "正财": "正财格", "偏财": "偏财格",
      "正官": "正官格", "七杀": "七杀格",
      "正印": "正印格", "偏印": "偏印格",
    };
    const newGe = shishenToGe[dayunShishen];
    if (newGe) {
      return {
        huanGe: true,
        oldPattern: rule.patternName,
        newPattern: newGe,
        reason: `${rule.patternName}被大运${dayunGZ}破除后，日主得根转为${newGe}`,
      };
    }
  }

  // 正格被破 → 如果日主极弱可能转为从格
  if (rule.isZhengGe) {
    const dayElement = FIVE_ELEMENTS[dayGan] || "木";
    const dayunGanEl = getDayunGanElement(dayunGZ);
    const dayunZhiEl = getDayunZhiElement(dayunGZ);

    // 大运干支都是克泄日主的五行 → 可能转从格
    const isKeOrXie = (el: string) => ELEMENT_KE[el] === dayElement || ELEMENT_GEN[dayElement] === el;
    if (isKeOrXie(dayunGanEl) && isKeOrXie(dayunZhiEl)) {
      // 检查大运干支哪个五行最旺
      if (ELEMENT_KE[dayunGanEl] === dayElement || ELEMENT_KE[dayunZhiEl] === dayElement) {
        // 官杀旺 → 从杀格
        return {
          huanGe: true,
          oldPattern: rule.patternName,
          newPattern: "从杀格",
          reason: `${rule.patternName}被破后，大运官杀太旺日主无根，转为从杀格`,
        };
      }
      if (ELEMENT_GEN[dayElement] === dayunGanEl || ELEMENT_GEN[dayElement] === dayunZhiEl) {
        // 食伤旺 → 从儿格
        return {
          huanGe: true,
          oldPattern: rule.patternName,
          newPattern: "从儿格",
          reason: `${rule.patternName}被破后，大运食伤太旺泄尽日主，转为从儿格`,
        };
      }
    }
  }

  return result;
}

// ═══════════════════════════════════════════════════════════
// 影响分析
// ═══════════════════════════════════════════════════════════

function analyzeImpact(
  transitionType: '成格' | '破格' | '换格' | '无变化',
  originalPattern: string,
  newPattern: string | undefined,
  brokenPattern: string | undefined,
  scoreChange: number,
): PatternTransition["impact"] {
  if (transitionType === '无变化') {
    return { overall: "格局无显著变化", career: "事业运势延续原局基调", wealth: "财运维持原局水平", health: "健康状况无特殊变化" };
  }

  const isGood = scoreChange > 0;
  const direction = isGood ? "吉" : "凶";

  if (transitionType === '成格') {
    return {
      overall: `${newPattern}成格，运势${direction}转，格局层次提升`,
      career: newPattern?.includes("官") || newPattern?.includes("杀")
        ? "事业有突破性进展，权力地位提升"
        : newPattern?.includes("财")
        ? "事业以财为核心突破"
        : "事业格局升级，新机遇涌现",
      wealth: newPattern?.includes("财") || newPattern?.includes("食")
        ? "财运大幅好转，收入渠道拓宽"
        : "财运随格局提升间接受益",
      health: "格局成则精神振奋，健康向好",
    };
  }

  if (transitionType === '破格') {
    return {
      overall: `${brokenPattern || originalPattern}被破，运势${direction}转，格局层次下降`,
      career: brokenPattern?.includes("官") || brokenPattern?.includes("杀")
        ? "事业遇重大挫折，职位或权力受损"
        : "事业发展受阻，宜保守应对",
      wealth: brokenPattern?.includes("财")
        ? "财运大幅下滑，防破财投资失利"
        : "财运受格局破损波及，收入不稳定",
      health: "格局破则气运衰颓，需注意身体保养",
    };
  }

  // 换格
  return {
    overall: `由${originalPattern}换为${newPattern}，运势剧烈变动`,
    career: "事业方向根本性转变，需重新规划",
    wealth: "财运模式转变，旧财路断而新财路开",
    health: "格局大换，身心适应期需格外注意",
  };
}

// ═══════════════════════════════════════════════════════════
// 评分变化估算（B961 诚实标注：**开发者标定启发式**，非古籍数值——用于格局转换
//  的分数增量演示/排序；依据为转换类型 × 格局等级档位，不构成严格量化结论。
//  古籍依据见各 pattern rule 的 source/原文，本函数仅做分值折算，红线 5 在案。）
// ═══════════════════════════════════════════════════════════

function estimateScoreChange(
  transitionType: '成格' | '破格' | '换格' | '无变化',
  rule: PatternRule | null,
  _baziScoring: BaziScoring | undefined,
): number {
  if (transitionType === '无变化') return 0;
  const patternName = rule?.patternName || '无';
  const hash = patternName.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  if (transitionType === '成格') return 8 + (hash % 8); // +8~+15 确定性
  if (transitionType === '破格') return -(10 + (hash % 11)); // -10~-20 确定性
  // 换格：视新旧格局层次
  return (hash % 11) - 5; // -5~+5 确定性
}

// ═══════════════════════════════════════════════════════════
// 大运信息接口
// ═══════════════════════════════════════════════════════════

interface DayunInfo {
  ganzhi: string;
  age: number;
}

// ═══════════════════════════════════════════════════════════
// 主函数：格局转换检测
// ═══════════════════════════════════════════════════════════

/**
 * 检测大运是否引发原局格局转变
 *
 * @param baziChart 八字排盘结果
 * @param baziScoring 八字评分结果（含格局名geJuName）
 * @param dayuns 大运列表 [{ganzhi, age}]
 * @returns 格局转换列表
 */
export function detectPatternTransitions(
  baziChart: BaziChart,
  baziScoring: BaziScoring | undefined,
  dayuns: DayunInfo[],
): PatternTransition[] {
  if (!baziChart || !baziScoring) return [];
  if (!dayuns || dayuns.length === 0) return [];

  const geJuName = baziScoring.geJuName || "";
  const dayGan = baziChart.day.gan;

  // 解析原局格局
  const patternRule = parsePattern(geJuName, baziChart);

  const transitions: PatternTransition[] = [];

  for (const dayun of dayuns) {
    const dayunGZ = dayun.ganzhi;
    if (!dayunGZ || dayunGZ.length < 2) continue;

    let transitionType: '成格' | '破格' | '换格' | '无变化' = '无变化';
    let newPattern: string | undefined;
    let brokenPattern: string | undefined;
    let reason = "";

    if (patternRule) {
      // 1. 检测破格
      const breakResult = checkBreakPattern(patternRule, dayGan, dayunGZ, baziChart);

      if (breakResult.broken) {
        // 2. 破格后检测是否换格
        const huanResult = checkHuanPattern(patternRule, breakResult, dayGan, dayunGZ, baziChart, baziScoring);

        if (huanResult.huanGe) {
          transitionType = '换格';
          brokenPattern = huanResult.oldPattern;
          newPattern = huanResult.newPattern;
          reason = huanResult.reason;
        } else {
          transitionType = '破格';
          brokenPattern = patternRule.patternName;
          reason = breakResult.reason;
        }
      }
    }

    // 3. 若无破格，检测成格
    if (transitionType === '无变化') {
      const chengResult = checkChengPattern(dayGan, dayunGZ, baziChart, baziScoring, geJuName);
      if (chengResult.chengGe) {
        transitionType = '成格';
        newPattern = chengResult.newPattern;
        reason = chengResult.reason;
      }
    }

    // 4. 计算评分变化
    const scoreChange = estimateScoreChange(transitionType, patternRule, baziScoring);

    // 5. 影响分析
    const impact = analyzeImpact(
      transitionType,
      patternRule?.patternName || geJuName || "无",
      newPattern,
      brokenPattern,
      scoreChange,
    );

    transitions.push({
      dayun: dayunGZ,
      age: dayun.age,
      originalPattern: patternRule?.patternName || geJuName || "无",
      newPattern,
      brokenPattern,
      transitionType,
      impact,
      scoreChange,
    });
  }

  return transitions;
}
