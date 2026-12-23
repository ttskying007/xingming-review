/**
 * 姓名学分析引擎
 *
 * 基于五格剖象法（天格、人格、地格、外格、总格）+ 81数理 + 三才配置
 * 结合八字用神进行综合分析
 */

import {
  KANGXI_STROKES,
  getKangxiStrokes,
  isCompoundSurname,
  COMPOUND_SURNAMES,
} from './kangxi_strokes';
import {
  getMath81Entry,
  getLuckScore,
  getNumberElement,
  LUCK_LABELS,
  type LuckLevel,
  type Math81Entry,
} from './math81';
import {
  getSancaiConfig,
  strokesToElement,
  ELEMENT_COLORS,
  ELEMENT_ICONS,
  type SancaiEntry,
} from './sancai';
import { evaluateXingmingClassics } from './xingming_classic_link.ts';

// ============ 类型定义 ============

export interface NameAnalysisInput {
  surname: string; // 姓（1-2字）
  givenName: string; // 名（1-2字）
  gender: 'male' | 'female';
  baziYongShen?: string[]; // 八字用神五行，如['金', '水']
}

export interface GeResult {
  strokes: number;
  math: number; // 数理数（取81数理表中的值）
  luck: LuckLevel;
  luckLabel: string;
  meaning: string;
  name: string; // 数理名称
  element: string; // 五行
  keywords: string[];
}

export interface WuGeResult {
  tianGe: GeResult;
  renGe: GeResult;
  diGe: GeResult;
  waiGe: GeResult;
  zongGe: GeResult;
  sanCai: SancaiEntry;
  overallScore: number;
  wuxingBalance: Record<string, number>;
  yongShenMatch: number; // 与八字用神匹配度 0-100
  yongShenAnalysis?: string;
}

export interface StrokeInfo {
  char: string;
  strokes: number;
  element: string;
}

export interface NameAnalysisResult {
  input: NameAnalysisInput;
  isCompoundSurname: boolean;
  surnameChars: StrokeInfo[];
  givenNameChars: StrokeInfo[];
  totalStrokes: number;
  wuge: WuGeResult;
  suggestions: string[];
  /** Phase C：古籍条文调整量（限幅 ±5；仅命中时存在） */
  classicAdjustment?: number;
}

// ============ 核心计算函数 ============

/**
 * 获取汉字康熙笔画和五行
 */
function getCharInfo(char: string): StrokeInfo {
  const strokes = getKangxiStrokes(char);
  return {
    char,
    strokes,
    element: strokesToElement(strokes),
  };
}

/**
 * 将笔画数转为数理数（1-81循环）
 */
function toMathNumber(strokes: number): number {
  if (strokes <= 0) return 1;
  if (strokes <= 81) return strokes;
  return strokes % 81 === 0 ? 81 : strokes % 81;
}

/**
 * 根据笔画数获取格的完整信息
 */
function buildGeResult(strokes: number): GeResult {
  const mathNum = toMathNumber(strokes);
  const entry: Math81Entry = getMath81Entry(mathNum);
  return {
    strokes,
    math: mathNum,
    luck: entry.luck,
    luckLabel: LUCK_LABELS[entry.luck],
    meaning: entry.meaning,
    name: entry.name,
    element: entry.element,
    keywords: entry.keywords,
  };
}

/**
 * 计算五格
 *
 * 规则（单姓单名/单姓双名/复姓单名/复姓双名）：
 * - 天格 = 姓笔画+1（单姓）/ 姓总笔画（复姓）
 * - 人格 = 姓末字+名首字笔画
 * - 地格 = 名总笔画+1（单名）/ 名总笔画（双名）
 * - 外格 = 总笔画-人格+1
 * - 总格 = 姓名总笔画
 */
