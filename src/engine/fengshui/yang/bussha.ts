/**
 * 布杀系统引擎
 *
 * 核心功能：
 * 1. 十二都天杀（年杀）：以年干为基准推算
 * 2. 飞星杀：流年飞星中的凶星到方位
 * 3. 五虎杀：五虎遁推算
 * 4. 独火杀：特定方位组合
 * 5. 太岁杀：太岁方位动土之忌
 * 6. 方杀（8种同宫杀）：受克杀/交剑杀/二五杀/斗牛杀/穿心杀/祝融杀/失势杀/伏吟杀
 * 7. 月杀：暗建杀(月)/月飞星杀/剑锋杀(月)
 * 8. 日杀：暗建杀(日)/剑锋杀(日)/日飞星杀
 * 9. 时杀：暗建杀(时)/时辰飞星杀
 * 10. 迭杀/群煞判断：多杀同宫叠加时的严重度加权
 */

import type { BusshaResult, ShaItem } from '../types';
import {
  DUTIAN_SHA_TABLE,
  DUTIAN_SHA_NAMES,
  FANGSHA_COMBOS,
  TWENTY_FOUR_MOUNTAINS,
  NINE_STARS,
} from '../constants';
import { calcYearFlyingStar } from './liunian_data';
import { getMonthFlyingStar } from './yuefeixing';
import { getDayFlyingStar, getDayDunType, getHourFlyingStar, getDayGanzhiIndex } from './riri_feixing';

// ===== 内部常量 =====

/** 天干列表 */
const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
/** 地支列表 */
const DI_ZHI_LIST = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 地支在24山中的索引 */
const DIZHI_MOUNTAIN_INDEX: Record<string, number> = {
  '子': 1, '丑': 3, '寅': 5, '卯': 7, '辰': 9, '巳': 11,
  '午': 13, '未': 15, '申': 17, '酉': 19, '戌': 21, '亥': 23,
};

/** 九宫 → 对应24山方位 */
const PALACE_TO_MOUNTAINS: Record<number, string[]> = {
  1: ['壬', '子', '癸'],     // 坎（北）
  2: ['未', '坤', '申'],     // 坤（西南）
  3: ['甲', '卯', '乙'],     // 震（东）
  4: ['辰', '巽', '巳'],     // 巽（东南）
  5: [],                      // 中宫
  6: ['戌', '乾', '亥'],     // 乾（西北）
  7: ['庚', '酉', '辛'],     // 兑（西）
  8: ['丑', '艮', '寅'],     // 艮（东北）
  9: ['丙', '午', '丁'],     // 离（南）
};

/** 24山 → 九宫序号 */
const MOUNTAIN_TO_PALACE: Record<string, number> = {
  '壬': 1, '子': 1, '癸': 1,
  '丑': 8, '艮': 8, '寅': 8,
  '甲': 3, '卯': 3, '乙': 3,
  '辰': 4, '巽': 4, '巳': 4,
  '丙': 9, '午': 9, '丁': 9,
  '未': 2, '坤': 2, '申': 2,
  '庚': 7, '酉': 7, '辛': 7,
  '戌': 6, '乾': 6, '亥': 6,
};

/** 飞星飞行顺序（中→乾→兑→艮→离→坎→坤→震→巽） */
const FLY_PATH = [5, 6, 7, 8, 9, 1, 2, 3, 4];

/** 从入中星飞布九宫 */
function flyStars(centerStar: number): Record<number, number> {
  const result: Record<number, number> = {};
  let star = centerStar;
  for (let i = 0; i < 9; i++) {
    result[FLY_PATH[i]] = star;
    star = star >= 9 ? 1 : star + 1;
  }
  return result;
}

