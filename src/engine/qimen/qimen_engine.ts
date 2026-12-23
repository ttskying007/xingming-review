/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 奇门遁甲排盘核心引擎
 * 实现时家奇门遁甲起局算法（拆补法）
 * 
 * 算法步骤：
 * 1. 定局数（根据节气和三元）
 * 2. 排地盘（三奇六仪按局数排入九宫）
 * 3. 找旬首（确定值符值使）
 * 4. 排天盘（九星随旬首转动）
 * 5. 排人盘/八门（八门按规则转动）
 * 6. 排神盘/八神（值符随天盘转动）
 * 7. 标空亡和马星
 */

import {
  NINE_PALACES,
  PALACE_DIZHI,
  YANG_ORDER,
  YIN_ORDER,
  THREE_WONDERS_SIX_INSTRUMENTS,
  NINE_STARS,
  EIGHT_DOORS,
  EIGHT_GODS,
  XUNSHOU,
  SIXTY_JIAZI,
  TIANGAN,
  DIZHI,
  STAR_LUCK,
  DOOR_LUCK,
  GOD_LUCK,
  YANG_DUN_JU,
  YIN_DUN_JU,
  isYangDun,
  findXunShou,
} from "./qimen_params";

import {
  getExactSolarTerm,
  getExactSolarTermStartDate,
  getSolarTermMonthBranch,
  getSolarTermYear,
  getApproximateSolarTerm,
  getApproximateSolarTermStartDate,
} from "./solar_term_calc";
import { evaluateQimenClassics } from './qimen_classic_link.ts';
import type { ClassicEvidence } from '../common/classic_rule_engine.ts';

// ============ 数据结构 ============

export interface QimenChart {
  type: "year" | "month" | "day" | "hour";
  solarTerm: string;
  juNumber: number;
  juType: "yang" | "yin";
  yuanType: "上元" | "中元" | "下元";

  tianPan: QimenCell[];
  diPan: QimenCell[];
  renPan: QimenCell[];
  shenPan: QimenCell[];

  kongWang: string[];
  maXing: string;

  xunShou: string;
  zhiFu: string;
  zhiShi: string;

  yearGanZhi: string;
  monthGanZhi: string;
  dayGanZhi: string;
  hourGanZhi: string;
}

export interface QimenCell {
  palace: string;
  palaceIndex: number;
  diZhi: string[];
  tianPanStar?: string;
  tianPanQi?: string;
  diPanQi?: string;
  door?: string;
  god?: string;
  isHidden?: boolean;
}

export interface QimenInput {
  year: number;
  month: number;
  day: number;
  hour: number;
  solarTerm?: string;
  type?: "year" | "month" | "day" | "hour";
}

// ============ 辅助函数 ============

/** 时辰索引（0-11 对应子-亥） */
function getShiChenIndex(hour: number): number {
  // 子时23-1, 丑时1-3, ..., 亥时21-23
  if (hour === 23 || hour === 0) return 0;
  return Math.floor((hour + 1) / 2);
}

/** 时辰地支名称 */
function getShiChenDizhi(hour: number): string {
  return DIZHI[getShiChenIndex(hour)];
}

/** 计算日干支（简化算法，基于儒略日） */
function calculateDayGanZhi(year: number, month: number, day: number): string {
  // 使用已知基准日推算（B475 修复：旧基准 2000-01-01=甲辰系误记，实际=戊午）
  // 双锚验证：1949-10-01=甲子日（公认锚，距 2000-01-01 18354 天，18354%60=54=甲子+54=戊午✓）；
  // 2009-03-20=甲子日（万年历）。旧基准导致日柱整体偏 14 位——奇门日干支/时干支/旬首/定元全错。
  const baseDate = new Date(2000, 0, 1);
  const targetDate = new Date(year, month - 1, day);
  const diffDays = Math.floor((targetDate.getTime() - baseDate.getTime()) / 86400000);
  const idx = ((diffDays % 60) + 60 + 54) % 60; // 戊午=54
  return SIXTY_JIAZI[idx];
}

/** 计算年干支 */
function calculateYearGanZhi(year: number): string {
  // 2000年=庚辰年，庚=6，辰=4，索引16
  const idx = ((year - 2000 + 16) % 60 + 60) % 60;
  return SIXTY_JIAZI[idx];
}

/** 计算月干支（以节气定月界，五虎遁月法） */
function calculateMonthGanZhi(yearGan: string, year: number, month: number, day: number): string {
  const ganIdx = TIANGAN.indexOf(yearGan);
  // 以节气确定月支（立春=寅/正月，惊蛰=卯/二月...）
  const monthBranchIndex = getSolarTermMonthBranch(year, month, day);
  // 五虎遁月法（B475 修复：旧公式 ganIdx*2+monthBranchIndex 给乙年寅月=丙，应为戊寅）：
  // 甲己年丙寅首、乙庚戊寅、丙辛庚寅、丁壬壬寅、戊癸甲寅 ⇒
  // 月干 = (年干%5)*2 + 2 + 月支偏移（寅=0）
  const monthGanIdx = (((ganIdx % 5) * 2 + 2 + monthBranchIndex) % 10 + 10) % 10;
  // 月支：寅=2开始，monthBranchIndex=0对应寅
  const monthZhiIdx = (monthBranchIndex + 2) % 12;
  return TIANGAN[monthGanIdx] + DIZHI[monthZhiIdx];
}

/** 计算时干支 */
function calculateHourGanZhi(dayGan: string, hour: number): string {
  const dayGanIdx = TIANGAN.indexOf(dayGan);
  const shiChenIdx = getShiChenIndex(hour);
  // 时辰天干 = (日干 * 2 + 时辰) mod 10
  const hourGanIdx = ((dayGanIdx * 2 + shiChenIdx) % 10 + 10) % 10;
  return TIANGAN[hourGanIdx] + DIZHI[shiChenIdx];
}

/**
 * 确定节气（精确版，基于天文算法）
 * 使用简化VSOP87动态计算节气精确到日，旧日期表作为fallback
 */
function approximateSolarTerm(month: number, day: number, year?: number): string {
  if (year != null) {
    try {
      return getExactSolarTerm(year, month, day);
    } catch (e) {
      // VSOP87 计算失败（如 year < 1583），回退到近似日期表
      console.warn(`[奇门遁甲] 节气精确计算失败(${year}年)，回退到近似日期表:`, (e as Error)?.message);
    }
  }
  return getApproximateSolarTerm(month, day);
}

/**
 * 获取当前节气的起始日期（精确版，基于天文算法）
 */
function getSolarTermStartDate(year: number, month: number, day: number): Date {
  try {
    return getExactSolarTermStartDate(year, month, day);
  } catch (e) {
    // VSOP87 计算失败，回退到近似日期表
    console.warn(`[奇门遁甲] 节气起始日精确计算失败(${year}年)，回退到近似日期表:`, (e as Error)?.message);
    return getApproximateSolarTermStartDate(year, month, day);
  }
}

