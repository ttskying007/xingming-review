/**
 * 星宿派风水引擎
 *
 * 以二十八星宿配合方位：
 * 1. 坐山对应的星宿（24山映射到28宿）
 * 2. 朝向对应的星宿
 * 3. 坐向星宿的五行生克
 * 4. 星宿所属方位（东南西北）与坐向配合
 * 5. 星宿动物属性吉凶
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { WUXING_SHENG, WUXING_KE } from '../constants';

// ===== 二十八宿数据 =====

interface Xingxiu {
  name: string;
  element: string;
  animal: string;
  direction: string;
  index: number;
}

const TWENTY_EIGHT_MANSIONS: Xingxiu[] = [
  // 东方七宿（青龙）
  { name: '角', element: '木', animal: '蛟', direction: '东', index: 0 },
  { name: '亢', element: '金', animal: '龙', direction: '东', index: 1 },
  { name: '氐', element: '土', animal: '貉', direction: '东', index: 2 },
  { name: '房', element: '日', animal: '兔', direction: '东', index: 3 },
  { name: '心', element: '月', animal: '狐', direction: '东', index: 4 },
  { name: '尾', element: '火', animal: '虎', direction: '东', index: 5 },
  { name: '箕', element: '水', animal: '豹', direction: '东', index: 6 },
  // 北方七宿（玄武）
  { name: '斗', element: '木', animal: '獬', direction: '北', index: 7 },
  { name: '牛', element: '金', animal: '牛', direction: '北', index: 8 },
  { name: '女', element: '土', animal: '蝠', direction: '北', index: 9 },
  { name: '虚', element: '日', animal: '鼠', direction: '北', index: 10 },
  { name: '危', element: '月', animal: '燕', direction: '北', index: 11 },
  { name: '室', element: '火', animal: '猪', direction: '北', index: 12 },
  { name: '壁', element: '水', animal: '貐', direction: '北', index: 13 },
  // 西方七宿（白虎）
  { name: '奎', element: '木', animal: '狼', direction: '西', index: 14 },
  { name: '娄', element: '金', animal: '狗', direction: '西', index: 15 },
  { name: '胃', element: '土', animal: '雉', direction: '西', index: 16 },
  { name: '昴', element: '日', animal: '鸡', direction: '西', index: 17 },
  { name: '毕', element: '月', animal: '乌', direction: '西', index: 18 },
  { name: '觜', element: '火', animal: '猴', direction: '西', index: 19 },
  { name: '参', element: '水', animal: '猿', direction: '西', index: 20 },
  // 南方七宿（朱雀）
  { name: '井', element: '木', animal: '犴', direction: '南', index: 21 },
  { name: '鬼', element: '金', animal: '羊', direction: '南', index: 22 },
  { name: '柳', element: '土', animal: '獐', direction: '南', index: 23 },
  { name: '星', element: '日', animal: '马', direction: '南', index: 24 },
  { name: '张', element: '月', animal: '鹿', direction: '南', index: 25 },
  { name: '翼', element: '火', animal: '蛇', direction: '南', index: 26 },
  { name: '轸', element: '水', animal: '蚓', direction: '南', index: 27 },
];

// ===== 24山 → 28宿映射 =====

/** 二十四山按度数均分映射到二十八宿（近似） */
const MOUNTAIN_TO_XINGXIU: Record<string, string> = {
  '壬': '危', '子': '虚', '癸': '女',
  '丑': '牛', '艮': '斗', '寅': '箕',
  '甲': '尾', '卯': '心', '乙': '房',
  '辰': '氐', '巽': '亢', '巳': '角',
  '丙': '轸', '午': '星', '丁': '柳',
  '未': '鬼', '坤': '井', '申': '参',
  '庚': '觜', '酉': '毕', '辛': '昴',
  '戌': '胃', '乾': '娄', '亥': '奎',
};

/** 方向对应关系 */
const DIRECTION_OPPOSITES: Record<string, string> = {
  '东': '西', '西': '东', '南': '北', '北': '南',
};

// ===== 动物吉凶 =====

const ANIMAL_JIXIONG: Record<string, '吉' | '凶' | '半吉'> = {
  '蛟': '吉', '龙': '吉', '貉': '凶', '兔': '吉', '狐': '凶', '虎': '凶', '豹': '凶',
  '獬': '吉', '牛': '吉', '蝠': '凶', '鼠': '凶', '燕': '吉', '猪': '吉', '貐': '半吉',
  '狼': '凶', '狗': '吉', '雉': '吉', '鸡': '吉', '乌': '半吉', '猴': '半吉', '猿': '吉',
  '犴': '半吉', '羊': '吉', '獐': '凶', '马': '吉', '鹿': '吉', '蛇': '凶', '蚓': '半吉',
};

// ===== 五行关系 =====

function wuxingRelation(a: string, b: string): string {
  if (a === b) return '比和';
  if (WUXING_SHENG[a] === b) return '生出';
  if (WUXING_SHENG[b] === a) return '生入';
  if (WUXING_KE[a] === b) return '克出';
  if (WUXING_KE[b] === a) return '克入';
  return '无';
}

/** 星宿五行转换：日→火，月→水 */
function xingxiuElement(el: string): string {
  if (el === '日') return '火';
  if (el === '月') return '水';
  return el;
}

