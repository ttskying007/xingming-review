/**
 * 玄空大卦派风水引擎
 *
 * 六十四卦配合方位：
 * - 64卦配64方位（每卦5.625°）
 * - 卦运判定（一运到九运）
 * - 坐山卦与朝向卦的配合
 * - 卦气旺衰评估
 * - 与玄空飞星区别：用64卦而非9星
 *
 * 注意：本模块为算法化实现，基于玄空大卦派通行框架编码。
 * sourceVerification: 'modern_composition'
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { resolveMoveInYear } from './move_in';
import { MOUNTAIN_DEGREES, PERIOD_YEARS } from '../constants';

// ===== 六十四卦基础数据 =====

/** 八卦符号（先天序：乾兑离震巽坎艮坤） */
const BAGUA_SYMBOLS = ['☰', '☱', '☲', '☳', '☴', '☵', '☶', '☷'] as const;
const BAGUA_NAMES = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'] as const;

/** 64卦名称（上卦×下卦，8×8） */
const HEXAGRAM_NAMES: string[][] = [];
for (let upper = 0; upper < 8; upper++) {
  const row: string[] = [];
  for (let lower = 0; lower < 8; lower++) {
    if (upper === lower) {
      row.push(`${BAGUA_NAMES[upper]}为${BAGUA_NAMES[upper]}`);
    } else {
      row.push(`${BAGUA_NAMES[upper]}上${BAGUA_NAMES[lower]}下`);
    }
  }
  HEXAGRAM_NAMES.push(row);
}

/** 卦运表（通行玄空大卦1-9运分配，简化版）
 *  规则：上卦数+下卦数 → 合十为一运，合五为五运，余类推
 *  先天数：乾1兑2离3震4巽5坎6艮7坤8
 */
function computeGuaYun(upper: number, lower: number): number {
  const upperNum = upper + 1; // 乾1...坤8
  const lowerNum = lower + 1;
  const sum = upperNum + lowerNum;
  // 合十取1运，合五取5运，其他取个位
  if (sum === 10) return 1;
  if (sum === 5 || sum === 15) return 5;
  return sum > 9 ? sum - 9 : sum;
}

/** 获取当前元运（基于年份） */
function getCurrentPeriod(year?: number): number {
  const y = year || new Date().getFullYear();
  for (const [period, [start, end]] of Object.entries(PERIOD_YEARS)) {
    if (y >= start && y <= end) return Number(period);
  }
  return 9; // 默认九运
}

/** 度数 → 64卦索引（每卦5.625°，从0°正北顺时针） */
function degreeToHexIndex(degree: number): { upper: number; lower: number; index: number } {
  const normalized = ((degree % 360) + 360) % 360;
  const index = Math.floor(normalized / 5.625) % 64;
  const upper = Math.floor(index / 8);
  const lower = index % 8;
  return { upper, lower, index };
}

/** 坐山名 → 中心度数 */
function mountainToDegree(mountain: string): number {
  return MOUNTAIN_DEGREES[mountain] ?? 0;
}

// ===== 卦气旺衰 =====

/** 卦气旺衰判定（当运卦旺，生运卦相，退运卦衰） */
function evaluateGuaQi(guaYun: number, currentPeriod: number): '旺' | '相' | '休' | '囚' | '死' {
  const diff = ((currentPeriod - guaYun) + 9) % 9;
  if (diff === 0) return '旺'; // 当运
  if (diff === 1 || diff === 8) return '相'; // 相邻运
  if (diff === 2 || diff === 7) return '休';
  if (diff === 3 || diff === 6) return '囚';
  return '死'; // 远离当运
}

const GUAAI_SCORE: Record<string, number> = { '旺': 20, '相': 12, '休': 0, '囚': -8, '死': -15 };

// ===== 坐向卦配合 =====

/** 坐山卦与朝向卦的配合评分 */
function evaluateSittingFacingHex(
  sitUpper: number, sitLower: number,
  facUpper: number, facLower: number,
): { score: number; notes: string[] } {
  const notes: string[] = [];
  let score = 0;

  // 1. 上下卦交錯：坐山卦与朝向卦是否有生成关系
  if (sitUpper === facLower || sitLower === facUpper) {
    score += 10;
    notes.push('坐向卦有交错生成关系，配合佳');
  }

  // 2. 纯卦（上下同）vs 杂卦
  const sitPure = sitUpper === sitLower;
  const facPure = facUpper === facLower;
  if (sitPure && facPure) {
    score += 5;
    notes.push('坐向均为纯卦，气场纯正');
  }

  // 3. 先天数合十（上卦数+下卦数=10）
  const sitSum = (sitUpper + 1) + (sitLower + 1);
  const facSum = (facUpper + 1) + (facLower + 1);
  if (sitSum === 10 || facSum === 10) {
    score += 8;
    notes.push('卦数合十，得先天圆满');
  }

  // 4. 坐向卦数差值
  const sitTotal = (sitUpper + 1) * 8 + (sitLower + 1);
  const facTotal = (facUpper + 1) * 8 + (facLower + 1);
  const gap = Math.abs(sitTotal - facTotal);
  if (gap <= 8) {
    score += 5;
    notes.push('坐向卦序相近，气场协调');
  } else if (gap > 40) {
    score -= 5;
    notes.push('坐向卦序差距大，气场可能冲突');
  }

  return { score, notes };
}

