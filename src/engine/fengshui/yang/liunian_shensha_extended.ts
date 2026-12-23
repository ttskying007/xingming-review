/**
 * 流年神煞扩展引擎 — 六十四卦布煞（林家）+ 三元九运飞星布煞（颜氏）+ 贵人增强
 *
 * 在 liunian_shensha.ts 基础结果上扩展：
 * 1. 林家六十四卦：坐山八卦为体（上卦），二十四山各配用卦（下卦）成卦，
 *    按卦运与当前元运的旺衰关系标注各山吉凶
 * 2. 颜氏飞星：三元九运运盘 + 流年年盘双星组合，输出九宫吉凶断语
 * 3. 贵人增强：天乙贵人 + 禄位 + 驿马，检测禄马交汇
 */

import type { LiunianShenshaResult } from '../types';
import { TWENTY_FOUR_MOUNTAINS } from '../constants';
import { analyzeLiunianShensha } from './liunian_shensha';
import { getGanZhiForYear, calcYearFlyingStar } from './liunian_data';
import { traceMountainFallback } from './mountain_fallback_trace'; // B5619：山名→卦名兜底统一留痕

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export interface HexagramEntry {
  mountain: string;
  /** 卦名（纯卦用传统名，余为上下卦组合） */
  hexagramName: string;
  upperGua: string;
  lowerGua: string;
  /** 卦运 1-9 */
  period: number;
  jixiong: 'ji' | 'ping' | 'xiong';
  note: string;
}

/** 林家六十四卦排盘 */
export interface HexagramChart {
  school: 'lin';
  sittingGua: string;
  /** 坐山成卦（坐卦为上、向卦为下） */
  sittingHexagram: string;
  entries: HexagramEntry[];
  summary: string;
}

export interface FlyingStarDecadePalace {
  palace: number;
  direction: string;
  /** 运星 */
  periodStar: number;
  /** 流年星 */
  yearStar: number;
  combo: string;
  jixiong: string;
}

/** 颜氏三元九运飞星排盘 */
export interface FlyingStarDecade {
  school: 'yan';
  period: number;
  centerYearStar: number;
  palaces: FlyingStarDecadePalace[];
  wuhuangDirection: string;
  summary: string;
}

/** 贵人增强结果 */
export interface EnhancedGuiRenResult {
  /** 天乙贵人所临地支（对应24山） */
  tianyiGuiren: string[];
  /** 禄位地支 */
  luwei: string;
  /** 驿马地支 */
  yima: string;
  /** 禄马交汇（禄/贵与驿马同宫） */
  luMaJiaoHui: boolean;
  description: string;
}

export interface ExtendedLiunianShenshaResult extends LiunianShenshaResult {
  hexagramChart?: HexagramChart;
  flyingStarDecade?: FlyingStarDecade;
  enhancedGuiRen?: EnhancedGuiRenResult;
}

// ═══════════════════════════════════════
// 基础数据（与 dayuanyuan.ts 同源约定）
// ═══════════════════════════════════════

/** 二十四山 → 所属八卦 */
const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

/** 八卦洛书数 */
const GUA_LUOSHU: Record<string, number> = {
  '坎': 1, '坤': 2, '震': 3, '巽': 4, '乾': 6, '兑': 7, '艮': 8, '离': 9,
};

/** 纯卦传统卦名 */
const PURE_HEXAGRAM_NAMES: Record<string, string> = {
  '乾': '乾为天', '坤': '坤为地', '坎': '坎为水', '离': '离为火',
  '震': '震为雷', '艮': '艮为山', '巽': '巽为风', '兑': '兑为泽',
};

/** 飞星路径：中→乾→兑→艮→离→坎→坤→震→巽（与 liunian_shensha.wuhuangPosition 同序） */
const FLY_PALACES = [5, 6, 7, 8, 9, 1, 2, 3, 4];
const FLY_DIRECTIONS = ['中', '西北', '西', '东北', '南', '北', '西南', '东', '东南'];

/** 天乙贵人（年干 → 贵人地支） */
const TIANYI_GUIREN: Record<string, string[]> = {
  '甲': ['丑', '未'], '戊': ['丑', '未'], '庚': ['丑', '未'],
  '乙': ['子', '申'], '己': ['子', '申'],
  '丙': ['亥', '酉'], '丁': ['亥', '酉'],
  '壬': ['巳', '卯'], '癸': ['巳', '卯'],
  '辛': ['午', '寅'],
};

/** 禄位（年干 → 禄地支） */
const LU_POSITIONS: Record<string, string> = {
  '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳',
  '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
};

