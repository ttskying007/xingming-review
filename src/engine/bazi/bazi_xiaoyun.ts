/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字小运/童限引擎 (Xiaoyun / Childhood Luck Engine)
 *
 * 小运又称童限，是推算儿童时期（未交大运前）运势的方法。
 *
 * 核心规则（源自《三命通会》）：
 *   1. 以时柱干支为基准
 *   2. 阳男阴女顺行（从时柱下一干支起1岁）
 *   3. 阴男阳女逆行（从时柱上一干支起1岁）
 *   4. 每岁一柱，覆盖1岁至起大运年龄
 *
 * 童限补充：
 *   - 童限重在看幼年健康、灾厄、父母缘
 *   - 小运干支与年柱天冲地冲 → 幼年有灾
 *   - 小运干支与日柱相合 → 幼年平安
 *   - 小运逢空亡 → 该年体弱
 *
 * 整合入口：bazi_scoring.ts calculateBaziScoring()
 */

import {
  type BaziChart,
  get60Ganzhi,
  findGanzhiIndex,
  getTenGod,
  ZHI_CANG_GAN,
  getGanzhiEmpty,
} from "./bazi_engine.ts";
import { getElement, generates, overcomes } from "./bazi_wuxing_utils.ts";
import { CLASH_MAP } from "../constants.ts";

// ============================================================
// 接口定义
// ============================================================

/** 单岁小运 */
export interface XiaoyunEntry {
  /** 虚岁 */
  age: number;
  /** 小运干支 */
  ganzhi: string;
  /** 天干 */
  gan: string;
  /** 地支 */
  zhi: string;
  /** 天干十神 */
  tenGodGan: string;
  /** 地支藏干主气十神 */
  tenGodZhi: string;
  /** 小运五行 */
  elementGan: string;
  elementZhi: string;
  /** 与年柱关系 */
  relationWithYear: string;
  /** 与日柱关系 */
  relationWithDay: string;
  /** 该年吉凶评分 (0-100) */
  score: number;
  /** 断语 */
  reading: string;
}

/** 小运/童限完整结果 */
export interface XiaoyunResult {
  /** 起运方向（顺/逆） */
  direction: "顺" | "逆";
  /** 时柱干支（小运基准） */
  hourGanzhi: string;
  /** 起大运年龄 */
  dayunStartAge: number;
  /** 小运序列（1岁至起大运年龄） */
  entries: XiaoyunEntry[];
  /** 童限总评分 */
  overallScore: number;
  /** 童限总论 */
  summary: string;
  /** 关键年份提示 */
  keyAges: { age: number; warning: string }[];
}

// ============================================================
// 六合表
// ============================================================

const LIUHE_MAP: Record<string, string> = {
  '子': '丑', '丑': '子',
  '寅': '亥', '亥': '寅',
  '卯': '戌', '戌': '卯',
  '辰': '酉', '酉': '辰',
  '巳': '申', '申': '巳',
  '午': '未', '未': '午',
};

// ============================================================
// 关系判定
// ============================================================

/**
 * 判断两个地支的关系
 */
function getZhiRelation(zhi1: string, zhi2: string): string {
  if (zhi1 === zhi2) return '伏吟';
  if (CLASH_MAP[zhi1] === zhi2) return '六冲';
  if (LIUHE_MAP[zhi1] === zhi2) return '六合';
  return '';
}

/**
 * 判断两个天干的关系
 */
function getGanRelation(gan1: string, gan2: string): string {
  const el1 = getElement(gan1);
  const el2 = getElement(gan2);
  if (el1 === el2) return '比和';
  if (generates(el1, el2)) return '相生';
  if (generates(el2, el1)) return '受生';
  if (overcomes(el1, el2)) return '相克';
  if (overcomes(el2, el1)) return '受克';
  return '';
}

/**
 * 综合判断小运干支与目标柱的关系
 */
function getRelationDesc(xyGan: string, xyZhi: string, targetGan: string, targetZhi: string): string {
  const ganRel = getGanRelation(xyGan, targetGan);
  const zhiRel = getZhiRelation(xyZhi, targetZhi);
  const parts: string[] = [];
  if (ganRel) parts.push(`天干${ganRel}`);
  if (zhiRel) parts.push(`地支${zhiRel}`);
  return parts.length > 0 ? parts.join('，') : '无特殊关系';
}

// ============================================================
// 单岁评分
// ============================================================

/**
 * 计算单岁小运吉凶
 */
