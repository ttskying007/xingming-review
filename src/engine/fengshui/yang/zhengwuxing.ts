/**
 * 正五行风水引擎
 *
 * 以坐山正五行为核心：
 * 1. 坐山五行确定
 * 2. 朝向五行
 * 3. 坐向生克关系
 * 4. 楼层五行与坐山五行配合
 * 5. 各方位五行与坐山五行的生克
 * 6. 流年五行与坐山五行关系
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING, WUXING_SHENG, WUXING_KE } from '../constants';
import { resolveMoveInYear } from './move_in';

// ===== 楼层五行 =====

/** 楼层五行：1/6水、2/7火、3/8木、4/9金、5/10土（河图数） */
function floorWuxing(floor: number): string {
  const mod = floor % 10;
  if (mod === 1 || mod === 6) return '水';
  if (mod === 2 || mod === 7) return '火';
  if (mod === 3 || mod === 8) return '木';
  if (mod === 4 || mod === 9) return '金';
  return '土'; // 5, 10, 0
}

// ===== 流年五行 =====

/** 流年天干五行 */
const TIANGAN_WUXING = ['木', '木', '火', '火', '土', '土', '金', '金', '水', '水']; // 甲乙丙丁戊己庚辛壬癸
function yearWuxing(year: number): string {
  return TIANGAN_WUXING[year % 10];
}

// ===== 五行关系判定 =====

function wuxingRelation(a: string, b: string): string {
  if (a === b) return '比和';
  if (WUXING_SHENG[a] === b) return '生出';
  if (WUXING_SHENG[b] === a) return '生入';
  if (WUXING_KE[a] === b) return '克出';
  if (WUXING_KE[b] === a) return '克入';
  return '无';
}

// ===== 各方位五行 =====

const DIRECTIONS = [
  { name: '北', mountains: ['壬', '子', '癸'] },
  { name: '东北', mountains: ['丑', '艮', '寅'] },
  { name: '东', mountains: ['甲', '卯', '乙'] },
  { name: '东南', mountains: ['辰', '巽', '巳'] },
  { name: '南', mountains: ['丙', '午', '丁'] },
  { name: '西南', mountains: ['未', '坤', '申'] },
  { name: '西', mountains: ['庚', '酉', '辛'] },
  { name: '西北', mountains: ['戌', '乾', '亥'] },
];

// ===== 核心分析 =====

interface ZhengWuxingResult {
  sittingWuxing: string;
  facingWuxing: string;
  sittingFacingRelation: string;
  floorWuxing?: string;
  floorRelation?: string;
  yearWuxing?: string;
  yearRelation?: string;
  directionAnalysis: Array<{ direction: string; wuxing: string; relation: string }>;
}

function analyzeZhengWuxing(input: YangHouseInput): ZhengWuxingResult {
  const { sitting, facing, floor } = input;
  const sittingWx = MOUNTAIN_WUXING[sitting] || '土';
  const facingWx = MOUNTAIN_WUXING[facing] || '土';
  const sittingFacingRel = wuxingRelation(sittingWx, facingWx);

  let floorWx: string | undefined;
  let floorRel: string | undefined;
  if (floor !== undefined && floor > 0) {
    floorWx = floorWuxing(floor);
    floorRel = wuxingRelation(sittingWx, floorWx);
  }

  let yearWx: string | undefined;
  let yearRel: string | undefined;
  const year = resolveMoveInYear(input, new Date().getFullYear())!;
  yearWx = yearWuxing(year);
  yearRel = wuxingRelation(sittingWx, yearWx);

  const directionAnalysis: Array<{ direction: string; wuxing: string; relation: string }> = [];
  for (const dir of DIRECTIONS) {
    const dirWx = MOUNTAIN_WUXING[dir.mountains[1]] || '土'; // 取中位山
    const rel = wuxingRelation(sittingWx, dirWx);
    directionAnalysis.push({ direction: dir.name, wuxing: dirWx, relation: rel });
  }

  return {
    sittingWuxing: sittingWx,
    facingWuxing: facingWx,
    sittingFacingRelation: sittingFacingRel,
    floorWuxing: floorWx,
    floorRelation: floorRel,
    yearWuxing: yearWx,
    yearRelation: yearRel,
    directionAnalysis,
  };
}

// ===== 评分 =====

function scoreZhengWuxing(result: ZhengWuxingResult): {
  score: number;
  recommendations: string[];
  auspicious: string[];
  inauspicious: string[];
} {
  const recs: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let s = 55;

  // 坐向关系
  const relScores: Record<string, number> = {
    '生入': 15, '克出': 10, '比和': 8, '生出': -5, '克入': -15,
  };
  s += relScores[result.sittingFacingRelation] || 0;
  if (result.sittingFacingRelation === '生入') {
    recs.push(`坐${result.sittingWuxing}向${result.facingWuxing}，生入为吉，向气生坐，主财源广进`);
    auspicious.push('坐向生入');
  } else if (result.sittingFacingRelation === '克出') {
    recs.push(`坐${result.sittingWuxing}向${result.facingWuxing}，克出为吉，坐制向方，主掌控力强`);
    auspicious.push('坐向克出');
  } else if (result.sittingFacingRelation === '克入') {
    recs.push(`坐${result.sittingWuxing}向${result.facingWuxing}，克入为凶，向方克坐，需化解`);
    inauspicious.push('坐向克入');
  } else if (result.sittingFacingRelation === '比和') {
    recs.push(`坐向五行相同（${result.sittingWuxing}），比和为中平`);
  }

  // 楼层关系
  if (result.floorWuxing && result.floorRelation) {
    const floorRelScores: Record<string, number> = {
      '生入': 10, '克出': 5, '比和': 5, '生出': -3, '克入': -10,
    };
    s += floorRelScores[result.floorRelation] || 0;
    recs.push(`楼层五行${result.floorWuxing}，与坐山${result.sittingWuxing}为${result.floorRelation}关系`);
    if (result.floorRelation === '生入') auspicious.push('楼层生坐');
    if (result.floorRelation === '克入') inauspicious.push('楼层克坐');
  }

  // 流年关系
  if (result.yearWuxing && result.yearRelation) {
    const yearRelScores: Record<string, number> = {
      '生入': 8, '克出': 4, '比和': 3, '生出': -2, '克入': -8,
    };
    s += yearRelScores[result.yearRelation] || 0;
    recs.push(`流年五行${result.yearWuxing}，与坐山${result.sittingWuxing}为${result.yearRelation}关系`);
  }

  // 方位分析
  for (const dir of result.directionAnalysis) {
    if (dir.relation === '生入') auspicious.push(`${dir.direction}方（${dir.wuxing}）生坐山`);
    if (dir.relation === '克入') inauspicious.push(`${dir.direction}方（${dir.wuxing}）克坐山`);
  }

  return { score: Math.max(0, Math.min(100, s)), recommendations: recs, auspicious, inauspicious };
}

// ===== 插件导出 =====

export const zhengwuxingPlugin: FengshuiSchoolPlugin = {
  school: 'zhengwuxing',
  name: '正五行',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const result = analyzeZhengWuxing(yangInput);
    const { score, recommendations, auspicious, inauspicious } = scoreZhengWuxing(result);

    return {
      school: 'zhengwuxing',
      schoolName: '正五行',
      score,
      details: result as unknown as Record<string, unknown>,
      auspicious,
      inauspicious,
      recommendations,
      passages: [
        '青囊奥语·正五行篇',
        '地理五诀·龙向水',
      ],
      sourceVerification: 'inferred',
    };
  },
};
