/**
 * 奇门风水引擎
 *
 * 复用 src/engine/qimen/ 的奇门遁甲排盘基础，
 * 将奇门格局映射到风水方位，判定各方位吉凶。
 * 支持用户指定入住日期起局（moveInDate），
 * 增加奇门格局判定（门迫/击刑/入墓等基本格局检测）。
 */

import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import { generateQimenChart } from '../../qimen/qimen_engine';
import type { QimenInput, QimenCell } from '../../qimen/qimen_engine';
import { localDateTimeValue } from '../../../utils/local_time';   // B5100：本地时间（toISOString 是 UTC）

// ===== 常量 =====

/** 九宫方位映射（奇门九宫 → 方位） */
const QIMEN_PALACE_DIR: Record<number, string> = {
  0: '北', 1: '西南', 2: '东', 3: '东南',
  4: '中宫', 5: '西北', 6: '西', 7: '东北', 8: '南',
};

/** 吉门 */
const AUSPICIOUS_DOORS = ['休门', '生门', '开门', '景门'];
/** 凶门 */
const INAUSPICIOUS_DOORS = ['死门', '惊门', '伤门'];

/** 吉星 */
const AUSPICIOUS_STARS = ['天辅', '天禽', '天心', '天任', '天英'];
/** 凶星 */
const INAUSPICIOUS_STARS = ['天蓬', '天芮', '天柱'];

/** 吉神 */
const AUSPICIOUS_GODS = ['值符', '九天', '九地', '太阴', '六合'];

/** 八门五行属性（用于门迫判定） */
const DOOR_WUXING: Record<string, string> = {
  '休门': '水', '生门': '土', '伤门': '木', '杜门': '木',
  '景门': '火', '死门': '土', '惊门': '金', '开门': '金',
};

/** 九宫地支（用于击刑/入墓判定） */
const PALACE_DIZHI: Record<number, string[]> = {
  0: ['子'], 1: ['未', '申'], 2: ['卯'], 3: ['辰', '巳'],
  4: [], 5: ['戌', '亥'], 6: ['酉'], 7: ['丑', '寅'], 8: ['午'],
};

/** 天干入墓表（天干 → 墓库地支） */
const TIANGAN_TOMB: Record<string, string> = {
  '甲': '未', '乙': '戌', '丙': '戌', '丁': '丑', '戊': '戌',
  '己': '丑', '庚': '丑', '辛': '辰', '壬': '辰', '癸': '未',
};

/** 天干击刑表（天干 → 刑地支） */
const TIANGAN_XING: Record<string, string> = {
  '甲': '寅', '乙': '辰', '丙': '午', '丁': '未', '戊': '午',
  '己': '未', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
};

// ===== 格局检测 =====

interface QimenPattern {
  name: string;
  type: 'auspicious' | 'inauspicious' | 'neutral';
  palace: number;
  description: string;
}

