/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 剖腹产择日引擎（cesarean_planning）
 *
 * 说明：剖腹产为近代医疗手段，古代无此先例，故无古籍直引。
 * 本引擎为"自造法但严谨科学"：以传统命理评分体系（八字/紫微/七政四余）
 * + 现代医学窗口约束 + 择日宜忌（黄道/建除/神煞）综合推演，逻辑可复核。
 *
 * 流程：
 *  1. 预产期窗口枚举：起止日期 × 12 时辰 → 候选时刻集（医学约束过滤）
 *  2. 八字评分：候选时刻排四柱 → 用神/五行平衡/格局/神煞
 *  3. 紫微评分：calculateZiweiChart → 命宫/身宫/四化/庙旺
 *  4. 七政评分：generateAstroChart → 命度主/相位/昼夜
 *  5. 择日合参：黄道/黑道 + 建除 + 天德月德
 *  6. 父母八字联动：候选八字与父母喜用神相生加分
 *  7. 综合排序 → Top 5（每候选带三体系明细 + 择日理由）
 */
import type { BaziChart } from '../bazi/bazi_engine';
import { calculateBazi, getGanzhiDayIndex } from '../bazi/bazi_engine';
import { calculateZiweiChart } from '../ziwei/ziwei_engine';
import { solarToLunar } from '../date_selection_engine';
import { generateAstroChart } from '../processor_natal';
import type { SystemVersionConfig } from '../types';
import { getDayHuangDao, getHourHuangDao } from '../date_selection/huangdao';
import { getJianChuGod, solarMonthJianOf } from '../date_selection/jianchu';
import { isTianDeV2, isYueDeV2 } from '../date_selection/utils';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export interface CesareanInput {
  /** 预产期窗口 [起, 止]（公历） */
  windowStart: Date;
  windowEnd: Date;
  /** 出生地经纬度（默认北京） */
  longitude?: number;
  latitude?: number;
  /** 时区（默认 Asia/Shanghai） */
  timeZone?: string;
  /** 性别偏好 */
  gender?: 'male' | 'female';
  /** 父出生时间（八字联动） */
  fatherBirth?: Date;
  /** 母出生时间（八字联动） */
  motherBirth?: Date;
  /** 医学约束：允许的时辰（默认 6-22 点，避开深夜手术） */
  allowedHours?: number[];
  /** 预产期前后偏移天数（默认 -7 ~ +7） */
  dayOffset?: [number, number];
}

export interface CesareanCandidate {
  /** 候选时刻（ISO） */
  dateTime: string;
  /** 公历显示 */
  display: string;
  /** 农历显示 */
  lunarDisplay: string;
  /** 时辰 */
  hourBranch: string;
  /** 综合分 0-100 */
  totalScore: number;
  /** 八字分 */
  baziScore: number;
  /** 紫微分 */
  ziweiScore: number;
  /** 七政分 */
  qizhengScore: number;
  /** 择日分 */
  dateScore: number;
  /** 父母联动分 */
  parentScore: number;
  /** 四柱 */
  pillars: { year: string; month: string; day: string; hour: string };
  /** 日主五行 */
  dayElement: string;
  /** 用神 */
  yongShen: string[];
  /** 五行缺失 */
  missing: string[];
  /** 紫微命宫 */
  ziweiMingGong: string;
  /** 紫微主星 */
  ziweiMainStars: string[];
  /** 紫微四化 */
  ziweiSihua: string;
  /** 七政命度主 */
  qizhengMingDu: string;
  /** 择日（黄道/建除/天德月德） */
  dateNotes: string[];
  /** 父母联动说明 */
  parentNotes: string[];
  /** 综合优缺点 */
  pros: string[];
  cons: string[];
  /** 理由综述 */
  summary: string;
}

export interface CesareanResult {
  /** 窗口统计 */
  stats: { totalCandidates: number; afterFilter: number; bestScore: number };
  /** 候选（降序） */
  candidates: CesareanCandidate[];
  /** 窗口说明 */
  windowNote: string;
  /** 推荐 */
  recommendation: string;
}

/** 用 getGanzhiDayIndex（正确日干支基准）替代既有 getDayPillar（-14 mod 60 系统性偏移） */
function getDayPillarCorrect(year: number, month: number, day: number): { stem: '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸'; branch: '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' } {
  const seq = getGanzhiDayIndex(year, month, day, 12);
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return { stem: stems[seq % 10] as '甲' | '乙' | '丙' | '丁' | '戊' | '己' | '庚' | '辛' | '壬' | '癸', branch: branches[seq % 12] as '子' | '丑' | '寅' | '卯' | '辰' | '巳' | '午' | '未' | '申' | '酉' | '戌' | '亥' };
}

