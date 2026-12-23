/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字四时旺相休囚死量化 (Four Seasons Strength Quantification)
 *
 * 源自《穷通宝鉴》与《子平真诠》四时五行旺衰理论：
 *   旺 — 当令之气，力量最强（100分）
 *   相 — 被旺气所生，次强（80分）
 *   休 — 生旺气者，休息态（50分）
 *   囚 — 克旺气者，被困态（30分）
 *   死 — 被旺气所克，最弱（10分）
 *
 * 四季五行状态：
 *   春（寅卯辰）：木旺、火相、水休、金囚、土死
 *   夏（巳午未）：火旺、土相、木休、水囚、金死
 *   秋（申酉戌）：金旺、水相、土休、火囚、木死
 *   冬（亥子丑）：水旺、木相、金休、土囚、火死
 *   四季土旺（辰未戌丑各【末18日】，B317 校勘）:土旺、金相、火休、木囚、水死
 *
 * ★B333 语料实锚校勘：五季全表逐字实锚《命理探原》「四时休旺」节
 * （mingli_tanyuan.txt：「春木旺，火相，水休，金囚，土死。……四季土旺，
 * 金相，火休，木囚，水死。」）——上表与语料完全一致无讹字。理论阐释锚
 * 《三命通会》「论五行旺相休囚死并寄生十二宫」（旺→子相→生我者休→
 * 克我者囚→我克者死）。《穷通宝鉴》《子平真诠》为取用神理论泛称来源。
 *
 * 整合入口：bazi_scoring.ts calculateBaziScoring()
 */

import {
  type BaziChart,
} from "./bazi_engine.ts";
import {
  getElement, generates, overcomes,
  elementThatGeneratesMe, elementThatOvercomesMe,
} from "./bazi_wuxing_utils.ts";

// ============================================================
// 接口定义
// ============================================================

/** 五行状态等级 */
// B3909：增 `未判定` —— 表里查不到时不许默认「休」（那是个具体旺衰档，会进评分）
export type StrengthLevel = '旺' | '相' | '休' | '囚' | '死' | '未判定';

/** 单个天干或地支的四时强度 */
export interface SishiStrength {
  /** 字符（天干或地支） */
  char: string;
  /** 五行 */
  element: string;
  /** 状态等级 */
  level: StrengthLevel;
  /** 量化分数 (10-100) */
  score: number;
  /** 说明 */
  detail: string;
}

/** 单柱的四时强度 */
export interface PillarSishi {
  /** 柱名 */
  pillar: string;
  /** 天干强度 */
  gan: SishiStrength;
  /** 地支强度 */
  zhi: SishiStrength;
  /** 柱综合分（天干×0.4 + 地支×0.6） */
  pillarScore: number;
}

/** 四时旺相休囚死完整结果 */
export interface SishiWangxiangResult {
  /** 当前季节 */
  season: string;
  /** 季节对应五行（旺者） */
  seasonElement: string;
  /** 月支 */
  monthZhi: string;
  /** 是否四季土旺月 */
  isTuwangMonth: boolean;
  /** 四柱逐柱强度 */
  pillars: PillarSishi[];
  /** 日主在月令的状态 */
  dayMasterLevel: StrengthLevel;
  /** 日主在月令的量化分 */
  dayMasterScore: number;
  /** 四柱平均分 */
  avgScore: number;
  /** 五行力量分布 */
  elementDistribution: ElementStrength[];
  /** 综合论断 */
  interpretation: string[];
}

/** 五行力量分布 */
export interface ElementStrength {
  element: string;
  /** 在命局中出现的总次数（天干+地支） */
  count: number;
  /** 加权力量分（次数×当令系数） */
  weightedPower: number;
  /** 占比(%) */
  percentage: number;
}

// ============================================================
// 常量表
// ============================================================

/** 旺相休囚死量化分 */
const LEVEL_SCORES: Record<StrengthLevel, number> = {
  '旺': 100,
  '相': 80,
  '休': 50,
  '囚': 30,
  '死': 10,
  // B3909：未判定不参与强弱裁断（0 = 不加权），文案侧另有"未判定"说明
  '未判定': 0,
};

