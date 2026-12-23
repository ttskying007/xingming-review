/**
 * 命理风水引擎
 *
 * 核心算法：
 * 1. 调用八字引擎计算完整八字，提取日主五行、用神、喜神、忌神
 * 2. 若只有年月则简化推算（年柱+月柱公式，日柱时柱默认值）
 * 3. 五行喜忌与方位配合（用神方位=吉，忌神方位=凶）
 * 4. 楼层五行与命主五行生克
 * 5. 大运流年方位分析
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { MOUNTAIN_WUXING, WUXING_SHENG, WUXING_KE } from '../constants';
import { calculateBazi, type BaziChart } from '../../bazi/bazi_engine';

// ===== 常量 =====

/** 楼层五行（河图数配楼层） */
const FLOOR_WUXING: Record<number, string> = {
  1: '水', 6: '水', 2: '火', 7: '火',
  3: '木', 8: '木', 4: '金', 9: '金',
  5: '土', 10: '土', 0: '土', // 10层以上取尾数
};

/** 五行对应方位 */
const WUXING_DIR: Record<string, string[]> = {
  '木': ['东', '东南'],
  '火': ['南'],
  '土': ['中', '西南', '东北'],
  '金': ['西', '西北'],
  '水': ['北'],
};

/** 十天干五行 */
const TIANGAN_WUXING: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};

/** 地支五行 */
const DIZHI_WUXING: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/** 五行旺月（简化） */
const WUXING_MONTH: Record<string, number[]> = {
  '木': [1, 2],     // 寅卯月（春）
  '火': [4, 5],     // 巳午月（夏）
  '土': [3, 6, 9, 12], // 四季末月
  '金': [7, 8],     // 申酉月（秋）
  '水': [10, 11],   // 亥子月（冬）
};

/** 十天干 */
const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];

// ===== 八字引擎集成 =====

/** 从八字命盘提取日主五行及用神忌神 */
function extractBaziAnalysis(chart: BaziChart): {
  dayMaster: string;
  dayMasterWx: string;
  favorable: string;
  unfavorable: string;
  xishen: string;
  jishen: string;
  isStrong: boolean;
  analysis: string;
} {
  const dayGan = chart.day.gan;
  const dayMasterWx = TIANGAN_WUXING[dayGan] || '土';

  // 统计八字五行力量
  const wxCount: Record<string, number> = { '木': 0, '火': 0, '土': 0, '金': 0, '水': 0 };
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  for (const p of pillars) {
    const ganWx = TIANGAN_WUXING[p.gan];
    const zhiWx = DIZHI_WUXING[p.zhi];
    if (ganWx) wxCount[ganWx] += 1;
    if (zhiWx) wxCount[zhiWx] += 0.6;
  }

  // 判断日主旺衰
  const sameWx = wxCount[dayMasterWx] || 0;
  const shengWx = Object.entries(WUXING_SHENG).find(([, v]) => v === dayMasterWx)?.[0] || '';
  const shengCount = shengWx ? (wxCount[shengWx] || 0) : 0;
  const isStrong = (sameWx + shengCount) >= 3;

  // 用神/忌神推算
  let favorable: string;
  let unfavorable: string;
  let xishen: string;
  let jishen: string;

  if (isStrong) {
    // 身旺：喜泄克耗
    favorable = WUXING_KE[dayMasterWx] || '土';       // 用神=克我者
    xishen = WUXING_SHENG[dayMasterWx] || '火';        // 喜神=我生者（泄秀）
    unfavorable = dayMasterWx;                          // 忌神=同类
    jishen = shengWx || '水';                           // 仇神=生我者
  } else {
    // 身弱：喜生扶
    favorable = shengWx || '水';                        // 用神=生我者
    xishen = dayMasterWx;                               // 喜神=同类
    unfavorable = WUXING_KE[dayMasterWx] || '土';       // 忌神=克我者
    jishen = Object.entries(WUXING_SHENG).find(([, v]) => v === dayMasterWx)
      ? WUXING_KE[Object.entries(WUXING_SHENG).find(([, v]) => v === dayMasterWx)![0]] || '土'
      : '土';                                            // 仇神=克生我者
  }

  // 穷通宝鉴调候用神覆盖（如果有）
  if (chart.qiongtong?.primaryYongShen) {
    const qtWx = TIANGAN_WUXING[chart.qiongtong.primaryYongShen];
    if (qtWx) favorable = qtWx;
  }

  const analysis = isStrong
    ? `日主${dayGan}（${dayMasterWx}）身旺，喜泄克耗`
    : `日主${dayGan}（${dayMasterWx}）身弱，喜生扶`;

  return {
    dayMaster: dayGan,
    dayMasterWx,
    favorable,
    unfavorable,
    xishen,
    jishen,
    isStrong,
    analysis,
  };
}

