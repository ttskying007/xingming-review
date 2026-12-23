/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数借星安宫引擎 (Borrow Star from Opposite Palace)
 *
 * 当某宫位为空宫（无主星）时，从对宫借星曜进行论断。
 *
 * ⚠️ 出处诚实化（B318 校勘，红线）：「借星安宫」为后世通行技法，
 * 本库紫微语料（《紫微斗数全书》全文、道藏本、安星诀、宫诀、命盘基础、
 * 太微赋等）均无「借星/借宫」明文——《全书》原文仅有空宫三方论法：
 *   「若命宫无正曜者，财官二宫有吉星拱照，富贵全美…三方有恶星冲照，
 *    或二姓可延生，离祖可保成家」（ziwei_doushu_quanshu.txt L3415）
 * 即古籍以空宫三方四正拱照冲照论吉凶，未言直借对宫。本模块按现代
 * 通行技法实现（developer_note：后世紫微通行口径，古籍无数值明文）：
 * 1. 空宫定义：宫位内无十四主星
 * 2. 借星对象：对宫（本宫+6，180度对面宫位）
 * 3. 借星内容：借对宫的所有主星、辅星、煞星
 * 4. 亮度调整：借星降级表（庙→旺等，力量 60-80%）系经验量化，
 *    古籍无数值明文（developer_note，非古籍规则）
 * 5. 四化影响：对宫四化亦借入（简化：不分禄权科忌方向）
 *
 * 亮度查表仅十四主星（BRIGHTNESS_TABLE《全书》卷二安星庙陷表，
 * 批次58 全文取证修正），辅煞杂曜无亮度表故硬编码'平'。
 */

import {
  type ZiweiChart,
  type ZiweiPalace,
  getPalaceByName,
  getBrightness,
} from './ziwei_engine.ts';
import { DUIGONG, getDuiGong, PALACE_NAMES } from './ziwei_palace_config.ts';

// ============================================================================
// 接口定义
// ============================================================================

/** 借星信息 */
export interface BorrowedStarInfo {
  starName: string;         // 星曜名称
  starType: 'main' | 'aux' | 'sha' | 'misc'; // 星曜类型
  originalBrightness: string; // 原亮度（对宫实际亮度）
  borrowedBrightness: string; // 借后亮度（力量减弱）
  originalPalace: string;   // 来源宫位（对宫名称）
  powerRatio: number;       // 力量比例（0.7-0.8）
}

/** 借星安宫结果 */
export interface BorrowStarResult {
  palaceIndex: number;          // 空宫索引
  palaceName: string;           // 空宫名称
  isBorrowed: boolean;          // 是否成功借星
  duigongIndex: number;         // 对宫索引
  duigongName: string;          // 对宫名称
  borrowedStars: BorrowedStarInfo[]; // 借来的星曜列表
  borrowedSihua: string[];      // 借来的四化
  reading: string;              // 借星论断
  powerSummary: string;         // 力量总结
}

/** 完整命盘的借星安宫结果 */
export interface BorrowStarChartResult {
  /** 每个宫位的借星结果（仅空宫有数据） */
  borrowResults: Record<number, BorrowStarResult>;
  /** 空宫数量 */
  emptyPalaceCount: number;
  /** 借星宫位列表 */
  borrowedPalaces: number[];
  /** 总结 */
  summary: string;
}

// ============================================================================
// 亮度调整规则
// ============================================================================

/**
 * 借星后的亮度调整（developer_note：后世经验量化，古籍无数值明文，B318 标注）
 * 庙 → 旺（力量约80%）
 * 旺 → 平（力量约75%）
 * 得/利 → 平（力量约75%）
 * 平 → 闲（力量约70%）
 * 不 → 闲（力量约70%）
 * 闲 → 陷（力量约65%）
 * 陷 → 陷（力量约60%，已经很弱）
 */