/** 驿马（年支三合局 → 马地支） */
const YIMA_POSITIONS: Record<string, string> = {
  '申': '寅', '子': '寅', '辰': '寅',
  '寅': '申', '午': '申', '戌': '申',
  '巳': '亥', '酉': '亥', '丑': '亥',
  '亥': '巳', '卯': '巳', '未': '巳',
};

// ═══════════════════════════════════════
// 林家六十四卦
// ═══════════════════════════════════════

/** 卦运与当前元运的旺衰 → 吉凶 */
function hexagramJixiong(hexPeriod: number, currentPeriod: number): { jixiong: HexagramEntry['jixiong']; note: string } {
  if (hexPeriod === currentPeriod) return { jixiong: 'ji', note: '当运，卦气最旺' };
  if (Math.abs(hexPeriod - currentPeriod) === 1) return { jixiong: 'ji', note: '生气，卦气旺盛' };
  if (hexPeriod > currentPeriod && hexPeriod - currentPeriod <= 3) return { jixiong: 'ping', note: '进气，气运渐临' };
  if (hexPeriod < currentPeriod && currentPeriod - hexPeriod <= 2) return { jixiong: 'ping', note: '退气，气运渐退' };
  return { jixiong: 'xiong', note: '死气，卦气衰弱' };
}

function composeHexagram(upper: string, lower: string): { name: string; period: number } {
  const name = upper === lower
    ? (PURE_HEXAGRAM_NAMES[upper] ?? `${upper}${lower}`)
    : `${upper}${lower}`;
  const period = ((GUA_LUOSHU[upper] + GUA_LUOSHU[lower]) % 9) || 9;
  return { name, period };
}

/**
 * 林家六十四卦布煞：坐山八卦为体（上卦），二十四山各配用卦（下卦）
 */
export function calculateLinFamilyHexagramShensha(
  sittingMountain: string,
  facingMountain: string,
  currentPeriod: number = 9,
): HexagramChart {
  // B5619：坐/向不认 ⇒ 兜底必须留痕（流年神煞按坐山起，整年吉凶会偏）
  const sittingGua = MOUNTAIN_TO_GUA[sittingMountain] ?? traceMountainFallback('gua', sittingMountain, '坎');
  const facingGua = MOUNTAIN_TO_GUA[facingMountain] ?? traceMountainFallback('gua', facingMountain, sittingGua);
  const sittingHex = composeHexagram(sittingGua, facingGua);

  const entries: HexagramEntry[] = TWENTY_FOUR_MOUNTAINS.map((mountain: string) => {
    // B5619 guarded：`mountain` 来自 24 山枚举（TWENTY_FOUR_MOUNTAINS），查表恒命中
    const lowerGua = MOUNTAIN_TO_GUA[mountain] ?? '坎';
    const hex = composeHexagram(sittingGua, lowerGua);
    const { jixiong, note } = hexagramJixiong(hex.period, currentPeriod);
    return {
      mountain,
      hexagramName: hex.name,
      upperGua: sittingGua,
      lowerGua,
      period: hex.period,
      jixiong,
      note,
    };
  });

  const jiCount = entries.filter(e => e.jixiong === 'ji').length;
  const xiongCount = entries.filter(e => e.jixiong === 'xiong').length;
  return {
    school: 'lin',
    sittingGua,
    sittingHexagram: sittingHex.name,
    entries,
    summary: `坐${sittingMountain}成${sittingHex.name}（${sittingHex.period}运卦），二十四山吉位${jiCount}处、凶位${xiongCount}处`,
  };
}

// ═══════════════════════════════════════
// 颜氏三元九运飞星
// ═══════════════════════════════════════

/** 从中宫星起飞九宫（顺飞） */
function flyFromCenter(centerStar: number): Map<number, number> {
  const out = new Map<number, number>();
  let star = centerStar;
  for (const palace of FLY_PALACES) {
    out.set(palace, star);
    star = star >= 9 ? 1 : star + 1;
  }
  return out;
}

/** 双星组合吉凶简判 */
function comboJixiong(periodStar: number, yearStar: number, period: number): string {
  const pair = [periodStar, yearStar];
  if (periodStar === 5 && yearStar === 2) return '大凶（二五交加）';
  if (periodStar === 2 && yearStar === 5) return '大凶（二五交加）';
  if (pair.includes(5)) return '凶（五黄煞临）';
  if ((periodStar === 2 && yearStar === 3) || (periodStar === 3 && yearStar === 2)) return '凶（斗牛煞）';
  if (yearStar === period) return '大吉（流年当运星到）';
  const shengqi = (period % 9) + 1;
  if (yearStar === shengqi) return '吉（生气星到）';
  if (pair.includes(2)) return '小凶（病符星）';
  if ([1, 6, 8].includes(yearStar)) return '吉（吉星临宫）';
  return '平';
}

