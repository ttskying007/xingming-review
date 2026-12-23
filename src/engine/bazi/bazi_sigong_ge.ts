/**
 * B1657 四宫全格（神峰通考·万尚书琼玑三盘赋 L1697）
 * 语证：「寅申巳亥兼全，位至三公之列；子午卯酉全备，职封一品之官。」
 * 判据（结构化、组合型）：
 *   - 四生全：年月日时四支恰含寅/申/巳/亥各一（兼全）
 *   - 四正全：年月日时四支恰含子/午/卯/酉各一（全备）
 * 二者互斥（一支不同集），天然不可能同时命中；命中任一即贵格。
 * 原文两句皆为「全备+贵断」结构，无反向句、无运级句——无登记项。
 */
import type { BaziChart } from "./bazi_engine.ts";

export interface SigongRule {
  id: string;
  hit: boolean;
  verdict: string;
  reason: string;
  citation: string;
}

export interface SigongResult {
  ruleBasis: string;
  rules: SigongRule[];
  coverageNote: string;
}

const SISHENG = ["寅", "申", "巳", "亥"];
const SIZHENG = ["子", "午", "卯", "酉"];

export function assessSigongGe(chart: BaziChart): SigongResult {
  const zhi = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const rules: SigongRule[] = [];

  // 1. 四生全（寅申巳亥兼全）
  {
    const hit = SISHENG.every((x) => zhi.includes(x));
    rules.push({
      id: "四生全三公",
      hit,
      verdict: hit ? "寅申巳亥兼全，位至三公之列（positive）" : "不构成",
      reason: hit
        ? "四柱地支寅申巳亥全（四生之局全备）"
        : `四支=[${zhi.join("")}]（需含寅申巳亥各一）`,
      citation: "L1697",
    });
  }

  // 2. 四正全（子午卯酉全备）
  {
    const hit = SIZHENG.every((x) => zhi.includes(x));
    rules.push({
      id: "四正全一品",
      hit,
      verdict: hit ? "子午卯酉全备，职封一品之官（positive）" : "不构成",
      reason: hit
        ? "四柱地支子午卯酉全（四正之位全备）"
        : `四支=[${zhi.join("")}]（需含子午卯酉各一）`,
      citation: "L1697",
    });
  }

  return {
    ruleBasis: "神峰通考·万尚书琼玑三盘赋",
    rules,
    coverageNote:
      "两句均为「四支全备→贵断」正向结构；「用物清纯为德秀之名」德秀贵人与现有 shensha 德秀重叠不重复实装；「六壬趋艮/六甲趋乾/飞天禄马/拱禄」等专格与现有格局引擎重叠登记；崖泉赋（L1703 起）句子多为复合断语（身强弱+财官+运级缠绕），逐句判据表待后续批次分批结构化。",
  };
}