// ===== 主分析函数 =====

function analyzeXuankongDagua(
  sitting: string, facing: string, moveInYear?: number,
): { score: number; details: Record<string, unknown>; auspicious: string[]; inauspicious: string[]; notes: string[] } {
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const notes: string[] = [];
  let score = 50;

  const currentPeriod = getCurrentPeriod(moveInYear);
  notes.push(`当前元运：${currentPeriod}运`);

  // 坐山卦
  const sitDeg = mountainToDegree(sitting);
  const sitHex = degreeToHexIndex(sitDeg);
  const sitGuaName = HEXAGRAM_NAMES[sitHex.upper][sitHex.lower];
  const sitYun = computeGuaYun(sitHex.upper, sitHex.lower);
  const sitQi = evaluateGuaQi(sitYun, currentPeriod);
  notes.push(`坐山卦：${sitGuaName}（${BAGUA_SYMBOLS[sitHex.upper]}${BAGUA_SYMBOLS[sitHex.lower]}），${sitYun}运卦，卦气「${sitQi}」`);
  score += GUAAI_SCORE[sitQi];
  if (sitQi === '旺' || sitQi === '相') {
    auspicious.push(`坐山卦「${sitGuaName}」${sitYun}运（${sitQi}），卦气得令`);
  } else if (sitQi === '死' || sitQi === '囚') {
    inauspicious.push(`坐山卦「${sitGuaName}」${sitYun}运（${sitQi}），卦气失令`);
  }

  // 朝向卦
  const facDeg = mountainToDegree(facing);
  const facHex = degreeToHexIndex(facDeg);
  const facGuaName = HEXAGRAM_NAMES[facHex.upper][facHex.lower];
  const facYun = computeGuaYun(facHex.upper, facHex.lower);
  const facQi = evaluateGuaQi(facYun, currentPeriod);
  notes.push(`朝向卦：${facGuaName}（${BAGUA_SYMBOLS[facHex.upper]}${BAGUA_SYMBOLS[facHex.lower]}），${facYun}运卦，卦气「${facQi}」`);
  score += GUAAI_SCORE[facQi];
  if (facQi === '旺' || facQi === '相') {
    auspicious.push(`朝向卦「${facGuaName}」${facYun}运（${facQi}），朝向得令`);
  } else if (facQi === '死' || facQi === '囚') {
    inauspicious.push(`朝向卦「${facGuaName}」${facYun}运（${facQi}），朝向失令`);
  }

  // 坐向配合
  const pairResult = evaluateSittingFacingHex(sitHex.upper, sitHex.lower, facHex.upper, facHex.lower);
  score += pairResult.score;
  notes.push(...pairResult.notes);

  // 64方位简要概览（仅标注当运卦所在方位）
  const activeDirections: string[] = [];
  for (let i = 0; i < 64; i++) {
    const u = Math.floor(i / 8);
    const l = i % 8;
    const yun = computeGuaYun(u, l);
    const qi = evaluateGuaQi(yun, currentPeriod);
    if (qi === '旺') {
      const deg = i * 5.625;
      activeDirections.push(`${deg.toFixed(1)}°（${HEXAGRAM_NAMES[u][l]}，${yun}运旺卦）`);
    }
  }
  if (activeDirections.length > 0) {
    notes.push(`当运旺卦方位：${activeDirections.slice(0, 6).join('；')}`);
    auspicious.push(...activeDirections.slice(0, 3));
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    details: {
      currentPeriod,
      sittingHex: { name: sitGuaName, upper: BAGUA_NAMES[sitHex.upper], lower: BAGUA_NAMES[sitHex.lower], yun: sitYun, qi: sitQi },
      facingHex: { name: facGuaName, upper: BAGUA_NAMES[facHex.upper], lower: BAGUA_NAMES[facHex.lower], yun: facYun, qi: facQi },
    },
    auspicious, inauspicious, notes,
  };
}

// ===== 插件导出 =====

export const xuankongdaguaPlugin: FengshuiSchoolPlugin = {
  school: 'xuankongdagua',
  name: '玄空大卦派',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';
    /**
     * B4081 — `moveInYear` 缺失时下游 `getCurrentPeriod(undefined)` 会**按当前年取元运**
     * （这是玄空大卦的常规做法，不是编数据），但必须让人分得清"我填的"与"系统按当前年推的"。
     */
    // B5565：moveInDate 也要生效
    const resolvedMoveInYear = resolveMoveInYear(yangInput);
    const result = analyzeXuankongDagua(sitting, facing, resolvedMoveInYear);

    return {
      school: 'xuankongdagua',
      schoolName: '玄空大卦派',
      score: result.score,
      details: {
        ...(result.details as Record<string, unknown>),
        moveInYearProvenance: resolvedMoveInYear ? 'input' : 'current-year',
        ...(resolvedMoveInYear ? {} : { provenanceNote: '未提供入住年，元运按当前年份推算（非用户输入）' }),
      },
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: result.notes,
      // 玄空大卦派为算法化实现，基于通行64卦框架编码
      sourceVerification: 'modern_composition',
    };
  },
};