function adjustBrightnessForBorrow(original: string): { brightness: string; power: number } {
  const brightnessMap: Record<string, { brightness: string; power: number }> = {
    '庙': { brightness: '旺', power: 0.80 },
    '旺': { brightness: '平', power: 0.75 },
    '得': { brightness: '平', power: 0.75 },
    '利': { brightness: '平', power: 0.75 },
    '平': { brightness: '闲', power: 0.70 },
    '不': { brightness: '闲', power: 0.70 },
    '闲': { brightness: '陷', power: 0.65 },
    '陷': { brightness: '陷', power: 0.60 },
  };

  return brightnessMap[original] || { brightness: '平', power: 0.70 };
}

// ============================================================================
// 星曜类型判定
// ============================================================================

const MAIN_STARS = new Set([
  '紫微', '天机', '太阳', '武曲', '天同', '廉贞',
  '天府', '太阴', '贪狼', '巨门', '天相', '天梁',
  '七杀', '破军',
]);

const AUX_STARS = new Set([
  '左辅', '右弼', '文昌', '文曲', '天魁', '天钺',
  '禄存', '天马',
]);

const SHA_STARS = new Set([
  '擎羊', '陀罗', '火星', '铃星', '地空', '地劫',
]);

function getStarType(starName: string): 'main' | 'aux' | 'sha' | 'misc' {
  if (MAIN_STARS.has(starName)) return 'main';
  if (AUX_STARS.has(starName)) return 'aux';
  if (SHA_STARS.has(starName)) return 'sha';
  return 'misc';
}

// ============================================================================
// 核心函数：单宫借星
// ============================================================================

/**
 * 对单个空宫执行借星安宫
 * 
 * @param chart 命盘
 * @param palaceIndex 空宫索引（0-11）
 * @returns 借星结果
 */
export function borrowStarForPalace(
  chart: ZiweiChart,
  palaceIndex: number,
): BorrowStarResult {
  const palace = chart.palaces[palaceIndex];
  if (!palace) {
    return {
      palaceIndex,
      palaceName: '未知',
      isBorrowed: false,
      duigongIndex: palaceIndex,
      duigongName: '未知',
      borrowedStars: [],
      borrowedSihua: [],
      reading: '宫位不存在',
      powerSummary: '',
    };
  }

  // 检查是否为空宫
  if (palace.mainStars.length > 0) {
    return {
      palaceIndex,
      palaceName: palace.name,
      isBorrowed: false,
      duigongIndex: getDuiGong(palaceIndex),
      duigongName: chart.palaces[getDuiGong(palaceIndex)]?.name || '未知',
      borrowedStars: [],
      borrowedSihua: [],
      reading: `${palace.name}有主星${palace.mainStars.join('、')}，无需借星`,
      powerSummary: '',
    };
  }

  // 获取对宫
  const duigongIndex = getDuiGong(palaceIndex);
  const duigong = chart.palaces[duigongIndex];
  if (!duigong) {
    return {
      palaceIndex,
      palaceName: palace.name,
      isBorrowed: false,
      duigongIndex,
      duigongName: '未知',
      borrowedStars: [],
      borrowedSihua: [],
      reading: `${palace.name}为空宫，但对宫不存在`,
      powerSummary: '',
    };
  }

  // 借星：从对宫借所有星曜
  const borrowedStars: BorrowedStarInfo[] = [];

  // 借主星
  for (const star of duigong.mainStars) {
    const originalBrightness = getBrightness(star, duigongIndex);
    const { brightness: borrowedBrightness, power } = adjustBrightnessForBorrow(originalBrightness);
    borrowedStars.push({
      starName: star,
      starType: 'main',
      originalBrightness,
      borrowedBrightness,
      originalPalace: duigong.name,
      powerRatio: power,
    });
  }

  // 借辅星
  for (const star of duigong.auxStars) {
    borrowedStars.push({
      starName: star,
      starType: 'aux',
      originalBrightness: '平',
      borrowedBrightness: '平',
      originalPalace: duigong.name,
      powerRatio: 0.75,
    });
  }

  // 借煞星
  for (const star of duigong.shaStars) {
    borrowedStars.push({
      starName: star,
      starType: 'sha',
      originalBrightness: '平',
      borrowedBrightness: '平',
      originalPalace: duigong.name,
      powerRatio: 0.70,
    });
  }

  // 借杂曜（可选，力量更弱）
  for (const star of duigong.miscStars) {
    borrowedStars.push({
      starName: star,
      starType: 'misc',
      originalBrightness: '平',
      borrowedBrightness: '闲',
      originalPalace: duigong.name,
      powerRatio: 0.60,
    });
  }

  // 借四化
  const borrowedSihua = [...duigong.sihua];

  // 生成论断
  const reading = generateBorrowReading(palace.name, duigong.name, borrowedStars, borrowedSihua);
  const powerSummary = generatePowerSummary(borrowedStars);

  return {
    palaceIndex,
    palaceName: palace.name,
    isBorrowed: true,
    duigongIndex,
    duigongName: duigong.name,
    borrowedStars,
    borrowedSihua,
    reading,
    powerSummary,
  };
}