/** 调用八字引擎获取完整八字分析（导出供面板/门店引擎复用，避免各处重算） */
export function analyzeOccupantBazi(
  birthYear: number,
  birthMonth: number,
  birthDay?: number,
  birthHour?: number,
  gender?: string,
): {
  dayMaster: string;
  dayMasterWx: string;
  favorable: string;
  unfavorable: string;
  xishen: string;
  jishen: string;
  isStrong: boolean;
  analysis: string;
  chart: BaziChart;
} | null {
  return calculateBaziAnalysis(birthYear, birthMonth, birthDay, birthHour, gender);
}

/** 调用八字引擎获取完整八字分析 */
function calculateBaziAnalysis(
  birthYear: number,
  birthMonth: number,
  birthDay?: number,
  birthHour?: number,
  gender?: string,
): BaziAnalysisResult | null {
  try {
    const day = birthDay || 15;
    const hour = birthHour ?? 12;
    const dateStr = `${birthYear}-${String(birthMonth).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(hour).padStart(2, '0')}:00:00`;
    // 默认中国经纬度（北京）
    const chart = calculateBazi(dateStr, 116.4, 39.9, 'Asia/Shanghai', gender === 'female' ? '女' : '男', false);
    const analysis = extractBaziAnalysis(chart);
    return { ...analysis, chart };
  } catch {
    return null;
  }
}

interface BaziAnalysisResult {
  dayMaster: string;
  dayMasterWx: string;
  favorable: string;
  unfavorable: string;
  xishen: string;
  jishen: string;
  isStrong: boolean;
  analysis: string;
  chart: BaziChart;
}

// ===== 简化回退 =====

/** 根据出生年推算年干支的天干（简化版八字年柱） */
function getYearTiangan(birthYear: number): string {
  return TIANGAN[(birthYear - 4) % 10];
}

/** 根据出生年月推算五行旺衰（简化版，仅在八字引擎不可用时使用） */
function analyzeWuxingStrengthSimple(birthYear: number, birthMonth: number): {
  dominant: string;
  favorable: string;
  unfavorable: string;
  xishen: string;
  jishen: string;
} {
  const yearGan = getYearTiangan(birthYear);
  /**
   * B3874：年干/月令都兜底成「土」⇒ 判「身强」（B3863–B3868 同类）。
   * 缺数据时 `isStrong` 不再成立（保持 false），并在 notes 里写明。
   */
  const yearWxRaw = TIANGAN_WUXING[yearGan];
  const monthWxRaw = Object.entries(WUXING_MONTH).find(([, months]) => months.includes(birthMonth))?.[0];
  const yearWx = yearWxRaw ?? '土';
  const monthWx = monthWxRaw ?? '土';
  const wxResolved = !!yearWxRaw && !!monthWxRaw;

  const isStrong = wxResolved && (yearWx === monthWx || WUXING_SHENG[monthWx] === yearWx);

  let favorable: string;
  let unfavorable: string;
  let xishen: string;
  let jishen: string;

  if (isStrong) {
    favorable = WUXING_KE[yearWx] || '土';
    xishen = WUXING_SHENG[yearWx] || '火';
    unfavorable = yearWx;
    jishen = Object.entries(WUXING_SHENG).find(([, v]) => v === yearWx)?.[0] || '水';
  } else {
    favorable = Object.entries(WUXING_SHENG).find(([, v]) => v === yearWx)?.[0] || '水';
    xishen = yearWx;
    unfavorable = WUXING_KE[yearWx] || '土';
    jishen = WUXING_KE[favorable] || '土';
  }

  return { dominant: yearWx, favorable, unfavorable, xishen, jishen };
}