// ===== 核心分析 =====

interface XingxiuResult {
  sittingXingxiu: Xingxiu | null;
  facingXingxiu: Xingxiu | null;
  sittingElement: string;
  facingElement: string;
  elementRelation: string;
  directionMatch: boolean;
  sittingAnimalJixiong: string;
  facingAnimalJixiong: string;
}

function analyzeXingxiu(input: YangHouseInput): XingxiuResult {
  const { sitting, facing } = input;

  const sittingName = MOUNTAIN_TO_XINGXIU[sitting] || '';
  const facingName = MOUNTAIN_TO_XINGXIU[facing] || '';

  const sittingXingxiu = TWENTY_EIGHT_MANSIONS.find(x => x.name === sittingName) || null;
  const facingXingxiu = TWENTY_EIGHT_MANSIONS.find(x => x.name === facingName) || null;

  const sittingElement = sittingXingxiu ? xingxiuElement(sittingXingxiu.element) : '土';
  const facingElement = facingXingxiu ? xingxiuElement(facingXingxiu.element) : '土';
  const elementRelation = wuxingRelation(sittingElement, facingElement);

  // 方位配合：坐山方位与朝向方位应相对
  const sittingDir = sittingXingxiu?.direction || '';
  const facingDir = facingXingxiu?.direction || '';
  const directionMatch = sittingDir !== '' && facingDir !== '' &&
    DIRECTION_OPPOSITES[sittingDir] === facingDir;

  const sittingAnimalJixiong = sittingXingxiu
    ? (ANIMAL_JIXIONG[sittingXingxiu.animal] || '半吉')
    : '未知';
  const facingAnimalJixiong = facingXingxiu
    ? (ANIMAL_JIXIONG[facingXingxiu.animal] || '半吉')
    : '未知';

  return {
    sittingXingxiu,
    facingXingxiu,
    sittingElement,
    facingElement,
    elementRelation,
    directionMatch,
    sittingAnimalJixiong,
    facingAnimalJixiong,
  };
}

// ===== 评分 =====

function scoreXingxiu(result: XingxiuResult): {
  score: number;
  recommendations: string[];
  auspicious: string[];
  inauspicious: string[];
} {
  const recs: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let s = 55;

  // 五行生克
  const relScores: Record<string, number> = {
    '生入': 15, '克出': 8, '比和': 5, '生出': -5, '克入': -12,
  };
  s += relScores[result.elementRelation] || 0;
  if (result.elementRelation === '生入') {
    auspicious.push('坐向星宿生入');
    recs.push(`坐山星宿${result.sittingElement}，朝向星宿${result.facingElement}，生入为吉`);
  } else if (result.elementRelation === '克入') {
    inauspicious.push('坐向星宿克入');
    recs.push(`坐山星宿${result.sittingElement}，朝向星宿${result.facingElement}，克入为凶`);
  } else {
    recs.push(`坐山星宿${result.sittingElement}，朝向星宿${result.facingElement}，${result.elementRelation}关系`);
  }

  // 方位配合
  if (result.directionMatch) {
    s += 10;
    auspicious.push('星宿方位对冲');
    recs.push('坐向星宿方位正好相对（如东对西），气场端正');
  } else {
    recs.push(`坐山星宿方位：${result.sittingXingxiu?.direction || '未知'}，朝向星宿方位：${result.facingXingxiu?.direction || '未知'}，非正对`);
  }

  // 动物吉凶
  const animalScores: Record<string, number> = { '吉': 8, '半吉': 3, '凶': -8 };
  if (result.sittingXingxiu) {
    s += animalScores[result.sittingAnimalJixiong] || 0;
    recs.push(`坐山星宿${result.sittingXingxiu.name}（${result.sittingXingxiu.animal}），属性${result.sittingAnimalJixiong}`);
    if (result.sittingAnimalJixiong === '吉') auspicious.push(`坐山${result.sittingXingxiu.animal}宿吉`);
    if (result.sittingAnimalJixiong === '凶') inauspicious.push(`坐山${result.sittingXingxiu.animal}宿凶`);
  }
  if (result.facingXingxiu) {
    s += animalScores[result.facingAnimalJixiong] || 0;
    recs.push(`朝向星宿${result.facingXingxiu.name}（${result.facingXingxiu.animal}），属性${result.facingAnimalJixiong}`);
    if (result.facingAnimalJixiong === '吉') auspicious.push(`朝向${result.facingXingxiu.animal}宿吉`);
    if (result.facingAnimalJixiong === '凶') inauspicious.push(`朝向${result.facingXingxiu.animal}宿凶`);
  }

  return { score: Math.max(0, Math.min(100, s)), recommendations: recs, auspicious, inauspicious };
}

// ===== 插件导出 =====

export const xingxiuPlugin: FengshuiSchoolPlugin = {
  school: 'xingxiu',
  name: '星宿派',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const result = analyzeXingxiu(yangInput);
    const { score, recommendations, auspicious, inauspicious } = scoreXingxiu(result);

    return {
      school: 'xingxiu',
      schoolName: '星宿派',
      score,
      details: result as unknown as Record<string, unknown>,
      auspicious,
      inauspicious,
      recommendations,
      passages: [
        '二十八宿经',
        '天步真原·星宿篇',
      ],
      sourceVerification: 'inferred',
    };
  },
};