// ============================================================================
// 论断生成
// ============================================================================

/**
 * 生成借星论断
 */
function generateBorrowReading(
  palaceName: string,
  duigongName: string,
  borrowedStars: BorrowedStarInfo[],
  borrowedSihua: string[],
): string {
  const parts: string[] = [];

  parts.push(`${palaceName}为空宫，无主星，需借对宫${duigongName}星曜判断。`);

  // 主星论断
  const mainStars = borrowedStars.filter(s => s.starType === 'main');
  if (mainStars.length > 0) {
    const starNames = mainStars.map(s => `${s.starName}(${s.borrowedBrightness})`).join('、');
    parts.push(`借得${duigongName}主星：${starNames}。`);
    
    // 力量说明
    const avgPower = mainStars.reduce((sum, s) => sum + s.powerRatio, 0) / mainStars.length;
    const powerPercent = Math.round(avgPower * 100);
    parts.push(`借星力量约为原力量的${powerPercent}%，需结合${duigongName}综合分析。`);
  }

  // 辅星论断
  const auxStars = borrowedStars.filter(s => s.starType === 'aux');
  if (auxStars.length > 0) {
    const starNames = auxStars.map(s => s.starName).join('、');
    parts.push(`借得辅星：${starNames}，增加吉力。`);
  }

  // 煞星论断
  const shaStars = borrowedStars.filter(s => s.starType === 'sha');
  if (shaStars.length > 0) {
    const starNames = shaStars.map(s => s.starName).join('、');
    parts.push(`借得煞星：${starNames}，需注意凶性影响。`);
  }

  // 四化论断
  if (borrowedSihua.length > 0) {
    parts.push(`对宫四化（${borrowedSihua.join('、')}）亦影响此宫。`);
  }

  // 特殊提示
  if (palaceName === '命宫' || palaceName === '身宫') {
    parts.push(`命/身宫为空宫，性格与命运受${duigongName}影响极大，一生趋向${duigongName}领域。`);
  }

  return parts.join('');
}

/**
 * 生成力量总结
 */
function generatePowerSummary(borrowedStars: BorrowedStarInfo[]): string {
  if (borrowedStars.length === 0) return '无借星';

  const mainStars = borrowedStars.filter(s => s.starType === 'main');
  if (mainStars.length === 0) return '仅借杂曜，力量微弱';

  const avgPower = mainStars.reduce((sum, s) => sum + s.powerRatio, 0) / mainStars.length;
  const powerPercent = Math.round(avgPower * 100);

  if (powerPercent >= 75) return `借星力量较强（${powerPercent}%），近似对宫`;
  if (powerPercent >= 65) return `借星力量中等（${powerPercent}%），需综合判断`;
  return `借星力量较弱（${powerPercent}%），影响力有限`;
}

// ============================================================================
// 全盘借星分析
// ============================================================================

/**
 * 对全盘执行借星安宫分析
 * 
 * @param chart 紫微命盘
 * @returns 全盘借星结果
 */