/**
 * 确定三元（上元/中元/下元）
 * 标准拆补法（B473 修复，权威交叉：易师汇拆补法起局详解含例题 + 奇门派拆補起局法）：
 *   1. 符头 = 从日柱干支同步回退至最近的甲/己日（丙子→甲戌）；
 *   2. 元由符头地支定：子午卯酉（四仲）=上元、寅申巳亥（四孟）=中元、辰戌丑未（四季）=下元。
 *   旧实现「从节气内第一个甲/己日顺数每5日一元」系错误简化——把任何甲己日都当上元符头，
 *   中元/下元符头（甲寅/甲戌等）所在五日全部错标（例题：丙子日符头甲戌应下元，旧法给上元）。
 */
function determineYuan(year: number, month: number, day: number, dayGanZhi: string): "上元" | "中元" | "下元" {
  void year; void month; void day;
  const ganIdx = TIANGAN.indexOf(dayGanZhi[0]);
  const zhiIdx = DIZHI.indexOf(dayGanZhi[1]);
  // 符头 = 最近甲/己日（干支同步回退 0-4 天）：甲(0)/己(5) 对 5 取余即回退天数
  const back = ((ganIdx % 5) + 5) % 5;
  const fuTouZhi = DIZHI[(zhiIdx - back + 12) % 12];
  if ("子午卯酉".includes(fuTouZhi)) return "上元";
  if ("寅申巳亥".includes(fuTouZhi)) return "中元";
  return "下元"; // 辰戌丑未
}

/**
 * 根据节气和三元确定局数
 */
function determineJuNumber(solarTerm: string, yuan: "上元" | "中元" | "下元"): { ju: number; type: "yang" | "yin" } {
  const yang = isYangDun(solarTerm);
  const juMap = yang ? YANG_DUN_JU : YIN_DUN_JU;
  const termJu = juMap[solarTerm];

  if (!termJu) {
    return { ju: 1, type: "yang" };
  }

  const juNum = yuan === "上元" ? termJu.shangYuan
    : yuan === "中元" ? termJu.zhongYuan
    : termJu.xiaYuan;

  return { ju: juNum, type: yang ? "yang" : "yin" };
}

// ============ 核心排盘算法 ============

/**
 * 排地盘：根据局数将三奇六仪排入九宫
 */
function arrangeDiPan(juNumber: number, juType: "yang" | "yin"): QimenCell[] {
  const cells: QimenCell[] = NINE_PALACES.map((palace, idx) => ({
    palace,
    palaceIndex: idx,
    diZhi: PALACE_DIZHI[palace] ?? [],
  }));

  // 地盘六仪三奇排布：飞宫法（B473b 修复），非转盘法
  // 飞序=洛书数序 1→9（阳遁顺）/ 9→1（阴遁逆），含中五宫；宫索引=洛书数-1。
  // 通行验证：阳遁一局→坎戊坤己震庚巽辛中壬乾癸兑丁艮丙离乙；阳遁六局→乾戊起顺飞。
  // 旧实现用 8 宫转盘序（跳中五）排 9 仪：中五宫永远错赋乙、末位乙回绕覆盖起始宫——全盘乱序。
  // 注：天/人/神盘的 YANG_ORDER/YIN_ORDER 是转盘圆周序（绕中五旋转），保持不动。
  const flyOrder = juType === "yang" ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1, 0];
  // B480 修复：戊永远落局数宫（阳遁/阴遁皆然：N局戊落洛书N宫），再沿飞序布其余七仪。
  // startIdx 须取局数宫在飞序中的位置——旧直接用 juNumber-1 当下标：阳遁（恒等序）侥幸全对，
  // 阴遁全错位（阴遁八局戊应艮八宫，旧给坤二）。双源锚：hubeilong 阴八局完整盘
  // （戊艮8/己兑7/庚乾6/辛中5/壬巽4/癸震3/丁坤2/丙坎1/乙离9）+通行阴遁九局表。
  const startIdx = flyOrder.indexOf(juNumber - 1);

  for (let i = 0; i < 9; i++) {
    const palaceIdx = flyOrder[(startIdx + i) % 9];
    cells[palaceIdx].diPanQi = THREE_WONDERS_SIX_INSTRUMENTS[i];
  }

  return cells;
}

/**
 * 找旬首：根据时辰干支找到旬首
 */
function findXunShouForHour(dayGanZhi: string, hourGanZhi: string, diPan: QimenCell[]): {
  xunShou: typeof XUNSHOU[0];
  xunShouPalace: number;
} {
  // 时干支在六十甲子中的位置
  const hourIdx = SIXTY_JIAZI.indexOf(hourGanZhi);
  if (hourIdx === -1) {
    return { xunShou: XUNSHOU[0], xunShouPalace: 0 };
  }

  // 往前找到甲X时
  let xunIdx = hourIdx;
  while (xunIdx >= 0 && SIXTY_JIAZI[xunIdx][0] !== "甲") {
    xunIdx--;
  }
  if (xunIdx < 0) xunIdx = 0;

  const jiaGanZhi = SIXTY_JIAZI[xunIdx];
  const xunshou = findXunShou(jiaGanZhi);

  // 旬首在地盘的宫位（B479 修复：值符宫=旬首遁仪所在地盘宫；旧按旬首支查
  // PALACE_DIZHI——甲子旬→子宫→坎一宫，仅阳遁一局（戊落坎）碰巧一致，
  // 其余局全错（如阳遁二局戊在坤二→应天芮值符，旧给天蓬）。）
  let palace = 0;
  for (let i = 0; i < 9; i++) {
    if (diPan[i].diPanQi === xunshou.qi) {
      palace = i;
      break;
    }
  }

  return { xunShou: xunshou, xunShouPalace: palace };
}

/**
 * 排天盘：九星随值符转动
 */
function arrangeTianPan(
  diPan: QimenCell[],
  xunShouPalace: number,
  hourGanZhi: string,
  juType: "yang" | "yin"
): QimenCell[] {
  const cells = diPan.map(c => ({ ...c }));

  // 值符所在宫位（旬首在地盘上的位置）
  const zhiFuPalace = xunShouPalace;
  // 值符对应的九星（旬首宫位的原始九星）
  const zhiFuStar = NINE_STARS[zhiFuPalace];

  // 时干所在地盘宫位
  const hourGan = hourGanZhi[0];
  let hourGanPalace = -1;
  for (let i = 0; i < 9; i++) {
    if (cells[i].diPanQi === hourGan || (THREE_WONDERS_SIX_INSTRUMENTS.indexOf(hourGan) >= 0 && cells[i].diPanQi === hourGan)) {
      hourGanPalace = i;
      break;
    }
  }
  // 如果时干是甲，用旬首的奇仪找
  if (hourGanPalace === -1) {
    const xunshou = findXunShou(SIXTY_JIAZI[SIXTY_JIAZI.indexOf(hourGanZhi)] || hourGanZhi);
    for (let i = 0; i < 9; i++) {
      if (cells[i].diPanQi === xunshou.qi) {
        hourGanPalace = i;
        break;
      }
    }
  }
  if (hourGanPalace === -1) hourGanPalace = zhiFuPalace;

  // 值符随时干转动：值符星从原宫转到时干所在宫
  // 其余星按顺序跟随
  const order = juType === "yang" ? YANG_ORDER : YIN_ORDER;
  const zhiFuIdxInOrder = order.indexOf(zhiFuPalace);
  const targetIdxInOrder = order.indexOf(hourGanPalace);
  const shift = targetIdxInOrder - zhiFuIdxInOrder;

  // 排布天盘九星（B477 修复：天盘奇仪=原宫地盘奇仪随星转动；旧用固定表
  // THREE_WONDERS_SIX_INSTRUMENTS[fromPalace]，仅阳遁一局碰巧等于地盘，B475 飞宫修复后其余局全错）
  for (let i = 0; i < order.length; i++) {
    const fromPalace = order[i];
    const toPalace = order[(i + shift + 8) % 8];
    cells[toPalace].tianPanStar = NINE_STARS[fromPalace];
    cells[toPalace].tianPanQi = cells[fromPalace].diPanQi;
  }

  // 天禽星（中五宫）特殊处理：寄坤二宫（奇仪随寄宫：中五地盘奇仪，阳遁六局=乙非恒壬）
  cells[1].tianPanStar = cells[1].tianPanStar || "天禽";
  cells[1].tianPanQi = cells[1].tianPanQi || cells[4].diPanQi;
  // 中五宫不入转盘圆周：天盘中五奇仪保留地盘值（B477：旧实现丢失致九仪集合不守恒）
  cells[4].tianPanQi = cells[4].diPanQi;

  return cells;
}

