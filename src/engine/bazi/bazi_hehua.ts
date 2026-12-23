/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字合化严格判定引擎 (Bazi Hehua - Combination & Transformation Engine)
 *
 * 涵盖：
 *   1. 天干五合（甲己合土、乙庚合金、丙辛合水、丁壬合木、戊癸合火）
 *   2. 地支六合（子丑土、寅亥木、卯戌火、辰酉金、巳申水、午未土）
 *   3. 地支三合（申子辰水、寅午戌火、巳酉丑金、亥卯未木）
 *   4. 地支三会（寅卯辰木、巳午未火、申酉戌金、亥子丑水）
 *
 * 合化条件严格判定：
 *   - 天干五合：相邻、化神得月令或得地、有引化之神透出
 *   - 地支六合：两支齐全、化神得月令或透干
 *   - 地支三合：三支齐全、中神（帝旺支）在月令或得势
 *   - 地支三会：三支齐全、会出五行得月令或透干
 */

import {
  type BaziChart,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import { FIVE_ELEMENTS } from './ganzhi.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export type HehuaType = '天干五合' | '地支六合' | '地支三合' | '地支三会';
export type HehuaStrength = 'full' | 'partial' | 'none';

export interface HehuaResult {
  type: HehuaType;
  stems?: string[];           // 参与合化的天干或地支
  transformedElement: string; // 化出的五行
  success: boolean;           // 是否合化成功
  reason: string;             // 合化成功/失败的原因
  strength: HehuaStrength;    // 合化力量等级
}

// ═══════════════════════════════════════════
// 基础数据表
// ═══════════════════════════════════════════

/** 天干五合表：[干1, 干2, 化出五行] */
/** 天干五合表（B1305 导出为单源：天地德合/君臣庆会等格局共用） */
export const TIANGAN_WUHE: [string, string, string][] = [
  ['甲', '己', '土'],
  ['乙', '庚', '金'],
  ['丙', '辛', '水'],
  ['丁', '壬', '木'],
  ['戊', '癸', '火'],
];

/** 地支六合表：[支1, 支2, 化出五行] */
const DIZHI_LIUHE: [string, string, string][] = [
  ['子', '丑', '土'],
  ['寅', '亥', '木'],
  ['卯', '戌', '火'],
  ['辰', '酉', '金'],
  ['巳', '申', '水'],
  ['午', '未', '土'],
];

/** 地支三合表：[三支, 化出五行, 中神(帝旺支)] */
const DIZHI_SANHE: { branches: [string, string, string]; element: string; centerBranch: string }[] = [
  { branches: ['申', '子', '辰'], element: '水', centerBranch: '子' },
  { branches: ['寅', '午', '戌'], element: '火', centerBranch: '午' },
  { branches: ['巳', '酉', '丑'], element: '金', centerBranch: '酉' },
  { branches: ['亥', '卯', '未'], element: '木', centerBranch: '卯' },
];

/** 地支三会表：[三支, 会出五行] */
const DIZHI_SANHUI: { branches: [string, string, string]; element: string }[] = [
  { branches: ['寅', '卯', '辰'], element: '木' },
  { branches: ['巳', '午', '未'], element: '火' },
  { branches: ['申', '酉', '戌'], element: '金' },
  { branches: ['亥', '子', '丑'], element: '水' },
];

/** 月支五行对照 */
const MONTH_ELEMENT: Record<string, string> = {
  '寅': '木', '卯': '木', '辰': '土',
  '巳': '火', '午': '火', '未': '土',
  '申': '金', '酉': '金', '戌': '土',
  '亥': '水', '子': '水', '丑': '土',
};

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

function getElement(char: string): string {
  return FIVE_ELEMENTS[char as keyof typeof FIVE_ELEMENTS] || '';
}

/** 获取四柱天干 */
function getStems(chart: BaziChart): string[] {
  return [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
}

/** 获取四柱地支 */
function getBranches(chart: BaziChart): string[] {
  return [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
}

/** 获取全部地支藏干 */
function getAllBranchCangs(branches: string[]): string[] {
  const cangs: string[] = [];
  for (const b of branches) {
    cangs.push(...(ZHI_CANG_GAN[b] || []));
  }
  return cangs;
}

/**
 * 检查两个天干是否相邻（在四柱中的位置）
 * 相邻规则：年月 / 月日 / 日时
 */
function areAdjacent(stems: string[], stem1: string, stem2: string): boolean {
  const positions: number[] = [];
  for (let i = 0; i < stems.length; i++) {
    if (stems[i] === stem1 || stems[i] === stem2) {
      positions.push(i);
    }
  }
  if (positions.length < 2) return false;
  // 检查是否有任意两个位置相邻
  for (let i = 0; i < positions.length - 1; i++) {
    if (positions[i + 1] - positions[i] === 1) return true;
  }
  return false;
}

/**
 * 检查化神是否得月令
 * 化出五行与月支本气五行相同
 */
function isHuaShenDeLing(monthZhi: string, transformedElement: string): boolean {
  const monthElement = MONTH_ELEMENT[monthZhi] || '';
  return monthElement === transformedElement;
}

/**
 * 检查化神是否得地（地支藏干中有化出五行的天干）
 */
function isHuaShenDeDi(branches: string[], transformedElement: string): boolean {
  for (const b of branches) {
    const cangs = ZHI_CANG_GAN[b] || [];
    for (const cg of cangs) {
      if (getElement(cg) === transformedElement) return true;
    }
  }
  return false;
}

/**
 * 检查是否有引化之神（化出五行的天干透出在天干中）
 */
function hasYinHuaShen(stems: string[], transformedElement: string): boolean {
  for (const s of stems) {
    if (getElement(s) === transformedElement) return true;
  }
  return false;
}

/** 五行相生关系 */
const SHENG_MAP: Record<string, string> = {
  '金': '水', '水': '木', '木': '火', '火': '土', '土': '金',
};

// ═══════════════════════════════════════════
// 一、天干五合判定
// ═══════════════════════════════════════════

/**
 * 检查天干五合
 * 合化成功条件：
 *   1. 两干必须相邻（年月/月日/日时）
 *   2. 化神必须得月令或得地
 *   3. 有引化之神（化出五行的天干透出）
 */
export function checkTianganHehua(chart: BaziChart): HehuaResult[] {
  const stems = getStems(chart);
  const branches = getBranches(chart);
  const monthZhi = chart.month.zhi;
  const results: HehuaResult[] = [];

  for (const [gan1, gan2, element] of TIANGAN_WUHE) {
    const hasGan1 = stems.includes(gan1);
    const hasGan2 = stems.includes(gan2);
    if (!hasGan1 || !hasGan2) continue;

    // 检查是否相邻
    const adjacent = areAdjacent(stems, gan1, gan2);

    if (!adjacent) {
      results.push({
        type: '天干五合',
        stems: [gan1, gan2],
        transformedElement: element,
        success: false,
        reason: `${gan1}${gan2}相合但不相邻（非紧邻），合而不化`,
        strength: 'partial',
      });
      continue;
    }

    // 检查化神是否得月令
    const deLing = isHuaShenDeLing(monthZhi, element);

    // 检查化神是否得地
    const deDi = isHuaShenDeDi(branches, element);

    // 检查引化之神
    const yinHua = hasYinHuaShen(stems, element);

    if (deLing && yinHua) {
      results.push({
        type: '天干五合',
        stems: [gan1, gan2],
        transformedElement: element,
        success: true,
        reason: `${gan1}${gan2}合化${element}成功：两干相邻，化神${element}得月令（${monthZhi}月${MONTH_ELEMENT[monthZhi]}旺），且有引化之神透出`,
        strength: 'full',
      });
    } else if (deDi && yinHua) {
      results.push({
        type: '天干五合',
        stems: [gan1, gan2],
        transformedElement: element,
        success: true,
        reason: `${gan1}${gan2}合化${element}成功：两干相邻，化神${element}得地（地支藏干中有${element}气），且有引化之神透出`,
        strength: 'full',
      });
    } else if (deLing || (deDi && yinHua)) {
      results.push({
        type: '天干五合',
        stems: [gan1, gan2],
        transformedElement: element,
        success: true,
        reason: `${gan1}${gan2}合化${element}基本成功：两干相邻，化神有一定根基`,
        strength: 'partial',
      });
    } else {
      results.push({
        type: '天干五合',
        stems: [gan1, gan2],
        transformedElement: element,
        success: false,
        reason: `${gan1}${gan2}相合但化神${element}不得月令、不得地，合而不化，仅为合绊`,
        strength: 'none',
      });
    }
  }

  return results;
}

// ═══════════════════════════════════════════
// 二、地支六合判定
// ═══════════════════════════════════════════

/**
 * 检查地支六合
 * 合化成功条件：
 *   1. 两支齐全于四柱地支中
 *   2. 化神得月令或化出五行透干
 */
export function checkDizhiLiuhe(chart: BaziChart): HehuaResult[] {
  const branches = getBranches(chart);
  const stems = getStems(chart);
  const monthZhi = chart.month.zhi;
  const results: HehuaResult[] = [];

  for (const [zhi1, zhi2, element] of DIZHI_LIUHE) {
    if (!branches.includes(zhi1) || !branches.includes(zhi2)) continue;

    const deLing = isHuaShenDeLing(monthZhi, element);
    const touGan = hasYinHuaShen(stems, element);

    if (deLing && touGan) {
      results.push({
        type: '地支六合',
        stems: [zhi1, zhi2],
        transformedElement: element,
        success: true,
        reason: `${zhi1}${zhi2}六合化${element}成功：化神得月令且透干`,
        strength: 'full',
      });
    } else if (deLing || touGan) {
      results.push({
        type: '地支六合',
        stems: [zhi1, zhi2],
        transformedElement: element,
        success: true,
        reason: `${zhi1}${zhi2}六合化${element}半成功：化神${deLing ? '得月令' : '透干'}，力量中等`,
        strength: 'partial',
      });
    } else {
      results.push({
        type: '地支六合',
        stems: [zhi1, zhi2],
        transformedElement: element,
        success: false,
        reason: `${zhi1}${zhi2}六合但化神${element}不得月令不透干，合而不化，仅为合绊`,
        strength: 'none',
      });
    }
  }

  return results;
}

// ═══════════════════════════════════════════
// 三、地支三合判定
// ═══════════════════════════════════════════

/**
 * 检查地支三合
 * 合化成功条件：
 *   1. 三支齐全
 *   2. 中神（帝旺支）在月令或化出五行透干
 * 半合条件：
 *   中神+任意一支
 */
export function checkDizhiSanhe(chart: BaziChart): HehuaResult[] {
  const branches = getBranches(chart);
  const stems = getStems(chart);
  const monthZhi = chart.month.zhi;
  const results: HehuaResult[] = [];

  for (const group of DIZHI_SANHE) {
    const count = group.branches.filter(b => branches.includes(b)).length;

    if (count >= 3) {
      // 三合全
      const centerInMonth = branches[1] === group.centerBranch; // 月支为中神
      const touGan = hasYinHuaShen(stems, group.element);

      if (centerInMonth || touGan) {
        results.push({
          type: '地支三合',
          stems: [...group.branches],
          transformedElement: group.element,
          success: true,
          reason: `${group.branches.join('')}三合${group.element}局成功：三支齐全，${centerInMonth ? '中神' + group.centerBranch + '在月令' : '化神' + group.element + '透干'}`,
          strength: 'full',
        });
      } else {
        results.push({
          type: '地支三合',
          stems: [...group.branches],
          transformedElement: group.element,
          success: true,
          reason: `${group.branches.join('')}三合${group.element}局成形，但中神不在月令、化神不透干，力量稍弱`,
          strength: 'partial',
        });
      }
    } else if (count === 2) {
      // 半合：中神+另一支
      const present = group.branches.filter(b => branches.includes(b));
      const hasCenter = present.includes(group.centerBranch);
      if (hasCenter) {
        const touGan = hasYinHuaShen(stems, group.element);
        results.push({
          type: '地支三合',
          stems: present,
          transformedElement: group.element,
          success: touGan,
          reason: `${present.join('')}半合${group.element}局（有中神${group.centerBranch}）：${touGan ? '化神透干，半合成功' : '化神不透，半合力量有限'}`,
          strength: touGan ? 'partial' : 'none',
        });
      }
    }
  }

  return results;
}

// ═══════════════════════════════════════════
// 四、地支三会判定
// ═══════════════════════════════════════════

/**
 * 检查地支三会（方局）
 * 三会条件：三支齐全即为会局，力量最大
 * 会出五行得月令或透干则力量更强
 */
export function checkDizhiSanhui(chart: BaziChart): HehuaResult[] {
  const branches = getBranches(chart);
  const stems = getStems(chart);
  const monthZhi = chart.month.zhi;
  const results: HehuaResult[] = [];

  for (const group of DIZHI_SANHUI) {
    const count = group.branches.filter(b => branches.includes(b)).length;

    if (count >= 3) {
      const centerInMonth = branches.includes(monthZhi) && group.branches.includes(monthZhi);
      const touGan = hasYinHuaShen(stems, group.element);

      let strength: HehuaStrength = 'full';
      let reason = `${group.branches.join('')}三会${group.element}方局成功：三支齐全`;

      if (centerInMonth && touGan) {
        reason += `，会神得月令且透干，力量极强`;
      } else if (centerInMonth || touGan) {
        reason += `，${centerInMonth ? '月令在方局内' : '会神透干'}，力量强大`;
      }

      results.push({
        type: '地支三会',
        stems: [...group.branches],
        transformedElement: group.element,
        success: true,
        reason,
        strength,
      });
    } else if (count === 2) {
      const present = group.branches.filter(b => branches.includes(b));
      results.push({
        type: '地支三会',
        stems: present,
        transformedElement: group.element,
        success: false,
        reason: `${present.join('')}有三会${group.element}方局之半，力量不足以成局`,
        strength: 'none',
      });
    }
  }

  return results;
}

// ═══════════════════════════════════════════
// 综合合化分析
// ═══════════════════════════════════════════

/**
 * 综合检查所有合化关系
 * @param chart BaziChart 八字排盘数据
 * @returns 所有合化结果
 */
export function analyzeAllHehua(chart: BaziChart): HehuaResult[] {
  return [
    ...checkTianganHehua(chart),
    ...checkDizhiLiuhe(chart),
    ...checkDizhiSanhe(chart),
    ...checkDizhiSanhui(chart),
  ];
}

// ═══════════════════════════════════════════
// 五、暗合 / 遥合 / 争合（高阶合化）
// ═══════════════════════════════════════════

/** 高阶合化结果类型 */
export type AdvancedHehuaType = '暗合' | '遥合' | '争合';

export interface AdvancedHehua {
  type: AdvancedHehuaType;
  elements: string[];    // 参与的天干或地支
  success: boolean;      // 合化是否成功
  description: string;   // 说明
}

/**
 * 地支暗合表
 * 暗合：两支藏干中存在天干五合关系
 * 主流承认：午亥、卯申、寅丑
 * 部分派别：巳酉（丙辛合水，力量较弱）
 */
const ANHE_PAIRS: { branches: [string, string]; hiddenHe: [string, string, string][] }[] = [
  {
    branches: ['午', '亥'],
    hiddenHe: [
      ['丁', '壬', '木'],  // 午中丁与亥中壬合木
      ['己', '甲', '土'],  // 午中己与亥中甲合土
    ],
  },
  {
    branches: ['卯', '申'],
    hiddenHe: [
      ['乙', '庚', '金'],  // 卯中乙与申中庚合金
    ],
  },
  {
    branches: ['寅', '丑'],
    hiddenHe: [
      ['甲', '己', '土'],  // 寅中甲与丑中己合土
      ['丙', '辛', '水'],  // 寅中丙与丑中辛合水
      ['戊', '癸', '火'],  // 寅中戊（余气）与丑中癸（余气）合火
    ],
  },
  {
    branches: ['巳', '酉'],
    hiddenHe: [
      ['丙', '辛', '水'],  // 巳中丙与酉中辛合水（部分派别承认）
    ],
  },
];

/**
 * 检查暗合（地支暗合）
 * 条件：四柱地支中存在暗合对（午亥/卯申/寅丑/巳酉）
 * 暗合力量弱于六合，但在论命时有重要参考价值
 */
export function checkAnhe(chart: BaziChart): AdvancedHehua[] {
  const branches = getBranches(chart);
  const results: AdvancedHehua[] = [];

  for (const pair of ANHE_PAIRS) {
    if (!branches.includes(pair.branches[0]) || !branches.includes(pair.branches[1])) continue;

    const heDescs = pair.hiddenHe.map(([g1, g2, elem]) => `${g1}${g2}合${elem}`);
    results.push({
      type: '暗合',
      elements: [...pair.branches],
      success: true,  // 暗合本身存在即为"成立"，化出五行力量弱
      description: `${pair.branches[0]}${pair.branches[1]}暗合：藏干${heDescs.join('、')}，暗合力量弱于明合，主暗中牵绊、隐情`,
    });
  }

  return results;
}

/**
 * 检查遥合（隔柱合）
 * 年干与时干相合（隔月干和日干，距离最远）
 * 力量较弱，标记为 partial
 */
export function checkYaohe(chart: BaziChart): AdvancedHehua[] {
  const results: AdvancedHehua[] = [];
  const yearGan = chart.year.gan;
  const hourGan = chart.hour.gan;

  for (const [g1, g2, elem] of TIANGAN_WUHE) {
    if (
      (yearGan === g1 && hourGan === g2) ||
      (yearGan === g2 && hourGan === g1)
    ) {
      results.push({
        type: '遥合',
        elements: [yearGan, hourGan],
        success: false,  // 遥合不合化，仅为遥合绊
        description: `${yearGan}与${hourGan}遥合（年干与时干隔月日两柱），合${elem}：距离太远，合而不化，仅为遥绊，力量极弱`,
      });
    }
  }

  return results;
}

/**
 * 检查争合（竞争合）
 * 两个相同天干同时与第三个天干相合
 * 争合不合：合化失败
 *
 * 例如：年月两甲争合日干己 → 争合不合
 */
export function checkZhenghe(chart: BaziChart): AdvancedHehua[] {
  const results: AdvancedHehua[] = [];
  const stems = getStems(chart);
  const pillarNames = ['年干', '月干', '日干', '时干'];

  for (const [g1, g2, elem] of TIANGAN_WUHE) {
    // 统计 g1 出现次数
    const g1Positions: number[] = [];
    const g2Positions: number[] = [];
    for (let i = 0; i < stems.length; i++) {
      if (stems[i] === g1) g1Positions.push(i);
      if (stems[i] === g2) g2Positions.push(i);
    }

    // 争合情形1：两个g1争合一个g2
    if (g1Positions.length >= 2 && g2Positions.length === 1) {
      const posNames = g1Positions.map(i => pillarNames[i]).join('、');
      results.push({
        type: '争合',
        elements: [g1, g2],
        success: false,  // 争合不合
        description: `${posNames}两${g1}争合${pillarNames[g2Positions[0]]}${g2}（合${elem}）：争合不合，合化失败，主犹豫不决、两难取舍`,
      });
    }

    // 争合情形2：两个g2争合一个g1
    if (g2Positions.length >= 2 && g1Positions.length === 1) {
      const posNames = g2Positions.map(i => pillarNames[i]).join('、');
      results.push({
        type: '争合',
        elements: [g1, g2],
        success: false,
        description: `${posNames}两${g2}争合${pillarNames[g1Positions[0]]}${g1}（合${elem}）：争合不合，合化失败，主犹豫不决、两难取舍`,
      });
    }
  }

  return results;
}

/**
 * 综合检查所有高阶合化（暗合+遥合+争合）
 */
export function checkAdvancedHehua(chart: BaziChart): AdvancedHehua[] {
  return [
    ...checkAnhe(chart),
    ...checkYaohe(chart),
    ...checkZhenghe(chart),
  ];
}

/**
 * 评估合化对用神的影响
 * @param hehuaResults 合化结果
 * @param yongshenElement 用神五行
 * @returns 影响评估
 */
export function evaluateHehuaEffectOnYongshen(
  hehuaResults: HehuaResult[],
  yongshenElement: string,
): {
  beneficial: boolean;
  score: number; // -5 到 +5
  description: string;
} {
  let totalScore = 0;
  const descriptions: string[] = [];

  for (const r of hehuaResults) {
    if (!r.success) continue;

    const weight = r.strength === 'full' ? 3 : r.strength === 'partial' ? 1.5 : 0;

    if (r.transformedElement === yongshenElement) {
      totalScore += weight;
      descriptions.push(`${r.type}化出${r.transformedElement}为用神，吉`);
    } else if (SHENG_MAP[r.transformedElement] === yongshenElement) {
      totalScore += weight * 0.5;
      descriptions.push(`${r.type}化出${r.transformedElement}生用神${yongshenElement}，小吉`);
    } else {
      // 化出的五行克用神
      const KE_MAP: Record<string, string> = {
        '金': '木', '木': '土', '土': '水', '水': '火', '火': '金',
      };
      if (KE_MAP[r.transformedElement] === yongshenElement) {
        totalScore -= weight;
        descriptions.push(`${r.type}化出${r.transformedElement}克用神${yongshenElement}，凶`);
      }
    }
  }

  const boundedScore = Math.max(-5, Math.min(5, Math.round(totalScore)));
  return {
    beneficial: boundedScore > 0,
    score: boundedScore,
    description: descriptions.length > 0 ? descriptions.join('；') : '合化对用神无明显影响',
  };
}
