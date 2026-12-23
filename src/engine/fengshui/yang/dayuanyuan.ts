/**
 * 大三元易理派风水引擎
 *
 * 核心算法：
 * 1. 先天八卦配后天八卦的体用关系
 * 2. 六十四卦方位圆图与坐向配合
 * 3. 三元（上元/中元/下元）与卦运配合
 * 4. 卦气旺衰评估
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { resolveMoveInYear } from './move_in';
import { MOUNTAIN_WUXING, MOUNTAIN_TO_GUA, WUXING_SHENG, WUXING_KE, PERIOD_YEARS } from '../constants';

// ===== 八卦基础 =====

/** 二十四山 → 所属八卦 */
// B3901：删除本文件里的**第 4 份** 24 山→卦复制表，统一走 `fengshui/constants.ts` 的单一真源
// （B3858 收口时只清了门店/居家两份，这一份漏网；复制表 = 静默兜底的温床）
// 注意：`import` 放在文件顶部原有 import 之后（见下），此处保留注释说明来历。

/** 先天八卦方位（邵雍先天图） */
const XIANTIAN_POSITION: Record<string, string> = {
  '乾': '南', '坤': '北', '离': '东', '坎': '西',
  '兑': '东南', '艮': '西北', '震': '东北', '巽': '西南',
};

/** 后天八卦方位 */
const HOUTIAN_POSITION: Record<string, string> = {
  '坎': '北', '坤': '西南', '震': '东', '巽': '东南',
  '乾': '西北', '兑': '西', '艮': '东北', '离': '南',
};

/** 八卦五行 */
const GUA_WUXING: Record<string, string> = {
  '乾': '金', '兑': '金', '离': '火', '震': '木',
  '巽': '木', '坎': '水', '艮': '土', '坤': '土',
};

/** 八卦洛书数 */
const GUA_LUOSHU: Record<string, number> = {
  '坎': 1, '坤': 2, '震': 3, '巽': 4, '乾': 6, '兑': 7, '艮': 8, '离': 9,
};

// ===== 六十四卦核心表 =====

interface HexagramInfo {
  name: string;
  upperGua: string;
  lowerGua: string;
  element: string;
  period: number;   // 卦运（1-9）
}

/** 核心八卦上下组合的64卦简表 */
const HEXAGRAM_TABLE: Record<string, HexagramInfo> = {};

const BAGUA = ['乾', '兑', '离', '震', '巽', '坎', '艮', '坤'];

// 构建64卦表
for (const upper of BAGUA) {
  for (const lower of BAGUA) {
    const key = `${upper}${lower}`;
    // 卦运计算：上下卦洛书数之和取个位（简化算法）
    const upperNum = GUA_LUOSHU[upper];
    const lowerNum = GUA_LUOSHU[lower];
    const periodNum = ((upperNum + lowerNum) % 9) || 9;

    // 卦名生成（简化）
    let name: string;
    if (upper === lower) {
      name = `${upper}为${GUA_WUXING[upper] === '金' ? '天' : GUA_WUXING[upper] === '火' ? '火' : GUA_WUXING[upper] === '木' ? '雷' : GUA_WUXING[upper] === '水' ? '水' : GUA_WUXING[upper] === '土' ? '地' : '泽'}`;
      // 纯卦特殊名称
      const pureNames: Record<string, string> = {
        '乾': '乾为天', '坤': '坤为地', '坎': '坎为水', '离': '离为火',
        '震': '震为雷', '艮': '艮为山', '巽': '巽为风', '兑': '兑为泽',
      };
      name = pureNames[upper] || name;
    } else {
      name = `${upper}${lower}`;
    }

    HEXAGRAM_TABLE[key] = {
      name,
      upperGua: upper,
      lowerGua: lower,
      element: GUA_WUXING[upper], // 以上卦定五行
      period: periodNum,
    };
  }
}

// ===== 三元九运 =====

/** 确定当前元运 */
function getCurrentPeriod(year?: number): number {
  const targetYear = year || new Date().getFullYear();
  for (const [period, [start, end]] of Object.entries(PERIOD_YEARS)) {
    if (targetYear >= start && targetYear <= end) {
      return parseInt(period);
    }
  }
  return 9; // 默认九运
}

/** 确定三元归属 */
function getYuan(period: number): '上元' | '中元' | '下元' {
  if (period <= 3) return '上元';
  if (period <= 6) return '中元';
  return '下元';
}

// ===== 核心算法 =====

/** 获取坐山对应的六十四卦 */
function getSittingHexagram(sitting: string, facing: string): HexagramInfo | null {
  const sitGua = MOUNTAIN_TO_GUA[sitting];
  const facGua = MOUNTAIN_TO_GUA[facing];
  if (!sitGua) return null;

  // 坐卦为上卦，向卦为下卦
  const key = `${sitGua}${facGua || sitGua}`;
  return HEXAGRAM_TABLE[key] || null;
}