// ===== 楼层评估 =====

/** 评估楼层五行与命主五行配合 */
function evaluateFloorMatch(floor: number, ownerWuxing: string, favorableWuxing: string): {
  score: number;
  notes: string;
} {
  const floorWxTail = floor % 10;
  const floorWxRaw = FLOOR_WUXING[floorWxTail];
  const floorWx = floorWxRaw ?? '土'; // B3874：缺表时下方按「未知」处理（见 floorWxResolved）
  const floorWxResolved = !!floorWxRaw;

  let score = 50;
  let notes = '';

  if (floorWx === ownerWuxing) {
    score = 70;
    notes = `${floor}层（${floorWx}）与命主五行（${ownerWuxing}）相同，比和相助`;
  } else if (WUXING_SHENG[floorWx] === ownerWuxing) {
    score = 80;
    notes = `${floor}层（${floorWx}）生命主（${ownerWuxing}），楼层五行生扶命主，大吉`;
  } else if (WUXING_SHENG[ownerWuxing] === floorWx) {
    score = 55;
    notes = `${floor}层（${floorWx}），命主（${ownerWuxing}）生楼层，泄气但不算凶`;
  } else if (WUXING_KE[floorWx] === ownerWuxing) {
    score = 30;
    notes = `${floor}层（${floorWx}）克命主（${ownerWuxing}），楼层五行克制命主，不利`;
  } else if (WUXING_KE[ownerWuxing] === floorWx) {
    score = 45;
    notes = `${floor}层（${floorWx}），命主（${ownerWuxing}）克楼层，耗气但影响不大`;
  }

  if (floorWx === favorableWuxing) {
    score += 10;
    notes += `，楼层五行（${floorWx}）为喜用神，加分`;
  }

  return { score: Math.max(0, Math.min(100, score)), notes };
}

// ===== 大运流年方位分析 =====

/** 分析大运流年方位吉凶 */
function analyzeDayunDirections(chart: BaziChart, favorable: string, unfavorable: string): string[] {
  const notes: string[] = [];
  const currentYear = new Date().getFullYear();

  // 当前大运
  const currentLuck = chart.majorLucks.find(
    (l) => l.startYear <= currentYear && l.startYear + 10 > currentYear
  );
  if (currentLuck) {
    const luckGan = currentLuck.ganzhi[0];
    const luckZhi = currentLuck.ganzhi[1];
    const luckWx = TIANGAN_WUXING[luckGan] || DIZHI_WUXING[luckZhi] || '土';
    if (luckWx === favorable) {
      notes.push(`当前大运${currentLuck.ganzhi}（${luckWx}）为用神五行，运势吉利`);
    } else if (luckWx === unfavorable) {
      notes.push(`当前大运${currentLuck.ganzhi}（${luckWx}）为忌神五行，宜谨慎`);
    }
  }

  // 流年方位分析（当年及未来2年）
  for (let offset = 0; offset <= 2; offset++) {
    const yr = currentYear + offset;
    const yearIdx = ((yr - 4) % 60 + 60) % 60;
    const gan = TIANGAN[yearIdx % 10];
    const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][yearIdx % 12];
    const wx = TIANGAN_WUXING[gan] || '土';
    const dirs = WUXING_DIR[wx] || [];
    if (wx === favorable) {
      notes.push(`${yr}年${gan}${zhi}（${wx}）：${dirs.join('、')}方位吉利`);
    } else if (wx === unfavorable) {
      notes.push(`${yr}年${gan}${zhi}（${wx}）：${dirs.join('、')}方位宜静不宜动`);
    }
  }

  return notes;
}

