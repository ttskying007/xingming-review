/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 六爻旺衰与应期分析引擎（G7.3 深化）
 *
 * 1) 旺衰曲线：以月建（权 50%）+ 日辰（权 35%）对每爻地支的五行生克为核心，
 *    叠加持世/动爻/空亡/月破/日冲等状态修正，输出 0-100 旺衰分与「旺相休囚死」等级。
 *    古籍依据：《卜筮正宗·辟旺相休囚死例》月令法 + 《增删卜易》日辰生克法。
 * 2) 应期分析：动爻以「逢值 / 逢冲 / 逢合」三法，从起卦时刻起逐日扫描最近 60 天，
 *    输出最近应期日期与类型（《增删卜易·应期章》）。
 */

import type { LiuyaoChart } from "./liuyao_engine.ts";
import type { ClassicEvidence } from "../common/classic_rule_engine.ts";
import { evaluateLiuyaoClassics } from "./liuyao_classic_link.ts";
import { getDayGanZhi } from "./liuyao_engine.ts";
import { CLASH_MAP } from "../constants.ts";
import {
  SHENG_MAP,
  KE_MAP,
  elementThatGeneratesMe,
  elementThatOvercomesMe,
} from "../bazi/bazi_wuxing_utils.ts";
import { CODE_TO_TRIGRAM, trigramNameOfCode, NAYIN_ZHI, NAYIN_ZHI_UPPER } from "./hexagram_data.ts";

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

/** 旺衰等级（旺相休囚死，取自月令法） */
export type WangshuaiLevel = "旺" | "相" | "休" | "囚" | "死";

export interface YaoWangshuai {
  position: number;          // 0-5（初爻→上爻）
  diZhi: string;
  liuQin: string;
  score: number;             // 0-100
  level: WangshuaiLevel;
  /** 分项依据（供 UI 提示） */
  reasons: string[];
}

export type YingqiType = "逢值" | "逢冲" | "逢合";

export interface YingqiPoint {
  yaoPosition: number;
  diZhi: string;
  type: YingqiType;
  /** 应期日期（本地时区） */
  date: Date;
  /** 距起卦时刻的天数 */
  days: number;
}

export interface WangshuaiAnalysis {
  yaoList: YaoWangshuai[];
  /** 六爻旺衰曲线（0-100，按初→上） */
  curve: number[];
  yingqi: YingqiPoint[];
  /** 六合地支表（子丑合、寅亥合…），供前端展示 */
  summary: string;
  /** Phase C：古籍条文证据链（黄金策/增删卜易；无命中时缺省） */
  classicAdjustment?: {
    netAdjustment: number;
    evidences: ClassicEvidence[];
  };
}

// ═══════════════════════════════════════════
// 五行生克
// ═══════════════════════════════════════════

const BRANCH_ELEMENT: Record<string, string> = {
  子: "水", 丑: "土", 寅: "木", 卯: "木", 辰: "土", 巳: "火",
  午: "火", 未: "土", 申: "金", 酉: "金", 戌: "土", 亥: "水",
};

/** 六合（子丑合、寅亥合、卯戌合、辰酉合、巳申合、午未合） */
const SIX_COMBINE: Record<string, string> = {
  子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯",
  辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午",
};

/** 月建/日辰生克得分：生我/比和/我克/我生/克我 */
function shengkeScore(yaoElement: string, yueElement: string): { score: number; label: string } {
  if (yueElement === yaoElement) return { score: 12, label: "比和" };
  if (elementThatGeneratesMe(yaoElement) === yueElement) return { score: 20, label: "生我" };
  if (KE_MAP[yaoElement] === yueElement) return { score: 8, label: "我克" };
  if (SHENG_MAP[yaoElement] === yueElement) return { score: -6, label: "我生(泄)" };
  if (elementThatOvercomesMe(yaoElement) === yueElement) return { score: -15, label: "克我" };
  return { score: 0, label: "无涉" };
}

// ═══════════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════════

/**
 * 六爻旺衰曲线 + 应期分析
 * @param chart 六爻排盘结果（含月建/日辰/动爻）
 */