/**
 * 排人盘（八门）：八门随值使转动
 */
function arrangeRenPan(
  cells: QimenCell[],
  xunShouPalace: number,
  hourGanZhi: string,
  juType: "yang" | "yin",
  xunShouDizhi: string
): QimenCell[] {
  const result = cells.map(c => ({ ...c }));

  // 值使门落宫（B480 修复）：口诀「值符随时干，值使随时辰」（双源交叉：
  // hubeilong 排盘教学「值使随时支：阳遁顺查阴遁逆查，从旬首时辰数到当前时辰为止」
  // +易师汇值符值使详解）。从旬首宫起按九宫飞序（含中五）数到时辰支，
  // 阳遁顺飞/阴遁逆飞；落中五宫寄坤二。旧实现按「时干宫」转门——错。
  const hourZhiIdx = DIZHI.indexOf(hourGanZhi[1]);
  const xunZhiIdx = DIZHI.indexOf(xunShouDizhi);
  const offset = ((hourZhiIdx - xunZhiIdx) % 12 + 12) % 12;
  const flyOrder = juType === "yang" ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1, 0];
  let zhiShiLuoGong = flyOrder[(flyOrder.indexOf(xunShouPalace) + offset) % 9];
  if (zhiShiLuoGong === 4) zhiShiLuoGong = 1; // 中五宫寄坤二

  const order = juType === "yang" ? YANG_ORDER : YIN_ORDER;
  // 转盘位移：值使门原宫（旬首宫） → 飞落宫
  const zhiShiIdxInOrder = order.indexOf(xunShouPalace);
  const targetIdxInOrder = order.indexOf(zhiShiLuoGong);
  const shift = targetIdxInOrder - zhiShiIdxInOrder;

  // 排布八门
  const doorNames = ["休门", "死门", "伤门", "杜门", "开门", "惊门", "生门", "景门"];
  const doorPalaces = [0, 1, 2, 3, 5, 6, 7, 8]; // 对应宫位

  for (let i = 0; i < 8; i++) {
    const fromPalace = doorPalaces[i];
    const fromIdxInOrder = order.indexOf(fromPalace);
    const toIdxInOrder = (fromIdxInOrder + shift + 8) % 8;
    const toPalace = order[toIdxInOrder];
    result[toPalace].door = doorNames[i];
  }

  return result;
}

/**
 * 排神盘（八神）：值符随天盘值符转动
 * 八神从值符星在天盘落宫处开始，按阳遁顺排/阴遁逆排
 */
function arrangeShenPan(
  cells: QimenCell[],
  juType: "yang" | "yin",
  xunShouPalace: number
): QimenCell[] {
  const result = cells.map(c => ({ ...c }));

  // 值符星 = 旬首宫位对应的原始九星
  const zhiFuStar = NINE_STARS[xunShouPalace];

  // 找到值符星在天盘的位置（天盘转动后值符星所在宫位）
  let zhiFuStarCurrentPalace = -1;
  for (let i = 0; i < 9; i++) {
    if (result[i].tianPanStar === zhiFuStar) {
      zhiFuStarCurrentPalace = i;
      break;
    }
  }

  // 如果找不到值符星天盘位置，回退到旬首原始宫位
  if (zhiFuStarCurrentPalace === -1) {
    zhiFuStarCurrentPalace = xunShouPalace;
  }

  const order = juType === "yang" ? YANG_ORDER : YIN_ORDER;

  // 值符星当前宫位在排布序中的索引
  const startIdx = order.indexOf(zhiFuStarCurrentPalace);

  // 如果值符宫不在8宫序中（中五宫），从order[0]开始
  const offset = startIdx >= 0 ? startIdx : 0;

  // 从值符星落宫处开始，按顺序排布八神
  for (let i = 0; i < 8; i++) {
    const palaceIdx = order[(i + offset) % 8];
    if (i < EIGHT_GODS.length) {
      result[palaceIdx].god = EIGHT_GODS[i];
    }
  }

  return result;
}

/**
 * 计算空亡
 */
function calculateKongWang(dayGanZhi: string): string[] {
  const idx = SIXTY_JIAZI.indexOf(dayGanZhi);
  if (idx === -1) return [];
  // 空亡 = 本旬中缺失的两个地支
  const xunStart = idx - (idx % 10); // 本旬起始
  const usedZhi: Set<string> = new Set();
  for (let i = xunStart; i < xunStart + 10 && i < 60; i++) {
    usedZhi.add(SIXTY_JIAZI[i][1]);
  }
  const kongWang: string[] = [];
  for (const dz of DIZHI) {
    if (!usedZhi.has(dz)) {
      kongWang.push(dz);
    }
  }
  return kongWang;
}

/**
 * 计算马星（驿马）
 * B3964：时支不在十二支表内 ⇒ 返回空串（旧写法兜「寅」：未知时支会凭空得到“马在寅”）。
 */
function calculateMaXing(hourZhi: string): string {
  // 驿马口诀：申子辰马在寅，寅午戌马在申，巳酉丑马在亥，亥卯未马在巳
  const maMap: Record<string, string> = {
    "申": "寅", "子": "寅", "辰": "寅",
    "寅": "申", "午": "申", "戌": "申",
    "巳": "亥", "酉": "亥", "丑": "亥",
    "亥": "巳", "卯": "巳", "未": "巳",
  };
  return maMap[hourZhi] ?? "";
}

// ============ 格局判定 ============

export interface QimenPattern {
  name: string;
  type: '吉格' | '凶格';
  description: string;
  score: number;
}

/**
 * 检测奇门遁甲12核心格局
 * 基于天盘奇仪、地盘奇仪、八门、八神的组合判定
 */