export function analyzeBorrowStarForChart(chart: ZiweiChart): BorrowStarChartResult {
  const borrowResults: Record<number, BorrowStarResult> = {};
  const borrowedPalaces: number[] = [];
  let emptyPalaceCount = 0;

  // 遍历十二宫
  for (let i = 0; i < 12; i++) {
    const palace = chart.palaces[i];
    if (!palace) continue;

    // 检查是否为空宫
    if (palace.mainStars.length === 0) {
      emptyPalaceCount++;
      const result = borrowStarForPalace(chart, i);
      borrowResults[i] = result;
      if (result.isBorrowed) {
        borrowedPalaces.push(i);
      }
    }
  }

  // 生成总结
  const summary = generateChartSummary(emptyPalaceCount, borrowedPalaces, chart);

  return {
    borrowResults,
    emptyPalaceCount,
    borrowedPalaces,
    summary,
  };
}

/**
 * 生成全盘总结
 */
function generateChartSummary(
  emptyCount: number,
  borrowedPalaces: number[],
  chart: ZiweiChart,
): string {
  if (emptyCount === 0) {
    return '命盘十二宫皆有主星，无需借星安宫。';
  }

  const parts: string[] = [];
  parts.push(`命盘共有${emptyCount}个空宫，需借星安宫。`);

  // 列出空宫
  const emptyNames = borrowedPalaces.map(idx => chart.palaces[idx]?.name || '未知');
  parts.push(`空宫：${emptyNames.join('、')}。`);

  // 特殊格局提示
  const mingGongEmpty = borrowedPalaces.includes(chart.mingGong);
  const shenGongEmpty = borrowedPalaces.includes(chart.shenGong);

  if (mingGongEmpty) {
    const duigongIdx = getDuiGong(chart.mingGong);
    const duigongName = chart.palaces[duigongIdx]?.name || '未知';
    parts.push(`命宫为空宫，一生受${duigongName}影响极大，性格与命运多变化。`);
  }

  if (shenGongEmpty) {
    const duigongIdx = getDuiGong(chart.shenGong);
    const duigongName = chart.palaces[duigongIdx]?.name || '未知';
    parts.push(`身宫为空宫，后天行为模式受${duigongName}影响。`);
  }

  if (mingGongEmpty && shenGongEmpty) {
    parts.push('命身皆空宫，人生起伏大，需重点关注对宫星曜。');
  }

  // 空宫数量评估
  if (emptyCount >= 6) {
    parts.push('空宫过多（≥6），命盘格局特殊，需综合全盘分析。');
  } else if (emptyCount >= 4) {
    parts.push('空宫较多（4-5），人生多变数，借星影响力重要。');
  }

  return parts.join('');
}

// ============================================================================
// 辅助函数：获取某宫借星后的虚拟宫位
// ============================================================================

/**
 * 获取空宫借星后的虚拟宫位（用于评分和批断）
 * 
 * 返回一个虚拟的 ZiweiPalace，包含借来的星曜
 * 
 * @param chart 命盘
 * @param palaceIndex 宫位索引
 * @returns 虚拟宫位（若非空宫则返回原宫位）
 */
export function getVirtualPalace(
  chart: ZiweiChart,
  palaceIndex: number,
): ZiweiPalace {
  const palace = chart.palaces[palaceIndex];
  if (!palace) return palace;

  // 若非空宫，直接返回
  if (palace.mainStars.length > 0) {
    return palace;
  }

  // 空宫：借星构建虚拟宫位
  const borrowResult = borrowStarForPalace(chart, palaceIndex);
  if (!borrowResult.isBorrowed) {
    return palace;
  }

  // 构建虚拟宫位
  const virtualPalace: ZiweiPalace = {
    index: palace.index,
    name: palace.name,
    dizhi: palace.dizhi,
    mainStars: borrowResult.borrowedStars.filter(s => s.starType === 'main').map(s => s.starName),
    auxStars: borrowResult.borrowedStars.filter(s => s.starType === 'aux').map(s => s.starName),
    shaStars: borrowResult.borrowedStars.filter(s => s.starType === 'sha').map(s => s.starName),
    miscStars: borrowResult.borrowedStars.filter(s => s.starType === 'misc').map(s => s.starName),
    sihua: [...palace.sihua, ...borrowResult.borrowedSihua], // 原宫四化 + 借来四化
    brightness: borrowResult.borrowedStars.length > 0
      ? borrowResult.borrowedStars[0].borrowedBrightness
      : '空宫',
  };

  return virtualPalace;
}