/** 检测奇门格局（门迫/击刑/入墓等） */
function detectQimenPatterns(tianPan: QimenCell[]): QimenPattern[] {
  const patterns: QimenPattern[] = [];

  for (let i = 0; i < tianPan.length; i++) {
    const cell = tianPan[i];
    const palaceDizhi = PALACE_DIZHI[i] || [];

    // 1. 门迫检测：门的五行克宫的五行
    if (cell.door) {
      const doorWx = DOOR_WUXING[cell.door];
      const palaceWxMap: Record<number, string> = {
        0: '水', 1: '土', 2: '木', 3: '木', 4: '土', 5: '金', 6: '金', 7: '土', 8: '火',
      };
      const palaceWx = palaceWxMap[i] || '土';
      if (doorWx && palaceWx) {
        const keMap: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
        if (keMap[doorWx] === palaceWx) {
          patterns.push({
            name: '门迫',
            type: 'inauspicious',
            palace: i,
            description: `${cell.door}（${doorWx}）克${QIMEN_PALACE_DIR[i]}宫（${palaceWx}），门迫宫，力量受压`,
          });
        }
      }
    }

    // 2. 入墓检测：天盘天干入墓于宫位地支
    if (cell.tianPanQi) {
      const tombZhi = TIANGAN_TOMB[cell.tianPanQi];
      if (tombZhi && palaceDizhi.includes(tombZhi)) {
        patterns.push({
          name: '入墓',
          type: 'inauspicious',
          palace: i,
          description: `${cell.tianPanQi}入${tombZhi}墓于${QIMEN_PALACE_DIR[i]}宫，力量被封`,
        });
      }
    }

    // 3. 击刑检测：天盘天干遇刑地支
    if (cell.tianPanQi) {
      const xingZhi = TIANGAN_XING[cell.tianPanQi];
      if (xingZhi && palaceDizhi.includes(xingZhi)) {
        patterns.push({
          name: '击刑',
          type: 'inauspicious',
          palace: i,
          description: `${cell.tianPanQi}遇${xingZhi}刑于${QIMEN_PALACE_DIR[i]}宫，主刑伤`,
        });
      }
    }

    // 4. 吉格：天遁/地遁（简化检测）
    if (cell.door === '休门' && cell.god === '太阴' && AUSPICIOUS_STARS.includes(cell.tianPanStar || '')) {
      patterns.push({
        name: '天遁格',
        type: 'auspicious',
        palace: i,
        description: `${QIMEN_PALACE_DIR[i]}宫休门+太阴+吉星，形成天遁格`,
      });
    }
    if (cell.door === '开门' && cell.god === '九地' && AUSPICIOUS_STARS.includes(cell.tianPanStar || '')) {
      patterns.push({
        name: '地遁格',
        type: 'auspicious',
        palace: i,
        description: `${QIMEN_PALACE_DIR[i]}宫开门+九地+吉星，形成地遁格`,
      });
    }
  }

  return patterns;
}

// ===== 核心算法 =====

/** 评估单宫奇门格局 */
function evaluateQimenPalace(
  tianPanCell: QimenCell,
  patterns: QimenPattern[],
): { score: number; notes: string[] } {
  let score = 50;
  const notes: string[] = [];

  if (tianPanCell.tianPanStar) {
    if (AUSPICIOUS_STARS.includes(tianPanCell.tianPanStar)) {
      score += 10;
      notes.push(`${tianPanCell.tianPanStar}吉星临宫`);
    } else if (INAUSPICIOUS_STARS.includes(tianPanCell.tianPanStar)) {
      score -= 10;
      notes.push(`${tianPanCell.tianPanStar}凶星临宫`);
    }
  }

  if (tianPanCell.door) {
    if (AUSPICIOUS_DOORS.includes(tianPanCell.door)) {
      score += 12;
      notes.push(`${tianPanCell.door}吉门开`);
    } else if (INAUSPICIOUS_DOORS.includes(tianPanCell.door)) {
      score -= 12;
      notes.push(`${tianPanCell.door}凶门临`);
    }
  }

  if (tianPanCell.god) {
    if (AUSPICIOUS_GODS.includes(tianPanCell.god)) {
      score += 5;
    }
  }

  // 格局影响
  const palacePatterns = patterns.filter((p) => p.palace === tianPanCell.palaceIndex);
  for (const p of palacePatterns) {
    if (p.type === 'auspicious') {
      score += 8;
      notes.push(`${p.name}：${p.description}`);
    } else if (p.type === 'inauspicious') {
      score -= 8;
      notes.push(`${p.name}：${p.description}`);
    }
  }

  return { score: Math.max(0, Math.min(100, score)), notes };
}

/** 从日期字符串解析出奇门输入 */
function parseDateToQimenInput(dateStr: string): QimenInput {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: now.getHours(), type: 'hour' };
  }
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    hour: d.getHours(),
    type: 'hour',
  };
}