/** 四季对应月支 */
const SEASON_MONTHS: Record<string, string[]> = {
  '春': ['寅', '卯', '辰'],
  '夏': ['巳', '午', '未'],
  '秋': ['申', '酉', '戌'],
  '冬': ['亥', '子', '丑'],
};

/** 四季旺相休囚死序（当令五行 → 五状态对应） */
const SEASON_WANGXIANG: Record<string, Record<string, StrengthLevel>> = {
  '春': { '木': '旺', '火': '相', '水': '休', '金': '囚', '土': '死' },
  '夏': { '火': '旺', '土': '相', '木': '休', '水': '囚', '金': '死' },
  '秋': { '金': '旺', '水': '相', '土': '休', '火': '囚', '木': '死' },
  '冬': { '水': '旺', '木': '相', '金': '休', '土': '囚', '火': '死' },
};

/** 四季土旺（辰未戌丑各末18日） */
const TUWANG_LEVELS: Record<string, StrengthLevel> = {
  '土': '旺', '金': '相', '火': '休', '木': '囚', '水': '死',
};

/** 四季当令五行 */
const SEASON_WANG_ELEMENT: Record<string, string> = {
  '春': '木', '夏': '火', '秋': '金', '冬': '水',
};

/** 地支五行 */
const DIZHI_ELEMENT: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木',
  '辰': '土', '巳': '火', '午': '火', '未': '土',
  '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/** 四季土旺月支 */
const TUWANG_ZHI = new Set(['辰', '未', '戌', '丑']);

/**
 * 四季土旺窗口判定（B317 语料校勘修复）
 *
 * 《三命通会》人元用事明文（sanming_tonghui.txt）：
 *   「三月建辰辰中有乙木用事七日壬水墓库五日戊土十八日」
 *   「六月建未未中有丁火用事七日甲木墓库五日己土十八日」
 *   「九月建戌戌中有辛金用事七日丙火墓库五日戊土十八日」
 *   「十二月建丑丑中有癸水用事七日庚金墓库五日己土十八日」
 * 即辰未戌丑月仅【末 18 日】土旺用事，前段仍为本季主气用事（辰月前段
 * 乙木七日壬水五日仍木旺水相）。
 *
 * 旧缺陷：isTuwangPeriod 对辰未戌丑月整月返回 true，全月走土旺表——
 * 辰月前 12 日（乙癸用事）误判土旺，覆盖错误达全月 40%。
 *
 * 修复：以 luckStartDetails.diffHours（bazi_engine 节气迭代精确解，
 * 分钟级）推算距月支节气段末尾小时数，≤432h（18日×24h）才入土旺：
 *   - 顺行排盘 diffHours = 距下一节 = 距段末（精确）
 *   - 逆行排盘 diffHours = 距上一节；段末距离 = 段长 − diffHours，
 *     段长按回归年/12×24 ≈ 730.5h 近似（节气月长 29.4~31.4 天，
 *     边界误差 ≤1 天，对 18 日窗口影响可忽略）
 *   - luckStartDetails 缺失 → 回退本季主气表（辰→春木旺等，
 *     月支本气与季节同气，不再整月误判土旺）
 */
const TUWANG_HOURS = 18 * 24; // 432h
const SEGMENT_HOURS = 730.5;  // 节段长近似（回归年/12×24）

function isTuwangWindow(chart: BaziChart, monthZhi: string): boolean {
  if (!TUWANG_ZHI.has(monthZhi)) return false;
  const details = chart.luckStartDetails;
  if (!details || typeof details.diffHours !== 'number' || !isFinite(details.diffHours)) {
    return false; // 无节气数据回退本季主气表，不再整月土旺
  }
  let hoursToEnd: number;
  if (chart.luckDirection === '顺') {
    hoursToEnd = details.diffHours;
  } else {
    hoursToEnd = SEGMENT_HOURS - details.diffHours;
  }
  return hoursToEnd <= TUWANG_HOURS;
}