/** 评估卦运与元运配合 */
function evaluatePeriodMatch(hexagramPeriod: number, currentPeriod: number): {
  status: string;
  score: number;
  description: string;
} {
  if (hexagramPeriod === currentPeriod) {
    return { status: '当运', score: 25, description: '卦运与当前元运相同，卦气最旺' };
  }
  // 生气（卦运+1或-1）
  if (Math.abs(hexagramPeriod - currentPeriod) === 1) {
    return { status: '生气', score: 15, description: '卦运与元运相邻，生气旺盛' };
  }
  // 进气（卦运 > 当前元运）
  if (hexagramPeriod > currentPeriod && hexagramPeriod - currentPeriod <= 3) {
    return { status: '进气', score: 10, description: '卦运在未来元运范围内，有进气之象' };
  }
  // 退气
  if (hexagramPeriod < currentPeriod && currentPeriod - hexagramPeriod <= 2) {
    return { status: '退气', score: -5, description: '卦运已过，气运渐退' };
  }
  // 死气
  return { status: '死气', score: -15, description: '卦运与元运相差甚远，卦气衰弱' };
}

/** 先天后天体用关系评估 */
function evaluateXiantianHoutian(sitting: string): {
  xiantianGua: string;
  houtianGua: string;
  relation: string;
  score: number;
  resolved: boolean;
} {
  // B3901：**缺数据不产生结论**。旧写法三级兜底（`|| '坎'` → `|| '北'` → `|| sitGua`）会
  // 让"坐山不认识"一路落到"坎/北"，再与先天卦比出「先后天同位 +15」这类凭空加分。
  const sitGua = MOUNTAIN_TO_GUA[sitting];
  if (!sitGua) {
    return {
      xiantianGua: '',
      houtianGua: '',
      relation: '无法判定（坐山未在 24 山表中）',
      score: 0,
      resolved: false,
    };
  }

  // 坐山在后天八卦中的方位
  const houtianDir = HOUTIAN_POSITION[sitGua];
  if (!houtianDir) {
    return {
      xiantianGua: '',
      houtianGua: sitGua,
      relation: '无法判定（后天八卦方位缺表）',
      score: 0,
      resolved: false,
    };
  }

  // 该方位在先天八卦中对应的卦
  const xiantianGua = Object.entries(XIANTIAN_POSITION).find(([, dir]) => dir === houtianDir)?.[0];
  if (!xiantianGua) {
    return {
      xiantianGua: '',
      houtianGua: sitGua,
      relation: '无法判定（先天八卦方位缺表）',
      score: 0,
      resolved: false,
    };
  }

  if (xiantianGua === sitGua) {
    return { xiantianGua, houtianGua: sitGua, relation: '先后天同位', score: 15, resolved: true };
  }

  // B3901：五行缺表 ⇒ 无法判定（`|| '土'` / `|| '水'` 会凭空造出"生克"）
  const xtWx = GUA_WUXING[xiantianGua];
  const htWx = GUA_WUXING[sitGua];
  if (!xtWx || !htWx) {
    return {
      xiantianGua,
      houtianGua: sitGua,
      relation: '无法判定（卦五行缺表）',
      score: 0,
      resolved: false,
    };
  }

  if (WUXING_SHENG[xtWx] === htWx) {
    return { xiantianGua, houtianGua: sitGua, relation: '先天生后天（体生用）', score: 12, resolved: true };
  }
  if (WUXING_SHENG[htWx] === xtWx) {
    return { xiantianGua, houtianGua: sitGua, relation: '后天生先天（用生体）', score: 10, resolved: true };
  }
  if (WUXING_KE[xtWx] === htWx) {
    return { xiantianGua, houtianGua: sitGua, relation: '先天克后天（体克用）', score: -8, resolved: true };
  }
  if (WUXING_KE[htWx] === xtWx) {
    return { xiantianGua, houtianGua: sitGua, relation: '后天克先天（用克体）', score: -12, resolved: true };
  }
  return { xiantianGua, houtianGua: sitGua, relation: '无明显生克', score: 0, resolved: true };
}