/** 五虎遁表（年干 → 寅月天干起始，依次顺布） */
const WUHU_DUN: Record<string, string[]> = {
  '甲': ['丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '甲', '乙', '丙', '丁'],
  '乙': ['戊', '己', '庚', '辛', '壬', '癸', '甲', '乙', '丙', '丁', '戊', '己'],
  '丙': ['庚', '辛', '壬', '癸', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛'],
  '丁': ['壬', '癸', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'],
  '戊': ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '甲', '乙'],
  '己': ['丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '甲', '乙', '丙', '丁'],
  '庚': ['戊', '己', '庚', '辛', '壬', '癸', '甲', '乙', '丙', '丁', '戊', '己'],
  '辛': ['庚', '辛', '壬', '癸', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛'],
  '壬': ['壬', '癸', '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'],
  '癸': ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸', '甲', '乙'],
};

const DI_ZHI = ['寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑'];

/** 天干禄位（用于剑锋杀推算） */
const TIANGAN_LU: Record<string, string> = {
  '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午',
  '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
};

/** 月支 → 节气月序（寅=1…丑=12），供月白真法 getMonthFlyingStar 消费 */
const MONTH_BRANCH_TO_NUM: Record<string, number> = {
  '寅': 1, '卯': 2, '辰': 3, '巳': 4, '午': 5, '未': 6,
  '申': 7, '酉': 8, '戌': 9, '亥': 10, '子': 11, '丑': 12,
};

/** 凶星列表（2黑/3碧/5黄/7赤） */
const XIONG_STARS = [2, 3, 5, 7];

// ===== 辅助函数 =====

/** 从干支解析天干 */
function extractTianGan(ganZhi: string): string {
  return ganZhi.length >= 2 ? ganZhi[0] : '';
}

/** 从干支解析地支 */
function extractDiZhi(ganZhi: string): string {
  return ganZhi.length >= 2 ? ganZhi[1] : '';
}

/** 地支 → 24山方位名 */
function branchToMountain(branch: string): string {
  const idx = DIZHI_MOUNTAIN_INDEX[branch];
  return idx !== undefined ? TWENTY_FOUR_MOUNTAINS[idx] : branch;
}

/** 计算日干支在60甲子中的序号（0-59） */
function dayGanZhiIndex(dayGan: string, dayZhi: string): number {
  const gIdx = TIAN_GAN.indexOf(dayGan);
  const zIdx = DI_ZHI_LIST.indexOf(dayZhi);
  if (gIdx < 0 || zIdx < 0) return 0;
  return ((6 * gIdx - 5 * zIdx) % 60 + 60) % 60;
}

/** 从日干支推算日飞星入中宫（基于60甲子循环÷9取余）
 *  ⚠ 降级近似（developer_note）：干支串无法定位日历日期，无法应用 B561 三元日白
 *  真法（六节气段+甲子锚）；有 date 参数时走真法（calcDayFlyingStarSha） */
function calcDayFlyingStarCenter(dayGan: string, dayZhi: string): number {
  const idx = dayGanZhiIndex(dayGan, dayZhi);
  return (idx % 9) + 1; // 1-9
}

// ===== 月杀计算 =====

/** 暗建杀(月层)：月支与年支同宫 */
function calcMonthDarkConstruction(monthBranch: string, yearBranch: string): ShaItem | null {
  if (monthBranch === yearBranch) {
    const mtn = branchToMountain(monthBranch);
    return {
      name: '暗建杀(月)',
      direction: mtn,
      mountain: mtn,
      severity: 4,
      description: `月支${monthBranch}与年支同宫于${mtn}方，月建临太岁位，凶`,
    };
  }
  return null;
}

/** 月飞星杀：月飞星入中宫后凶星到坐向
 *  B565 正锚：废置静态月支表（寅=2黑顺推、无年支分组）——月紫白真法
 *  须年支三组起星+逐月逆数（《玉匣记》「逆寻月份」；B563 三实现收敛锁），
 *  旧表对子年寅月给 2黑、真法为 8白，方向与分组双错。 */
function calcMonthFlyingStarSha(monthBranch: string, yearBranch: string, sittingMountain: string): ShaItem[] {
  const monthNum = MONTH_BRANCH_TO_NUM[monthBranch];
  if (!monthNum || !yearBranch) return [];
  const centerStar = getMonthFlyingStar(yearBranch, monthNum);
  const palaceStars = flyStars(centerStar);
  const sittingPalace = MOUNTAIN_TO_PALACE[sittingMountain];
  if (!sittingPalace) return [];

  const results: ShaItem[] = [];
  const star = palaceStars[sittingPalace];
  if (star !== undefined && XIONG_STARS.includes(star)) {
    const starInfo = NINE_STARS[star];
    const sev = star === 5 ? 4 : star === 2 ? 3 : 2;
    results.push({
      name: `月飞星${starInfo?.name || star}煞`,
      direction: sittingMountain,
      mountain: sittingMountain,
      severity: sev,
      description: `${monthBranch}月月飞星${starInfo?.name || star}到坐山${sittingMountain}，主${star === 5 ? '灾祸' : star === 2 ? '疾病' : '是非'}`,
    });
  }
  return results;
}

/** 剑锋杀(月层)：月干禄位所在山 */
function calcMonthSwordEdgeSha(monthGan: string): ShaItem | null {
  const lu = TIANGAN_LU[monthGan];
  if (!lu) return null;
  const mtn = branchToMountain(lu);
  return {
    name: '剑锋杀(月)',
    direction: mtn,
    mountain: mtn,
    severity: 3,
    description: `月干${monthGan}禄位在${lu}，剑锋杀临${mtn}方，不宜修造`,
  };
}

/** 综合月杀计算 */
function calcMonthSha(monthBranch: string, monthGan: string, yearBranch: string, sittingMountain: string): ShaItem[] {
  const results: ShaItem[] = [];
  const darkC = calcMonthDarkConstruction(monthBranch, yearBranch);
  if (darkC) results.push(darkC);
  results.push(...calcMonthFlyingStarSha(monthBranch, yearBranch, sittingMountain));
  const sword = calcMonthSwordEdgeSha(monthGan);
  if (sword) results.push(sword);
  return results;
}

// ===== 日杀计算 =====

/** 暗建杀(日层)：日支与月建同宫 */
function calcDayDarkConstruction(dayBranch: string, monthBranch: string): ShaItem | null {
  if (dayBranch === monthBranch) {
    const mtn = branchToMountain(dayBranch);
    return {
      name: '暗建杀(日)',
      direction: mtn,
      mountain: mtn,
      severity: 5,
      description: `日支${dayBranch}与月建${monthBranch}同宫于${mtn}方，最凶，严禁动土`,
    };
  }
  return null;
}

/** 剑锋杀(日层)：基于日干禄位与日支的关系推算 */
function calcDaySwordEdgeSha(dayGan: string, dayZhi: string): ShaItem | null {
  const lu = TIANGAN_LU[dayGan];
  if (!lu) return null;
  // 禄位与日支相冲时为剑锋杀
  const luIdx = DI_ZHI_LIST.indexOf(lu);
  const zhiIdx = DI_ZHI_LIST.indexOf(dayZhi);
  if (luIdx < 0 || zhiIdx < 0) return null;
  // 相冲（差6位）或禄位被日支克
  if (Math.abs(luIdx - zhiIdx) === 6) {
    const mtn = branchToMountain(lu);
    return {
      name: '剑锋杀(日)',
      direction: mtn,
      mountain: mtn,
      severity: 4,
      description: `日干${dayGan}禄位${lu}与日支${dayZhi}相冲，剑锋杀在${mtn}方`,
    };
  }
  // 即使不冲，禄位本身也是日层剑锋杀所在
  const mtn = branchToMountain(lu);
  return {
    name: '剑锋杀(日)',
    direction: mtn,
    mountain: mtn,
    severity: 2,
    description: `日干${dayGan}禄位在${lu}，剑锋杀临${mtn}方`,
  };
}

/** 日飞星杀：日飞星入中宫后凶星到方位
 *  B566：有 date（YYYY-MM-DD）时接入 B561 三元日白真法；否则降级近似 */
function calcDayFlyingStarSha(dayGan: string, dayZhi: string, sittingMountain: string, date?: string): ShaItem[] {
  let centerStar: number;
  if (date) {
    const [y, m, d] = date.split('-').map(Number);
    if (y && m && d) {
      centerStar = getDayFlyingStar(new Date(y, m - 1, d));
    } else {
      centerStar = calcDayFlyingStarCenter(dayGan, dayZhi);
    }
  } else {
    centerStar = calcDayFlyingStarCenter(dayGan, dayZhi);
  }
  if (!sittingMountain) return [];
  const palaceStars = flyStars(centerStar);
  const sittingPalace = MOUNTAIN_TO_PALACE[sittingMountain];
  if (!sittingPalace) return [];

  const results: ShaItem[] = [];
  const star = palaceStars[sittingPalace];
  if (star !== undefined && XIONG_STARS.includes(star)) {
    const starInfo = NINE_STARS[star];
    const sev = star === 5 ? 5 : star === 2 ? 3 : 2;
    results.push({
      name: `日飞星${starInfo?.name || star}煞`,
      direction: sittingMountain,
      mountain: sittingMountain,
      severity: sev,
      description: `日飞星${starInfo?.name || star}到坐山${sittingMountain}，${star === 5 ? '大凶，主灾祸疾病' : star === 2 ? '主疾病' : '主是非口舌'}`,
    });
  }

  // 同时检查中宫飞星
  const centerVal = palaceStars[5];
  if (centerVal !== undefined && XIONG_STARS.includes(centerVal)) {
    const starInfo = NINE_STARS[centerVal];
    results.push({
      name: `日飞星${starInfo?.name || centerVal}入中`,
      direction: '中宫',
      mountain: sittingMountain,
      severity: centerVal === 5 ? 4 : 2,
      description: `日飞星${starInfo?.name || centerVal}入中宫，宅运受压`,
    });
  }
  return results;
}

/** 综合日杀计算 */
function calcDaySha(dayGanZhi: string, monthBranch: string, sittingMountain: string, date?: string): ShaItem[] {
  const dayGan = extractTianGan(dayGanZhi);
  const dayZhi = extractDiZhi(dayGanZhi);
  if (!dayGan || !dayZhi) return [];

  const results: ShaItem[] = [];
  const darkC = calcDayDarkConstruction(dayZhi, monthBranch);
  if (darkC) results.push(darkC);
  const sword = calcDaySwordEdgeSha(dayGan, dayZhi);
  if (sword) results.push(sword);
  results.push(...calcDayFlyingStarSha(dayGan, dayZhi, sittingMountain, date));
  return results;
}

// ===== 时杀计算 =====

/** 暗建杀(时层)：时支与日支同宫 */
function calcHourDarkConstruction(hourBranch: string, dayBranch: string): ShaItem | null {
  if (hourBranch === dayBranch) {
    const mtn = branchToMountain(hourBranch);
    return {
      name: '暗建杀(时)',
      direction: mtn,
      mountain: mtn,
      severity: 4,
      description: `时支${hourBranch}与日支${dayBranch}同宫于${mtn}方，时辰暗建，凶`,
    };
  }
  return null;
}

/** 时辰飞星杀：时支对应飞星入中宫后凶星到坐向
 *  B567 正锚：有 date + 日支时接入三元时白真法（《玉匣记》孟日七宫仲一白季四绿
 *  三组起星+冬至后顺/夏至后逆，B562 已验证 riri 版零漂移）；缺省降级
 *  子时=1白顺推近似（developer_note：无日支三组、无遁向，1/3 时段偏差可达 6 星） */
function calcHourFlyingStarSha(hourBranch: string, sittingMountain: string, dayBranch?: string, date?: string): ShaItem[] {
  const hourIdx = DI_ZHI_LIST.indexOf(hourBranch);
  if (hourIdx < 0 || !sittingMountain) return [];
  let centerStar: number;
  if (date && dayBranch) {
    const [y, m, d] = date.split('-').map(Number);
    if (y && m && d) {
      centerStar = getHourFlyingStar(dayBranch, hourBranch, getDayDunType(new Date(y, m - 1, d)));
    } else {
      centerStar = (hourIdx % 9) + 1;
    }
  } else {
    centerStar = (hourIdx % 9) + 1;
  }
  const palaceStars = flyStars(centerStar);
  const sittingPalace = MOUNTAIN_TO_PALACE[sittingMountain];
  if (!sittingPalace) return [];

  const results: ShaItem[] = [];
  const star = palaceStars[sittingPalace];
  if (star !== undefined && XIONG_STARS.includes(star)) {
    const starInfo = NINE_STARS[star];
    const sev = star === 5 ? 4 : star === 2 ? 3 : 2;
    results.push({
      name: `时飞星${starInfo?.name || star}煞`,
      direction: sittingMountain,
      mountain: sittingMountain,
      severity: sev,
      description: `${hourBranch}时时飞星${starInfo?.name || star}到坐山${sittingMountain}，${star === 5 ? '大凶' : '凶'}`,
    });
  }
  return results;
}

/** 时支冲日支杀（时辰与日支六冲） */
function calcHourDayClashSha(hourBranch: string, dayBranch: string): ShaItem | null {
  const hIdx = DI_ZHI_LIST.indexOf(hourBranch);
  const dIdx = DI_ZHI_LIST.indexOf(dayBranch);
  if (hIdx < 0 || dIdx < 0) return null;
  if (Math.abs(hIdx - dIdx) === 6) {
    const mtn = branchToMountain(hourBranch);
    return {
      name: '时日冲杀',
      direction: mtn,
      mountain: mtn,
      severity: 3,
      description: `时支${hourBranch}与日支${dayBranch}六冲，时辰煞在${mtn}方`,
    };
  }
  return null;
}

/** 综合时杀计算 */
function calcHourSha(hourBranch: string, dayBranch: string, sittingMountain: string, date?: string): ShaItem[] {
  if (!hourBranch) return [];
  const results: ShaItem[] = [];
  const darkC = calcHourDarkConstruction(hourBranch, dayBranch);
  if (darkC) results.push(darkC);
  results.push(...calcHourFlyingStarSha(hourBranch, sittingMountain, dayBranch, date));
  const clash = calcHourDayClashSha(hourBranch, dayBranch);
  if (clash) results.push(clash);
  return results;
}

// ===== 迭杀/群煞检测 =====

/** 检测多杀同方位叠加 */
function detectDieSha(allSha: ShaItem[]): BusshaResult['dieSha'] {
  const byDirection = new Map<string, ShaItem[]>();
  for (const sha of allSha) {
    const dir = sha.direction || sha.mountain;
    const list = byDirection.get(dir) || [];
    list.push(sha);
    byDirection.set(dir, list);
  }

  const results: BusshaResult['dieSha'] = [];
  for (const [location, shaList] of byDirection.entries()) {
    if (shaList.length >= 2) {
      const baseSeverity = Math.max(...shaList.map(s => s.severity));
      const multiplier = shaList.length >= 3 ? 2.0 : 1.5;
      const combinedSeverity = Math.min(10, Math.round(baseSeverity * multiplier * 10) / 10);
      results.push({
        location,
        shaList: shaList.map(s => s.name),
        combinedSeverity,
        description: `${location}方${shaList.length}杀叠加（${shaList.map(s => s.name).join('、')}），严重度×${multiplier}，${combinedSeverity >= 7 ? '极凶' : '凶'}，严禁动土`,
      });
    }
  }
  return results;
}

// ===== 输入参数接口 =====

export interface BusshaParams {
  yearGanZhi: string;
  flyingStarChart?: { yearFlyingStar?: number; periodStars?: number[][] };
  sittingMountain?: string;
  year?: number;
  /** 月支（如 '寅'） */
  monthBranch?: string;
  /** 月干（如 '丙'），与月支配合推算月杀 */
  monthGan?: string;
  /** 日干支（如 '甲子'） */
  dayGanZhi?: string;
  /** 日历日期（YYYY-MM-DD），供给日飞星三元日白真法（B561）；缺省降级干支近似 */
  date?: string;
  /** 时支（如 '子'） */
  hourBranch?: string;
}

// ===== 主函数 =====

/**
 * 布杀系统综合分析
 *
 * @param params 布杀参数（支持对象形式或向后兼容的位置参数）
 * @returns 布杀分析结果
 */
export function analyzeBussha(
  paramsOrYearGZ: BusshaParams | string,
  flyingStarChart?: { yearFlyingStar?: number; periodStars?: number[][] },
  sittingMountainArg?: string,
  yearArg?: number,
): BusshaResult {
  // 向后兼容：支持旧的位置参数调用方式
  let params: BusshaParams;
  if (typeof paramsOrYearGZ === 'string') {
    params = {
      yearGanZhi: paramsOrYearGZ,
      flyingStarChart,
      sittingMountain: sittingMountainArg,
      year: yearArg,
    };
  } else {
    params = paramsOrYearGZ;
  }

  const { yearGanZhi, sittingMountain } = params;
  const tiangan = extractTianGan(yearGanZhi);
  const dizhi = extractDiZhi(yearGanZhi);
  const actualYear = params.year || new Date().getFullYear();

  // ========== 1. 十二都天杀（年杀） ==========
  const yearSha: ShaItem[] = [];
  const dutianBase = DUTIAN_SHA_TABLE[tiangan];
  if (dutianBase) {
    for (let i = 0; i < DUTIAN_SHA_NAMES.length; i++) {
      const shaName = DUTIAN_SHA_NAMES[i];
      const mountain = dutianBase[i];
      const direction = mountain;
      let severity = 2;
      if (shaName === '羊刃杀') severity = 5;
      else if (shaName === '飞刃杀') severity = 4;
      else if (shaName === '血忌杀') severity = 4;
      else if (shaName === '重刃杀') severity = 4;
      else if (shaName === '迭刃杀') severity = 3;
      else if (shaName === '暗箭杀') severity = 3;

      yearSha.push({
        name: shaName,
        direction,
        mountain,
        severity,
        description: `${yearGanZhi}年${shaName}在${mountain}方，${severity >= 4 ? '大忌动土修造' : '宜静不宜动'}`,
      });
    }
  }

  // ========== 2. 太岁杀 ==========
  const taisuiIdx = DIZHI_MOUNTAIN_INDEX[dizhi];
  if (taisuiIdx !== undefined) {
    const taisuiMountain = TWENTY_FOUR_MOUNTAINS[taisuiIdx];
    yearSha.push({
      name: '太岁杀',
      direction: taisuiMountain,
      mountain: taisuiMountain,
      severity: 5,
      description: `太岁在${taisuiMountain}方，太岁头上不可动土，犯之主灾祸`,
    });

    // 岁破杀
    const suipoMountain = TWENTY_FOUR_MOUNTAINS[(taisuiIdx + 12) % 24];
    yearSha.push({
      name: '岁破杀',
      direction: suipoMountain,
      mountain: suipoMountain,
      severity: 4,
      description: `岁破在${suipoMountain}方，与太岁对冲，不可动土修造`,
    });
  }

  // ========== 3. 五虎杀 ==========
  const wuhuBase = WUHU_DUN[tiangan];
  if (wuhuBase) {
    const wuhuGengIdx = 4;
    const wuhuMountain = DI_ZHI[wuhuGengIdx] || '';
    if (wuhuMountain) {
      yearSha.push({
        name: '五虎杀',
        direction: wuhuMountain,
        mountain: wuhuMountain,
        severity: 3,
        description: `五虎遁推算，${yearGanZhi}年五虎杀在${wuhuMountain}方`,
      });
    }
  }

  // ========== 4. 独火杀 ==========
  if (taisuiIdx !== undefined) {
    const duHuoIdx1 = (taisuiIdx + 4) % 24;
    const duHuoMountain = TWENTY_FOUR_MOUNTAINS[duHuoIdx1];
    yearSha.push({
      name: '独火杀',
      direction: duHuoMountain,
      mountain: duHuoMountain,
      severity: 2,
      description: `独火杀在${duHuoMountain}方，不宜修造`,
    });
  }

  // ========== 5. 飞星杀 ==========
  // B3903：**用户给的年飞星无效时不许悄悄换成另一个数**（`|| calcYearFlyingStar(...)` 会把 NaN 吞掉，
  // 报告上看不出"用的是算出来的"还是"用的是你给的"）。无效 ⇒ 标记，方杀不做判定。
  const rawYearStar = params.flyingStarChart?.yearFlyingStar;
  const yearStarInvalid = rawYearStar !== undefined && rawYearStar !== null && !Number.isFinite(rawYearStar);
  const centerStar = yearStarInvalid ? Number.NaN : (rawYearStar ?? calcYearFlyingStar(actualYear));
  const palaceStars = flyStars(centerStar);

  for (const [palaceStr, star] of Object.entries(palaceStars)) {
    const palace = Number(palaceStr);
    if (palace === 5) continue;
    if (XIONG_STARS.includes(star)) {
      const starInfo = NINE_STARS[star];
      const mountains = PALACE_TO_MOUNTAINS[palace] || [];
      if (mountains.length > 0) {
        yearSha.push({
          name: `飞星${starInfo?.name || star}煞`,
          direction: mountains[1] || mountains[0],
          mountain: mountains[1] || mountains[0],
          severity: star === 5 ? 5 : star === 2 ? 3 : 2,
          description: `${starInfo?.name || star}飞临${mountains.join('/')}宫，主${star === 5 ? '灾祸疾病' : star === 2 ? '疾病' : '是非'}`,
        });
      }
    }
  }

  // ========== 6. 月杀 ==========
  let monthSha: ShaItem[] | undefined;
  if (params.monthBranch) {
    const mGan = params.monthGan || '';
    monthSha = calcMonthSha(params.monthBranch, mGan, dizhi, sittingMountain || '');
  }

  // ========== 7. 日杀 ==========
  let daySha: ShaItem[] | undefined;
  if (params.dayGanZhi) {
    const mBranch = params.monthBranch || '';
    daySha = calcDaySha(params.dayGanZhi, mBranch, sittingMountain || '', params.date);
  }

  // ========== 8. 时杀 ==========
  let hourSha: ShaItem[] | undefined;
  if (params.hourBranch) {
    const dayBranch = params.dayGanZhi ? extractDiZhi(params.dayGanZhi) : '';
    hourSha = calcHourSha(params.hourBranch, dayBranch, sittingMountain || '', params.date);
  }

  // ========== 9. 方杀（8种同宫杀） ==========
  const fangSha: BusshaResult['fangSha'] = [];
  // B3903：**缺数据不许当五黄**。旧写法在 `centerStar` 非有限数时给年星兜底 5，
  // 而三条组合拳含 5（二五杀 severity 5 / 祝融杀 / 伏吟杀）⇒ 凭空生成"大凶"方杀。
  const unresolvedFangsha: string[] = [];
  if (yearStarInvalid) unresolvedFangsha.push('年飞星入参无效（非有限数）：方杀不做判定');
  const starOf = (palace: number): number | null => {
    const v = palaceStars[palace];
    return Number.isFinite(v) ? v : null;
  };
  if (!Number.isFinite(centerStar)) {
    unresolvedFangsha.push('入中星非有限数：方杀不做判定');
  }

  if (unresolvedFangsha.length > 0) {
    // 直接跳过方杀判定（不产生任何"大凶"条目）
  } else if (params.flyingStarChart?.periodStars) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const periodStar = params.flyingStarChart.periodStars[r][c];
        const palaceMap: Record<string, number> = {
          '0,0': 6, '0,1': 7, '0,2': 8,
          '1,0': 9, '1,1': 5, '1,2': 1,
          '2,0': 2, '2,1': 3, '2,2': 4,
        };
        const palace = palaceMap[`${r},${c}`];
        if (palace === undefined) {
          unresolvedFangsha.push(`宫位映射缺失：${r},${c}`);
          continue;
        }
        if (palace === 5) continue; // 中宫不参与方杀

        const yearStar = starOf(palace);
        if (yearStar === null) {
          unresolvedFangsha.push(`年飞星缺失：宫 ${palace}`);
          continue;
        }

        for (const combo of FANGSHA_COMBOS) {
          const [s1, s2] = combo.stars;
          if (
            (periodStar === s1 && yearStar === s2) ||
            (periodStar === s2 && yearStar === s1)
          ) {
            fangSha.push({
              name: combo.name,
              palace,
              stars: [periodStar, yearStar],
              severity: combo.severity,
            });
          }
        }
      }
    }
  } else {
    for (let p = 1; p <= 9; p++) {
      if (p === 5) continue;
      const yearStar = starOf(p);
      const centerStarVal = starOf(5);
      if (yearStar === null || centerStarVal === null) {
        unresolvedFangsha.push(`飞星缺失：宫 ${p}`);
        continue;
      }
      for (const combo of FANGSHA_COMBOS) {
        const [s1, s2] = combo.stars;
        if (
          (centerStarVal === s1 && yearStar === s2) ||
          (centerStarVal === s2 && yearStar === s1)
        ) {
          fangSha.push({
            name: combo.name,
            palace: p,
            stars: [centerStarVal, yearStar],
            severity: combo.severity,
          });
        }
      }
    }
  }

  // ========== 10. 迭杀判断（含年月日时所有杀） ==========
  const allSha: ShaItem[] = [...yearSha];
  if (monthSha) allSha.push(...monthSha);
  if (daySha) allSha.push(...daySha);
  if (hourSha) allSha.push(...hourSha);

  // 方杀也转为ShaItem加入迭杀检测
  for (const fs of fangSha) {
    const mountains = PALACE_TO_MOUNTAINS[fs.palace];
    if (mountains && mountains.length > 0) {
      allSha.push({
        name: fs.name,
        direction: mountains[1] || mountains[0],
        mountain: mountains[1] || mountains[0],
        severity: fs.severity,
        description: `方杀${fs.name}在${mountains[1] || mountains[0]}方`,
      });
    }
  }

  const dieSha = detectDieSha(allSha);

  // ========== 11. 综合风险评估 ==========
  let totalRiskScore = 0;

  for (const sha of allSha) {
    totalRiskScore += sha.severity;
  }
  for (const fs of fangSha) {
    totalRiskScore += fs.severity * 2;
  }
  for (const ds of dieSha) {
    totalRiskScore += ds.combinedSeverity * 3;
  }

  let riskLevel: BusshaResult['riskLevel'];
  if (totalRiskScore >= 50) riskLevel = 'critical';
  else if (totalRiskScore >= 30) riskLevel = 'high';
  else if (totalRiskScore >= 15) riskLevel = 'medium';
  else riskLevel = 'low';

  return {
    yearSha,
    monthSha,
    daySha,
    hourSha,
    fangSha,
    // B3903：正常为空数组；非空说明"算不出飞星/宫位"（不再静默当五黄）
    unresolvedFangsha,
    dieSha,
    totalRiskScore,
    riskLevel,
  };
}

/**
 * 从公历年份自动推算布杀
 */
export function analyzeBusshaByYear(
  year: number,
  flyingStarChart?: { yearFlyingStar?: number; periodStars?: number[][] },
  sittingMountain?: string,
  /** B586：日/时层透传（B566/B567 真法已就绪，前端接线）——日层用 date 真法三元日白，
   *  时层用 hourBranch 暗建/时空杀；缺省维持年层原行为 */
  dayHour?: { date?: string; hourBranch?: string },
): BusshaResult {
  const { ganzhi } = getGanZhiForYearImport(year);
  return analyzeBussha({
    yearGanZhi: ganzhi,
    flyingStarChart,
    sittingMountain,
    year,
    ...(dayHour?.date ? { date: dayHour.date } : {}),
    ...(dayHour?.date ? { dayGanZhi: getDayGanzhiIndex(new Date(dayHour.date + 'T12:00:00')).gan + getDayGanzhiIndex(new Date(dayHour.date + 'T12:00:00')).zhi } : {}),
    ...(dayHour?.hourBranch ? { hourBranch: dayHour.hourBranch } : {}),
  });
}

// 延迟导入避免循环依赖
function getGanZhiForYearImport(year: number): { ganzhi: string } {
  const tgIdx = ((year - 4) % 10 + 10) % 10;
  const dzIdx = ((year - 4) % 12 + 12) % 12;
  return { ganzhi: TIAN_GAN[tgIdx] + DI_ZHI_LIST[dzIdx] };
}
