/**
 * 蒋氏玄空风水引擎（蒋大鸿《地理辨正》体系）
 *
 * 与沈氏玄空的区别：
 * - 强调"一卦纯清"，不兼用替卦
 * - 以父母三般卦为核心
 * - 重视元运与卦气
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { resolveMoveInYear } from './move_in';
import { MOUNTAIN_SAN_YUAN, MOUNTAIN_YINYANG, PERIOD_YEARS } from '../constants';
import { traceMountainFallback } from './mountain_fallback_trace'; // B5619：山名→卦名兜底统一留痕

// ===== 常量 =====

/** 二十四山 → 后天八卦 */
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

/** 后天八卦 → 洛书数 */
const GUA_TO_NUM: Record<string, number> = {
  '坎': 1, '坤': 2, '震': 3, '巽': 4, '中': 5, '乾': 6, '兑': 7, '艮': 8, '离': 9,
};

/** 父母三般卦分组 */
const SAN_BAN_GROUPS: Array<{ name: string; nums: number[] }> = [
  { name: '一四七（贪狼-文曲-破军）', nums: [1, 4, 7] },
  { name: '二五八（巨门-廉贞-左辅）', nums: [2, 5, 8] },
  { name: '三六九（禄存-武曲-右弼）', nums: [3, 6, 9] },
];

/** 城门诀：向首两旁为城门（蒋氏更严格，仅取正城门） */
const CHENG_MEN: Record<string, string[]> = {
  '坎': ['乾', '艮'], '艮': ['坎', '震'],
  '震': ['艮', '巽'], '巽': ['震', '离'],
  '离': ['巽', '坤'], '坤': ['离', '兑'],
  '兑': ['坤', '乾'], '乾': ['兑', '坎'],
};

// ===== 核心算法 =====

/** 确定当前元运 */
function getCurrentPeriod(year: number): number {
  for (const [period, [start, end]] of Object.entries(PERIOD_YEARS)) {
    if (year >= start && year <= end) return Number(period);
  }
  return 9;
}

/** 获取卦气旺衰：当运卦气最旺 */
function getGuaQiScore(guaNum: number, period: number): string {
  const diff = Math.abs(guaNum - period);
  if (diff === 0) return '旺';
  if (diff === 1 || diff === 8) return '相';
  if (diff === 2 || diff === 7) return '休';
  if (diff === 3 || diff === 6) return '囚';
  return '死';
}

/** 父母三般卦分析 */
function analyzeSanBanGua(sittingNum: number, facingNum: number, period: number) {
  const results: string[] = [];
  for (const group of SAN_BAN_GROUPS) {
    const hasSitting = group.nums.includes(sittingNum);
    const hasFacing = group.nums.includes(facingNum);
    const hasPeriod = group.nums.includes(period);
    if (hasSitting && hasFacing) {
      results.push(`坐向同属${group.name}，父母三般卦成局，主丁财两旺`);
    }
    if (hasPeriod && (hasSitting || hasFacing)) {
      results.push(`坐向与当运同属${group.name}，卦气相合`);
    }
  }
  return results;
}

/** 一卦纯清检查：坐向是否同元龙 */
function checkYiGuaChunQing(sitting: string, facing: string): { pure: boolean; detail: string } {
  const sittingYuan = MOUNTAIN_SAN_YUAN[sitting];
  const facingYuan = MOUNTAIN_SAN_YUAN[facing];
  if (sittingYuan && facingYuan && sittingYuan === facingYuan) {
    return { pure: true, detail: `坐${sitting}（${sittingYuan}）向${facing}（${facingYuan}），同元一气，一卦纯清` };
  }
  return { pure: false, detail: `坐${sitting}（${sittingYuan || '未知'}）向${facing}（${facingYuan || '未知'}），元龙不同，非一卦纯清` };
}

/** 城门诀判定（蒋氏版本） */
function analyzeChengMen(sittingGua: string, facingGua: string) {
  const gates = CHENG_MEN[facingGua] || [];
  const details: string[] = [];
  for (const gate of gates) {
    details.push(`城门在${gate}方（${facingGua}向之${CHENG_MEN[facingGua]?.indexOf(gate) === 0 ? '正' : '副'}城门）`);
  }
  return details;
}