function calcAgeScore(
  xyGan: string, xyZhi: string,
  yearGan: string, yearZhi: string,
  dayGan: string, dayZhi: string,
): { score: number; reading: string } {
  let score = 60; // 基础分
  const notes: string[] = [];

  // 1. 与年柱关系（年柱代表父母、祖先）
  const yearGanRel = getGanRelation(xyGan, yearGan);
  const yearZhiRel = getZhiRelation(xyZhi, yearZhi);

  if (yearZhiRel === '六冲') {
    score -= 15;
    notes.push('小运冲年，幼年不安');
  }
  if (yearZhiRel === '六合') {
    score += 10;
    notes.push('小运合年，家和万事兴');
  }
  if (yearGanRel === '受克') {
    score -= 8;
    notes.push('小运天干克年干，与长辈不和');
  }
  if (yearGanRel === '受生') {
    score += 8;
    notes.push('小运天干受年干之生，得父母庇护');
  }

  // 2. 与日柱关系（日柱代表自身）
  const dayGanRel = getGanRelation(xyGan, dayGan);
  const dayZhiRel = getZhiRelation(xyZhi, dayZhi);

  if (dayZhiRel === '六冲') {
    score -= 12;
    notes.push('小运冲日，自身动荡');
  }
  if (dayZhiRel === '六合') {
    score += 12;
    notes.push('小运合日，身心安泰');
  }
  if (dayGanRel === '受生') {
    score += 10;
    notes.push('小运生身，得助益');
  }
  if (dayGanRel === '受克') {
    score -= 10;
    notes.push('小运克身，易有灾病');
  }

  // 3. 空亡（B320 补全，头注声明但旧版未实装）：以日柱查六甲空亡，
  // 小运地支落入空亡 → 该年体弱（通行子平技法 developer_note，
  // 古籍无数值明文，权重系经验量化）
  if (getGanzhiEmpty(dayGan, dayZhi).includes(xyZhi)) {
    score -= 8;
    notes.push('小运落空亡，该年体弱多病');
  }

  // 4. 天干地支自身关系
  const xyElGan = getElement(xyGan);
  const xyElZhi = getElement(xyZhi);
  if (generates(xyElZhi, xyElGan)) {
    score += 5;
    notes.push('运支生运干，内气充盈');
  }
  if (overcomes(xyElZhi, xyElGan)) {
    score -= 5;
    notes.push('运支克运干，内气相伐');
  }

  score = Math.max(0, Math.min(100, score));

  // 生成断语
  let reading: string;
  if (score >= 80) {
    reading = notes.length > 0 ? notes.join('；') : '小运平稳，幼年吉祥';
  } else if (score >= 60) {
    reading = notes.length > 0 ? notes.join('；') : '小运平平，无大碍';
  } else if (score >= 40) {
    reading = notes.length > 0 ? notes.join('；') : '小运欠佳，宜注意健康';
  } else {
    reading = notes.length > 0 ? notes.join('；') : '小运不佳，幼年多有波折';
  }

  return { score, reading };
}

// ============================================================
// 主函数
// ============================================================

/**
 * 计算八字小运/童限
 *
 * @param chart 八字排盘数据（BaziChart）
 * @returns 小运/童限完整分析结果
 */
export function calculateXiaoyun(chart: BaziChart): XiaoyunResult {
  const direction = chart.luckDirection;
  const hourGanzhi = chart.hour.ganzhi;
  const dayunStartAge = Math.max(1, Math.round(chart.luckStartAge));

  // 时柱在60甲子中的索引
  const hourIdx = findGanzhiIndex(hourGanzhi);

  // 生成小运序列（1岁到起大运年龄前1岁）
  const entries: XiaoyunEntry[] = [];
  const yearGan = chart.year.gan;
  const yearZhi = chart.year.zhi;
  const dayGan = chart.day.gan;
  const dayZhi = chart.day.zhi;

  const keyAges: { age: number; warning: string }[] = [];
  let totalScore = 0;

  for (let age = 1; age < dayunStartAge; age++) {
    const shift = direction === '顺' ? age : -age;
    const xyIdx = (hourIdx + shift + 60) % 60;
    const ganzhi = get60Ganzhi(xyIdx);
    const gan = ganzhi[0];
    const zhi = ganzhi[1];

    const tenGodGan = getTenGod(dayGan, gan);
    const zhiCangGan = ZHI_CANG_GAN[zhi];
    const tenGodZhi = zhiCangGan && zhiCangGan.length > 0
      ? getTenGod(dayGan, zhiCangGan[0])
      : '';

    const elementGan = getElement(gan);
    const elementZhi = getElement(zhi);

    const relationWithYear = getRelationDesc(gan, zhi, yearGan, yearZhi);
    const relationWithDay = getRelationDesc(gan, zhi, dayGan, dayZhi);

    const { score, reading } = calcAgeScore(gan, zhi, yearGan, yearZhi, dayGan, dayZhi);

    entries.push({
      age, ganzhi, gan, zhi,
      tenGodGan, tenGodZhi,
      elementGan, elementZhi,
      relationWithYear, relationWithDay,
      score, reading,
    });

    totalScore += score;

    // 关键年份检测
    const yearZhiRel = getZhiRelation(zhi, yearZhi);
    const dayZhiRel = getZhiRelation(zhi, dayZhi);
    if (yearZhiRel === '六冲' && dayZhiRel === '六冲') {
      keyAges.push({ age, warning: `${age}岁小运与年日双冲，大凶之象，须防意外灾厄` });
    } else if (yearZhiRel === '六冲') {
      keyAges.push({ age, warning: `${age}岁小运冲年柱，注意家中变故或自身健康` });
    } else if (dayZhiRel === '六冲') {
      keyAges.push({ age, warning: `${age}岁小运冲日柱，注意身体或情绪波动` });
    }
  }

  // 总评分
  const overallScore = entries.length > 0
    ? Math.round(totalScore / entries.length)
    : 60;

  // 总论
  let summary: string;
  if (overallScore >= 75) {
    summary = `童限整体平稳（均分${overallScore}），幼年顺遂，父母无忧，${direction === '顺' ? '顺' : '逆'}行小运从时柱${hourGanzhi}起`;
  } else if (overallScore >= 55) {
    summary = `童限尚可（均分${overallScore}），幼年虽有波折但无大碍，${direction === '顺' ? '顺' : '逆'}行小运从时柱${hourGanzhi}起`;
  } else {
    summary = `童限多波折（均分${overallScore}），幼年宜多加呵护，注意健康与安全，${direction === '顺' ? '顺' : '逆'}行小运从时柱${hourGanzhi}起`;
  }

  if (keyAges.length > 0) {
    summary += `。共有${keyAges.length}个关键年份需特别注意`;
  }

  return {
    direction,
    hourGanzhi,
    dayunStartAge,
    entries,
    overallScore,
    summary,
    keyAges,
  };
}