function analyzeQimenFengshui(
  sitting: string,
  facing: string,
  moveInDate?: string,
): {
  score: number;
  auspicious: string[];
  inauspicious: string[];
  recommendations: string[];
  details: Record<string, unknown>;
} {
  let qimenInput: QimenInput;
  let timeSource: string;
  if (moveInDate) {
    qimenInput = parseDateToQimenInput(moveInDate);
    timeSource = `入住日期 ${moveInDate}`;
  } else {
    const now = new Date();
    qimenInput = { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(), hour: now.getHours(), type: 'hour' };
    /**
     * B5100 —— 这里原本是 `now.toISOString().slice(0, 16)`（**UTC**），
     * 而上面 4 行的 `qimenInput` 用的是 `getFullYear/getMonth/getDate/getHours`（**本地**）
     * ⇒ 同一段里「标签说 06:05、实际按 14:05 起局」，东八区差 8 小时且完全看不出来。
     */
    timeSource = `当前时间 ${localDateTimeValue(now)}`;
  }

  const chart = generateQimenChart(qimenInput);
  const recommendations: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let totalScore = 0;
  let count = 0;

  const patterns = detectQimenPatterns(chart.tianPan);
  const palaceResults: Record<string, unknown>[] = [];

  for (let i = 0; i < chart.tianPan.length; i++) {
    const cell = chart.tianPan[i];
    const dir = QIMEN_PALACE_DIR[i] || `宫${i}`;
    const { score, notes } = evaluateQimenPalace(cell, patterns);
    totalScore += score;
    count++;

    if (score >= 62) auspicious.push(dir);
    if (score <= 38) inauspicious.push(dir);

    palaceResults.push({ direction: dir, door: cell.door, star: cell.tianPanStar, god: cell.god, score, notes });
  }

  const avgScore = count > 0 ? Math.round(totalScore / count) : 50;

  // 坐向方位特别评估
  const sittingPalace = getPalaceByDirection(sitting);
  const facingPalace = getPalaceByDirection(facing);
  const sittingDir = QIMEN_PALACE_DIR[sittingPalace] || '';
  const facingDir = QIMEN_PALACE_DIR[facingPalace] || '';

  if (sittingDir) {
    const sScore = (palaceResults[sittingPalace] as Record<string, unknown>)?.score;
    recommendations.push(`坐山方位（${sittingDir}）：评分${sScore}，${Number(sScore) >= 55 ? '坐山宫位格局良好' : '需关注此宫位格局'}`);
  }
  if (facingDir) {
    const fScore = (palaceResults[facingPalace] as Record<string, unknown>)?.score;
    recommendations.push(`朝向方位（${facingDir}）：评分${fScore}，${Number(fScore) >= 55 ? '门向宫位吉利' : '门前宜化解'}`);
  }

  recommendations.push(`起局时间：${timeSource}`);
  recommendations.push(`局数：${chart.juNumber}局（${chart.juType}遁·${chart.yuanType}）`);
  recommendations.push(`值符：${chart.zhiFu}，值使：${chart.zhiShi}`);

  if (patterns.length > 0) {
    const ausPatterns = patterns.filter((p) => p.type === 'auspicious');
    const inPatterns = patterns.filter((p) => p.type === 'inauspicious');
    if (ausPatterns.length > 0) recommendations.push(`吉格：${ausPatterns.map((p) => p.name).join('、')}`);
    if (inPatterns.length > 0) recommendations.push(`凶格：${inPatterns.map((p) => p.name).join('、')}，需化解`);
  }

  return {
    score: avgScore,
    auspicious,
    inauspicious,
    recommendations,
    details: {
      palaces: palaceResults,
      patterns: patterns.map((p) => ({ name: p.name, type: p.type, direction: QIMEN_PALACE_DIR[p.palace] })),
      juType: chart.juType,
      juNumber: chart.juNumber,
      timeSource,
    },
  };
}

function getPalaceByDirection(mountain: string): number {
  const map: Record<string, number> = {
    '壬': 0, '子': 0, '癸': 0, '丑': 7, '艮': 7, '寅': 7,
    '甲': 2, '卯': 2, '乙': 2, '辰': 3, '巽': 3, '巳': 3,
    '丙': 8, '午': 8, '丁': 8, '未': 1, '坤': 1, '申': 1,
    '庚': 6, '酉': 6, '辛': 6, '戌': 5, '乾': 5, '亥': 5,
  };
  return map[mountain] ?? 4;
}

// ===== 插件导出 =====

export const qimenFengshuiPlugin: FengshuiSchoolPlugin = {
  school: 'qimen',
  name: '奇门风水',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const sitting = yangInput.sitting || '子';
    const facing = yangInput.facing || '午';

    const result = analyzeQimenFengshui(sitting, facing, yangInput.moveInDate);

    return {
      school: 'qimen',
      schoolName: '奇门风水',
      score: result.score,
      details: result.details,
      auspicious: result.auspicious,
      inauspicious: result.inauspicious,
      recommendations: result.recommendations,
      passages: ['奇门遁甲统宗·卷一', '奇门旨归·论风水'],
      sourceVerification: 'inferred',
    };
  },
};