/** 真实年干支（年干=(year-4)%10，年支=(year-4)%12） */
function getYearGanzhi(year: number): { gan: string; zhi: string } {
  const stems = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const branches = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  return { gan: stems[(year - 4) % 10], zhi: branches[(year - 4) % 12] };
}

const HOUR_BRANCH = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 时辰时间范围 */
const HOUR_RANGES = ['23-1', '1-3', '3-5', '5-7', '7-9', '9-11', '11-13', '13-15', '15-17', '17-19', '19-21', '21-23'];

/** 时辰序号（0-11） */
function getHourBranchIndex(hour: number, minute: number): number {
  const decimal = hour + minute / 60;
  if (decimal >= 23 || decimal < 1) return 0;
  if (decimal < 3) return 1;
  if (decimal < 5) return 2;
  if (decimal < 7) return 3;
  if (decimal < 9) return 4;
  if (decimal < 11) return 5;
  if (decimal < 13) return 6;
  if (decimal < 15) return 7;
  if (decimal < 17) return 8;
  if (decimal < 19) return 9;
  if (decimal < 21) return 10;
  return 11;
}

const ELEMENTS = ['木', '火', '土', '金', '水'] as const;
type Wuxing = (typeof ELEMENTS)[number];

/** 四柱五行统计 */
function countElements(chart: BaziChart): Record<string, number> {
  const counts: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const ganMap: Record<string, string> = {
    '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土', '己': '土',
    '庚': '金', '辛': '金', '壬': '水', '癸': '水',
  };
  const zhiMap: Record<string, string> = {
    '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
    '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
  };
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  for (const p of pillars) {
    if (ganMap[p.gan]) counts[ganMap[p.gan]] += 1;
    if (zhiMap[p.zhi]) counts[zhiMap[p.zhi]] += 1;
  }
  return counts;
}

/** 主入口 */
export function calculateCesarean(input: CesareanInput): CesareanResult {
  const lon = input.longitude ?? 116.4;
  const lat = input.latitude ?? 39.9;
  const tz = input.timeZone ?? 'Asia/Shanghai';
  const gender = input.gender ?? 'male';
  const allowedHours = input.allowedHours ?? [7, 8, 9, 10, 11, 13, 14, 15, 16, 17];
  const [offsetStart, offsetEnd] = input.dayOffset ?? [-7, 7];

  // 1. 窗口枚举（预产期 ± offset 天 × 允许时辰）
  const candidates: CesareanCandidate[] = [];
  const totalCandidates: number[] = [];

  for (let d = offsetStart; d <= offsetEnd; d++) {
    const date = new Date(input.windowStart.getTime() + d * 86400000);
    if (date > input.windowEnd) break;
    for (const h of allowedHours) {
      totalCandidates.push(d);
      const dt = new Date(date);
      dt.setHours(h, 30, 0, 0); // 取时辰中间点（如 7:30）
      const hourIdx = getHourBranchIndex(h, 30);
      try {
        const cand = scoreCandidate(dt, hourIdx, gender, lon, lat, tz, input.fatherBirth, input.motherBirth);
        candidates.push(cand);
      } catch (err) {
        console.warn('[Cesarean] candidate failed:', dt.toISOString(), err);
      }
    }
  }

  candidates.sort((a, b) => b.totalScore - a.totalScore);
  const best = candidates[0];

  const windowNote = `预产期 ${input.windowStart.getFullYear()}-${String(input.windowStart.getMonth() + 1).padStart(2, '0')}-${String(input.windowStart.getDate()).padStart(2, '0')} 前后 ${offsetStart}~${offsetEnd} 天，每天 ${allowedHours.length} 个可行时辰（${allowedHours.map(h => `${h}时`).join('、')}），医学上避开深夜时段。`;

  return {
    stats: {
      totalCandidates: totalCandidates.length,
      afterFilter: candidates.length,
      bestScore: best?.totalScore ?? 0,
    },
    candidates: candidates.slice(0, 10),
    windowNote,
    recommendation: best
      ? `推荐 ${best.display}（${best.hourBranch}时），综合 ${best.totalScore} 分。${best.summary}`
      : '未找到合适候选，请扩大窗口或调整允许时段。',
  };
}