export function detectQimenPatterns(chart: QimenChart): QimenPattern[] {
  const patterns: QimenPattern[] = [];

  // 构建天盘/地盘合并视图：每个宫位的天盘奇仪+地盘奇仪+门+神
  for (let i = 0; i < 9; i++) {
    const tian = chart.tianPan[i];
    const di = chart.diPan[i];
    const ren = chart.renPan[i];
    const shen = chart.shenPan[i];

    const tianQi = tian.tianPanQi ?? '';
    const diQi = di.diPanQi ?? '';
    const door = ren.door ?? '';
    const god = shen.god ?? '';

    // === 吉格 ===

    // 1. 天遁（烟波钓叟歌：「生门六丙合六丁，此为天遁自分明」）
    if (tianQi === '丙' && door === '生门') {
      patterns.push({
        name: '天遁',
        type: '吉格',
        description: '天盘丙奇临生门（月华之奇配生门，得六丁合为尤吉），主天时俱佳，宜求财、修行、隐居。',
        score: 95,
      });
    }

    // 2. 地遁（烟波钓叟歌：「开门乙奇临己位，此为地遁自然临」）
    if (tianQi === '乙' && door === '开门' && diQi === '己') {
      patterns.push({
        name: '地遁',
        type: '吉格',
        description: '天盘乙奇临开门得地盘己土（日精之奇配开门临己），主地理形势有利，宜立宅、安葬、藏匿。',
        score: 90,
      });
    }

    // 3. 人遁（烟波钓叟歌：「休门六丁共太阴，欲求人遁在此中」）
    if (tianQi === '丁' && door === '休门' && god === '太阴') {
      patterns.push({
        name: '人遁',
        type: '吉格',
        description: '天盘丁奇临休门，得太阴庇护，主人和事顺，宜求谋、婚姻、谒贵。',
        score: 88,
      });
    }

    // 4. 青龙逃走（烟波钓叟歌：「六乙加辛龙逃走」——凶格；旧误作吉格「龙回首」）
    if (tianQi === '乙' && diQi === '辛') {
      patterns.push({
        name: '青龙逃走',
        type: '凶格',
        description: '天盘乙奇加临地盘辛金，青龙逃走之象，主贵人离去、事业受挫、财散人离。',
        score: -65,
      });
    }

    // 5. 太白入荧（烟波钓叟歌：「庚为太白丙为荧，庚丙相加谁会得」——庚加丙，主贼来）
    if (tianQi === '庚' && diQi === '丙') {
      patterns.push({
        name: '太白入荧',
        type: '凶格',
        description: '天盘庚金加临地盘丙火，太白入荧惑之象，主贼人进犯、防小偷强敌，宜守不宜攻。',
        score: -60,
      });
    }

    // 5b. 荧入太白（B2941 补实装：《烟波钓叟歌》「六丙加庚荧入白……荧入白兮贼须灭」——天盘丙加地盘庚，与太白入荧方向相反）
    if (tianQi === '丙' && diQi === '庚') {
      patterns.push({
        name: '荧入太白',
        type: '凶格',
        description: '天盘丙火加临地盘庚金，荧惑入太白之象——《烟波钓叟歌》「荧入白兮贼须灭」，主贼势受挫、利主不利客，防是非牵连。',
        score: -50,
      });
    }

    // 6. 青龙返首（烟波钓叟歌：「甲加丙兮龙返首」——甲遁于六仪，甲宫即天盘戊宫）
    if (tianQi === '戊' && diQi === '丙') {
      patterns.push({
        name: '青龙返首',
        type: '吉格',
        description: '天盘甲奇（甲遁于戊）加临地盘丙火，青龙返首之象，主万事亨通，所求皆遂。',
        score: 92,
      });
    }

    // 7. 飞鸟跌穴（烟波钓叟歌：「丙加甲兮鸟跌穴」——丙加甲宫，甲遁于戊）
    if (tianQi === '丙' && diQi === '戊') {
      patterns.push({
        name: '飞鸟跌穴',
        type: '吉格',
        description: '天盘丙奇加临地盘戊土，飞鸟归巢之象，主不劳而获，意外之财。',
        score: 87,
      });
    }

    // 7b. 三奇得使（B3093 实装，烟波钓叟歌：「三奇得使诚堪使，六甲遇之非小补。乙逢犬马丙鼠猴，六丁玉女骑龙虎」
    // —— 通行注：乙奇临甲戌宫（地盘己，犬=戌）/甲午宫（地盘辛，马=午）；丙奇临甲子宫（地盘戊，鼠=子）/甲申宫（地盘庚，猴=申）；
    // 丁奇临甲辰宫（地盘壬，龙=辰）/甲寅宫（地盘丙，虎=寅）——六组天奇加地仪组合）
    if (
      (tianQi === '乙' && (diQi === '己' || diQi === '辛')) ||
      (tianQi === '丙' && (diQi === '戊' || diQi === '庚')) ||
      (tianQi === '丁' && (diQi === '壬' || diQi === '丙'))
    ) {
      const DE_SHI_REN: Record<string, string> = { 乙: '乙奇临戌/午宫（犬马）', 丙: '丙奇临子/申宫（鼠猴）', 丁: '丁奇临辰/寅宫（龙虎）' };
      patterns.push({
        name: '三奇得使',
        type: '吉格',
        description: `三奇得使之象（《烟波钓叟歌》「三奇得使诚堪使，六甲遇之非小补」——${DE_SHI_REN[tianQi] ?? ''}），主谋事得助，六甲遇之尤为吉应。`,
        score: 84,
      });
    }

    // 8. 玉女守门（烟波钓叟歌：「又有三奇游六仪，号为玉女守门扉。若作阴私和合事，请君但向此中推」——丁奇临值使门；B2941 修正 description：原文误作「加临地盘壬水」与判定条件不符）
    if (tianQi === '丁' && door === chart.zhiShi) {
      patterns.push({
        name: '玉女守门',
        type: '吉格',
        description: '天盘丁奇临值使门，玉女守门户之象——《烟波钓叟歌》「号为玉女守门扉」，主阴私和合事吉（婚姻、谋事、谒贵得阴人助力）。',
        score: 82,
      });
    }

    // === 凶格 ===

    // 9. 白虎猖狂（烟波钓叟歌：「六辛加乙虎猖狂」——天盘辛加地盘乙）
    if (tianQi === '辛' && diQi === '乙') {
      patterns.push({
        name: '白虎猖狂',
        type: '凶格',
        description: '天盘辛金加临地盘乙木，白虎猖狂之象，主官非、血光、破财、客占主位。',
        score: -80,
      });
    }

    // 10. 朱雀投江：天盘丁奇 + 地盘癸
    if (tianQi === '丁' && diQi === '癸') {
      patterns.push({
        name: '朱雀投江',
        type: '凶格',
        description: '天盘丁奇加临地盘癸水，朱雀投江之象，主文书失误、口舌是非、音信断绝。',
        score: -70,
      });
    }

    // 11. 腾蛇夭矫：天盘癸 + 地盘丁
    if (tianQi === '癸' && diQi === '丁') {
      patterns.push({
        name: '腾蛇夭矫',
        type: '凶格',
        description: '天盘癸水加临地盘丁火，腾蛇夭矫之象，主虚惊怪异、梦寐不安、事多反复。',
        score: -65,
      });
    }

    // 12. 大格：天盘庚 + 地盘癸（烟波钓叟歌：「庚加癸兮为大格」）
    if (tianQi === '庚' && diQi === '癸') {
      patterns.push({
        name: '大格',
        type: '凶格',
        description: '天盘庚金加临地盘癸水，大格之象，主行人不归、官讼不利、大事难成。',
        score: -75,
      });
    }

    // 13. 上格（小格异名）：天盘庚 + 地盘壬（烟波钓叟歌：「加壬之时为上格」；通行教材亦称小格）
    if (tianQi === '庚' && diQi === '壬') {
      patterns.push({
        name: '上格（小格）',
        type: '凶格',
        description: '天盘庚金加临地盘壬水，上格之象，主小事阻碍、口舌纷纭、宜守不宜进。',
        score: -55,
      });
    }

    // 14. 刑格：天盘庚 + 地盘己（烟波钓叟歌：「加己为刑最不宜」）
    if (tianQi === '庚' && diQi === '己') {
      patterns.push({
        name: '刑格',
        type: '凶格',
        description: '天盘庚金加临地盘己土，刑格之象，主刑罚伤灾、官非诉讼、百事不宜。',
        score: -70,
      });
    }

    // 16. 六仪击刑（B484 实装，qimenpai 十干克应全表对拍《遁甲演义》通行口径）
    // 甲子戊加震3（子卯刑）、甲戌己加坤2（戌未刑）、甲申庚加艮8（申寅刑）、
    // 甲午辛加离9（午午自刑）、甲辰壬加巽4（辰辰自刑）、甲寅癸加巽4（寅巳刑）
    const JIXING: Record<string, number> = { '戊': 2, '己': 1, '庚': 7, '辛': 8, '壬': 3, '癸': 3 };
    const jxPalace = JIXING[tianQi];
    if (jxPalace === i) {
      patterns.push({
        name: `六仪击刑（${tianQi}加${NINE_PALACES[i]}）`,
        type: '凶格',
        description: `天盘${tianQi}仪加临${NINE_PALACES[i]}，六仪击刑之象（旬首支与宫藏支相刑），轻者破财矛盾，重者伤灾官讼，诸事不宜。`,
        score: -70,
      });
    }

    // 17. 三奇入墓（B484 实装，同源对拍）：乙/丙入乾六（戌墓）、丁入艮八（丑墓）
    const RU_MU: Record<string, number> = { '乙': 5, '丙': 5, '丁': 7 };
    if (RU_MU[tianQi] === i) {
      patterns.push({
        name: `三奇入墓（${tianQi}加${NINE_PALACES[i]}）`,
        type: '凶格',
        description: `天盘${tianQi}奇入墓于${NINE_PALACES[i]}，奇力难发挥，吉事不吉、凶事不凶，无力之象。`,
        score: -55,
      });
    }

    // 18. 三奇受制（B486 实装，qimenpai 同源表）：丙/丁落坎1（火受水制）、乙落乾6/兑7（木受金制）
    const SHOU_ZHI: Record<string, number[]> = { '丙': [0], '丁': [0], '乙': [5, 6] };
    if ((SHOU_ZHI[tianQi] ?? []).includes(i)) {
      patterns.push({
        name: `三奇受制（${tianQi}加${NINE_PALACES[i]}）`,
        type: '凶格',
        description: `天盘${tianQi}奇受制于${NINE_PALACES[i]}，奇力难展，吉的作用难以发挥（仍需依月令旺衰细分，非一律判凶）。`,
        score: -45,
      });
    }

    // 19. 时干入墓（B486 实装）：时干落宫为其五行墓库（阴干墓库逆行）
    // 甲墓未→坤2、乙墓戌→乾6、丙墓戌→乾6、丁墓丑→艮8、戊墓戌→乾6、
    // 己墓丑→艮8、庚墓丑→艮8、辛墓辰→巽4、壬墓辰→巽4、癸墓未→坤2
    const MU_PALACE: Record<string, number> = {
      '甲': 1, '乙': 5, '丙': 5, '丁': 7, '戊': 5,
      '己': 7, '庚': 7, '辛': 3, '壬': 3, '癸': 1,
    };
    const hourGan = chart.hourGanZhi?.[0] ?? '';
    const hourGanPal = findGanPalace(chart, hourGan);
    if (hourGan && hourGanPal === i && MU_PALACE[hourGan] === i) {
      patterns.push({
        name: `时干入墓（${hourGan}加${NINE_PALACES[i]}）`,
        type: '凶格',
        // B4208：`NINE_PALACES` 的值本身已含"宫"（"坎一宫"），再拼一个"宫"会成"坎一宫宫"
        description: `时干${hourGan}落${NINE_PALACES[i]}入墓库，事体受阻难成，凶程更大（需依旺衰分辨入墓/入库）。`,
        score: -60,
      });
    }

    // 20. 门迫：八门五行克制宫位五行
    // 20b. 五不遇时（B2941 补实装：《烟波钓叟歌》qm_ybg_024——时干克日干且同性：甲日庚午/乙日辛巳/丙日壬辰/丁日癸卯/戊日甲寅/己日乙卯/庚日丙子/辛日丁酉/壬日戊申/癸日己未，与统宗谱一致）
    // B2950 考证定谳：B2941 曾登记「五不遇时歌诀『又嫌歳月日時㢠』完整义待二期（岁月日三层克）」——
    // 经全语料核实（xieji_bianfang.txt 烟波钓叟歌全篇），「又嫌歳月日時遲」句紧跟「庚加壬時為上格」，
    // 属庚格系列（庚加壬上格·又嫌岁月日时迟滞），非五不遇时三层克义；且《协纪辨方书》按语
    // L1014「遁甲公歌注则又以本时尅本日之支亦为五不遇，今攷其义不若神煞起例之善」——官方口径
    // 明驳扩展口径（时克日支/岁月日三层），采神煞起例「时干克日干」单口径。本实现维持单口径，
    // 三层克属误归属不实装（B2950 台账登记修正）。
    // 日干为求测人（年命），时干克日干主「日月损光明」：求测人受时所制，诸事费力多阻。
    const WUBUYU: Record<string, string> = { '甲': '庚', '乙': '辛', '丙': '壬', '丁': '癸', '戊': '甲', '己': '乙', '庚': '丙', '辛': '丁', '壬': '戊', '癸': '己' };
    const dayGan0 = chart.dayGanZhi?.[0] ?? '';
    const hourGan0 = chart.hourGanZhi?.[0] ?? '';
    if (dayGan0 && hourGan0 && WUBUYU[dayGan0] === hourGan0) {
      patterns.push({
        name: '五不遇时',
        type: '凶格',
        description: `时干${hourGan0}克日干${dayGan0}（同性相克），五不遇时——《烟波钓叟歌》「五不遇时龙不精，号为日月损光明」，主时运悖乱、举事费力多阻，宜缓图。`,
        score: -55,
      });
    }

    // 如开门(金)克震宫(木)、休门(水)克离宫(火)等
    const doorName = ren.door;
    if (doorName && DOOR_WUXING[doorName]) {
      const doorWx = DOOR_WUXING[doorName];
      // B3964：宫五行缺表 ⇒ **跳过该宫**（旧写法兜「土」会产出假的「门迫 -50 分」凶格）
      const palaceWx = PALACE_WUXING[i];
      if (!palaceWx) continue;
      if (WUXING_KE_MAP[doorWx] === palaceWx) {
        patterns.push({
          name: `门迫（${doorName}克${chart.tianPan[i]?.palace ?? NINE_PALACES[i]}）`,
          type: '凶格',
          description: `${doorName}(${doorWx})克制${NINE_PALACES[i]}(${palaceWx})，门迫之象，主事受阻、用神受制，宜回避。`,
          score: -50,
        });
      }
    }
  }

  // ═══ 全盘性质格（B2941 补实装：《烟波钓叟歌》qm_ybg_018-020 伏吟/反吟、qm_ybg_038 伏干格/飞干格）═══
  // 星门伏吟：天盘九星/八门各归本宫（值符加临本宫 ⇔ 全盘不转）——《歌诀》「就中伏吟为最凶，天蓬加着地天蓬……纵令吉宿得奇门，万事皆凶不堪使」
  // 星门反吟：天盘星/门落对冲宫（洛书对冲：坎↔离、坤↔艮、震↔兑、巽↔乾）——《歌诀》「天蓬若到天英上，须知即是反吟宫，八门反伏皆如此」
  const OPPOSITE_PALACE: Record<number, number> = { 0: 8, 8: 0, 1: 7, 7: 1, 2: 6, 6: 2, 3: 5, 5: 3 };
  let fuYin = false, fanYin = false;
  for (let i = 0; i < 9; i++) {
    if (i === 4) continue; // 中五宫不入转盘、天禽寄坤二宫：本宫星位无天盘星，不参与伏吟/反吟判定（防误报）
    const st = chart.tianPan[i]?.tianPanStar;
    const dr = chart.renPan[i]?.door;
    if (st && st === NINE_STARS[i]) fuYin = true;
    if (dr && dr === EIGHT_DOORS[i]) fuYin = true;
    const opp = OPPOSITE_PALACE[i];
    if (st && st === NINE_STARS[opp]) fanYin = true;
    if (dr && dr === EIGHT_DOORS[opp]) fanYin = true;
  }
  if (fuYin) {
    patterns.push({
      name: '星门伏吟',
      type: '凶格',
      description: '天盘九星/八门各归本宫（值符加临本宫，天地盘不转），伏吟之象——《烟波钓叟歌》「就中伏吟为最凶……纵令吉宿得奇门，万事皆凶不堪使」，主事体停滞重复，宜静守不宜妄动。',
      score: -75,
    });
  }
  if (fanYin) {
    patterns.push({
      name: '星门反吟',
      type: '凶格',
      description: '天盘九星/八门落对冲宫，反吟之象——《烟波钓叟歌》「天蓬若到天英上，须知即是反吟宫」，主反复颠倒、事与愿违、来而复去。',
      score: -60,
    });
  }

  // 伏干格/飞干格（B2941 补实装：《烟波钓叟歌》qm_ybg_038——庚加日干为伏干，日干加庚飞干格）
  // 天盘庚+地盘日干=伏干（日干为主受太白所伏）；天盘日干+地盘庚=飞干（主动而出，遇庚受阻）。
  const dayGanFg = chart.dayGanZhi?.[0] ?? '';
  const GAN_DUNYI: Record<string, string> = { '甲': '戊' }; // 甲遁于戊，其余日干即三奇六仪本身
  const dayGanRep = GAN_DUNYI[dayGanFg] ?? dayGanFg;
  for (let i = 0; i < 9; i++) {
    const tq = chart.tianPan[i]?.tianPanQi ?? '';
    const dq = chart.diPan[i]?.diPanQi ?? '';
    if (tq === '庚' && dayGanRep && dq === dayGanRep && dayGanRep !== '庚') {
      patterns.push({
        name: '伏干格',
        type: '凶格',
        description: `天盘庚金加临地盘日干（${dayGanFg === '甲' ? '甲遁于戊，' : ''}${dayGanFg}日干）加临处，伏干格——《烟波钓叟歌》「庚加日干为伏干」，主求测人受制被伏，官讼刑狱宜防，举事迟滞。`,
        score: -55,
      });
    }
    if (dayGanRep && tq === dayGanRep && dq === '庚' && dayGanRep !== '庚') {
      patterns.push({
        name: '飞干格',
        type: '凶格',
        description: `天盘日干（${dayGanFg === '甲' ? '甲遁于戊，' : ''}${dayGanFg}）加临地盘庚金，飞干格——《烟波钓叟歌》「日干加庚飞干格」，主动而出逢太白相制，出行征战不利，事多惊扰。`,
        score: -50,
      });
    }
  }

  return patterns;
}