export function calculateWuge(
  surnameChars: StrokeInfo[],
  givenNameChars: StrokeInfo[],
  isCompound: boolean,
): {
  tianGe: GeResult;
  renGe: GeResult;
  diGe: GeResult;
  waiGe: GeResult;
  zongGe: GeResult;
} {
  const surnameStrokes = surnameChars.reduce((s, c) => s + c.strokes, 0);
  const givenStrokes = givenNameChars.reduce((s, c) => s + c.strokes, 0);
  const totalStrokes = surnameStrokes + givenStrokes;

  // 天格
  const tianGeStrokes = isCompound
    ? surnameStrokes // 复姓：姓总笔画
    : surnameStrokes + 1; // 单姓：姓笔画+1

  // 人格 = 姓末字 + 名首字
  const surnameLast = surnameChars[surnameChars.length - 1].strokes;
  const givenFirst = givenNameChars[0].strokes;
  const renGeStrokes = surnameLast + givenFirst;

  // 地格
  const diGeStrokes = givenNameChars.length === 1
    ? givenStrokes + 1 // 单名：名总笔画+1
    : givenStrokes; // 双名：名总笔画

  // 外格 = 总格 - 人格 + 1
  const waiGeStrokes = totalStrokes - renGeStrokes + 1;

  // 总格 = 姓名总笔画
  const zongGeStrokes = totalStrokes;

  return {
    tianGe: buildGeResult(tianGeStrokes),
    renGe: buildGeResult(renGeStrokes),
    diGe: buildGeResult(diGeStrokes),
    waiGe: buildGeResult(waiGeStrokes),
    zongGe: buildGeResult(zongGeStrokes),
  };
}

/**
 * 计算五行平衡度
 */
function calculateWuxingBalance(wuge: {
  tianGe: GeResult;
  renGe: GeResult;
  diGe: GeResult;
  waiGe: GeResult;
  zongGe: GeResult;
}): Record<string, number> {
  const balance: Record<string, number> = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
  const ges = [wuge.tianGe, wuge.renGe, wuge.diGe, wuge.waiGe, wuge.zongGe];
  for (const ge of ges) {
    const el = ge.element;
    if (balance[el] !== undefined) {
      balance[el]++;
    }
  }
  return balance;
}

/**
 * 计算与八字用神的匹配度
 */
function calculateYongShenMatch(
  wuge: { tianGe: GeResult; renGe: GeResult; diGe: GeResult; waiGe: GeResult; zongGe: GeResult },
  sanCai: SancaiEntry,
  baziYongShen?: string[],
): { match: number; analysis?: string } {
  if (!baziYongShen || baziYongShen.length === 0) {
    return { match: -1, analysis: undefined };
  }

  const balance = calculateWuxingBalance(wuge);
  let matchScore = 0;
  let maxScore = 0;

  const analysisParts: string[] = [];

  // 人格最重要，权重最高
  const weights: { ge: GeResult; weight: number; name: string }[] = [
    { ge: wuge.renGe, weight: 35, name: '人格' },
    { ge: wuge.zongGe, weight: 25, name: '总格' },
    { ge: wuge.tianGe, weight: 15, name: '天格' },
    { ge: wuge.diGe, weight: 15, name: '地格' },
    { ge: wuge.waiGe, weight: 10, name: '外格' },
  ];

  for (const { ge, weight, name } of weights) {
    maxScore += weight;
    if (baziYongShen.includes(ge.element)) {
      matchScore += weight;
      analysisParts.push(`${name}（${ge.element}）与用神相合`);
    } else {
      // 检查相生关系
      const shengMap: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
      const isShengedBy = baziYongShen.some(ys => shengMap[ys] === ge.element);
      const isShengTo = baziYongShen.some(ys => shengMap[ge.element] === ys);
      if (isShengedBy) {
        matchScore += weight * 0.6;
        analysisParts.push(`${name}（${ge.element}）被用神所生`);
      } else if (isShengTo) {
        matchScore += weight * 0.4;
        analysisParts.push(`${name}（${ge.element}）生用神`);
      }
    }
  }

  // 三才配置也参与匹配
  if (baziYongShen.includes(sanCai.ren)) {
    matchScore += 5;
    maxScore += 5;
  }

  const matchPercent = Math.round((matchScore / maxScore) * 100);

  let analysis: string;
  if (matchPercent >= 80) {
    analysis = `姓名五行与八字用神高度契合（${matchPercent}%）。${analysisParts.join('；')}。此名对命主运势有良好补益作用。`;
  } else if (matchPercent >= 60) {
    analysis = `姓名五行与八字用神较为契合（${matchPercent}%）。${analysisParts.join('；')}。此名对命主运势有一定补益。`;
  } else if (matchPercent >= 40) {
    analysis = `姓名五行与八字用神契合度一般（${matchPercent}%）。${analysisParts.join('；')}。建议考虑调整名字五行以更好地配合命局。`;
  } else {
    analysis = `姓名五行与八字用神契合度较低（${matchPercent}%）。${analysisParts.join('；')}。建议重新取名以配合命局用神。`;
  }

  return { match: matchPercent, analysis };
}