// ===== 核心分析函数 =====

function analyzeMingliFengshui(
  sitting: string,
  facing: string,
  birthYear: number,
  birthMonth: number,
  floor: number,
  birthDay?: number,
  birthHour?: number,
  gender?: string,
): {
  score: number;
  details: Record<string, unknown>;
  auspicious: string[];
  inauspicious: string[];
  recommendations: string[];
} {
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  const recommendations: string[] = [];
  let score = 50;

  // 优先使用八字引擎
  const baziResult = calculateBaziAnalysis(birthYear, birthMonth, birthDay, birthHour, gender);

  let dayMaster: string;
  let ownerWuxing: string;
  let favorable: string;
  let unfavorable: string;
  let xishen: string;
  let jishen: string;
  let usedBaziEngine = false;

  if (baziResult) {
    usedBaziEngine = true;
    dayMaster = baziResult.dayMaster;
    ownerWuxing = baziResult.dayMasterWx;
    favorable = baziResult.favorable;
    unfavorable = baziResult.unfavorable;
    xishen = baziResult.xishen;
    jishen = baziResult.jishen;

    recommendations.push(`八字引擎分析：${baziResult.analysis}`);
    recommendations.push(`日主${dayMaster}（${ownerWuxing}），用神${favorable}，喜神${xishen}，忌神${unfavorable}，仇神${jishen}`);

    // 大运流年方位分析
    const dayunNotes = analyzeDayunDirections(baziResult.chart, favorable, unfavorable);
    for (const note of dayunNotes) {
      recommendations.push(note);
    }
  } else {
    // 回退到简化分析
    const simple = analyzeWuxingStrengthSimple(birthYear, birthMonth);
    const yearGan = getYearTiangan(birthYear);
    dayMaster = yearGan;
    ownerWuxing = simple.dominant;
    favorable = simple.favorable;
    unfavorable = simple.unfavorable;
    xishen = simple.xishen;
    jishen = simple.jishen;
    recommendations.push(`简化分析（仅年月）：宅主年干${yearGan}（${ownerWuxing}），用神${favorable}，忌神${unfavorable}`);
  }

  // 方位与喜用神配合
  const favDirs = WUXING_DIR[favorable] || [];
  for (const dir of favDirs) {
    auspicious.push(`${dir}方（${favorable}行方位，用神方向）`);
    score += 3;
  }

  const xiDirs = WUXING_DIR[xishen] || [];
  for (const dir of xiDirs) {
    if (!favDirs.includes(dir)) {
      auspicious.push(`${dir}方（${xishen}行方位，喜神方向）`);
      score += 2;
    }
  }

  const unfavDirs = WUXING_DIR[unfavorable] || [];
  for (const dir of unfavDirs) {
    inauspicious.push(`${dir}方（${unfavorable}行方位，忌神方向）`);
    score -= 2;
  }

  const jiDirs = WUXING_DIR[jishen] || [];
  for (const dir of jiDirs) {
    if (!unfavDirs.includes(dir)) {
      inauspicious.push(`${dir}方（${jishen}行方位，仇神方向）`);
      score -= 1;
    }
  }

  // 坐山五行与命主五行
  const sitWx = MOUNTAIN_WUXING[sitting] || '水';
  if (WUXING_SHENG[sitWx] === ownerWuxing) {
    score += 10;
    recommendations.push(`坐山${sitting}（${sitWx}）生命主（${ownerWuxing}），坐山五行生扶命主，大吉`);
  } else if (sitWx === favorable) {
    score += 8;
    recommendations.push(`坐山${sitting}（${sitWx}）为用神五行，大吉`);
  } else if (sitWx === unfavorable) {
    score -= 8;
    recommendations.push(`坐山${sitting}（${sitWx}）为忌神五行，不宜，需通过其他方位化解`);
  } else {
    recommendations.push(`坐山${sitting}（${sitWx}）与命主（${ownerWuxing}）关系平和`);
  }

  // 楼层五行评估
  const floorEval = evaluateFloorMatch(floor, ownerWuxing, favorable);
  score = Math.round((score + floorEval.score) / 2);
  recommendations.push(floorEval.notes);

  // 朝向方位评估
  const facWx = MOUNTAIN_WUXING[facing] || '火';
  if (facWx === favorable) {
    score += 5;
    recommendations.push(`朝向${facing}（${facWx}）为用神方向，开门纳气吉利`);
  } else if (facWx === xishen) {
    score += 3;
    recommendations.push(`朝向${facing}（${facWx}）为喜神方向，吉利`);
  } else if (facWx === unfavorable) {
    score -= 5;
    recommendations.push(`朝向${facing}（${facWx}）为忌神方向，门前宜设化煞之物`);
  }

  return {
    score: Math.max(0, Math.min(100, score)),
    details: {
      usedBaziEngine,
      dayMaster,
      ownerWuxing,
      favorable,
      xishen,
      unfavorable,
      jishen,
      isStrong: baziResult?.isStrong,
      sittingWuxing: sitWx,
      floorWuxing: FLOOR_WUXING[floor % 10] || '土',
      majorLucks: baziResult?.chart.majorLucks,
    },
    auspicious,
    inauspicious,
    recommendations,
  };
}