// ============ 用神推算 ============

export interface YongshenResult {
  dayGanYongshen: string;   // 日干落宫
  hourGanYongshen: string;  // 时干落宫
  yongshenPalace: number;   // 用神所在宫位
  yongshenStar: string;     // 用神对应九星
  yongshenDoor: string;     // 用神对应八门
  yongshenGod: string;      // 用神对应八神
  isWang: boolean | null;   // 用神旺衰（B3964：五行缺表 ⇒ null，前端显示「未判定」）
  analysis: string;         // 综合分析
  /**
   * B4206 — **本次用神门是哪一个事项选的**（原样回传，便于"报告 vs 面板"对账）。
   */
  questionType: string;
  /**
   * B4206 — **用神门是否为兜底**（`QUESTION_DOOR_MAP` 里没有该事项）。
   *
   * 由来：`qimen_runner.ts` 固定传 `params.question ?? '综合'`，而 `QUESTION_DOOR_MAP`
   * **没有 '综合'** 这个键（13 个键全是具体事项：财运/事业/婚姻/…) ⇒ 走 B4000 的"值使门"分支。
   * B4000 的处理本身是对的（退回**本局值使门**，不是默认取吉门"开门"），
   * 但**没有留下任何标记** ⇒ 读者无法区分"这是综合事项的用神"与"这是值使门兜底"。
   * 这与会给"缺数据看起来像正常"的那一族（B3863/B3907）同类。
   */
  doorFallback: boolean;
  /** Phase C：古籍条文证据链（烟波钓叟歌等；无命中时缺省） */
  classicAdjustment?: {
    netAdjustment: number;
    evidences: ClassicEvidence[];
  };
}