/**
 * 颜氏飞星布煞：运盘（运星入中）+ 流年年盘 双星组合
 */
export function calculateYanFlyingStar(
  year: number,
  _sittingMountain: string,
  period: number = 9,
): FlyingStarDecade {
  const centerYearStar = calcYearFlyingStar(year);
  const periodMap = flyFromCenter(period);
  const yearMap = flyFromCenter(centerYearStar);

  let wuhuangDirection = '中';
  const palaces: FlyingStarDecadePalace[] = FLY_PALACES.map((palace, i) => {
    const periodStar = periodMap.get(palace)!;
    const yearStar = yearMap.get(palace)!;
    if (yearStar === 5) wuhuangDirection = FLY_DIRECTIONS[i];
    return {
      palace,
      direction: FLY_DIRECTIONS[i],
      periodStar,
      yearStar,
      combo: `${periodStar}+${yearStar}`,
      jixiong: comboJixiong(periodStar, yearStar, period),
    };
  });

  return {
    school: 'yan',
    period,
    centerYearStar,
    palaces,
    wuhuangDirection,
    summary: `${year}年${centerYearStar}入中，五黄飞临${wuhuangDirection}方，${period}运运星与年星双盘组合`,
  };
}

// ═══════════════════════════════════════
// 贵人增强（禄马贵人）
// ═══════════════════════════════════════

export function calculateEnhancedGuiRen(
  _sittingMountain: string,
  yearGanZhi: string,
): EnhancedGuiRenResult {
  const gan = yearGanZhi[0] ?? '';
  const zhi = yearGanZhi[1] ?? '';
  const tianyiGuiren = TIANYI_GUIREN[gan] ?? [];
  const luwei = LU_POSITIONS[gan] ?? '';
  const yima = YIMA_POSITIONS[zhi] ?? '';
  const luMaJiaoHui = !!yima && (luwei === yima || tianyiGuiren.includes(yima));

  const parts = [
    tianyiGuiren.length ? `天乙贵人在${tianyiGuiren.join('、')}山` : '',
    luwei ? `禄位在${luwei}山` : '',
    yima ? `驿马在${yima}山` : '',
    luMaJiaoHui ? '禄马交汇，动中得贵，宜开门纳气/设收银主位' : '',
  ].filter(Boolean);

  return {
    tianyiGuiren, luwei, yima, luMaJiaoHui,
    description: parts.join('；') || '流年干支无法解析贵人方位',
  };
}

// ═══════════════════════════════════════
// 汇总入口
// ═══════════════════════════════════════

/**
 * 扩展版流年神煞分析（基础神煞 + 林家六十四卦 + 颜氏飞星 + 贵人增强）
 *
 * @param options.school 流派选择：lin=仅六十四卦，yan=仅飞星，both=全部（默认）
 */
export function analyzeExtendedLiunianShensha(
  yearGanZhi: string,
  sittingMountain: string,
  facingMountain: string,
  options?: { school?: 'lin' | 'yan' | 'both'; year?: number; period?: number },
): ExtendedLiunianShenshaResult {
  const school = options?.school ?? 'both';
  const year = options?.year ?? new Date().getFullYear();
  const period = options?.period ?? 9;

  const base = analyzeLiunianShensha(yearGanZhi, sittingMountain, facingMountain, year);
  const result: ExtendedLiunianShenshaResult = { ...base };

  if (school === 'lin' || school === 'both') {
    result.hexagramChart = calculateLinFamilyHexagramShensha(sittingMountain, facingMountain, period);
  }
  if (school === 'yan' || school === 'both') {
    result.flyingStarDecade = calculateYanFlyingStar(year, sittingMountain, period);
  }
  result.enhancedGuiRen = calculateEnhancedGuiRen(sittingMountain, yearGanZhi);
  return result;
}

/**
 * 按公历年份的扩展分析入口
 */
export function analyzeExtendedLiunianShenshaByYear(
  year: number,
  sittingMountain: string,
  facingMountain: string,
  options?: { school?: 'lin' | 'yan' | 'both'; period?: number },
): ExtendedLiunianShenshaResult {
  const { ganzhi } = getGanZhiForYear(year);
  return analyzeExtendedLiunianShensha(ganzhi, sittingMountain, facingMountain, { ...options, year });
}