/** 状态解读 */
const LEVEL_READING: Record<StrengthLevel, string> = {
  '旺': '当令极旺，气势强盛',
  '相': '次旺之气，辅佐当令',
  '休': '休退之气，功成身退',
  '囚': '被困之气，受制难伸',
  '死': '死绝之气，力量最弱',
  '未判定': '该五行未在土旺档位表中，旺衰不作裁断',
};

// ============================================================
// 核心计算
// ============================================================

/**
 * 根据月支确定季节
 */
function determineSeason(monthZhi: string): string {
  for (const [season, months] of Object.entries(SEASON_MONTHS)) {
    if (months.includes(monthZhi)) return season;
  }
  return '四季'; // fallback
}

/**
 * 判断是否为四季土旺时段（辰未戌丑月仅末 18 日，B317 修复见 isTuwangWindow）
 */

/**
 * 获取某五行在当前季节的状态
 */
function getStrengthLevel(element: string, season: string, isTuwang: boolean): StrengthLevel {
  if (isTuwang) {
    return TUWANG_LEVELS[element] ?? '未判定';
  }
  const table = SEASON_WANGXIANG[season];
  return table?.[element] ?? '休';
}

/**
 * 计算单个字符（天干/地支）的四时强度
 */
function calcCharStrength(char: string, season: string, isTuwang: boolean): SishiStrength {
  const element = getElement(char);
  const level = getStrengthLevel(element, season, isTuwang);
  const score = LEVEL_SCORES[level];
  const seasonName = isTuwang ? '四季土旺' : `${season}季`;
  const detail = `${char}(${element})在${seasonName}为${level}，${LEVEL_READING[level]}`;
  return { char, element, level, score, detail };
}

/**
 * 计算单柱的四时强度
 */
function calcPillarStrength(
  gan: string, zhi: string, pillarName: string,
  season: string, isTuwang: boolean,
): PillarSishi {
  const ganStrength = calcCharStrength(gan, season, isTuwang);
  const zhiElement = DIZHI_ELEMENT[zhi] ?? getElement(zhi);
  const zhiLevel = getStrengthLevel(zhiElement, season, isTuwang);
  const zhiScore = LEVEL_SCORES[zhiLevel];
  const seasonName = isTuwang ? '四季土旺' : `${season}季`;
  const zhiDetail = `${zhi}(${zhiElement})在${seasonName}为${zhiLevel}，${LEVEL_READING[zhiLevel]}`;

  const zhiStrength: SishiStrength = {
    char: zhi, element: zhiElement, level: zhiLevel, score: zhiScore, detail: zhiDetail,
  };

  // 天干×0.4 + 地支×0.6（地支为根，权重更大）
  const pillarScore = Math.round(ganStrength.score * 0.4 + zhiScore * 0.6);

  return {
    pillar: pillarName,
    gan: ganStrength,
    zhi: zhiStrength,
    pillarScore,
  };
}

/**
 * 计算五行力量分布
 */
function calcElementDistribution(
  chart: BaziChart, season: string, isTuwang: boolean,
): ElementStrength[] {
  const elements = ['木', '火', '土', '金', '水'];
  const counts: Record<string, number> = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };

  // 统计四柱天干地支
  const allChars = [
    chart.year.gan, chart.year.zhi,
    chart.month.gan, chart.month.zhi,
    chart.day.gan, chart.day.zhi,
    chart.hour.gan, chart.hour.zhi,
  ];

  for (const char of allChars) {
    const el = getElement(char);
    if (counts[el] !== undefined) counts[el]++;
  }

  // 计算加权力量（当令五行×1.2，相生×1.0，休囚死递减）
  const weighted: Record<string, number> = {};
  let totalWeight = 0;

  for (const el of elements) {
    const level = getStrengthLevel(el, season, isTuwang);
    const coefficient = LEVEL_SCORES[level] / 100; // 旺=1.0, 相=0.8, 休=0.5, 囚=0.3, 死=0.1
    weighted[el] = Math.round(counts[el] * coefficient * 100) / 100;
    totalWeight += weighted[el];
  }

  return elements.map(el => ({
    element: el,
    count: counts[el],
    weightedPower: weighted[el],
    percentage: totalWeight > 0 ? Math.round(weighted[el] / totalWeight * 100) : 0,
  }));
}