/**
 * 计算总评分（0-100）
 */
function calculateOverallScore(
  wuge: { tianGe: GeResult; renGe: GeResult; diGe: GeResult; waiGe: GeResult; zongGe: GeResult },
  sanCai: SancaiEntry,
  yongShenMatch: number,
): number {
  // 各格权重
  const weights = {
    renGe: 25, // 人格最重要
    zongGe: 20, // 总格
    tianGe: 15,
    diGe: 15,
    waiGe: 10,
    sanCai: 15,
  };

  let score = 0;
  let maxScore = 0;

  score += getLuckScore(wuge.renGe.luck) * weights.renGe / 100;
  maxScore += weights.renGe;

  score += getLuckScore(wuge.zongGe.luck) * weights.zongGe / 100;
  maxScore += weights.zongGe;

  score += getLuckScore(wuge.tianGe.luck) * weights.tianGe / 100;
  maxScore += weights.tianGe;

  score += getLuckScore(wuge.diGe.luck) * weights.diGe / 100;
  maxScore += weights.diGe;

  score += getLuckScore(wuge.waiGe.luck) * weights.waiGe / 100;
  maxScore += weights.waiGe;

  score += getLuckScore(sanCai.luck) * weights.sanCai / 100;
  maxScore += weights.sanCai;

  let finalScore = Math.round((score / maxScore) * 100);

  // 用神匹配加成
  if (yongShenMatch >= 0) {
    const yongShenBonus = Math.round((yongShenMatch - 50) * 0.1); // -5 ~ +5
    finalScore += yongShenBonus;
  }

  // 限制在0-100
  return Math.max(0, Math.min(100, finalScore));
}

/**
 * 生成改名建议
 */
function generateSuggestions(
  wuge: { tianGe: GeResult; renGe: GeResult; diGe: GeResult; waiGe: GeResult; zongGe: GeResult },
  sanCai: SancaiEntry,
  yongShenMatch: number,
  input: NameAnalysisInput,
): string[] {
  const suggestions: string[] = [];

  // 检查各格凶数
  const checkGe = (ge: GeResult, name: string) => {
    if (ge.luck === 'great_bad') {
      suggestions.push(`${name}（${ge.math}）为${ge.luckLabel}数"${ge.name}"，${ge.meaning}建议考虑调整名字用字。`);
    } else if (ge.luck === 'bad') {
      suggestions.push(`${name}（${ge.math}）为${ge.luckLabel}数"${ge.name}"，${ge.meaning}`);
    }
  };

  checkGe(wuge.tianGe, '天格');
  checkGe(wuge.renGe, '人格');
  checkGe(wuge.diGe, '地格');
  checkGe(wuge.waiGe, '外格');
  checkGe(wuge.zongGe, '总格');

  // 三才配置
  if (sanCai.luck === 'bad' || sanCai.luck === 'great_bad') {
    suggestions.push(`三才配置"${sanCai.config}"为${sanCai.luck === 'bad' ? '凶' : '大凶'}，${sanCai.analysis}建议选择三才相生的名字。`);
  }

  // 用神匹配
  if (yongShenMatch >= 0 && yongShenMatch < 50) {
    suggestions.push(`姓名五行与八字用神匹配度仅${yongShenMatch}%，建议选择五行属${input.baziYongShen?.join('、')}的字以补益命局。`);
  }

  // 性别建议
  if (input.gender === 'male') {
    if (wuge.renGe.element === '水' && wuge.zongGe.element === '水') {
      suggestions.push('男命五行水偏重，性格偏柔，如需刚毅果断之气运，可考虑增加木火属性的字。');
    }
  } else {
    if (wuge.renGe.element === '金' && wuge.zongGe.element === '金') {
      suggestions.push('女命五行金偏重，性格偏刚，如需柔顺温婉之气运，可考虑增加水木属性的字。');
    }
  }

  if (suggestions.length === 0) {
    suggestions.push('姓名五格配置整体良好，数理吉顺，三才相生，为佳名。');
  }

  return suggestions;
}