/** 单候选评分 */
function scoreCandidate(
  dt: Date,
  hourIdx: number,
  gender: 'male' | 'female',
  lon: number,
  lat: number,
  tz: string,
  fatherBirth?: Date,
  motherBirth?: Date,
): CesareanCandidate {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const dateStr = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
  const hourBranch = HOUR_BRANCH[hourIdx];
  const display = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;

  // ── 八字 ──
  let baziScore = 50;
  let bazi: BaziChart;
  let yongShen: string[] = [];
  let missing: string[] = [];
  const pros: string[] = [];
  const cons: string[] = [];
  const pillars = { year: '', month: '', day: '', hour: '' };
  let dayElement = '';
  try {
    bazi = calculateBazi(dateStr, lon, lat, tz, gender === 'male' ? '男' : '女', true);
    pillars.year = bazi.year.ganzhi;
    pillars.month = bazi.month.ganzhi;
    pillars.day = bazi.day.ganzhi;
    pillars.hour = bazi.hour.ganzhi;
    dayElement = bazi.day.elementGan;
    const counts = countElements(bazi);
    missing = ELEMENTS.filter(el => (counts[el] ?? 0) === 0);
    // 五行平衡评分（齐全 +10，缺 1 +0，缺 2 -10）
    const missingCount = missing.length;
    baziScore += (4 - missingCount) * 6;
    if (missingCount === 0) pros.push('四柱五行俱全');
    else if (missingCount <= 1) cons.push(`五行缺${missing.join('、')}（可后天补）`);
    else cons.push(`五行缺${missing.join('、')}较多`);
    // 日主有气（月令生扶）
    const monthElement = bazi.month.elementZhi;
    if (monthElement === dayElement) { baziScore += 8; pros.push(`日主得月令（${monthElement}）`); }
    // 用神（身旺克泄耗/身弱生扶——简化：取缺五行与月令生克）
    if (missing.length > 0) {
      yongShen = missing.slice(0, 2);
    } else {
      yongShen = [monthElement];
    }
  } catch {
    baziScore = 30;
  }

  // ── 紫微 ──
  let ziweiScore = 50;
  let ziweiMingGong = '';
  let ziweiMainStars: string[] = [];
  let ziweiSihua = '';
  try {
    // B591：农历升级 solarToLunar 精确历表（原 29.53 天估算日差 1-2 天，紫微安星错位）；闰月经 isLeapMonth 走 adjustLeapMonth split 单源
    const lunar = solarToLunar(dt);
    const dayPillar = getDayPillarCorrect(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    // 紫微安星年柱须用真实年干支（此前误用日柱干支当年柱，导致五行局/命宫/四化全盘安星错误）
    const yearGZ = getYearGanzhi(dt.getFullYear());
    const zw = calculateZiweiChart({
      lunarYear: lunar.year,
      lunarMonth: lunar.month,
      lunarDay: lunar.day,
      hour: hourIdx,
      isLeapMonth: lunar.isLeap,
      yearGan: yearGZ.gan,
      yearZhi: yearGZ.zhi,
      gender,
    });
    ziweiMingGong = `第${zw.mingGong + 1}宫`;
    ziweiMainStars = zw.palaces[zw.mingGong]?.mainStars ?? [];
    ziweiSihua = `禄${zw.sihua.lu} 权${zw.sihua.quan} 科${zw.sihua.ke} 忌${zw.sihua.ji}`;
    ziweiScore = zw.score ?? 60;
    if (ziweiMainStars.length > 0) {
      const goodStars = ['紫微', '天府', '武曲', '天相', '天梁', '天机', '太阳', '太阴'];
      const hasGood = ziweiMainStars.some(s => goodStars.includes(s));
      if (hasGood) { ziweiScore += 8; pros.push(`命宫主星${ziweiMainStars.join('、')}（吉）`); }
    }
    // 四化忌入命宫扣分
    if (zw.sihua.ji && ziweiMainStars.includes(zw.sihua.ji)) {
      ziweiScore -= 12;
      cons.push(`化忌星${zw.sihua.ji}坐命宫`);
    }
  } catch {
    ziweiScore = 40;
  }

  // ── 七政四余 ──
  let qizhengScore = 50;
  let qizhengMingDu = '';
  try {
    const config: SystemVersionConfig = {
      sourceEdition: 'XMSY_V1_GUJI',
      siyuAlgorithm: 'GEOCENTRIC_CORRECTED',
      mansionSystem: 'CLASSICAL_LIMIT',
      dayNightPrecision: true,
    };
    const chart = generateAstroChart(dateStr, lon, lat, config, tz, gender === 'male' ? '男' : '女', '未婚');
    qizhengMingDu = chart.mingDuRuler || '未知';
    qizhengScore = 60;
    // 命度主吉星加分
    const goodRulers = ['太阳', '太阴', '木星', '金星'];
    if (goodRulers.includes(qizhengMingDu)) { qizhengScore += 10; pros.push(`命度主${qizhengMingDu}（吉星）`); }
    // 昼生太阳明/夜生太阴明
    const isDay = chart.isDaytime;
    if (isDay && goodRulers.includes('太阳')) { qizhengScore += 5; pros.push('昼生太阳得明'); }
    if (!isDay && goodRulers.includes('太阴')) { qizhengScore += 5; pros.push('夜生太阴得明'); }
    // 日/月相位
    const sun = chart.stars?.['太阳'];
    const moon = chart.stars?.['太阴'];
    if (sun && moon) {
      const diff = Math.abs(sun.longitude - moon.longitude) % 360;
      const orb = Math.min(diff, 360 - diff);
      if (orb <= 8) { qizhengScore += 5; pros.push('日月合朔（初一气象）'); }
    }
  } catch {
    qizhengScore = 40;
  }

  // ── 择日合参（黄道/建除/天德月德） ──
  let dateScore = 50;
  const dateNotes: string[] = [];
  const dayPillar2 = getDayPillarCorrect(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  try {
    const month = dt.getMonth() + 1;
    const god = getDayHuangDao(month, dayPillar2.branch, solarMonthJianOf(dt.getFullYear(), month, dt.getDate()));
    if (god.isYellow) { dateScore += 15; dateNotes.push(`黄道吉日·${god.name}`); }
    else { dateScore -= 10; dateNotes.push(`黑道日·${god.name}`); }
    const jc = getJianChuGod(month, dayPillar2.branch, solarMonthJianOf(dt.getFullYear(), month, dt.getDate()));
    if (jc.grade === '黄') { dateScore += 8; dateNotes.push(`建除${jc.name}（黄）`); }
    else if (jc.grade === '黑') { dateScore -= 8; dateNotes.push(`建除${jc.name}（黑）`); }
    if (isTianDeV2(dayPillar2.stem, dayPillar2.branch, month)) { dateScore += 10; dateNotes.push('天德日'); }
    if (isYueDeV2(dayPillar2.stem, dayPillar2.branch, month)) { dateScore += 10; dateNotes.push('月德日'); }
    // 时辰黄道
    const hourGods = getHourHuangDao(dayPillar2.branch);
    const hourGod = hourGods[hourIdx];
    if (hourGod?.isYellow) { dateScore += 8; dateNotes.push(`${hourBranch}时黄道（${hourGod.name}）`); }
    else { dateScore -= 4; dateNotes.push(`${hourBranch}时黑道`); }
  } catch {
    dateScore = 40;
  }

  // ── 父母八字联动 ──
  let parentScore = 0;
  const parentNotes: string[] = [];
  try {
    if (fatherBirth) {
      const fBazi = calculateBazi(formatDate(fatherBirth), lon, lat, tz, '男', true);
      const fDay = fBazi.day.elementGan;
      const sheng = elementSheng(dayElement, fDay);
      if (sheng === '生') { parentScore += 5; parentNotes.push(`日主${dayElement}生父日主${fDay}（孝顺）`); }
      else if (sheng === '克') { parentScore -= 3; parentNotes.push(`日主${dayElement}克父日主${fDay}（需调和）`); }
    }
    if (motherBirth) {
      const mBazi = calculateBazi(formatDate(motherBirth), lon, lat, tz, '女', true);
      const mDay = mBazi.day.elementGan;
      const sheng = elementSheng(dayElement, mDay);
      if (sheng === '生') { parentScore += 5; parentNotes.push(`日主${dayElement}生母日主${mDay}（贴心）`); }
      else if (sheng === '克') { parentScore -= 3; parentNotes.push(`日主${dayElement}克母日主${mDay}（需调和）`); }
    }
  } catch {
    parentScore = 0;
  }

  // ── 综合 ──
  const totalScore = Math.round(
    Math.max(0, Math.min(100,
      baziScore * 0.35 + ziweiScore * 0.25 + qizhengScore * 0.15 + dateScore * 0.15 + parentScore
    ))
  );

  const ld = solarToLunar(dt);
  const summary = `八字${baziScore}分${missing.length > 0 ? `（缺${missing.join('、')}）` : '（五行齐）'}，紫微${ziweiScore}分（${ziweiMainStars.join('、') || '空宫'}），七政${qizhengScore}分（命度主${qizhengMingDu}），择日${dateScore}分${dateNotes.length > 0 ? `（${dateNotes.slice(0, 3).join('、')}）` : ''}。`;

  return {
    dateTime: dt.toISOString(),
    display,
    lunarDisplay: `${ld.isLeap ? '闰' : ''}${ld.month}月${ld.day}日（农历）`,
    hourBranch,
    totalScore,
    baziScore,
    ziweiScore,
    qizhengScore,
    dateScore,
    parentScore,
    pillars,
    dayElement,
    yongShen,
    missing,
    ziweiMingGong,
    ziweiMainStars,
    ziweiSihua,
    qizhengMingDu,
    dateNotes,
    parentNotes,
    pros,
    cons,
    summary,
  };
}

/** 五行生克关系（a 对 b） */
function elementSheng(a: string, b: string): '生' | '克' | '同' {
  const sheng: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  const ke: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };
  if (a === b) return '同';
  if (sheng[a] === b) return '生';
  if (ke[a] === b) return '克';
  return '同';
}

function formatDate(d: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