/**
 * 生成综合论断
 */
function generateInterpretation(
  dayMasterLevel: StrengthLevel,
  dayMasterScore: number,
  season: string,
  isTuwang: boolean,
  elementDist: ElementStrength[],
): string[] {
  const notes: string[] = [];
  const seasonName = isTuwang ? '四季土旺' : `${season}季`;

  // 日主状态论断
  notes.push(`日主在${seasonName}为「${dayMasterLevel}」，${LEVEL_READING[dayMasterLevel]}`);

  // 用神提示
  if (dayMasterLevel === '旺' || dayMasterLevel === '相') {
    notes.push('日主当令得时，身强可任财官，宜用食伤泄秀或财星消耗');
  } else if (dayMasterLevel === '死' || dayMasterLevel === '囚') {
    notes.push('日主失令，身弱宜用印星生扶或比劫帮身');
  } else {
    notes.push('日主在季节中处于休退状态，力量中等，需结合通根透干综合判断');
  }

  // 五行偏枯分析
  const sorted = [...elementDist].sort((a, b) => b.weightedPower - a.weightedPower);
  if (sorted[0].weightedPower > 0 && sorted[4].weightedPower === 0) {
    notes.push(`命局${sorted[4].element}完全无力，五行偏枯，需注意${sorted[4].element}对应的健康与运势`);
  }

  // 季节与五行配合
  const wangEl = isTuwang ? '土' : SEASON_WANG_ELEMENT[season];
  const wangDist = elementDist.find(e => e.element === wangEl);
  if (wangDist && wangDist.count >= 2) {
    notes.push(`${seasonName}当令之${wangEl}在命局中出现${wangDist.count}次，得时得势，力量极强`);
  }

  return notes;
}

// ============================================================
// 主函数
// ============================================================

/**
 * 计算八字四时旺相休囚死量化
 *
 * @param chart 八字排盘数据（BaziChart）
 * @returns 四时旺相休囚死完整分析结果
 */
export function evaluateSishiWangxiang(chart: BaziChart): SishiWangxiangResult {
  const monthZhi = chart.month.zhi;
  const season = determineSeason(monthZhi);
  const isTuwang = isTuwangWindow(chart, monthZhi);
  const seasonElement = isTuwang ? '土' : SEASON_WANG_ELEMENT[season];

  // 四柱逐柱计算
  const pillars: PillarSishi[] = [
    calcPillarStrength(chart.year.gan, chart.year.zhi, '年柱', season, isTuwang),
    calcPillarStrength(chart.month.gan, chart.month.zhi, '月柱', season, isTuwang),
    calcPillarStrength(chart.day.gan, chart.day.zhi, '日柱', season, isTuwang),
    calcPillarStrength(chart.hour.gan, chart.hour.zhi, '时柱', season, isTuwang),
  ];

  // 日主在月令的状态
  const dayElement = getElement(chart.day.gan);
  const dayMasterLevel = getStrengthLevel(dayElement, season, isTuwang);
  const dayMasterScore = LEVEL_SCORES[dayMasterLevel];

  // 四柱平均分
  const avgScore = Math.round(
    pillars.reduce((sum, p) => sum + p.pillarScore, 0) / pillars.length,
  );

  // 五行力量分布
  const elementDistribution = calcElementDistribution(chart, season, isTuwang);

  // 综合论断
  const interpretation = generateInterpretation(
    dayMasterLevel, dayMasterScore, season, isTuwang, elementDistribution,
  );

  return {
    season,
    seasonElement,
    monthZhi,
    isTuwangMonth: isTuwang,
    pillars,
    dayMasterLevel,
    dayMasterScore,
    avgScore,
    elementDistribution,
    interpretation,
  };
}