// ===== 评分 =====

function scoreJiangXuankong(
  pureQing: boolean,
  guaQiStatus: string,
  sanBanResults: string[],
  period: number,
): { score: number; recommendations: string[] } {
  const recs: string[] = [];
  let s = 55;

  if (pureQing) {
    s += 20;
    recs.push('一卦纯清格局上佳，蒋公云"一卦纯清，富贵双全"');
  } else {
    s -= 10;
    recs.push('坐向非同元，非一卦纯清，蒋氏体系认为此非上格');
  }

  const guaScores: Record<string, number> = { '旺': 15, '相': 8, '休': 0, '囚': -8, '死': -15 };
  s += guaScores[guaQiStatus] || 0;
  if (guaQiStatus === '旺') recs.push('卦气当旺，大利丁财');
  if (guaQiStatus === '死' || guaQiStatus === '囚') recs.push(`卦气${guaQiStatus}，需以化煞布局补救`);

  s += sanBanResults.length * 5;
  for (const r of sanBanResults) recs.push(r);

  recs.push(`当前${period}运，蒋氏玄空重元运卦气，不兼用替卦，需坐向纯净`);

  return { score: Math.max(0, Math.min(100, s)), recommendations: recs };
}

// ===== 插件导出 =====

export const jiangxuankongPlugin: FengshuiSchoolPlugin = {
  school: 'jiangxuankong',
  name: '蒋氏玄空',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const { sitting, facing } = yangInput;
    // B5565：moveInDate 也要生效
    const year = resolveMoveInYear(yangInput, new Date().getFullYear())!;
    const period = getCurrentPeriod(year);

    // B5619：坐向缺/不认 ⇒ 按坎/离推演必须留痕（整盘 12 宫换卦）
    const sittingGuaResolved = Boolean(MOUNTAIN_TO_GUA[sitting]);
    const facingGuaResolved = Boolean(MOUNTAIN_TO_GUA[facing]);
    const sittingGua = MOUNTAIN_TO_GUA[sitting] ?? traceMountainFallback('gua', sitting, '坎');
    const facingGua = MOUNTAIN_TO_GUA[facing] ?? traceMountainFallback('gua', facing, '离');
    const sittingNum = GUA_TO_NUM[sittingGua];
    const facingNum = GUA_TO_NUM[facingGua];

    const chunQing = checkYiGuaChunQing(sitting, facing);
    const guaQiStatus = getGuaQiScore(sittingNum, period);
    const sanBanResults = analyzeSanBanGua(sittingNum, facingNum, period);
    const chengMenResults = analyzeChengMen(sittingGua, facingGua);

    const { score, recommendations } = scoreJiangXuankong(
      chunQing.pure, guaQiStatus, sanBanResults, period
    );

    const auspicious: string[] = [];
    const inauspicious: string[] = [];
    if (chunQing.pure) auspicious.push('一卦纯清');
    if (guaQiStatus === '旺' || guaQiStatus === '相') auspicious.push(`卦气${guaQiStatus}`);
    if (!chunQing.pure) inauspicious.push('非一卦纯清');
    if (guaQiStatus === '死' || guaQiStatus === '囚') inauspicious.push(`卦气${guaQiStatus}`);

    return {
      school: 'jiangxuankong',
      schoolName: '蒋氏玄空',
      score,
      details: {
        sitting, facing, sittingGua, facingGua,
        period, guaQiStatus,
        yiGuaChunQing: chunQing,
        sanBanGua: sanBanResults,
        chengMen: chengMenResults,
        sittingYinyang: MOUNTAIN_YINYANG[sitting],
        facingYinyang: MOUNTAIN_YINYANG[facing],
      },
      auspicious,
      inauspicious,
      recommendations,
      passages: [
        '地理辨正·天玉经',
        '地理辨正·青囊序',
        '天元五歌·阳宅篇',
      ],
      sourceVerification: 'inferred',
    };
  },
};