/** 卦气旺衰综合评估 */
function evaluateGuaQi(sitting: string, facing: string, year?: number): {
  score: number;
  details: Record<string, unknown>;
  auspicious: string[];
  inauspicious: string[];
  recommendations: string[];
} {
  const currentPeriod = getCurrentPeriod(year);
  const yuan = getYuan(currentPeriod);
  const hexagram = getSittingHexagram(sitting, facing);
  const xtHt = evaluateXiantianHoutian(sitting);

  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const recommendations: string[] = [];
  let score = 50;
  const details: Record<string, unknown> = {};

  details.currentPeriod = currentPeriod;
  details.yuan = yuan;
  details.xiantian = xtHt;

  // 先天后天体用评分
  score += xtHt.score;
  if (!xtHt.resolved) {
    // B3901：未解析时**不进吉也不进凶**，只留一条可读说明（否则用户只看到"少了一条"）
    recommendations.push(`先天后天体用：${xtHt.relation}，本条不计分`);
  } else if (xtHt.score > 0) {
    auspicious.push(`先后天关系：${xtHt.relation}`);
  } else if (xtHt.score < 0) {
    inauspicious.push(`先后天关系：${xtHt.relation}`);
  }

  // 六十四卦卦运评估
  if (hexagram) {
    details.hexagram = {
      name: hexagram.name,
      upperGua: hexagram.upperGua,
      lowerGua: hexagram.lowerGua,
      element: hexagram.element,
      period: hexagram.period,
    };

    const periodMatch = evaluatePeriodMatch(hexagram.period, currentPeriod);
    details.periodMatch = periodMatch;
    score += periodMatch.score;

    if (periodMatch.score > 0) {
      auspicious.push(`${hexagram.name}卦运${hexagram.period}，${periodMatch.description}`);
    } else {
      inauspicious.push(`${hexagram.name}卦运${hexagram.period}，${periodMatch.description}`);
      recommendations.push(`当前${yuan}${currentPeriod}运，卦${hexagram.name}处于${periodMatch.status}，宜通过调理增强卦气`);
    }

    // 坐山五行与卦五行关系
    // B3901：坐山五行缺表 ⇒ 跳过本段（旧写法 `|| '水'` 会凭空判"生我/克我" ±10 分）
    const sitEl = MOUNTAIN_WUXING[sitting];
    const guaEl = hexagram.element;
    if (!sitEl) {
      details.sitElementResolved = false;
      recommendations.push('坐山五行未在表中，五行生克与本条不计分');
    } else if (WUXING_SHENG[guaEl] === sitEl) {
      score += 10;
      auspicious.push(`卦五行${guaEl}生坐山五行${sitEl}，有利`);
    } else if (WUXING_KE[guaEl] === sitEl) {
      score -= 10;
      inauspicious.push(`卦五行${guaEl}克坐山五行${sitEl}，不利`);
    }
  }

  // 元运方位吉凶
  recommendations.push(`当前为${yuan}${currentPeriod}运（${PERIOD_YEARS[currentPeriod]?.[0]}-${PERIOD_YEARS[currentPeriod]?.[1]}年）`);

  // 各卦位吉凶总评
  for (const gua of BAGUA) {
    if (gua === MOUNTAIN_TO_GUA[sitting]) continue;
    const guaNum = GUA_LUOSHU[gua];
    if (guaNum === currentPeriod) {
      auspicious.push(`${gua}方（${HOUTIAN_POSITION[gua]}）为当运卦位`);
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  return { score, details, auspicious, inauspicious, recommendations };
}

/** 大三元易理派综合分析 */
function analyzeDayuanyuan(input: YangHouseInput): SchoolResult {
  // B3901：入口兜底**留痕**（旧版静默把"没给坐向"当子山午向，报告上看不出这是默认值）
  const sittingDefaulted = !input.sitting;
  const facingDefaulted = !input.facing;
  const sitting = input.sitting || '子';
  const facing = input.facing || '午';
  const year = resolveMoveInYear(input, new Date().getFullYear())!;

  const result = evaluateGuaQi(sitting, facing, year);
  if (sittingDefaulted || facingDefaulted) {
    result.details.inputDefaults = {
      sitting: sittingDefaulted ? sitting : null,
      facing: facingDefaulted ? facing : null,
      note: '未提供坐/向，按子山午向代入（默认值，不代表实测方位）',
    };
  }

  return {
    school: 'dayuanyuan',
    schoolName: '大三元',
    score: result.score,
    details: {
      ...result.details,
      sitting,
      facing,
    },
    auspicious: result.auspicious,
    inauspicious: result.inauspicious,
    recommendations: result.recommendations,
    passages: [
      '易经·系辞传',
      '皇极经世·元会运世',
      '三元地理·卦运篇',
    ],
    sourceVerification: 'inferred',
  };
}

// ===== 插件导出 =====

export const dayuanyuanPlugin: FengshuiSchoolPlugin = {
  school: 'dayuanyuan',
  name: '大三元',
  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    return analyzeDayuanyuan(input as YangHouseInput);
  },
};