/** 天干落宫：根据天干在**天盘**上找对应奇仪所在宫位（B483 修正）
 * 通行口径：日干/时干落宫以天盘为准——双源对拍：
 * ①haotian8 断卦案例「日干辛落在离九宫，天盘辛+地盘丙」；
 * ②qimenpai 克应表「年月日时加庚，即天盘是年月日时干，地盘是庚」。
 * 旧实现只查地盘（静态奇仪）→除旬首仪/碰巧同位外全错。
 * 旬首甲看天盘旬首仪（值符随时干同一原理）；天盘无此仪（中五特殊位）退地盘。 */
function findGanPalace(chart: QimenChart, gan: string): number {
  if (gan === '甲') {
    const xunQi = chart.xunShou.charAt(chart.xunShou.length - 1);
    for (let i = 0; i < 9; i++) {
      if (chart.tianPan[i].tianPanQi === xunQi) return i;
    }
    for (let i = 0; i < 9; i++) {
      if (chart.diPan[i].diPanQi === xunQi) return i;
    }
    return -1;
  }
  for (let i = 0; i < 9; i++) {
    if (chart.tianPan[i].tianPanQi === gan) return i;
  }
  // 天盘无此仪（如该仪居中五且引擎未带天盘仪）时退查地盘
  for (let i = 0; i < 9; i++) {
    if (chart.diPan[i].diPanQi === gan) return i;
  }
  return -1;
}