// ============ 主分析函数 ============

/**
 * 姓名学分析入口
 */
export function analyzeName(input: NameAnalysisInput): NameAnalysisResult {
  const { surname, givenName, gender, baziYongShen } = input;

  // 判断是否复姓
  const compound = isCompoundSurname(surname);

  // 拆分字
  const surnameChars = Array.from(surname).map(getCharInfo);
  const givenNameChars = Array.from(givenName).map(getCharInfo);

  const totalStrokes = surnameChars.reduce((s, c) => s + c.strokes, 0) +
                       givenNameChars.reduce((s, c) => s + c.strokes, 0);

  // 计算五格
  const wugeRaw = calculateWuge(surnameChars, givenNameChars, compound);

  // 三才配置
  const sanCai = getSancaiConfig(
    wugeRaw.tianGe.strokes,
    wugeRaw.renGe.strokes,
    wugeRaw.diGe.strokes,
  );

  // 五行平衡
  const wuxingBalance = calculateWuxingBalance(wugeRaw);

  // 用神匹配
  const yongShenResult = calculateYongShenMatch(wugeRaw, sanCai, baziYongShen);

  // 总评分
  const overallScore = calculateOverallScore(wugeRaw, sanCai, yongShenResult.match);

  const wuge: WuGeResult = {
    ...wugeRaw,
    sanCai,
    overallScore,
    wuxingBalance,
    yongShenMatch: yongShenResult.match,
    yongShenAnalysis: yongShenResult.analysis,
  };

  // 建议
  const suggestions = generateSuggestions(wugeRaw, sanCai, yongShenResult.match, input);

  const result: NameAnalysisResult = {
    input,
    isCompoundSurname: compound,
    surnameChars,
    givenNameChars,
    totalStrokes,
    wuge,
    suggestions,
  };

  // ═══ Phase C 古籍条文接线：姓名经典（八十一数理/五格剖象/音形义）═══
  // netAdjustment 限幅 ±5 折入总评（数理体系分值敏感，限幅收紧）
  try {
    const classic = evaluateXingmingClassics(result);
    if (classic.evidences.length > 0 && classic.netAdjustment !== 0) {
      const clamped = Math.max(-5, Math.min(5, classic.netAdjustment));
      result.wuge.overallScore = Math.max(0, Math.min(100, result.wuge.overallScore + clamped));
      result.classicAdjustment = clamped;
    }
  } catch (err) {
    console.warn('[Name] 古籍证据链评估失败，已跳过：', err);
  }

  return result;
}

// ============ 辅助导出 ============

export {
  KANGXI_STROKES,
  getKangxiStrokes,
  COMPOUND_SURNAMES,
  isCompoundSurname,
  getMath81Entry,
  getLuckScore,
  getNumberElement,
  LUCK_LABELS,
  getSancaiConfig,
  strokesToElement,
  ELEMENT_COLORS,
  ELEMENT_ICONS,
};