export function analyzeWangshuai(chart: LiuyaoChart): WangshuaiAnalysis {
  // B3952：月建/日辰五行查不到 ⇒ **空串**（旧写法 `|| "土"` 会让未知支按土参与 shengkeScore：
  // 比和 +12 / 生我 +20 / 克我 −15，直接改旺衰曲线与应期）
  const monthElement = BRANCH_ELEMENT[chart.monthBranch] || "";
  const dayElement = BRANCH_ELEMENT[chart.dayBranch] || "";

  // 变卦序列：动爻翻转阴阳，用于重建变卦
  const bianYinYangSeq = chart.yaoLines.map((y) =>
    y.isDong && y.bianYinYang ? y.bianYinYang : y.yinYang
  );
  const lowerCode =
    (bianYinYangSeq[0] === "yang" ? 1 : 0) |
    ((bianYinYangSeq[1] === "yang" ? 1 : 0) << 1) |
    ((bianYinYangSeq[2] === "yang" ? 1 : 0) << 2);
  const upperCode =
    (bianYinYangSeq[3] === "yang" ? 1 : 0) |
    ((bianYinYangSeq[4] === "yang" ? 1 : 0) << 1) |
    ((bianYinYangSeq[5] === "yang" ? 1 : 0) << 2);
  // B3952：改走唯一入口（查不到 ⇒ null），下面按"无变卦"处理，不再兜成坤卦
  const lowerName = trigramNameOfCode(lowerCode);
  const upperName = trigramNameOfCode(upperCode);

  const yaoList: YaoWangshuai[] = chart.yaoLines.map((y, i) => {
    // B3952：任一五行未解析 ⇒ 该爻**不做生克评分**（记 0 分并写明），不再按土算
    const yaoElement = BRANCH_ELEMENT[y.diZhi] || "";
    const reasons: string[] = [];
    let score = 0;

    const skResolved = !!yaoElement && !!monthElement && !!dayElement;
    // 月建（权 50%）
    if (skResolved) {
      const m = shengkeScore(yaoElement, monthElement);
      score += m.score;
      reasons.push(`月建${chart.monthBranch}（${monthElement}）${m.label} ${m.score >= 0 ? "+" : ""}${m.score}`);
    } else {
      reasons.push(`五行未解析（爻/月建/日辰），生克不作评分`);
    }

    // 日辰（权 35%）
    if (skResolved) {
      const d = shengkeScore(yaoElement, dayElement);
      score += d.score;
      reasons.push(`日辰${chart.dayBranch}（${dayElement}）${d.label} ${d.score >= 0 ? "+" : ""}${d.score}`);
    }

    // 状态修正
    if (y.isShiYao) {
      score += 4;
      reasons.push("持世 +4");
    }
    if (y.isDong) {
      score += 6;
      reasons.push("动爻 +6");
      // 变爻回头生克：变卦同爻位地支五行
      const isUpper = i >= 3;
      const localPos = isUpper ? i - 3 : i;
      const zhiTable = isUpper ? NAYIN_ZHI_UPPER : NAYIN_ZHI;
      // B3952：上下卦名未解析（null）或地支五行缺表 ⇒ 跳过"变爻回头生克"，不再按土算
      const bianGuaName = isUpper ? upperName : lowerName;
      const bianZhi = bianGuaName ? zhiTable[bianGuaName]?.[localPos] : undefined;
      const bianElement = bianZhi ? BRANCH_ELEMENT[bianZhi] || "" : "";
      if (bianZhi && bianElement) {
        if (elementThatGeneratesMe(yaoElement) === bianElement) {
          score += 8;
          reasons.push(`变出${bianZhi}回头生 +8`);
        } else if (elementThatOvercomesMe(yaoElement) === bianElement) {
          score -= 10;
          reasons.push(`变出${bianZhi}回头克 -10`);
        }
      }
    }
    if (y.isKongWang) {
      score -= 18;
      reasons.push("空亡 -18");
    }
    if (y.isYuePo) {
      score -= 20;
      reasons.push(`月破（冲${chart.monthBranch}） -20`);
    }
    if (y.isRiChong) {
      score -= 8;
      reasons.push(`日冲（冲${chart.dayBranch}） -8`);
    }

    const clamped = Math.max(0, Math.min(100, score));
    const level: WangshuaiLevel = clamped >= 75 ? "旺" : clamped >= 60 ? "相" : clamped >= 45 ? "休" : clamped >= 30 ? "囚" : "死";
    return { position: y.position, diZhi: y.diZhi, liuQin: y.liuQin, score: clamped, level, reasons };
  });

  // 应期：动爻逢值/逢冲/逢合（《增删卜易·应期章》）
  const yingqi: YingqiPoint[] = [];
  const start = new Date(chart.castTime);
  start.setHours(0, 0, 0, 0);

  for (const y of chart.yaoLines) {
    if (!y.isDong) continue;
    const targets: { type: YingqiType; zhi: string }[] = [
      { type: "逢值", zhi: y.diZhi },
      { type: "逢冲", zhi: CLASH_MAP[y.diZhi] ?? "" },
      { type: "逢合", zhi: SIX_COMBINE[y.diZhi] ?? "" },
    ].filter((t) => !!t.zhi) as { type: YingqiType; zhi: string }[];

    let best: { type: YingqiType; date: Date; days: number } | null = null;
    for (let offset = 0; offset < 60; offset++) {
      const probe = new Date(start);
      probe.setDate(start.getDate() + offset);
      const gz = getDayGanZhi(probe);
      for (const t of targets) {
        if (gz.zhi === t.zhi) {
          best = { type: t.type, date: new Date(probe), days: offset };
          break;
        }
      }
      if (best) break;
    }
    if (best) {
      yingqi.push({
        yaoPosition: y.position,
        diZhi: y.diZhi,
        type: best.type,
        date: best.date,
        days: best.days,
      });
    }
  }
  yingqi.sort((a, b) => a.days - b.days);

  const activeCount = chart.yaoLines.filter((y) => y.isDong).length;
  const summary =
    yingqi.length > 0
      ? `动爻 ${activeCount} 处，最近应期：${yingqi
          .map(
            (p) =>
              `${["初", "二", "三", "四", "五", "上"][p.yaoPosition]}爻${p.diZhi}${p.type}（${p.days} 日后）`,
          )
          .join("；")}。应期以逢值、逢冲、逢合三法取最近者。`
      : activeCount > 0
      ? `动爻 ${activeCount} 处，60 日内未见逢值/逢冲/逢合之应期，宜静观其变。`
      : "卦静无动，无应期可断；所占之事可另起一卦再占。";

  // ═══ Phase C 古籍条文接线：黄金策/增删卜易证据链并入分析结果 ═══
  // 六爻无聚合评分对象，以 classicAdjustment 字段随分析输出供报告/AI 消费；
  // 无命中时字段不落盘，行为与既有完全一致
  let classicAdjustment: WangshuaiAnalysis["classicAdjustment"];
  try {
    const classic = evaluateLiuyaoClassics(chart);
    if (classic.evidences.length > 0) {
      classicAdjustment = {
        netAdjustment: Math.max(-20, Math.min(20, classic.netAdjustment)),
        evidences: classic.evidences,
      };
    }
  } catch (err) {
    console.warn('[Liuyao] 古籍证据链评估失败，已跳过：', err);
  }

  return {
    yaoList,
    curve: yaoList.map((y) => y.score),
    yingqi,
    summary,
    classicAdjustment,
  };
}

/** 六合表导出（供测试与 UI 展示） */
export function getSixCombine(zhi: string): string | undefined {
  return SIX_COMBINE[zhi];
}

/**
 * 地支五行导出（供 UI 展示）
 *
 * B3952：查不到 ⇒ **空串**（旧写法 `|| "土"` 会让未知支在界面上显示成「土」，进而取"土"的配色与释义）。
 * 调用方（面板）应在空串时走中性色，而不是假装是土。
 */
export function getBranchElement(zhi: string): string {
  return BRANCH_ELEMENT[zhi] ?? "";
}