/** 宫位五行映射 */
const PALACE_WUXING: Record<number, string> = {
  0: '水', 1: '土', 2: '木', 3: '木', 4: '土', 5: '金', 6: '金', 7: '土', 8: '火',
};

/** 八门五行属性（用于门迫格局检测） */
const DOOR_WUXING: Record<string, string> = {
  '休门': '水', '死门': '土', '伤门': '木', '杜门': '木',
  '开门': '金', '惊门': '金', '生门': '土', '景门': '火',
};

/** 五行相克关系：我克者（doorWx 克 palaceWx） */
const WUXING_KE_MAP: Record<string, string> = {
  '木': '土', '土': '水', '水': '火', '火': '金', '金': '木',
};

/** 五行相生关系：生我者 */
const WUXING_SHENG_WO: Record<string, string> = {
  '木': '水', '火': '木', '土': '火', '金': '土', '水': '金',
};

/** 五行相克关系：克我者 */
const WUXING_KE_WO: Record<string, string> = {
  '木': '金', '火': '水', '土': '木', '金': '火', '水': '土',
};

/**
 * 根据月令判定五行旺衰状态
 * 月令五行：寅卯月=木，巳午月=火，申酉月=金，亥子月=水，辰戌丑未月=土
 * 旺相休囚死规则：
 *   旺=当令，相=生我，休=我生，囚=克我，死=我克
 */
function getMonthWuxing(month: number): string {
  // month: 1-12 (公历月份，近似对应农历)
  if (month === 1 || month === 2) return '木';  // 寅卯月
  if (month === 4 || month === 5) return '火';  // 巳午月
  if (month === 7 || month === 8) return '金';  // 申酉月
  if (month === 10 || month === 11) return '水'; // 亥子月
  return '土'; // 辰戌丑未月 (3,6,9,12)
}

/**
 * 获取目标五行相对于月令的旺衰状态
 * B3964：任一侧五行缺表 ⇒ **null（未判定）**，不再落到「死」或「土」（缺数据被记成“死”同样是结论）
 */
function getWuxingWangShuai(targetWx: string, monthWx: string): '旺' | '相' | '休' | '囚' | '死' | null {
  if (!targetWx || !monthWx) return null;
  if (targetWx === monthWx) return '旺';           // 当令
  if (WUXING_SHENG_WO[targetWx] === monthWx) return '相'; // 生我者相
  // 我生者：targetWx 生 monthWx
  if (WUXING_SHENG_WO[monthWx] === targetWx) return '休'; // 我生者休
  if (WUXING_KE_WO[targetWx] === monthWx) return '囚';  // 克我者囚
  return '死'; // 我克者死
}

/** 旺衰状态数值化：旺=1.0, 相=0.7, 休=0.4, 囚=0.2, 死=0.0 */
const WANGSHUAI_SCORE: Record<string, number> = {
  '旺': 1.0, '相': 0.7, '休': 0.4, '囚': 0.2, '死': 0.0,
};

/**
 * 判断用神旺衰：综合月令旺相休囚死(60%)+宫位五行(40%)
 * B3964：五行缺表 ⇒ 返回 **null（未判定）**，不再用「土」参与 60% 权重后硬出一个旺/休结论。
 */
function isYongshenWang(chart: QimenChart, palaceIdx: number): boolean | null {
  // 月令旺衰（主因子，权重60%）
  const monthGanZhi = chart.monthGanZhi;
  const monthZhi = monthGanZhi.length >= 2 ? monthGanZhi.charAt(1) : '';
  // 从月支推算月令五行
  const monthWx = getMonthWuxingFromZhi(monthZhi);
  // 用神宫九星五行（简化：以宫位五行为代表）
  const palaceWx = PALACE_WUXING[palaceIdx] ?? '';
  const monthWangShuai = getWuxingWangShuai(palaceWx, monthWx);
  if (!monthWangShuai) return null; // 五行未解析 ⇒ 不判定（不给“休囚”）
  const monthScore = WANGSHUAI_SCORE[monthWangShuai];

  // 宫位五行辅助（权重40%）：八门+九星吉凶
  const door = chart.renPan[palaceIdx]?.door;
  const doorLuck = DOOR_LUCK[door ?? ''];
  const star = chart.tianPan[palaceIdx]?.tianPanStar;
  const starLuck = STAR_LUCK[star ?? ''];

  let palaceScore = 0.5; // 默认中平
  if (doorLuck === '吉' && starLuck === '吉') palaceScore = 1.0;
  else if (doorLuck === '吉' || starLuck === '吉') palaceScore = 0.7;
  else if (doorLuck === '凶' && starLuck === '凶') palaceScore = 0.0;
  else if (doorLuck === '凶' || starLuck === '凶') palaceScore = 0.3;

  // 综合评分
  const totalScore = monthScore * 0.6 + palaceScore * 0.4;
  return totalScore >= 0.5;
}

/** 从月支推算月令五行（B3964：缺表 ⇒ 空串，不再兜「土」） */
function getMonthWuxingFromZhi(zhi: string): string {
  const zhiWuxing: Record<string, string> = {
    '寅': '木', '卯': '木',
    '巳': '火', '午': '火',
    '申': '金', '酉': '金',
    '亥': '水', '子': '水',
    '辰': '土', '戌': '土', '丑': '土', '未': '土',
  };
  return zhiWuxing[zhi] ?? '';
}

/** 问题类型→对应八门用神 */
const QUESTION_DOOR_MAP: Record<string, string> = {
  '财运': '生门',
  '利润': '生门',
  '事业': '开门',
  '工作': '开门',
  '婚姻': '休门',
  '感情': '休门',
  '疾病': '死门',
  '灾厄': '死门',
  '官司': '惊门',
  '口舌': '惊门',
  '出行': '开门',
  '求名': '景门',
  '失物': '伤门',
};

/**
 * 奇门用神推算
 * 根据求测问题类型，确定用神并分析其落宫旺衰
 */