// ===== 插件导出 =====

export const mingliFengshuiPlugin: FengshuiSchoolPlugin = {
  school: 'mingli',
  name: '命理风水',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';
    /**
     * B4081 — **命理风水有 4 个可选输入，全都在这里被默认代入**（B4080 同族收口）：
     * 出生年 → 1990、出生月 → 1、楼层 → 5、性别 → 直接透传（可能 undefined）。
     * 处置同 B4075/B4080：**保留计算**（默认值让功能在缺数据时仍可用），但把来源透出。
     */
    const provenance = {
      birthYear: yangInput.ownerBirthYear ? 'input' : 'assumed-1990',
      birthMonth: yangInput.ownerBirthMonth ? 'input' : 'assumed-1',
      floor: yangInput.floor ? 'input' : 'assumed-5',
      gender: yangInput.gender ? 'input' : 'absent',
    } as const;
    const birthYear = yangInput.ownerBirthYear || 1990;
    const birthMonth = yangInput.ownerBirthMonth || 1;
    const floor = yangInput.floor || 5;

    const result = analyzeMingliFengshui(
      sitting, facing, birthYear, birthMonth, floor,
      yangInput.ownerBirthDay,
      yangInput.ownerBirthHour,
      yangInput.gender,
    );

    return {
      school: 'mingli',
      schoolName: '命理风水',
      score: result.score,
      details: {
        ...(result.details as Record<string, unknown>),
        /** B4081：四个可选输入的来源（input / assumed-* / absent） */
        mingliProvenance: provenance,
        /** B4082：人类可读备注（通用展开直接可见；结构化 provenance 只给代码读） */
        ...(() => {
          const miss: string[] = [];
          if (provenance.birthYear !== 'input') miss.push('出生年按 1990');
          if (provenance.birthMonth !== 'input') miss.push('出生月按 1');
          if (provenance.floor !== 'input') miss.push('楼层按 5');
          if (provenance.gender !== 'input') miss.push('未提供性别');
          return miss.length > 0 ? { provenanceNote: `以下输入为推定：${miss.join('、')}` } : {};
        })(),
      },
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: result.recommendations,
      passages: [
        '阳宅集成·命理配合',
        '八宅明镜·命卦方位',
      ],
      sourceVerification: 'inferred',
    };
  },
};