export function analyzeYongshen(chart: QimenChart, questionType: string): YongshenResult {
  // 1. 日干落宫（求测人）
  const dayGan = chart.dayGanZhi[0];
  const dayGanPalace = findGanPalace(chart, dayGan);
  const dayGanStr = dayGanPalace >= 0 ? chart.tianPan[dayGanPalace].palace : '未找到';

  // 2. 时干落宫（事体）
  const hourGan = chart.hourGanZhi[0];
  const hourGanPalace = findGanPalace(chart, hourGan);
  const hourGanStr = hourGanPalace >= 0 ? chart.tianPan[hourGanPalace].palace : '未找到';

  // 3. 用神门：根据问题类型选取
  // B4000：未知问题类型不再默认取「开门」（吉门）—— 退回**值使门**（本局实际当值之门）并注明
  const mappedDoor = QUESTION_DOOR_MAP[questionType];
  const doorFallback = !mappedDoor;
  const yongshenDoor = mappedDoor ?? (chart.zhiShi || EIGHT_DOORS[0]);

  // 4. 找到用神门所在宫位
  let yongshenPalace = 0;
  for (let i = 0; i < 9; i++) {
    if (chart.renPan[i].door === yongshenDoor) {
      yongshenPalace = i;
      break;
    }
  }

  // 5. 用神宫的九星、八神
  const yongshenStar = chart.tianPan[yongshenPalace]?.tianPanStar ?? '';
  const yongshenGod = chart.shenPan[yongshenPalace]?.god ?? '';

  // 6. 旺衰判定
  const wang = isYongshenWang(chart, yongshenPalace);

  // 7. 综合分析
  // B3964：旺衰未判定（null）⇒ 不写“旺相/休囚”，也不给前景/阻力方向
  const wangStr = wang === null ? '旺衰未判定' : wang ? '旺相' : '休囚';
  // B4000：缺表 ⇒ 文案写「未收录」，不再当作「平」（下文用 doorLuck==='吉' 做判断，缺表走中性分支是合理的，
  // 但读者必须能看出这是“没收录”而不是“判为平”）
  const doorLuck = DOOR_LUCK[yongshenDoor] ?? '未收录';
  const starLuck = STAR_LUCK[yongshenStar] ?? '未收录';
  const godLuck = GOD_LUCK[yongshenGod] ?? '未收录';

  const analysisParts: string[] = [];
  // B4206：兜底时**先说清楚**，否则读者会以为这是"该事项的用神"
  if (doorFallback) analysisParts.push(`未收录事项「${questionType}」，按本局值使门取用神`);
  // B4208：同上 —— `palace` 形如"离九宫"，模板里不再追加"宫"（否则"离九宫宫"）
  analysisParts.push(`用神${yongshenDoor}落${chart.tianPan[yongshenPalace]?.palace ?? '未知'}`);
  analysisParts.push(`临${yongshenStar}星(${starLuck})`);
  analysisParts.push(`${yongshenGod}(${godLuck})`);
  analysisParts.push(`用神${wangStr}`);

  if (wang === null) {
    analysisParts.push(`${questionType}方面月令/宫位五行未解析，旺衰不作判定（不给吉凶方向）。`);
  } else if (wang && doorLuck === '吉') {
    analysisParts.push(`${questionType}方面前景看好，时机有利，宜积极进取。`);
  } else if (!wang && doorLuck === '凶') {
    analysisParts.push(`${questionType}方面阻力较大，宜谨慎守成，待时而动。`);
  } else {
    analysisParts.push(`${questionType}方面吉凶参半，需审时度势，灵活应对。`);
  }

  // ═══ Phase C 古籍条文接线：格局/三吉门特征 → classic_rule_engine ═══
  let classicAdjustment: YongshenResult['classicAdjustment'];
  try {
    const classic = evaluateQimenClassics(chart);
    if (classic.evidences.length > 0) {
      classicAdjustment = {
        netAdjustment: Math.max(-20, Math.min(20, classic.netAdjustment)),
        evidences: classic.evidences,
      };
    }
  } catch (err) {
    console.warn('[Qimen] 古籍证据链评估失败，已跳过：', err);
  }

  return {
    dayGanYongshen: dayGanStr,
    hourGanYongshen: hourGanStr,
    yongshenPalace,
    yongshenStar,
    yongshenDoor,
    yongshenGod,
    isWang: wang,
    analysis: analysisParts.join('，'),
    questionType,
    doorFallback,
    classicAdjustment,
  };
}

// ============ 主入口 ============

/**
 * 起奇门遁甲局（时家奇门）
 * @param input 起局参数
 * @returns 完整奇门遁甲排盘结果
 */
export function generateQimenChart(input: QimenInput): QimenChart {
  const { year, month, day, hour } = input;
  const chartType = input.type ?? "hour";

  // 1. 计算四柱（以节气定年界和月界）
  const solarTermYear = getSolarTermYear(year, month, day);
  const yearGanZhi = calculateYearGanZhi(solarTermYear);
  const monthGanZhi = calculateMonthGanZhi(yearGanZhi[0], year, month, day);
  const dayGanZhi = calculateDayGanZhi(year, month, day);
  const hourGanZhi = calculateHourGanZhi(dayGanZhi[0], hour);

  // 2. 确定节气
  const solarTerm = input.solarTerm ?? approximateSolarTerm(month, day, year);

  // 3. 确定三元和局数
  const yuanType = determineYuan(year, month, day, dayGanZhi);
  const { ju: juNumber, type: juType } = determineJuNumber(solarTerm, yuanType);

  // 4. 排地盘
  const diPan = arrangeDiPan(juNumber, juType);

  // 5. 找旬首
  const { xunShou, xunShouPalace } = findXunShouForHour(dayGanZhi, hourGanZhi, diPan);

  // 6. 排天盘
  const tianPan = arrangeTianPan(diPan, xunShouPalace, hourGanZhi, juType);

  // 7. 排人盘（八门）
  const renPan = arrangeRenPan(tianPan, xunShouPalace, hourGanZhi, juType, xunShou.dizhi);

  // 8. 排神盘（八神）
  const shenPan = arrangeShenPan(renPan, juType, xunShouPalace);

  // 9. 空亡和马星
  const kongWang = calculateKongWang(dayGanZhi);
  const hourZhi = getShiChenDizhi(hour);
  const maXing = calculateMaXing(hourZhi);

  // 确定值符值使（B479：旬首仪落中五宫时寄坤二宫，值使=死门；旧误给休门）
  const zhiFu = NINE_STARS[xunShouPalace];
  const zhiShi = EIGHT_DOORS[xunShouPalace] === "中" ? "死门" : EIGHT_DOORS[xunShouPalace];

  return {
    type: chartType,
    solarTerm,
    juNumber,
    juType,
    yuanType,
    tianPan: tianPan,
    diPan: diPan,
    renPan: renPan,
    shenPan: shenPan,
    kongWang,
    maXing,
    xunShou: xunShou.jia + xunShou.qi,
    zhiFu,
    zhiShi,
    yearGanZhi,
    monthGanZhi,
    dayGanZhi,
    hourGanZhi,
  };
}

// ============ 导出辅助 ============

export { STAR_LUCK, DOOR_LUCK, GOD_LUCK };
export { NINE_PALACES, PALACE_DIZHI, THREE_WONDERS } from "./qimen_params";
