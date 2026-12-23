/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * High-Precision Bazi (Four Pillars), Da Yun (Luck Pillars) & Fertility Evaluation Engine
 */

import { getUtcFromLocal, getJulianDayFromUtc, calculateTrueSolarTime, findSolarLongitudeEpochUtc, sunApparentLongitudeDeg } from "../astro_ephemeris.ts";
import { NAYIN_MAP, get60Ganzhi, findGanzhiIndex, getGanzhiEmpty, getGanzhiDayIndex } from "./ganzhi.ts"; // B1015：60甲子工具单一来源；B3003 加引旬空/日干支序（实现已迁 ganzhi.ts）
import { getNayinAnnotation } from "./bazi_nayin_annotations.ts"; // B545：纳音物象/喜地注解接线（原 test-only 死数据入引擎）
import { TIANGAN, BRANCHES as DIZHI, CLASH_MAP, CHANGSHENG_START } from "../constants.ts"; // B741 长生起点单源收口
import { calculateKongwang, type KongwangResult } from "./bazi_kongwang.ts";
import { calculateTaiGong, type TaiGongResult } from "./bazi_taigong.ts";
import { calcShensha } from "./shensha_calc.ts";
import { BUJIANG_DAY_TABLE } from "./shensha_lib.ts"; // B988：不将干支日表单一来源
import { resolveShaGuanSui, type ShaGuanSuiResult } from "./bazi_sha_guan.ts"; // B1302：子平七煞关（排布层标注）
import { checkDaylightSavingFromString, type DSTResult } from "./bazi_daylight_saving.ts";
import { checkAdvancedHehua, type AdvancedHehua } from "./bazi_hehua.ts";
import { analyzeNayin, analyzeSanyuan, type NayinAnalysis, type SanyuanAnalysis } from "./bazi_nayin.ts";
import { getEnrichedReadings, type EnrichedReading } from "./bazi_readings.ts";
import { getQiongtongYongShen, type QiongtongEntry } from "./bazi_qiongtong.ts";
import { analyzeShishenDistribution } from "./bazi_shishen_distribution.ts"; // B2519：十神宫位断语接线

const SHISHEN = ["比肩", "劫财", "食神", "伤官", "偏财", "正财", "七杀", "正官", "偏印", "正印"];

// 10 Ganzhi elements properties
export const ELEMENT_MAP: Record<string, "木" | "火" | "土" | "金" | "水"> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水"
};

export interface PillarData {
  gan: string;
  zhi: string;
  ganzhi: string;
  elementGan: string;
  elementZhi: string;
  nayin: string;
  /** B545：纳音物象（《三命通会·论甲子六十神》【为宝物】等，直录） */
  nayinWuxiang?: string;
  /** B545：纳音喜地（原文「喜X及Y」直录） */
  nayinXi?: string;
  tenDeityGan?: string;
  tenDeityZhiHidden?: string[];
  twelveChangsheng?: string;
  shensha?: string[];
}

export interface BaziChart {
  year: PillarData;
  month: PillarData;
  day: PillarData;
  hour: PillarData;
  luckDirection: "顺" | "逆";
  luckStartAge: number;
  luckStartDetails?: {
    luckStartMethod: string;
    previousJieQi: string;
    nextJieQi: string;
    diffHours: number;
    /** B3214：出生时刻距上一节（月支始节）小时数——人元司令分野月支 30 日表机判输入。
     *  注意与 diffHours（顺逆行有向：顺=距下一节/逆=距上一节）语义不同，本字段恒为距上一节。 */
    hoursSincePrevJie: number;
    luckStartAge: number;
    /** B994：交运日期（**月精度** YYYY-MM）——由出生时刻 + luckStartAge 年（365.2425 天/年）推算。
     *  用于消解「大运整数年龄轴（startYear = 出生年 + age）」与「真实交运时刻所在年」的 ≤1 年
     *  观感差异（B993 量化：抽样 72 例中 14 例不同年）。 */
    luckStartDate?: string;
  };
  majorLucks: { age: number; startYear: number; ganzhi: string }[];
  comparative?: {
    beijingHourPillar: string;
    solarHourPillar: string;
    isCrossover: boolean;
    confidence: number;
    analysis: string;
  };
  /** 六甲空亡 */
  kongwang?: KongwangResult;
  /** 胎元/命宫/身宫 */
  taigong?: TaiGongResult;
  /** 暗合/遥合/争合 */
  advancedHehua?: AdvancedHehua[];
  /** 纳音论命分析 */
  nayin?: NayinAnalysis;
  /** 三元分论法分析 */
  sanyuan?: SanyuanAnalysis;
  /** 夏令时校正信息 */
  dst?: DSTResult;
  /** 古籍断语（来自 bazi_readings 的993条断语库） */
  ancientReadings?: EnrichedReading[];
  /** 穷通宝鉴调候用神 */
  qiongtong?: QiongtongEntry | null;
  /** 真太阳时极端经度警告（经度与120°E差值>30°时触发） */
  trueSolarTimeWarning?: string;
  /** B1302：子平七煞关（命海卷六语证，时干偏官/偏财+河洛数关岁；排布层标注） */
  shaGuanSui?: ShaGuanSuiResult;
  /** B2519：十神宫位断语（十神×宫位 40 组合库，透干口径） */
  shishenPalaceReadings?: ReturnType<typeof analyzeShishenDistribution>;
}

/** B1015：`get60Ganzhi` / `findGanzhiIndex` 原在本文件与 `ganzhi.ts` **各有一份逐字相同实现**
 *  ⇒ 已改为**单一来源**（`ganzhi.ts`），此处仅**再导出**以保持既有公开 API 不变。 */
export { get60Ganzhi, findGanzhiIndex } from './ganzhi.ts';

/** B3003：实现迁至 ganzhi.ts（纯算术与引擎主链解耦）；此处 re-export 保 API。 */
export { getGanzhiDayIndex } from './ganzhi.ts';

/**
 * Calculates high-precision Bazi pillars using exact solar longitudes.
 */
export function calculateBazi(
  localDateTimeStr: string,
  longitude: number,
  latitude: number,
  timeZone: string,
  gender: string = "女",
  useTrueSolarTime: boolean = true,
  // B3485：批量排盘（时辰敏感 12 时辰）只为对比四柱/十神/格局，不需要 887 条 enriched 断语——
  // 每张图省 ~100ms（实测 173ms → 更少）。默认 false 保持既有行为。
  opts?: { skipAncientReadings?: boolean },
): BaziChart {
  const utcDate = getUtcFromLocal(localDateTimeStr, timeZone);
  const jdAstro = getJulianDayFromUtc(utcDate);

  // 1. Calculate Sun longitude for exact boundaries based on true UTC moment
  // 批次76：统一口径——复用 astro_ephemeris.sunApparentLongitudeDeg（含 Meeus
  // Ch.22 章动主项+Ch.25 光行差，批次75），删除本地「几何+中心差」旧实现，
  // 消除立春分界与起运/节气时刻两套口径不一致（可达 15 分钟）
  const sunLong = sunApparentLongitudeDeg(jdAstro);

  // 2. Year boundaries (Lichun starts at 315 deg, calculated at UTC moment)
  // B420（P0）：3 月下旬（春分后）太阳黄经绕回 0°~10°，同样满足 <315，
  // 旧条件会误判为「立春前」→ 年柱回退一年+五虎遁月干连带错（1895/1897/
  // 1898/1899/1901/1903 年 3-21~3-31 全部复现）。加下界 270°（冬至）：
  // 黄经∈[270,315) 仅出现在冬至→立春段，配合 month<=2 精确覆盖 1 月全月+
  // 2 月初，排除 3 月下旬 [0,10°) 区间。
  const gYear = utcDate.getUTCFullYear();
  let baziYearNum = gYear;
  if (sunLong < 315 && sunLong >= 270 && utcDate.getUTCMonth() <= 2) {
    baziYearNum = gYear - 1; // It is before Lichun, solar year is previous year
  }

  // 3. Year Pillar based on astronomical solar year
  const yearIdx = (baziYearNum - 4) % 60;
  const yearGan = TIANGAN[yearIdx % 10];
  const yearZhi = DIZHI[yearIdx % 12];

  // 4. Month Pillar — 以"节"为月份分界点（每个节间隔30°太阳黄经）
  // 大雪(255°)为子月起点，小寒(285°)为丑月起点，立春(315°)为寅月起点...
  // 从太阳黄经直接计算月支索引：(sunLong+105)%360 使255°→0(子), 285°→1(丑), 315°→2(寅)
  const monthZhiIdx = Math.floor(((sunLong + 105 + 360) % 360) / 30); // 0=子,1=丑,...11=亥
  // 五虎遁月干递推用的月序（寅月=0）
  const monthIdx = (monthZhiIdx + 10) % 12; // 子(0)→10, 丑(1)→11, 寅(2)→0, ...

  const yearGanIdx = TIANGAN.indexOf(yearGan);
  // 五虎遁：寅月天干 = (2*yearGanIdx + 2) % 10
  // 月干 = (寅月天干 + 月份相对寅月的偏移) % 10
  const startMonthStemIdx = (2 * yearGanIdx + 2) % 10;
  const monthGan = TIANGAN[(startMonthStemIdx + monthIdx) % 10];
  const monthZhi = DIZHI[monthZhiIdx];

  // Calculate True Solar Time and Standard Local Clock values
  const { trueSolarClockDecimal, trueSolarLocalIsoNoZone } = calculateTrueSolarTime(utcDate, longitude);

  // local standard clock parts representation
  const parts = localDateTimeStr.replace(" ", "T").split("T");
  const dParts = parts[0].split("-").map(Number);
  const tParts = (parts[1] || "00:00:00").split(":").map(Number);
  const localYear = dParts[0];
  const localMonth = dParts[1];
  const localDay = dParts[2];
  const localHour = tParts[0];
  const localMin = tParts[1];
  const localSec = tParts[2] || 0;

  // Day Pillar is ALWAYS calculated using Local Date representation to prevent UTC shifts
  // We use standard Zi hour boundary (localHourDecimal >= 23 treats as next day for Day Pillar)
  const calculateDayPillarByLocalCalendar = (y: number, m: number, d: number, hrDecimal: number) => {
    let dayIdxOfTime = getGanzhiDayIndex(y, m, d, hrDecimal);
    const dGan = TIANGAN[dayIdxOfTime % 10];
    const dZhi = DIZHI[dayIdxOfTime % 12];
    return { dayGan: dGan, dayZhi: dZhi };
  };

  const calculateHourPillarByClock = (clockDec: number, dGan: string) => {
    let hourBranchIdx = 0;
    if (clockDec >= 23 || clockDec < 1) hourBranchIdx = 0;
    else if (clockDec >= 1 && clockDec < 3) hourBranchIdx = 1;
    else if (clockDec >= 3 && clockDec < 5) hourBranchIdx = 2;
    else if (clockDec >= 5 && clockDec < 7) hourBranchIdx = 3;
    else if (clockDec >= 7 && clockDec < 9) hourBranchIdx = 4;
    else if (clockDec >= 9 && clockDec < 11) hourBranchIdx = 5;
    else if (clockDec >= 11 && clockDec < 13) hourBranchIdx = 6;
    else if (clockDec >= 13 && clockDec < 15) hourBranchIdx = 7;
    else if (clockDec >= 15 && clockDec < 17) hourBranchIdx = 8;
    else if (clockDec >= 17 && clockDec < 19) hourBranchIdx = 9;
    else if (clockDec >= 19 && clockDec < 21) hourBranchIdx = 10;
    else hourBranchIdx = 11;

    const dayGanIdx = TIANGAN.indexOf(dGan);
    const startHourStemIdx = (2 * dayGanIdx) % 10;
    const hGan = TIANGAN[(startHourStemIdx + hourBranchIdx) % 10];
    const hZhi = DIZHI[hourBranchIdx];
    return { hourGan: hGan, hourZhi: hZhi, clockDec };
  };

  // DST (夏令时) 校正：若出生时间落在中国1986-1991夏令时期间，将钟表时间减1小时
  const dstResult = checkDaylightSavingFromString(localDateTimeStr);

  // B311 修复：adjustedHour 已含分/秒（h + m/60 + s/3600 - 1），不可重复累加
  const hrDecimalBeijing = localHour + localMin / 60 + localSec / 3600;
  const hrDecimalAdjusted = dstResult.isDST
    ? dstResult.adjustedHour
    : hrDecimalBeijing;
  
  const { dayGan: bDayGan, dayZhi: bDayZhi } = calculateDayPillarByLocalCalendar(localYear, localMonth, localDay, hrDecimalAdjusted);
  const beijingPillars = calculateHourPillarByClock(hrDecimalAdjusted, bDayGan);

  let activeDayGan = bDayGan;
  let activeDayZhi = bDayZhi;
  
  // If useTrueSolarTime is true, the Day transition happens at True Solar Time 23:00.
  // E.g., if local time is 22:50, but solar time is 23:10, True solar time advances the day early.
  if (useTrueSolarTime) {
      if (hrDecimalBeijing < 23 && trueSolarClockDecimal >= 23) {
          // true solar time reached tomorrow early
          const tomorrowObj = calculateDayPillarByLocalCalendar(localYear, localMonth, localDay, 23.5);
          activeDayGan = tomorrowObj.dayGan;
          activeDayZhi = tomorrowObj.dayZhi;
      } else if (hrDecimalBeijing >= 23 && trueSolarClockDecimal < 23 && trueSolarClockDecimal > 20) {
          // true solar time hasn't reached tomorrow yet
          const todayObj = calculateDayPillarByLocalCalendar(localYear, localMonth, localDay, 22.5);
          activeDayGan = todayObj.dayGan;
          activeDayZhi = todayObj.dayZhi;
      }
  }

  const solarPillars = calculateHourPillarByClock(trueSolarClockDecimal, activeDayGan);

  const activePillars = useTrueSolarTime 
    ? { dayGan: activeDayGan, dayZhi: activeDayZhi, hourGan: solarPillars.hourGan, hourZhi: solarPillars.hourZhi }
    : { dayGan: bDayGan, dayZhi: bDayZhi, hourGan: beijingPillars.hourGan, hourZhi: beijingPillars.hourZhi };

  const isCrossover = (activeDayGan + activeDayZhi !== bDayGan + bDayZhi) ||
                      (solarPillars.hourGan + solarPillars.hourZhi !== beijingPillars.hourGan + beijingPillars.hourZhi);

  let confidence = 95;
  if (isCrossover) {
    confidence = 65;
  }

  const analysis = isCrossover 
    ? `地方标准时间排盘 [${bDayGan}${bDayZhi}日 ${beijingPillars.hourGan}${beijingPillars.hourZhi}时] 与真太阳时排盘 [${activeDayGan}${activeDayZhi}日 ${solarPillars.hourGan}${solarPillars.hourZhi}时] 存在时地转换临界跨越！建议结合双盘比对进行交叉验证：1、标准时 [${beijingPillars.hourGan}${beijingPillars.hourZhi}时]；2、真太阳时 [${solarPillars.hourGan}${solarPillars.hourZhi}时]。`
    : `此时刻真太阳钟表时间 (${trueSolarClockDecimal.toFixed(2)}h) 与标准时 (${hrDecimalBeijing.toFixed(2)}h) 落于相同时辰边界 [${solarPillars.hourGan}${solarPillars.hourZhi}时]，该时限内排盘稳固无交界敏感度误差。`;

  const comparative = {
    beijingHourPillar: beijingPillars.hourGan + beijingPillars.hourZhi,
    solarHourPillar: solarPillars.hourGan + solarPillars.hourZhi,
    isCrossover,
    confidence,
    analysis
  };

  // Package Pillars
  const buildPillar = (gan: string, zhi: string, type: "year" | "month" | "day" | "hour"): PillarData => {
    const ganzhi = gan + zhi;
    const tenDeityGan = type === "day" ? "日主" : getTenGod(activePillars.dayGan, gan);
    
    // 地支藏干
    const cangs = ZHI_CANG_GAN[zhi] || [];
    const tenDeityZhiHidden = cangs.map(cg => getTenGod(activePillars.dayGan, cg));
    
    // 十二长生
    const twelveChangsheng = getTwelveChangsheng(activePillars.dayGan, zhi);
    
    return {
      gan,
      zhi,
      ganzhi,
      elementGan: ELEMENT_MAP[gan],
      elementZhi: ELEMENT_MAP[zhi],
      nayin: NAYIN_MAP[ganzhi] || "未知",
      ...(() => {
        const ann = getNayinAnnotation(ganzhi);
        return ann ? { nayinWuxiang: ann.wuxiang, nayinXi: ann.xi } : {};
      })(),
      tenDeityGan,
      tenDeityZhiHidden,
      twelveChangsheng,
      shensha: [] as string[]
    };
  };

  const yearPillar = buildPillar(yearGan, yearZhi, "year");
  const monthPillar = buildPillar(monthGan, monthZhi, "month");
  const dayPillar = buildPillar(activePillars.dayGan, activePillars.dayZhi, "day");
  const hourPillar = buildPillar(activePillars.hourGan, activePillars.hourZhi, "hour");

  const yZhi = yearPillar.zhi;
  const dZhi = dayPillar.zhi;
  const dGan = dayPillar.gan;
  const yGan = yearPillar.gan;
  const mZhi = monthPillar.zhi;

  yearPillar.shensha = calculatePillarShensha(yearPillar.zhi, yZhi, dZhi, dGan, yGan, mZhi);
  monthPillar.shensha = calculatePillarShensha(monthPillar.zhi, yZhi, dZhi, dGan, yGan, mZhi);
  dayPillar.shensha = calculatePillarShensha(dayPillar.zhi, yZhi, dZhi, dGan, yGan, mZhi);
  hourPillar.shensha = calculatePillarShensha(hourPillar.zhi, yZhi, dZhi, dGan, yGan, mZhi);

  // P1-B1：301 神煞库合并到四柱静态 shensha——calcShensha（dim='natal'）补充
  // 旧 calculatePillarShensha 未覆盖的新神煞（如 天赦/月德合 等），使命盘静态评分与
  // 规则引擎（bazi_scoring.calcShenshaScore）也能消费 301 库命中，消除双口径；
  // 仅做名称并集（旧集保留），301 库异常时静默保持旧集（零回归防御）
  try {
    const shensha301 = calcShensha({
      yearGan: yearPillar.gan, yearZhi: yearPillar.zhi,
      monthGan: monthPillar.gan, monthZhi: monthPillar.zhi,
      dayGan: dayPillar.gan, dayZhi: dayPillar.zhi,
      hourGan: hourPillar.gan, hourZhi: hourPillar.zhi,
      gender: gender === "男" || gender === "乾造" ? "male" : "female", // B764 勾绞判据需性别
    });
    const mergePillar301 = (pillar: PillarData, label: string): void => {
      const existing = new Set(pillar.shensha ?? []);
      for (const r of shensha301) {
        if (r.dim === 'natal' && r.trigger.includes(label)) existing.add(r.name);
      }
      pillar.shensha = [...existing];
    };
    mergePillar301(yearPillar, '年柱');
    mergePillar301(monthPillar, '月柱');
    mergePillar301(dayPillar, '日柱');
    mergePillar301(hourPillar, '时柱');
  } catch {
    // 301 库异常不阻断命盘构建（保持旧集）
  }

  // 7. Da Yun Progression Direction
  const isMale = gender === "男" || gender === "乾造";
  const isYangYear = yearGanIdx % 2 === 0;
  const luckDirection: "顺" | "逆" = (isMale && isYangYear) || (!isMale && !isYangYear) ? "顺" : "逆";

  // 起运年龄：计算到下一个/上一个"节"的距离（3天=1年）
  // 节边界：大雪(255°), 小寒(285°), 立春(315°), 惊蛰(345°), 清明(15°), 立夏(45°)...
  // 每个节间隔30°太阳黄经，起始于255°
  const prevJieLong = 255 + Math.floor(((sunLong - 255 + 360) % 360) / 30) * 30; // 上一个节的太阳黄经
  const nextJieLong = (prevJieLong + 30) % 360; // 下一个节的太阳黄经
  const degToPrevJie = ((sunLong - prevJieLong) + 360) % 360;   // 到上一个节的度数距离
  const degToNextJie = ((nextJieLong - sunLong) + 360) % 360;   // 到下一个节的度数距离
  // 批次42：起运改用精确节气时刻迭代求解（astro_ephemeris.findSolarLongitudeEpochUtc）。
  // 旧 30°×24.345h 均匀黄经速率估算在近日点（1-2月）/远日点（7-8月）最大偏差约 ±1 天
  // ≈ ±4 个月起运岁数；迭代求解收敛至分钟级（黄经 <1e-5°），对起运岁数影响 <0.01 年。
  void degToPrevJie;
  void degToNextJie; // 度数距离仅留作诊断参考
  const prevJieEpoch = findSolarLongitudeEpochUtc(prevJieLong, utcDate);
  const nextJieEpoch = findSolarLongitudeEpochUtc(nextJieLong, utcDate);
  const diffHoursPrev = (utcDate.getTime() - prevJieEpoch.getTime()) / 3600000;
  const diffHoursNext = (nextJieEpoch.getTime() - utcDate.getTime()) / 3600000;

  const diffHours = luckDirection === "顺" ? diffHoursNext : diffHoursPrev;
  const exactLuckStartAge = Number((diffHours / 72).toFixed(2)); // 72小时(3天)=1年
  const luckStartAge = exactLuckStartAge;

  // 节名称映射：标准24节气数组
  // 节太阳黄经→数组索引：255°→大雪(20), 285°→小寒(22), 315°→立春(0), 345°→惊蛰(2)...
  // 映射公式：jieIdx = ((jieLong + 45) / 15) % 24
  const JIE_QI_NAMES = [
    "立春", "雨水", "惊蛰", "春分", "清明", "谷雨", "立夏", "小满", "芒种", "夏至", "小暑", "大暑",
    "立秋", "处暑", "白露", "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至", "小寒", "大寒"
  ];
  const prevJieIdx = (((prevJieLong + 45) / 15) % 24 + 24) % 24;
  const nextJieIdx = (((nextJieLong + 45) / 15) % 24 + 24) % 24;
  const prevJieQiName = JIE_QI_NAMES[prevJieIdx];
  const nextJieQiName = JIE_QI_NAMES[nextJieIdx];

  // B994：交运日期（月精度）＝出生时刻 + 起运岁（365.2425 天/年）
  const luckStartMs = utcDate.getTime() + exactLuckStartAge * 365.2425 * 86400000;
  const luckStartUtc = new Date(luckStartMs);
  const luckStartDate = `${luckStartUtc.getUTCFullYear()}-${String(luckStartUtc.getUTCMonth() + 1).padStart(2, '0')}`;

  const luckStartDetails = {
    luckStartMethod: "solar_longitude_iterative",
    previousJieQi: prevJieQiName,
    nextJieQi: nextJieQiName,
    diffHours: Number(diffHours.toFixed(2)),
    // B3214：距上一节小时数（恒向），司令分野表查表用
    hoursSincePrevJie: Number(diffHoursPrev.toFixed(2)),
    luckStartAge: exactLuckStartAge,
    luckStartDate
  };

  // 8. major lucks pillars
  const mIndex = findGanzhiIndex(monthPillar.ganzhi);
  const majorLucks: { age: number; startYear: number; ganzhi: string }[] = [];
  // P1 修复（2026-08-30 三系审计）：基准用本地公历出生年而非立春口径年 baziYearNum。
  // age=round(luckStartAge) 是出生后天数折算（周岁口径）；旧基准使立春前出生（1月~2月初）
  // 的 startYear 序列整体早 1 年（探针：1990-01-15 生起运 3.3 周岁≈1993 实际，旧值 1992）。
  // 修正后 startYear-age≡公历出生年，消费端 birthYear=startYear-age 反推自动统一周岁口径。
  const startBirthYear = localYear;

  for (let idx = 1; idx <= 8; idx++) {
    const shift = luckDirection === "顺" ? idx : -idx;
    const luckGanzhi = get60Ganzhi(mIndex + shift);
    const age = Math.round(luckStartAge + (idx - 1) * 10);
    majorLucks.push({
      age,
      startYear: startBirthYear + age,
      ganzhi: luckGanzhi
    });
  }

  const baseChart: BaziChart = {
    year: yearPillar,
    month: monthPillar,
    day: dayPillar,
    hour: hourPillar,
    luckDirection,
    luckStartAge,
    luckStartDetails,
    majorLucks,
    comparative,
  };

  // 计算空亡/胎元命宫身宫/高阶合化/纳音并附加到结果
  baseChart.kongwang = calculateKongwang(baseChart);
  baseChart.taigong = calculateTaiGong(baseChart);
  baseChart.advancedHehua = checkAdvancedHehua(baseChart);
  baseChart.nayin = analyzeNayin(baseChart);
  baseChart.sanyuan = analyzeSanyuan(baseChart);

  // 附加夏令时校正信息
  if (dstResult.isDST) {
    baseChart.dst = dstResult;
  }

  // ── 接入古籍断语（993条） ──
  // 从命盘中提取特征关键词：十神、神煞、格局相关
  const featureSet = new Set<string>();
  const pillars = [baseChart.year, baseChart.month, baseChart.day, baseChart.hour];
  for (const p of pillars) {
    if (p.tenDeityGan && p.tenDeityGan !== '日主') featureSet.add(p.tenDeityGan);
    if (p.tenDeityZhiHidden) {
      for (const td of p.tenDeityZhiHidden) featureSet.add(td);
    }
    if (p.shensha) {
      for (const s of p.shensha) featureSet.add(s);
    }
  }
  // 添加纳音特征
  if (baseChart.nayin?.yearNayin) featureSet.add(baseChart.nayin.yearNayin);
  if (baseChart.nayin?.dayNayin) featureSet.add(baseChart.nayin.dayNayin);
  // 添加日干月支组合（穷通宝鉴匹配用）
  featureSet.add(`${activePillars.dayGan}日${monthZhi}月`);

  const features = Array.from(featureSet);
  if (opts?.skipAncientReadings) {
    // B3485：调用方明确声明不需要断语（如 12 时辰批量对比）→ 跳过 887 条 enriched 构建
    baseChart.ancientReadings = [];
  } else {
    try {
      baseChart.ancientReadings = getEnrichedReadings(features);
    } catch {
      baseChart.ancientReadings = [];
    }
  }

  // ── B2519：十神宫位断语（bazi_shishen_distribution 40 组合，此前实装未接线——幽灵模块激活） ──
  // 口径：四柱天干十神（tenDeityGan，日主自身跳过）逐柱匹配宫位断语；藏干十神不参与
  // （宫位断语以透干为纲，藏干组合古籍无对应断语，诚实不扩写）。
  try {
    const palaceOf = ['年柱', '月柱', '日柱', '时柱'];
    const tgInput: Array<{ shishen: string; palace: string }> = [];
    pillars.forEach((p: any, pi: number) => {
      if (p?.tenDeityGan && p.tenDeityGan !== '日主') {
        tgInput.push({ shishen: p.tenDeityGan, palace: palaceOf[pi] });
      }
    });
    const shishenPalace = analyzeShishenDistribution(tgInput);
    if (shishenPalace.length > 0) baseChart.shishenPalaceReadings = shishenPalace;
  } catch {
    // 断语库异常不阻塞主流程（与 ancientReadings 同款降级）
  }

  // ── 接入穷通宝鉴调候用神 ──
  try {
    baseChart.qiongtong = getQiongtongYongShen(activePillars.dayGan, monthZhi);
  } catch {
    baseChart.qiongtong = null;
  }

  // ── 真太阳时极端经度警告 ──
  // 当出生经度与标准时区120°E差值超过30°时，真太阳时校正可能存在偏差
  if (Math.abs(longitude - 120) > 30) {
    baseChart.trueSolarTimeWarning = "出生经度与标准时区差异较大，真太阳时校正可能存在偏差";
  }

  // ── B1302：子平七煞关（排布层标注：时干偏官/偏财→河洛数关岁；不触发事件判级）──
  baseChart.shaGuanSui = resolveShaGuanSui(getTenGod(activePillars.dayGan, activePillars.hourGan), activePillars.hourGan);

  return baseChart;
}

// 八字地支藏干映射表
export const ZHI_CANG_GAN: Record<string, string[]> = {
  "子": ["癸"],
  "丑": ["己", "癸", "辛"],
  "寅": ["甲", "丙", "戊"],
  "卯": ["乙"],
  "辰": ["戊", "乙", "癸"],
  "巳": ["丙", "庚", "戊"],
  "午": ["丁", "己"],
  "未": ["己", "乙", "丁"],
  "申": ["庚", "壬", "戊"],
  "酉": ["辛"],
  "戌": ["戊", "辛", "丁"],
  "亥": ["壬", "甲"]
};

// 十二长生状态表与天干长生起点（B741：起点表收敛 constants.ts 单源，B720 逐位一致证后收口）
const CHANGSHENG_STAGES = ["长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养"];
// （CHANGSHENG_START 已收敛 constants.ts 单源，B741）

export function getTwelveChangsheng(dayGan: string, zhi: string): string {
  const cfg = CHANGSHENG_START[dayGan];
  if (!cfg) return "平";
  const startIdx = DIZHI.indexOf(cfg.startZhi);
  const targetIdx = DIZHI.indexOf(zhi);
  if (startIdx === -1 || targetIdx === -1) return "平";
  
  const steps = cfg.direction > 0
    ? (targetIdx - startIdx + 12) % 12
    : (startIdx - targetIdx + 12) % 12;
  
  const stageIdx = steps % 12;
  return CHANGSHENG_STAGES[stageIdx];
}

// 禄神映射
const LU_MAP: Record<string, string> = {
  "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳", "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子"
};

// 羊刃映射
const YANG_REN_MAP: Record<string, string> = {
  "甲": "卯", "乙": "辰", "丙": "午", "丁": "未", "戊": "午", "己": "未", "庚": "酉", "辛": "戌", "壬": "子", "癸": "丑"
};

// 计算柱中地支十二神煞
export function calculatePillarShensha(
  zhi: string,
  yearZhi: string,
  dayZhi: string,
  dayGan: string,
  yearGan: string,
  monthZhi: string
): string[] {
  const list: string[] = [];

  const getTianyi = (gan: string): string[] => {
    if (gan === "甲" || gan === "戊" || gan === "庚") return ["丑", "未"];
    if (gan === "乙" || gan === "己") return ["子", "申"];
    if (gan === "丙" || gan === "丁") return ["亥", "酉"];
    if (gan === "壬" || gan === "癸") return ["卯", "巳"];
    if (gan === "辛") return ["午", "寅"];
    return [];
  };
  const tianyiGans = getTianyi(dayGan).concat(getTianyi(yearGan));
  if (tianyiGans.includes(zhi)) {
    list.push("天乙贵人");
  }

  const getYima = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "寅";
    if (["寅", "午", "戌"].includes(z)) return "申";
    if (["巳", "酉", "丑"].includes(z)) return "亥";
    if (["亥", "卯", "未"].includes(z)) return "巳";
    return "";
  };
  if (zhi === getYima(yearZhi) || zhi === getYima(dayZhi)) {
    list.push("驿马");
  }

  const getTaohua = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "酉";
    if (["寅", "午", "戌"].includes(z)) return "卯";
    if (["巳", "酉", "丑"].includes(z)) return "午";
    if (["亥", "卯", "未"].includes(z)) return "子";
    return "";
  };
  if (zhi === getTaohua(yearZhi) || zhi === getTaohua(dayZhi)) {
    list.push("桃花");
  }

  const getHuagai = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "辰";
    if (["寅", "午", "戌"].includes(z)) return "戌";
    if (["巳", "酉", "丑"].includes(z)) return "丑";
    if (["亥", "卯", "未"].includes(z)) return "未";
    return "";
  };
  if (zhi === getHuagai(yearZhi) || zhi === getHuagai(dayZhi)) {
    list.push("华盖");
  }

  // 攀鞍（驿马后一辰）：B630 补建——三命通会 L525 明文「驿马【后一辰为攀鞍喻人乘马
  // 须加鞍也故论马要攀鞍】」+例证「子人马在寅…生日丑在马后为防」（寅马丑=马后一辰）
  // +神峰 L1293 马前神煞序列（驿马六害华盖劫杀灾杀年杀月杀亡神将星攀鞍）+珞琭子
  // 「攀鞍践禄者佩印乘轩」；位表：申子辰马寅→丑、寅午戌马申→未、巳酉丑马亥→戌、
  // 亥卯未马巳→辰；马前版天煞/地煞/岁煞已补（B501，与 shensha_calc B272 通会同源）；
  // 月煞/年煞马前表系三命篡局异文（月煞与 B264 养位系同名异法）不混装（B628 法）

  const getJiangxing = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "子";
    if (["寅", "午", "戌"].includes(z)) return "午";
    if (["巳", "酉", "丑"].includes(z)) return "酉";
    if (["亥", "卯", "未"].includes(z)) return "卯";
    return "";
  };
  if (zhi === getJiangxing(yearZhi) || zhi === getJiangxing(dayZhi)) {
    list.push("将星");
  }

  const getPanAn = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "丑";
    if (["寅", "午", "戌"].includes(z)) return "未";
    if (["巳", "酉", "丑"].includes(z)) return "戌";
    if (["亥", "卯", "未"].includes(z)) return "辰";
    return "";
  };
  if (zhi === getPanAn(yearZhi) || zhi === getPanAn(dayZhi)) {
    list.push("攀鞍");
  }

  const getJiesha = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "巳";
    if (["寅", "午", "戌"].includes(z)) return "亥";
    if (["巳", "酉", "丑"].includes(z)) return "寅";
    if (["亥", "卯", "未"].includes(z)) return "申";
    return "";
  };
  if (zhi === getJiesha(yearZhi) || zhi === getJiesha(dayZhi)) {
    list.push("劫煞");
  }

  const getZaisha = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "午";
    if (["寅", "午", "戌"].includes(z)) return "子";
    if (["巳", "酉", "丑"].includes(z)) return "卯";
    if (["亥", "卯", "未"].includes(z)) return "酉";
    return "";
  };
  if (zhi === getZaisha(yearZhi) || zhi === getZaisha(dayZhi)) {
    list.push("灾煞");
  }

  // 天煞/地煞/岁煞（B272 四煞，通会 @91151 明文）：B501 柱层/宫层显示链补齐——
  // 与 shensha_calc.ts B272 同源同表（B640 双计算器一致性）；通会明文「天煞在劫煞前
  // 二辰／地煞前五辰是辰戌丑未／岁煞前三辰亦是寅申巳亥」＝天煞劫+2 墓库（申组未、
  // 寅组丑、巳组辰、亥组戌）/地煞劫+5 墓库（申组戌、寅组辰、巳组未、亥组丑）/
  // 岁煞劫+3 本局长生位（申组申、寅组寅、巳组巳、亥组亥）；《五行精纪》卷廿八三命
  // 鈐「天殺在劫殺前二辰」「地殺在劫殺前五辰」同锚互证；马前十二位表（三命篡局系：
  // 地煞劫+3/年煞劫+4，阿启网四局表）系精纪内部两说之异文，B65 先例不擅改；
  // 月煞马前版（劫+5）与 B264 养位系同名异法不混装（B628 法）
  const getTiansha = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "未";
    if (["寅", "午", "戌"].includes(z)) return "丑";
    if (["巳", "酉", "丑"].includes(z)) return "辰";
    if (["亥", "卯", "未"].includes(z)) return "戌";
    return "";
  };
  if (zhi === getTiansha(yearZhi) || zhi === getTiansha(dayZhi)) {
    list.push("天煞");
  }

  const getDisha = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "戌";
    if (["寅", "午", "戌"].includes(z)) return "辰";
    if (["巳", "酉", "丑"].includes(z)) return "未";
    if (["亥", "卯", "未"].includes(z)) return "丑";
    return "";
  };
  if (zhi === getDisha(yearZhi) || zhi === getDisha(dayZhi)) {
    list.push("地煞");
  }

  const getSuisa = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "申";
    if (["寅", "午", "戌"].includes(z)) return "寅";
    if (["巳", "酉", "丑"].includes(z)) return "巳";
    if (["亥", "卯", "未"].includes(z)) return "亥";
    return "";
  };
  if (zhi === getSuisa(yearZhi) || zhi === getSuisa(dayZhi)) {
    list.push("岁煞");
  }

  const getGuchenGuasu = (z: string): { gu: string; gua: string } => {
    if (["寅", "卯", "辰"].includes(z)) return { gu: "巳", gua: "丑" };
    if (["巳", "午", "未"].includes(z)) return { gu: "申", gua: "辰" };
    if (["申", "酉", "戌"].includes(z)) return { gu: "亥", gua: "未" };
    if (["亥", "子", "丑"].includes(z)) return { gu: "寅", gua: "戌" };
    return { gu: "", gua: "" };
  };
  const yResult = getGuchenGuasu(yearZhi);
  const dResult = getGuchenGuasu(dayZhi);
  if (zhi === yResult.gu || zhi === dResult.gu) list.push("孤辰");
  if (zhi === yResult.gua || zhi === dResult.gua) list.push("寡宿");

  if (zhi === YANG_REN_MAP[dayGan]) {
    list.push("羊刃");
  }

  if (zhi === LU_MAP[dayGan]) {
    list.push("禄神");
    // 禄勋与禄神同义同计算，不再重复推入避免双倍计分
  }

  // 文昌
  const wenchangMap: Record<string, string> = {
    "甲": "巳", "乙": "午", "丙": "申", "丁": "酉", "戊": "申", "己": "酉", "庚": "亥", "辛": "子", "壬": "寅", "癸": "卯"
  };
  if (wenchangMap[dayGan] === zhi || wenchangMap[yearGan] === zhi) {
    list.push("文昌");
  }

  // 红鸾, 天喜, 大耗
  const idx = DIZHI.indexOf(zhi);
  const yIdx = DIZHI.indexOf(yearZhi);
  if (idx !== -1 && yIdx !== -1) {
    if (idx === (15 - yIdx + 12) % 12) {
      list.push("红鸾");
    }
    if (idx === (21 - yIdx + 12) % 12) {
      list.push("天喜");
    }
    if (idx === (yIdx + 6) % 12) {
      list.push("大耗");
    }
  }

  // 三刑（标准互刑组+四自刑：B637 例三表逐行核——张果例三三刑行卯行值「午」疑
  // 脱「子」讹「午」（卯刑子 standard，余十一行全合）；异文照录不擅改（红线4），
  // 本实现按标准互刑/自刑组不变
  if (zhi === "丑" && (yearZhi === "戌" || yearZhi === "未" || dayZhi === "戌" || dayZhi === "未")) list.push("三刑");
  else if (zhi === "戌" && (yearZhi === "丑" || yearZhi === "未" || dayZhi === "丑" || dayZhi === "未")) list.push("三刑");
  else if (zhi === "未" && (yearZhi === "丑" || yearZhi === "戌" || dayZhi === "丑" || dayZhi === "戌")) list.push("三刑");
  else if (zhi === "寅" && (yearZhi === "巳" || yearZhi === "申" || dayZhi === "巳" || dayZhi === "申")) list.push("三刑");
  else if (zhi === "巳" && (yearZhi === "寅" || yearZhi === "申" || dayZhi === "寅" || dayZhi === "申")) list.push("三刑");
  else if (zhi === "申" && (yearZhi === "寅" || yearZhi === "巳" || dayZhi === "寅" || dayZhi === "巳")) list.push("三刑");
  else if (zhi === "子" && (yearZhi === "卯" || dayZhi === "卯")) list.push("三刑");
  else if (zhi === "卯" && (yearZhi === "子" || dayZhi === "子")) list.push("三刑");
  else if (zhi === "辰" && (yearZhi === "辰" || dayZhi === "辰")) list.push("三刑");
  else if (zhi === "午" && (yearZhi === "午" || dayZhi === "午")) list.push("三刑");
  else if (zhi === "酉" && (yearZhi === "酉" || dayZhi === "酉")) list.push("三刑");
  else if (zhi === "亥" && (yearZhi === "亥" || dayZhi === "亥")) list.push("三刑");

  // 六害（B943 补建）：柱层此前**完全缺失**该星（宫层与计分库均有）——既属显示缺口，
  // 亦破坏 B640 三面一致。基准与宫层/计分库对齐为「年支或日支」，语料《三命通会·论六害》
  // L461「六害者十二支凌战之辰也」/ L464「子生人畏午冲而未却去合午」（以生人=年支叙述）；
  // L468「日时上最紧，身命宫次之」（日时最重但非唯一）。
  const harmMapB943: Record<string, string> = { "子": "未", "丑": "午", "寅": "巳", "卯": "辰", "辰": "卯", "巳": "寅", "午": "丑", "未": "子", "申": "亥", "酉": "戌", "戌": "酉", "亥": "申" };
  if (harmMapB943[yearZhi] === zhi || harmMapB943[dayZhi] === zhi) list.push("六害");

  // ── 扩充神煞同步（与calculatePalaceShensha保持一致） ──
  const zIdx = DIZHI.indexOf(zhi);
  const yrIdx = DIZHI.indexOf(yearZhi);
  const mthIdx = DIZHI.indexOf(monthZhi);

  // 【B243 黄黑道十二神混植移除】原此处有天刑(+4)/天牢(+7)/玄武(+11)/勾陈(+8)/河魁(+10)/
  // 明堂(+1)/青龙(-1)/司命(+3)/金匮(-2)/天罡(+7) 十条年支偏移条目，经协纪辨方书义例考证：
  // 青龙/明堂/天刑/朱雀/金匮/白虎/天牢/玄武/司命/勾陈系月日系黄黑道十二神（寅起青龙顺行，
  // 月建日建起例），无年支系变体；辰=天罡戌=河魁系固定星野（六壬支别名），非年系可移；
  // 旧偏移系混植且互相碰撞（天牢=天罡同位、金匮=天狗=吊客同位、天刑=五鬼=贯索同位），
  // 全部无古籍锚废置；白虎（B242 有锚）丧门吊客（B237）保留
  // 白虎（岁后四辰=(年支+8)%12）：B242 对拍勘误——协纪辨方书·人元秘枢经「常居岁后四辰」
  // +曹震圭三合后辰例（岁在寅寅午戌为三合则戌有白虎）+果老驾前白虎@8 同位；旧 +9 无锚废置
  if (zIdx === (yrIdx + 8) % 12) list.push("白虎");
  // 三丘（春丑夏辰秋未冬戌，按生月季节）：B244 补建——《神峰通考·三丘五墓》歌
  // 「春丑夏龙秋即未，三冬逢犬是三丘，欲知五墓对宫是」明文；按月支季节三分
  // （寅卯辰→丑、巳午未→辰、申酉戌→未、亥子丑→戌）；安法单源（协纪五墓系干支日家
  // 不同体系不采），暂不计分
  const sanqiuPos = [1, 4, 7, 10][Math.floor(((mthIdx - 2 + 12) % 12) / 3)];
  if (zIdx === sanqiuPos) list.push("三丘");
  if (zIdx === (sanqiuPos + 6) % 12) list.push("五墓");
  // 丧门（岁前二辰）：B237 对拍勘误——《神峰通考》表「子生人见寅字」（+2）+协纪辨方书·蓬瀛书
  // 「丧门常居岁前二辰，子年在寅顺行十二辰」三源一致（紫微岁前丧门=岁建+2 B232 同构）；
  // 旧「年支+4」无古籍锚，与明文表不符，废置
  if (zIdx === (yrIdx + 2) % 12) list.push("丧门");
  // 吊客（岁后二辰）：B237 对拍勘误——《神峰通考》表「子→戌」（−2）+协纪·蓬瀛书
  // 「吊客常居岁后二辰，子年在戌顺行十二辰」；旧「年支+8」无锚废置
  if (zIdx === (yrIdx - 2 + 12) % 12) list.push("吊客");
  // 披麻
  const pimaMap2: Record<string, string> = {
    "子": "酉", "丑": "戌", "寅": "亥", "卯": "子",
    "辰": "丑", "巳": "寅", "午": "卯", "未": "辰",
    "申": "巳", "酉": "午", "戌": "未", "亥": "申"
  };
  if (pimaMap2[yearZhi] === zhi) list.push("披麻");

  // 三合（与年支成三合）
  const sanheGroupMap2: Record<string, string[]> = {
    "申": ["子", "辰"], "子": ["申", "辰"], "辰": ["申", "子"],
    "寅": ["午", "戌"], "午": ["寅", "戌"], "戌": ["寅", "午"],
    "巳": ["酉", "丑"], "酉": ["巳", "丑"], "丑": ["巳", "酉"],
    "亥": ["卯", "未"], "卯": ["亥", "未"], "未": ["亥", "卯"]
  };
  if ((sanheGroupMap2[yearZhi] || []).includes(zhi)) list.push("三合");

  // 天德（四维支值月：卯申午亥酉寅子巳）：B259 死代码清理——本函数无柱干参数，干值
  // 八月（寅丁辰壬巳辛未甲申癸戌丙亥乙丑庚）与柱支比较永假，干值月由 shensha_calc
  // monthgan:tiande（值干查柱干/值支查柱支）正确判定经 P1-B1 合并覆盖；仅存维值四键
  const tiandeMap3: Record<string, string> = {
    "卯": "申", "午": "亥", "酉": "寅", "子": "巳"
  };
  if (tiandeMap3[monthZhi] === zhi) list.push("天德");

  // 月德合：B259 死代码移除——旧干值表与柱支比较十二月全永假（B249 天赦同型），
  // 月德合系柱干判定，由 shensha_calc monthgan:yuedehe（寅午戌→辛…）正确覆盖

  // 天医（寅月起戌顺行）：B246 勘误——协纪·历例「天医者正月起戌顺行十二辰」+曹震圭
  // 三合后辰例（正月建寅三合寅午戌，戌为寅后辰「死而复生」）；旧「月支+2」无锚废置。
  // **B947 同名异系注记**：本表属**果老流年月神系**（B239/B246 已裁定，见
  // tests/engine/bazi_guolao_liunian_duipai.test.ts 月神八条对拍），与计分库 j021
  // 天医（八字命理系「月支后一辰」，B453 三源裁定 offset:11）**同名异表**——按 B628
  // 不混装、两说并存；**不得**为求「三面一致」而互相覆盖（本批曾误改，经回归拦截后回退）。
  const tianyiMedMap2: Record<string, string> = {
    "寅": "戌", "卯": "亥", "辰": "子", "巳": "丑",
    "午": "寅", "未": "卯", "申": "辰", "酉": "巳",
    "戌": "午", "亥": "未", "子": "申", "丑": "酉"
  };
  if (tianyiMedMap2[monthZhi] === zhi) list.push("天医");

  // 月煞：B264 勘误——三命通会「有月煞寅午戌月丑亥卯未月戌申子辰月未巳酉丑月辰」
  // （L85232 附近）+协纪三合五行养位（火养丑木养戌金养辰水土养未）+宫层 L1557 B246
  // 勘误同值三源统一；旧「月建逆行一位」表（寅丑卯子辰亥巳戌午酉未申午巳辰卯寅）双源
  // 皆不合废置；另注：三命通会引沈芝「月阴月煞也即寅午戌在卯之例」系淫泆异义（沐浴位，
  // 咸池桃花语境），与本条养位月煞同名异义不混装（defer 注记）
  const yueshaMap2: Record<string, string> = {
    "寅": "丑", "卯": "戌", "辰": "未", "巳": "辰",
    "午": "丑", "未": "戌", "申": "未", "酉": "辰",
    "戌": "丑", "亥": "戌", "子": "未", "丑": "辰"
  };
  if (yueshaMap2[monthZhi] === zhi) list.push("月煞");

  // 天仓（正月起寅逆行十二辰，单辰非双）：B259 同步 B255——协纪·历例「天仓者正月起
  // 寅逆行十二辰」+曹震圭建寅本建共藏例+按语收日六合双证；柱层旧季节组双辰表
  // （寅月丑未等）无锚（丑=天仓二月位、未=斗杓冲）废置，与宫层 L1483 B255 勘误对齐
  const tiancangMap2: Record<string, string> = {
    "寅": "寅", "卯": "丑", "辰": "子", "巳": "亥",
    "午": "戌", "未": "酉", "申": "申", "酉": "未",
    "戌": "午", "亥": "巳", "子": "辰", "丑": "卯"
  };
  if (tiancangMap2[monthZhi] === zhi) list.push("天仓");

  // 五富（正月起亥顺行四孟=三合长生之六合）：B252 勘误——协纪·历例「正月起亥顺行
  // 四孟」+考原「寅午戌火长生于寅亥者寅之合也…」逐组明文+曹震圭余盛例；旧卯/未/亥
  // 三键误子（应寅=亥之合），正三键
  const wufuMap2: Record<string, string> = {
    "寅": "亥", "卯": "寅", "辰": "巳", "巳": "申",
    "午": "亥", "未": "寅", "申": "巳", "酉": "申",
    "戌": "亥", "亥": "寅", "子": "巳", "丑": "申"
  };
  if (wufuMap2[monthZhi] === zhi) list.push("五富");

  // 天巫：B263 勘误——协纪·总要历「天巫者月中善神也」+历例「常居月建前二辰」
  // +曹震圭「天巫者月中善神能克除鬼煞也义与福德同」（B259 福德=月建前二辰同律；
  // 星历考原同文）；旧三合进位表（寅巳卯申辰亥…）无锚废置
  if (zhi === DIZHI[(DIZHI.indexOf(monthZhi) + 2) % 12]) list.push("天巫");

  // 不将：B265 勘误——协纪·天宝历「厌前干配厌后枝者为阴阳不将…阳将伤夫阴将伤妇
  // 阴阳不将夫妇荣昌」+历例逐月干支组合表（星历考原同文全表一致），柱/宫两层旧
  // 「月支→干组」表系干字与柱支比较永假死代码且四步干循环无锚废置；实装为日柱
  // 干支组合系（嫁娶不将日之本义，B249 天赦日柱组合先例）：日柱干支∈当月不将表
  // 命中。八月「癸己」协纪/考原两本同讹（己非地支），依厌后支律（八月厌卯）+阴干
  // 阴支配对律校勘为癸卯注记保留；季节律：春冬戊不将秋夏己不将（协纪经文与历例表互倒，以表为准录注记）
  // B988：不将干支日表已移至 shensha_lib（BUJIANG_DAY_TABLE，单一来源，B640 消除双表漂移）
  if (zhi === dayZhi && (BUJIANG_DAY_TABLE[monthZhi] || []).includes(dayGan + dayZhi)) list.push("不将");

  // 天赦（春戊寅夏甲午秋戊申冬甲子，干支组合）：B249 复活勘误——协纪·历例「春戊寅
  // 夏甲午秋戊申冬甲子」+考原四时当旺阳辰配甲戊例；旧表干值比支（戊比寅等）永假死代码
  if ((["寅", "卯", "辰"].includes(monthZhi) && dayGan === "戊" && zhi === "寅") ||
      (["巳", "午", "未"].includes(monthZhi) && dayGan === "甲" && zhi === "午") ||
      (["申", "酉", "戌"].includes(monthZhi) && dayGan === "戊" && zhi === "申") ||
      (["亥", "子", "丑"].includes(monthZhi) && dayGan === "甲" && zhi === "子")) list.push("天赦");

  // 往亡
  const wangwangMap2: Record<string, string> = {
    "寅": "寅", "卯": "巳", "辰": "申", "巳": "亥",
    "午": "卯", "未": "午", "申": "酉", "酉": "子",
    "戌": "辰", "亥": "未", "子": "戌", "丑": "丑"
  };
  if (wangwangMap2[monthZhi] === zhi) list.push("往亡");

  // 血忌
  const xuejiMap2: Record<string, string> = {
    "寅": "丑", "卯": "未", "辰": "寅", "巳": "申",
    "午": "卯", "未": "酉", "申": "辰", "酉": "戌",
    "戌": "巳", "亥": "亥", "子": "午", "丑": "子"
  };
  if (xuejiMap2[monthZhi] === zhi) list.push("血忌");

  // 月厌（正月起戌逆行十二辰=阴建）：B248 注记勘误——协纪·历例「月厌者正月在戌逆行
  // 十二辰」+曹震圭「十一月建子阳气顺历丑寅…阴建逆历亥戌酉」；值表（正戌逆行）本对，
  // 旧注「月支对冲」名义误（恰为厌建逆行非对冲），正注
  const yueyanMap2: Record<string, string> = {
    "寅": "戌", "卯": "酉", "辰": "申", "巳": "未",
    "午": "午", "未": "巳", "申": "辰", "酉": "卯",
    "戌": "寅", "亥": "丑", "子": "子", "丑": "亥"
  };
  if (yueyanMap2[monthZhi] === zhi) list.push("月厌");

  // 福德（月建前二辰）：B259 勘误——协纪·总要历「福德者月中福德之神」+历例「福德常居
  // 月建前二辰」+曹震圭「建前二辰者是月所生之子」（正月寅火生辰土例）双证；旧月支+4
  // 无锚废置（+4 恰与 DSL 旧 offset:4 同源互窜）
  if (zIdx === (mthIdx + 2) % 12) list.push("福德");

  return Array.from(new Set(list));
}


/**
 * High quality ten-god tracker
 */
export function getTenGod(selfGan: string, targetGan: string): string {
  const g1 = TIANGAN.indexOf(selfGan);
  const g2 = TIANGAN.indexOf(targetGan);
  
  // Elements: 0=木, 1=火, 2=土, 3=金, 4=水
  const elemSelf = Math.floor(g1 / 2);
  const elemTarget = Math.floor(g2 / 2);
  
  const relationValue = (elemTarget - elemSelf + 5) % 5;
  const samePolarity = (g1 % 2) === (g2 % 2);

  if (relationValue === 0) {
    return samePolarity ? "比肩" : "劫财";
  } else if (relationValue === 1) { // Self generates target: Wood -> Fire
    return samePolarity ? "食神" : "伤官";
  } else if (relationValue === 2) { // Target overcomes self: Earth -> Wood?? No, Self overcomes target: Wood -> Earth
    return samePolarity ? "偏财" : "正财";
  } else if (relationValue === 3) { // Target overcomes self: Metal -> Wood
    return samePolarity ? "七杀" : "正官";
  } else { // Target generates self: Water -> Wood
    return samePolarity ? "偏印" : "正印";
  }
}

/**
 * Specialized Pregnancy, fertility and stability diagnostic scorecard
 */
export interface FertilityIndicators {
  conceptionSignal: number;       // Range 0 - 100
  pregnancyStability: number;     // Range 0 - 100
  miscarriageRiskSignal: number;  // Range 0 - 100
  bestWindows: string[];          // Safe windows
}

export function evaluateFertilityProgression(
  maleBazi: BaziChart,
  femaleBazi: BaziChart
): FertilityIndicators {
  let conceptionSignal = 60;
  let pregnancyStability = 70;
  let miscarriageRiskSignal = 20;
  const bestWindows: string[] = [];

  // 五行相生表（动态计算食伤星）
  const SHENG: Record<string, string> = {
    '金': '水', '水': '木', '木': '火', '火': '土', '土': '金',
  };

  // ── 1. 动态检测日支与其他柱的六冲关系 ──
  const dayZhi = femaleBazi.day.zhi;
  const clashedZhi = CLASH_MAP[dayZhi];
  const otherZhis = [femaleBazi.year.zhi, femaleBazi.month.zhi, femaleBazi.hour.zhi];
  const hasBranchClash = clashedZhi ? otherZhis.includes(clashedZhi) : false;

  if (hasBranchClash) {
    pregnancyStability -= 35;
    miscarriageRiskSignal += 40;
  }

  // ── 2. 食伤星根据日主五行动态计算（我生者 = 食伤 = 子女星） ──
  const dayElement = ELEMENT_MAP[femaleBazi.day.gan];
  const childElement = SHENG[dayElement]; // 日主所生之五行即为子女星五行
  const childStarGans = TIANGAN.filter(g => ELEMENT_MAP[g] === childElement);
  const hasChildStarInStem = childStarGans.includes(femaleBazi.hour.gan);

  if (hasChildStarInStem) {
    conceptionSignal += 15;
  }

  // ── 3. 基于流年干支动态推算最佳生育窗口 ──
  const currentYear = new Date().getFullYear();
  const getLiunianGanzhi = (year: number): string => {
    const idx = ((year - 4) % 60 + 60) % 60;
    return get60Ganzhi(idx);
  };
  const getElementDesc = (el: string): string => {
    const map: Record<string, string> = { '木': '木气', '火': '火气', '土': '土气', '金': '金气', '水': '水气' };
    return map[el] || el;
  };

  // 遍历未来6年，根据流年五行与子女星关系生成窗口
  for (let i = 0; i < 6; i++) {
    const y = currentYear + i;
    const gz = getLiunianGanzhi(y);
    const stem = gz[0];
    const stemEl = ELEMENT_MAP[stem];

    if (stemEl === childElement) {
      // 流年天干五行与子女星同气 → 强孕信号
      bestWindows.push(`${y}年 (${gz}): ${getElementDesc(stemEl)}旺盛，子女星得力，孕育信号强`);
    } else if (SHENG[stemEl] === childElement) {
      // 流年天干生子女星 → 备孕良机
      bestWindows.push(`${y}年 (${gz}): ${getElementDesc(stemEl)}生${getElementDesc(childElement)}，备孕启动窗口`);
    }

    if (hasBranchClash && SHENG[childElement] === stemEl) {
      // 子女星生流年 → 泄气，提示注意安胎
      const lastIdx = bestWindows.length - 1;
      if (lastIdx >= 0 && bestWindows[lastIdx].startsWith(`${y}年`)) {
        bestWindows[lastIdx] += '（需注重安胎调理）';
      }
    }
  }

  // 若未生成任何窗口，提供默认中性建议
  if (bestWindows.length === 0) {
    bestWindows.push(`${currentYear + 1}年 (${getLiunianGanzhi(currentYear + 1)}): 运势平和，宜顺势备孕`);
    bestWindows.push(`${currentYear + 3}年 (${getLiunianGanzhi(currentYear + 3)}): 子女星渐旺，生育窗口渐开`);
  }

  return {
    conceptionSignal: Math.max(10, Math.min(100, conceptionSignal)),
    pregnancyStability: Math.max(10, Math.min(100, pregnancyStability)),
    miscarriageRiskSignal: Math.max(5, Math.min(100, miscarriageRiskSignal)),
    bestWindows
  };
}

/**
 * 计算旬空地支
 * B3003：实现迁至 ganzhi.ts（纯干支查表工具与引擎主链解耦，供 ziwei/qizheng
 * 等轻消费方免拉 engine-bazi 大 chunk）；此处 re-export 保既有 import 兼容。
 */
export { getGanzhiEmpty } from "./ganzhi.ts";

/**
 * 计算给定地支宫位所落的全部地支神煞 (共128个神煞)
 */
export function calculatePalaceShensha(
  palaceZhi: string,
  yearZhi: string,
  dayZhi: string,
  dayGan: string,
  yearGan: string,
  monthZhi: string,
  hourZhi: string,
  /** B924：命主性别（提供则勾神/绞杀按《三命通会》阳男阴女/阴男阳女判；缺省沿用驾前系默认口径） */
  gender?: 'male' | 'female',
): string[] {
  const list: string[] = [];
  const idx = DIZHI.indexOf(palaceZhi);
  const yIdx = DIZHI.indexOf(yearZhi);
  const dIdx = DIZHI.indexOf(dayZhi);
  const mIdx = DIZHI.indexOf(monthZhi);
  const hIdx = DIZHI.indexOf(hourZhi);

  // B923 三合局系基准对齐：宫层旧对亡神/劫杀/天煞/地煞/岁煞/华盖/咸池/将星 仅取年支，
  // 而 lib（base 年支·日支）与柱层显示均取「年支或日支」——宫层为孤例（探针：宫层⊆lib
  // 且 lib-only 命中大量日支系）。本批对齐为双基准（与宫层自身天乙/三刑/孤辰/羊刃/驿马
  // 同律，B640 一致））。三合局组键 = 支序 % 4：0=申子辰 1=巳酉丑 2=寅午戌 3=亥卯未。
  const sanheKey = (z: string): number => DIZHI.indexOf(z) % 4;
  const inSanhe = (targets: [string, string, string, string]): boolean => {
    if (yIdx < 0 || dIdx < 0) return false;
    return targets[sanheKey(yearZhi)] === palaceZhi || targets[sanheKey(dayZhi)] === palaceZhi;
  };

  const getTianyi = (gan: string): string[] => {
    if (gan === "甲" || gan === "戊" || gan === "庚") return ["丑", "未"];
    if (gan === "乙" || gan === "己") return ["子", "申"];
    if (gan === "丙" || gan === "丁") return ["亥", "酉"];
    if (gan === "壬" || gan === "癸") return ["卯", "巳"];
    if (gan === "辛") return ["午", "寅"];
    return [];
  };
  const tianyiGans = getTianyi(dayGan).concat(getTianyi(yearGan));

  const getYima = (z: string): string => {
    if (["申", "子", "辰"].includes(z)) return "寅";
    if (["寅", "午", "戌"].includes(z)) return "申";
    if (["巳", "酉", "丑"].includes(z)) return "亥";
    if (["亥", "卯", "未"].includes(z)) return "巳";
    return "";
  };

  // 1. 三刑
  if (palaceZhi === "丑" && (yearZhi === "戌" || yearZhi === "未" || dayZhi === "戌" || dayZhi === "未")) list.push("三刑");
  else if (palaceZhi === "戌" && (yearZhi === "丑" || yearZhi === "未" || dayZhi === "丑" || dayZhi === "未")) list.push("三刑");
  else if (palaceZhi === "未" && (yearZhi === "丑" || yearZhi === "戌" || dayZhi === "丑" || dayZhi === "戌")) list.push("三刑");
  else if (palaceZhi === "寅" && (yearZhi === "巳" || yearZhi === "申" || dayZhi === "巳" || dayZhi === "申")) list.push("三刑");
  else if (palaceZhi === "巳" && (yearZhi === "寅" || yearZhi === "申" || dayZhi === "寅" || dayZhi === "申")) list.push("三刑");
  else if (palaceZhi === "申" && (yearZhi === "寅" || yearZhi === "巳" || dayZhi === "寅" || dayZhi === "巳")) list.push("三刑");
  else if (palaceZhi === "子" && (yearZhi === "卯" || dayZhi === "卯")) list.push("三刑");
  else if (palaceZhi === "卯" && (yearZhi === "子" || dayZhi === "子")) list.push("三刑");
  else if (palaceZhi === "辰" && (yearZhi === "辰" || dayZhi === "辰")) list.push("三刑");
  else if (palaceZhi === "午" && (yearZhi === "午" || dayZhi === "午")) list.push("三刑");
  else if (palaceZhi === "酉" && (yearZhi === "酉" || dayZhi === "酉")) list.push("三刑");
  else if (palaceZhi === "亥" && (yearZhi === "亥" || dayZhi === "亥")) list.push("三刑");

  // 2. 五鬼/官符/飞符（驾前五位别名链）：B631 补建——张果 L518-521「岁驾前五位为官符，
  // 又名飞符、年符、五鬼是也」+三命通会 L715「官符煞取太岁前五辰」双源；宫层年符
  // （L1276 同位）已在案，此处补齐官符/飞符两别名；官符计分已由 shensha_lib x005
  // (offset:4:year=0基位5) 承责，本批仅齐显示别名不改分值
  if (idx === (yIdx + 4) % 12) {
    list.push("五鬼");
    list.push("官符");
    list.push("飞符");
  }

  // 3. 亡神（B923：年支或日支三合组→亥/申/巳/寅）
  if (inSanhe(["亥", "申", "巳", "寅"])) list.push("亡神");

  // 4. 岁驾（=太岁/年支）：《星学大成·论岁驾》「只看他命支神宫主是也，若是子年生子宫便是驾，
  //  主星居其上则曰临驾」（与跨系锁20 太岁≡岁驾 B636 一致）
  if (palaceZhi === yearZhi) list.push("岁驾");
  // 4b. 岁殿（年支+年干序号）：B920 勘误——《星学大成·论岁殿》「且如丙辰生人，从辰上起甲
  //  数至午见丙便是岁殿也，余仿此」（丙辰：辰=甲、巳=乙、午=丙，年干丙落午）；旧并入太岁位
  //  使岁殿≡岁驾无锚废置。四注：「殿者猶天子之御殿也…主星入殿福非常」
  if (palaceZhi === DIZHI[(yIdx + TIANGAN.indexOf(yearGan)) % 12]) list.push("岁殿");
  // 【B920 废置】伏尸/剑锋旧并入太岁位，无锚——核查：《星学大成·剑锋大煞本干神》
  //  「四仲月前金位…乙辛丁巳癸阴干」为干神/月系，「伏尸卷舌栏干贯索四刑星宫度歌」
  //  为宫度星系；《五行精纪》【伏尸杀】为庚戌见甲戌组合系（B294 已实装）——均非
  //  年支=太岁位。按 B243/B260/B266 先例废置（留注不臆造）

  // 5. 六害
  const harmMap: Record<string, string> = { "子": "未", "丑": "午", "寅": "巳", "卯": "辰", "辰": "卯", "巳": "寅", "午": "丑", "未": "子", "申": "亥", "酉": "戌", "戌": "酉", "亥": "申" };
  if (harmMap[yearZhi] === palaceZhi || harmMap[dayZhi] === palaceZhi) list.push("六害");

  // 7. 劫杀（B923：年支或日支三合组→巳/寅/亥/申）
  if (inSanhe(["巳", "寅", "亥", "申"])) list.push("劫杀");

  // 7a. 灾煞（B923 补建，宫层原缺星）：三合局仲神对冲（申子辰→午、寅午戌→子、
  //  巳酉丑→卯、亥卯未→酉）；与 shensha_lib x024 sanhe:zaisha:year 及柱层
  //  getZaisha 同表（三面一致，B640）；旧宫层仅柱层/计分有灾煞，宫位面漏显。
  if (inSanhe(["午", "卯", "子", "酉"])) list.push("灾煞");

  // 7b. 天煞/地煞/岁煞（B272 四煞，通会 @91151 明文）：B501 宫层补齐——与 shensha_calc
  // B272 同源同表（B640 双计算器一致性）；天煞=劫+2 墓库（申组未寅组丑巳组辰亥组戌）/
  // 地煞=劫+5 墓库（申组戌寅组辰巳组未亥组丑）/岁煞=劫+3 本局长生位（申组申寅组寅
  // 巳组巳亥组亥）；三命篡局表异文（地煞劫+3/年煞劫+4）B65 先例不擅改；月煞马前版
  // 与 B264 养位系同名异法不混装（B628 法）。B923：补日支基准
  if (inSanhe(["未", "辰", "丑", "戌"])) list.push("天煞");

  if (inSanhe(["戌", "未", "辰", "丑"])) list.push("地煞");

  if (inSanhe(["申", "巳", "寅", "亥"])) list.push("岁煞");

  // 8. 勾神 & 绞杀（B924：性别感知）
  // 驾前系（B613 锚：张果例二/命理探源/神峰）：勾@位三(+3)、绞@位十(+9=−3)，年支基准、性别无关；
  // 通会系（L691）：「阳男阴女命前三辰为勾命后三辰为绞，阴男阳女命前三辰为绞命后三辰为勾」
  // ——两系在阳男阴女下重合（+3/−3），阴男阳女下互换。B924：提供 gender 时按通会判
  //   （与 lib x055/x056 custom:goushen/jiaoshen 对齐，B640）；未提供时沿用驾前默认
  //   （阳男阴女口径，向后兼容与 B613 守门一致）。
  const yangGanB924 = TIANGAN.indexOf(yearGan) % 2 === 0;
  const yangMaleB924 = gender === undefined
    ? true
    : (yangGanB924 && gender === 'male') || (!yangGanB924 && gender === 'female');
  const gouOff = yangMaleB924 ? 3 : -3;
  if (idx === (yIdx + gouOff + 12) % 12) list.push("勾神");
  // 绞杀（驾前第十位=天德卷舌同位）：B613 勘误（推翻 B257 off8 裁定）——B257 系把歌
  // 「九是白虎即天雄／天德绞杀卷舌忌」断行误读（绞杀明在第十行非第九行）；三重证据：
  // ①张果例二位序行链：天德@酉(+9)有行、卷舌/绞杀紧随「同前」继承=+9；②命理探源
  // 「十来卷舌福星宗」（福星=天德同位）+神峰流年星耀位序同构；③三命通会论勾绞
  // 「阳男阴女命前三辰为勾命后三辰为绞」=+3/-3 对冲，-3≡+9 与驾前十位重合——
  // 勾神+3/绞杀+9 对冲自洽；旧 off8 与天雄撞位且与卷舌/天德异位无锚废置
  if (idx === (yIdx - gouOff + 12) % 12) list.push("绞杀");
  // 驾前天德（位十，与月系天德同名异源）：B635 补建——张果驾前歌 L651「天德绞杀卷舌忌」
  // 位十明文+例二表天德行「酉戌亥子丑寅卯辰巳午未申」（子年@酉=位十）双源；
  // 宫层 Set 去重防月系撞名；计分不接（B521）
  if (idx === (yIdx + 9) % 12) list.push("天德");

  // 9. 华盖（B923：年支或日支三合组→辰/丑/戌/未）
  if (inSanhe(["辰", "丑", "戌", "未"])) list.push("华盖");

  // 10. 卦气：B262 勘误——张果星宗·卦气「卦气是天禄之余…壬甲从干乙癸坤戊坎丙艮震居庚
  // 辛巽己离丁兑位此系卦气八宫神以年干为主」+例文（甲生人亥上即是卦气宫/乙生人太阴在卯
  // 例「乙癸坤宫起从申上起乙逆数至卯得庚以庚居申申上为卦气」）+星学大成·定卦气「甲壬生
  // 人卦气在干乙癸生人卦气在坤六庚生人卦气在震六辛生人卦气在巽六丙生人卦气在艮六丁生人
  // 卦气在兊六戊生人卦气在坎六巳生人卦气在离」双源一致；星命总括三宫佐证（亥宫命壬甲人
  // 卦气/申宫命乙癸生人卦气/寅宫命艮丙生人卦气）+戌宫命「无禄马无卦气」反证（乾宫正位
  // 取亥不取戌）——卦气=年干纳甲八宫正位支（甲壬亥乙癸申丙寅丁酉戊子己午庚卯辛巳），
  // 旧月支三合季组（春申夏亥秋寅冬巳）全语料无锚废置
  const guaqiMap: Record<string, string> = {
    "甲": "亥", "壬": "亥", "乙": "申", "癸": "申",
    "丙": "寅", "丁": "酉", "戊": "子", "己": "午", "庚": "卯", "辛": "巳"
  };
  if (palaceZhi === guaqiMap[yearGan]) list.push("卦气");

  // 11. 卷舌
  if (idx === (yIdx - 3 + 12) % 12) list.push("卷舌");
  // 福星（驾前第十位=天德卷舌同位）：B634 补建——命理探源 L675「十来卷舌福星宗」
  // +神峰流年星耀 L1298「十是卷舌福星聪」双源明文（B613 勘误注记已引未实装）；
  // 计分不接（B521）
  if (idx === (yIdx - 3 + 12) % 12) list.push("福星");

  // 12. 吞陷：B611 勘误——三命通会 L714/源海子平同文吞陷煞歌「猪犬羊逢虎必伤猴蛇相会树头亡犬逢鸡子遭徒配赶蛇歌走远乡鼠见犬来须恶死马牛遇虎定相戕猴逢犬难廻避龙来龙上水中殃凡人若値临时日三合为灾仔细详【以年支为主】」逐字锚实装确定四句：
  // 亥戌未→寅（猪犬羊逢虎）、午丑→寅（马牛遇虎）、子→戌（鼠见犬来）、申→戌（猴逢犬难）；
  // 旧 map 子→戌/丑未…亥午（除子外全为+7位移）与歌诀仅鼠见犬一句吻合，无锚废置；
  // B629 倒装句式复验增补（B627 句式法迁移）：辰→辰（「龙来龙上水中殃」三命+神峰
  // 「龙来龙去」+精纪「龙上见龙波浪起船行须忌水中央」三源互证唯一自指读法）；
  // 酉→戌（三命/神峰「犬逢鸡子遭徒配」倒装=鸡子(酉子)逢犬戌+精纪「鼠鸡逐犬遭从厄」直陈双源）；
  // 余下歧义句保持不臆造（红线4）：蛇猴相会（申巳互见方向不唯一）、兔赶蛇（神峰「兔猴逢犬」
  // 内卯→戌自冲突、精纪单源卯→巳）、牛到牛宫（精纪异本单源丑→丑与三命双源丑→寅源流差异）；
  // 注：三命通会另「吞啖乃倒食之神」系干系同名词，与支系吞陷煞分野。
  const tunxianMap: Record<string, string[]> = {
    "亥": ["寅"], "戌": ["寅"], "未": ["寅"],
    "午": ["寅"], "丑": ["寅"],
    "子": ["戌"], "申": ["戌"], "酉": ["戌"],
    "辰": ["辰"],
  };
  if (tunxianMap[yearZhi]?.includes(palaceZhi)) list.push("吞陷");

  // 13. 咸池（B923：年支或日支三合组→酉/午/卯/子）
  if (inSanhe(["酉", "午", "卯", "子"])) list.push("咸池");

  // 14. 唐符（禄前七位=飞刃宫，年干系）：B258 勘误——张果星宗「唐符又名飞刃」+十干
  // 例文全表（甲禄寅酉为飞刃唐符戌为国印…癸禄子未为飞刃唐符申为国印，唐符=阳刃对冲、
  // 国印=唐符+1；歌诀「禄前八位」以禄计首位故酉=第八自洽）——旧年支+8 无锚废置
  const tangfuMap: Record<string, string> = { "甲": "酉", "乙": "戌", "丙": "子", "丁": "丑", "戊": "子", "己": "丑", "庚": "卯", "辛": "辰", "壬": "午", "癸": "未" };
  if (tangfuMap[yearGan] === palaceZhi) list.push("唐符");

  // 15. 国印
  const guoyinMap: Record<string, string> = { "甲": "戌", "乙": "亥", "丙": "丑", "丁": "寅", "戊": "丑", "己": "寅", "庚": "辰", "辛": "巳", "壬": "未", "癸": "申" };
  if (guoyinMap[yearGan] === palaceZhi || guoyinMap[dayGan] === palaceZhi) list.push("国印");

  // 16. 地耗（月系：寅月起酉顺行六支酉亥丑卯巳未循环）：B617 勘误——张果星宗地耗歌
  // 「正七二八酉亥宫，三九四十丑卯同，五十一月临巳上，六十二月丑未中」+例二表「地耗：
  // 酉亥丑卯巳未」循环双处同文（六十二月从表未，歌「丑未中」丑字从表判衍）；神峰雷霆煞
  // 同型旁证系月建起例；旧「年支+7」无锚且系别错置废置
  {
    const dihaoMap: Record<string, string> = { "寅": "酉", "卯": "亥", "辰": "丑", "巳": "卯", "午": "巳", "未": "未", "申": "酉", "酉": "亥", "戌": "丑", "亥": "卯", "子": "巳", "丑": "未" };
    if (dihaoMap[monthZhi] === palaceZhi) list.push("地耗");
  }

  // 17. 地解（年系六阴位：子丑→未 寅卯→申 辰巳→酉 午未→戌 申酉→亥 戌亥→午）
  // B240 对拍勘误——协纪辨方书·歷例「地解以子丑年在未寅卯年在申辰巳年在酉午未年在戌
  // 申酉年在亥戌亥年在午，只居六阴之地」+张果星宗流年表「未未申申酉酉戌戌亥亥午午」
  // 双源逐字一致；旧「月支系不规则映射」无古籍锚（仅子未/亥午两端重合）废置
  const dijiePos = [7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 6, 6][yIdx];
  if (idx === dijiePos) list.push("地解");

  // 17b. 天解（戌起子年逆数=(10−年支)%12，与血刃/浮沉同位）：B240 补建——星学大成歌
  // 「血刃浮沉及解神戌上分明」+张果星宗表「戌酉申未午巳辰卯寅丑子亥」双源，
  // 紫微年解（B235）同式互证；协纪·歷例择日系「辰起顺轮」变体不采（体系独立注记）
  if (idx === (10 - yIdx + 12) % 12) list.push("天解");

  // 18. 地雌（驾前三位=丧门同位）：B257 勘误——张果星宗驾前神杀歌「丧门地雌孝服来」
  // +「地雌即丧门」+「地雌对宫为天雄」（对宫=白虎位）三点自洽；旧劫煞对冲无锚废置；
  // B632 补齐孝服/地丧：孝服（张果驾前歌位三第三别名）+地丧（命理探源 L674/神峰 L1298
  // 流年十二星歌「三是丧门并地丧」双源+探源例「寅起丧门地丧」直陈）——位3 四别名链
  // （丧门/地雌/孝服/地丧）齐发；计分不接（B521）
  if (idx === (yIdx + 2) % 12) {
    list.push("地雌");
    list.push("孝服");
    list.push("地丧");
  }

  // 19. 大杀（岁三合旺位=将星：申子辰→子、巳酉丑→酉、寅午戌→午、亥卯未→卯）：B250 勘误
  // ——协纪引明时总要「子年起子逆行四仲」+考原逐位明文（大煞子年在子丑年在酉寅年在午
  // 卯年在卯辰年又在子…）+曹震圭「岁三合五行建旺之辰将星之位刺史之象」；旧三合墓位
  // （戌辰未丑）无锚（恰为豹尾位）废置；B637 注记曾判例三大杀行同名异煞分野，
  // B647 修正：例三行实系果老大煞歌年支系（见 19b 三源补建）
  if ((["申", "子", "辰"].includes(yearZhi) && palaceZhi === "子") ||
      (["巳", "酉", "丑"].includes(yearZhi) && palaceZhi === "酉") ||
      (["寅", "午", "戌"].includes(yearZhi) && palaceZhi === "午") ||
      (["亥", "卯", "未"].includes(yearZhi) && palaceZhi === "卯")) list.push("大杀");

  // 19b. 大煞（果老系，B647 补建，B637 结论修正）：张果星宗·大煞歌逐字
  //  「大煞子人先是猴，丑鸡寅犬问来由。卯蛇辰午巳逢未，午虎未兔申龙头。
  //  酉猪戌鼠难回避，循环亥上却逢牛」（子申丑酉寅戌卯巳辰午巳未申辰酉亥戌子亥丑）
  //  +《星学大成》「飞廉煞一名大煞歌」同歌逐字（第二独立源）+张果例三大杀行
  //  「申酉戌巳午未寅卯辰亥子丑」年支横取逐位全合（第三源）——B637 曾误判
  //  「单表源无歌诀佐证」，实同文件歌诀在 L578-584 遗漏；自注「大煞即飞廉」。
  //  与协纪三合旺位系（19.）同名异源并存（B628 分野法）；撞位（丑年酉/未年卯）
  //  Set 去重保护；果老系非协纪系，计分不另接。
  if (palaceZhi === ["申", "酉", "戌", "巳", "午", "未", "寅", "卯", "辰", "亥", "子", "丑"][DIZHI.indexOf(yearZhi)]) list.push("大煞");

  // 20. 大耗 (岁破，相冲)
  if (idx === (yIdx + 6) % 12) {
    list.push("大耗");
    // 岁破（驾前七位别名）：B635 补建——张果驾前歌「岁破大耗阑干并」+探源「七见岁破
    // 与大耗」+张果例二表岁破行「午未申酉戌亥子丑寅卯辰巳」（子年@午=位七）三源；
    // 计分不接（B521）
    list.push("岁破");
  }

  // 21. 天厄（驾前八位=暴败同位）：B257 勘误——张果星宗驾前神杀歌「八为暴败天厄至」
  // +星学大成「暴败以子年加未顺数」（子年未=+7 交叉验证位序）；旧劫煞同位无锚废置
  if (idx === (yIdx + 7) % 12) {
    list.push("天厄");
    // 暴败（驾前八位主星名）：B636 补建——张果驾前歌「八为暴败天厄至」+探源「八临
    // 暴败天厄宫」+神峰「八是暴败天厄同」+张果例二表暴败行「未申酉戌亥子丑寅卯辰巳午」
    // （子年@未=位八）四源；与七政驾前表主星名（暴败）跨系一致；计分不接（B521）
    list.push("暴败");
  }

  // 22. 天厨：B263 勘误——张果星宗·天厨歌「天厨甲乙巳午丙在子丁戊巳午己申储庚落
  // 寅中辛寻午壬厨居酉癸临猪」+例文双条（甲生人逢巳甲食丙丙禄在巳/乙生人逢午乙食丁
  // 丁禄居午）+星学大成同文——十干表（甲巳乙午丙子丁巳戊午己申庚寅辛午壬酉癸亥），
  // 取年干/日干禄位（以日为主年并参）；旧表丙巳丁午戊午己未庚亥辛子壬寅癸卯
  // 8 干与歌诀不符（丙应在子非巳、丁应在巳非午、戊应在午合、己应在申非未、庚应在寅
  // 非亥、辛应在午非子、壬应在酉非寅、癸应在亥非卯）无锚废置
  const tianchuMap: Record<string, string> = { "甲": "巳", "乙": "午", "丙": "子", "丁": "巳", "戊": "午", "己": "申", "庚": "寅", "辛": "午", "壬": "酉", "癸": "亥" };
  if (tianchuMap[yearGan] === palaceZhi || tianchuMap[dayGan] === palaceZhi) list.push("天厨");

  // 23. 天哭（年系镜像：午起子年逆数=(6−年支)%12）
  // B238 勘误：《张果星宗》流年神煞「天哭以子年加午逆数」（L429）+《星学大成》
  // 「天哭还从午上寻…逆认地支」（L495）+ 八字通行查法「子年见午月…亥年见未月」
  // 三源同一映射；张果表未年「寅」系抄讣（未年应亥，同表后三值戌酉申未与公式吻合）；
  // 旧「午−月支+时支」无古籍锚废置（疑紫微天哭参数误植）
  const cryIdx = (DIZHI.indexOf("午") - yIdx + 12) % 12;
  if (idx === cryIdx) list.push("天哭");

  // 24. 天喜 (对冲支前一位)
  if (idx === (21 - yIdx) % 12) list.push("天喜");

  // 25. 天德（四维支值月）：B259 死代码清理——宫位无干，干值八月与支宫比较永假
  // （干值月由 shensha_calc monthgan:tiande 判定）；仅存维值四键
  const tiandeMap: Record<string, string> = { "卯": "申", "午": "亥", "酉": "寅", "子": "巳" };
  if (tiandeMap[monthZhi] === palaceZhi) list.push("天德");

  // 26. 天狗 (太岁后二辰)
  if (idx === (yIdx - 2 + 12) % 12) list.push("天狗");

  // 27. 天空（驾前二位）：B257 勘误——驾前神杀歌「二为天空仍可畏」+位序四重锚（岁破
  // 对冲位七=off6、丧门位三=off2 B237、白虎位九=off8 B242、暴败子年加未位八=off7）
  // 判定歌以驾位为一（位 N=驾前 N−1）；旧前二辰（=丧门位互窜）废置
  if (idx === (yIdx + 1) % 12) {
    list.push("天空");
    // 太阳（驾前二位别名）：B635 补建——命理探源 L675「二曰太阳并天空」+神峰流年星耀
    // L1298「二曰太阳并天空」双源+探源例「丑起太阳、天空」直陈；计分不接（B521）
    list.push("太阳");
  }

  {
    const dihaoMap: Record<string, string> = { "寅": "酉", "卯": "亥", "辰": "丑", "巳": "卯", "午": "巳", "未": "未", "申": "酉", "酉": "亥", "戌": "丑", "亥": "卯", "子": "巳", "丑": "未" };
    if (dihaoMap[monthZhi] === palaceZhi) list.push("地耗");
  }

  // 28. 天耗（月系：寅月起子顺行六支子寅辰午申戌循环，又名雷霆杀）：B617 勘误——
  // 张果星宗天耗歌「正七二八子寅方，三九四十辰午当，五十一申」+例二表「天耗：子寅辰午申戌」
  // 循环+神峰雷霆煞「正七二八子寅方三九四十辰午当五十一申六二戌」三源同文；
  // 旧「大耗同位=年支+6」无锚且系别错置废置
  {
    const tianhaoMap: Record<string, string> = { "寅": "子", "卯": "寅", "辰": "辰", "巳": "午", "午": "申", "未": "戌", "申": "子", "酉": "寅", "戌": "辰", "亥": "午", "子": "申", "丑": "戌" };
    if (tianhaoMap[monthZhi] === palaceZhi) list.push("天耗");
  }

  // 29. 天贵（天官贵人）：B925 勘误——《三车一览·论天官贵人》歌十干逐位（甲未/乙辰/丙巳/丁寅/
  //  戊卯/己酉/庚亥/辛申/壬戌/癸午）+起例「以本旬遁得支元」（甲人以辛为官星，旬遁辛未→未）；
  //  旧用天乙位（tianyiGans）无据（与天乙重复），lib 旧表为「天乙首字参考表」亦无据——
  //  本批两面同换锚（日干查，与 lib base 日干一致）。
  const tianguanMap: Record<string, string> = { "甲": "未", "乙": "辰", "丙": "巳", "丁": "寅", "戊": "卯", "己": "酉", "庚": "亥", "辛": "申", "壬": "戌", "癸": "午" };
  if (palaceZhi === tianguanMap[dayGan]) list.push("天贵");

  // 30. 天雄（驾前九位=白虎同位）：B257 勘误——驾前神杀歌「九是白虎即天雄」+「天雄
  // 即白虎」明文；「岁驾前三宫为天雄九宫为地雌」系传抄互换讹（与即白虎/即丧门/对宫
  // 三点矛盾）以多数自洽仲裁；旧前四辰无锚废置
  if (idx === (yIdx + 8) % 12) list.push("天雄");

  // 31. 孤虚
  const emptyZhis = getGanzhiEmpty(yearGan, yearZhi);
  const emptyOpposites = emptyZhis.map(z => DIZHI[(DIZHI.indexOf(z) + 6) % 12]);
  if (emptyOpposites.includes(palaceZhi)) list.push("孤虚");

  // 32. 孤辰
  if (["寅", "卯", "辰"].includes(yearZhi) && palaceZhi === "巳") list.push("孤辰");
  else if (["巳", "午", "未"].includes(yearZhi) && palaceZhi === "申") list.push("孤辰");
  else if (["申", "酉", "戌"].includes(yearZhi) && palaceZhi === "亥") list.push("孤辰");
  else if (["亥", "子", "丑"].includes(yearZhi) && palaceZhi === "寅") list.push("孤辰");

  // 33. 寡宿
  if (["寅", "卯", "辰"].includes(yearZhi) && palaceZhi === "丑") list.push("寡宿");
  else if (["巳", "午", "未"].includes(yearZhi) && palaceZhi === "辰") list.push("寡宿");
  else if (["申", "酉", "戌"].includes(yearZhi) && palaceZhi === "未") list.push("寡宿");
  else if (["亥", "子", "丑"].includes(yearZhi) && palaceZhi === "戌") list.push("寡宿");

  // 34. 将星（B923：年支或日支三合组→子/酉/午/卯）
  if (inSanhe(["子", "酉", "午", "卯"])) list.push("将星");

  // 35. 小耗（驾前第六位=死符同位）：B614 勘误——B257 修复不彻底遗留：L1276 死符勘误注记明引
  // 「小耗与死符同位」三重锚（驾前歌「死符小耗月德具」位六+协纪明时总要+曹震圭例），
  // 张果例二月德@巳(+5)有位序行、死符/小耗无行随之；神峰「六是死符小耗攻」+命理探源
  // 「六逢死符小耗从」+紫微岁前小耗=岁建+5（B232 锁）四重同向；旧 -1 无锚且与病符
  // （驾前十二/off11≡-1）撞位废置
  if (idx === (yIdx + 5) % 12) list.push("小耗");
  // 驾前月德（位六）：B633 补建——张果驾前神杀歌 L647「死符小耗月德具」逐字；
  // 双源注记：张果驾前歌 L647+例二表月德行「巳午未申酉戌亥子丑寅卯辰」（子年@巳=位六）
  // （B635 升级：初判单源，例二表佐证在案）；与月例月德同名
  // 异系（此年支位六、彼月支月例），宫层 Set 去重兼防同宫双源撞位
  if (idx === (yIdx + 5) % 12) list.push("月德");

  // 36. 岁合 (六合太岁)
  const sixHarmonies: Record<string, string> = { "子": "丑", "丑": "子", "寅": "亥", "亥": "寅", "卯": "戌", "戌": "卯", "辰": "酉", "酉": "辰", "巳": "申", "申": "巳", "午": "未", "未": "午" };
  if (sixHarmonies[yearZhi] === palaceZhi) list.push("岁合");

  // 39. 年符 (岁前四辰)
  if (idx === (yIdx + 4) % 12) list.push("年符");

  // 40. 披头（辰起子年逆数=(4−年支)%12）：B239 对拍勘误——星学大成「披头以子年加辰逆数」
  // 明文+张果星宗流年表「辰卯寅丑子亥戌酉申未午巳」同式；旧「年支+4」辰起顺行无锚废置
  if (idx === (4 - yIdx + 12) % 12) list.push("披头");

  // 41. 擎天：B260 移除混植——张果星宗·地支吉凶星例四+星学大成正文「擎天属火游奕属水，
  // 数以六十花甲隔节布于十宫起于子终于卯而丑寅不与未申飞变」系干支组合系（逐旬干支配宫，
  // 非年支 offset），张果表分组脱文无完整律可校（戌组9个vs余组10个、未组仅5个），
  // 旧「年支+3」无锚废置；待得完整古本表后重建（红线4 defer，不动组合表）

  // 42. 文昌
  const wenchangMap: Record<string, string> = { "甲": "巳", "乙": "午", "丙": "申", "丁": "酉", "戊": "申", "己": "酉", "庚": "亥", "辛": "子", "壬": "寅", "癸": "卯" };
  if (wenchangMap[yearGan] === palaceZhi || wenchangMap[dayGan] === palaceZhi) list.push("文昌");

  // 43. 斗杓（月建所在辰=月扶）：B255 勘误——星学大成「茍人生安命身应在斗杓所指之辰
  // 名为月扶斗杓如正月生人安身在寅二月生人安身在卯三月生人安命在辰皆为此格」（斗杓
  // 随月建而转）；旧年支+5 无锚废置（斗杓系月系非年系）
  if (palaceZhi === monthZhi) list.push("斗杓");

  // 43b. 斗标：B261 新增——张果星宗·诸星起例「斗标者北斗之柄也…月建宫中起戌时亥时便向
  // 次宫移顺行只喜临官禄」「以戌时加月建顺数至生时为是」+正文三例全合（戊寅正月巳时生
  // 命坐酉/甲戌十月丑时生寅上立命/正月卯时生顺数至未）：斗标宫=月建宫+(时支−戌)mod12，
  // 时干支组合系独立于斗杓月扶格（B255）；张果问答「斗杓之地安身立命为富贵之良」例文
  // 「值斗杓」与十干起例「斗标」互见，引擎以斗标名安放斗杓名守月扶格避免同名互窜
  if (idx === (mIdx + ((hIdx - 10 + 12) % 12)) % 12) list.push("斗标");

  // 44. 月廉（正月起申顺数至生月）：B256 勘误——张果星宗·月廉歌「月廉正月起于申顺
  // 数至本生」+月建吉凶星例表（正申二酉三戌四亥五子六丑七寅八卯九辰十巳冬午腊未）
  // +正文例「正月生廉在申以水为廉主」三重锚；旧年支+2 无锚废置（月系非年系）
  const mIdxB = ["寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑"].indexOf(monthZhi);
  if (idx === (8 + mIdxB) % 12) list.push("月廉");

  // 45. 月杀
  if (["寅", "午", "戌"].includes(monthZhi) && palaceZhi === "丑") list.push("月杀");
  else if (["申", "子", "辰"].includes(monthZhi) && palaceZhi === "未") list.push("月杀");
  else if (["亥", "卯", "未"].includes(monthZhi) && palaceZhi === "戌") list.push("月杀");
  else if (["巳", "酉", "丑"].includes(monthZhi) && palaceZhi === "辰") list.push("月杀");

  // 46. 月符（正月起午顺数至生月）：B256 勘误——张果星宗「月符即月官符也以午起为首
  // 顺数轮宫走遇住生月中」+月建吉凶星例表（正午二未…腊巳）；旧年支+1 无锚废置
  if (idx === (6 + mIdxB) % 12) list.push("月符");

  // 47. 死符（岁前五辰=小耗同位）：B257 勘误——驾前神杀歌「死符小耗月德具」位六
  // +协纪·明时总要「常居岁前五辰」+曹震圭太岁自絶例+「小耗与死符同位」三重锚；
  // 旧岁后五辰（=天厄暴败位互窜）废置
  if (idx === (yIdx + 5) % 12) list.push("死符");

  // 48. 注受（逐月表：正子二亥三戌四酉五戌六亥七子八丑九寅十卯冬寅腊丑）：B256 勘误
  // ——张果星宗·月建吉凶星例表注受行（星宗系月表非年系）；旧年支+1 无锚废置（与月符
  // 旧公式同式永同宫互窜）
  const zhushou = ["子", "亥", "戌", "酉", "戌", "亥", "子", "丑", "寅", "卯", "寅", "丑"];
  if (idx === DIZHI.indexOf(zhushou[mIdxB])) list.push("注受");

  // 48b. 月德（月例：正月起巳顺行）：B633 补建——张果星宗·月建吉凶星例表月德行
  // 「月德：主化凶，巳午未申酉戌亥子丑寅」逐字（与月廉/月符/注受同表同源，B256/B628
  // 锁面同法）；正巳二午三未四申五酉六戌七亥八子九丑十寅冬卯腊辰；计分不接（B521）
  const yuedeYueli = ["巳", "午", "未", "申", "酉", "戌", "亥", "子", "丑", "寅", "卯", "辰"];
  if (idx === DIZHI.indexOf(yuedeYueli[mIdxB])) list.push("月德");

  // 48c. 月例天德（月建：正月起酉顺行）：B635 补建——张果星宗·月建吉凶星例表天德行
  // L783「天德：能化煞，酉戌亥子丑寅卯辰巳午未申」逐字（与月例月德同表同源，B633
  // 同法）；与柱/宫层四孟月天德（tiandeMap2，子平系）同名异源，Set 去重；计分不接
  const tiandeYueli = ["酉", "戌", "亥", "子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申"];
  if (idx === DIZHI.indexOf(tiandeYueli[mIdxB])) list.push("天德");

  // 49. 浮沉（戌起子年逆数=(10−年支)%12，与血刃同列）：B239 对拍勘误——星学大成歌
  // 「血刃浮沉及解神戌上分明」+张果星宗流年表「戌酉申未午巳辰卯寅丑子亥」同式；
  // 旧「三合局亡神同位」无浮沉古籍锚（亡神另有本条），废置
  if (idx === (10 - yIdx + 12) % 12) list.push("浮沉");

  // 50. 游奕：B260 移除混植——张果「已上皆是擎天之位游奕对宫」=擎天对宫（干支组合系，
  // 与擎天同源同废）；旧「年支+11」恰为+3 对冲故永同擎天不独立，无锚废置同上 defer

  // 50b. 龙德（B998 补建，跨系对拍发现之缺口）：年支 + 7（驾前第八位）；
  //   八字驾前十二神序列（B232 注记：太岁·太阳·丧门·太阴·官符·死符·岁破·龙德·白虎·
  //   福德·天狗·吊客）唯此星此前两处皆缺；紫微《全书》岁前十二神亦列龙德且同位 ⇒ 互证。
  if (idx === (yIdx + 7) % 12) list.push("龙德");

  // 51. 天乙贵人（B926 补建；B945 基准对齐）：宫层原缺该星（旧以「玉贵」复用天乙位充当，实为张冠李戴）。
  //  《三命通会·论天乙贵人》「甲戊庚牛羊…」歌诀表体三面一致；**基准**方面：lib j001 声明
  //  为「年干·日干」（原文 daygan 实现与声明不符 → B945 修为 ganmap:tianyi:both），柱层为
  //  getTianyi(dayGan)+getTianyi(yearGan)（双基准）→ 宫层于 B926 曾按旧 lib 单基准实现，
  //  B945 随 lib 对齐为**双基准**以保 B640 三面一致（双基准为单基准超集，不减少既有命中）。
  const tianyiMap: Record<string, string[]> = { "甲": ["丑", "未"], "戊": ["丑", "未"], "庚": ["丑", "未"], "乙": ["子", "申"], "己": ["子", "申"], "丙": ["亥", "酉"], "丁": ["亥", "酉"], "壬": ["卯", "巳"], "癸": ["卯", "巳"], "辛": ["午", "寅"] };
  if ((tianyiMap[dayGan] ?? []).includes(palaceZhi) || (tianyiMap[yearGan] ?? []).includes(palaceZhi)) list.push("天乙贵人");

  // 52. 玉贵（天乙贵人阴贵位/玉堂贵人）：B926 勘误——旧复用天乙双位（tianyiGans）使
  //  玉贵≡天乙贵人（完全重复无据）；lib GAN_MAP.yugui 自注「参考表 = 玉堂贵人」
  //  （甲未/乙申/丙酉/丁亥/戊丑/己子/庚丑/辛寅/壬卯/癸巳 = 天乙第二支/阴贵位）。
  //  本批宫层对齐 B627 语料定案之玉堂诀（阴贵/夜贵表）：甲丑/乙子/丙亥/丁酉/戊未/己申/
  //  庚未/辛午/壬巳/癸卯（日干查，与 lib base 一致）——旧 lib 表实为昼贵（误标）同批勘误。
  const yuguiMap: Record<string, string> = { "甲": "丑", "乙": "子", "丙": "亥", "丁": "酉", "戊": "未", "己": "申", "庚": "未", "辛": "午", "壬": "巳", "癸": "卯" };
  if (palaceZhi === yuguiMap[dayGan]) list.push("玉贵");

  // 52. 病符 (太岁后一辰)
  if (idx === (yIdx - 1 + 12) % 12) list.push("病符");

  // 53. 的杀（一名破碎煞；四仲巳/四孟酉/四季丑）：B616 勘误——星学大成「论的煞一名破碎煞」
  // 「子午卯酉的在巳，寅申巳亥的在酉，辰戌丑未的在丑」+张果例三「的杀：主破败，已丑酉…」
  // 循环（子→巳丑→丑寅→酉…）+破碎「同上」+张果星宗的杀诗「子午卯酉蛇头问口，寅申巳亥
  // 鸡头粉碎，辰戌丑未牛头大忌，又谓之破碎」+神峰太白星条同表——四源同向；旧「劫煞对冲」
  // 无古籍锚且四组与亡神（同文件 L1038）全同自我复制废置；破碎煞同型未实装待办登记
  if (["子", "午", "卯", "酉"].includes(yearZhi) && palaceZhi === "巳") list.push("的杀");
  else if (["寅", "申", "巳", "亥"].includes(yearZhi) && palaceZhi === "酉") list.push("的杀");
  else if (["辰", "戌", "丑", "未"].includes(yearZhi) && palaceZhi === "丑") list.push("的杀");

  // 54. 禄神/禄勋（B927 补建）：宫层旧仅有别名「禄勋」（且取年干+日干）；lib j010 禄神（日干，score 7）
  //  为主条，j011 禄勋 = `alias:禄神`（随主神煞）——本批宫层补主名「禄神」并把两者均收窄为日干
  //  查（通会「禄者日干临官之地」，与柱层 getLu(dayGan) 及 lib base 一致，B640）。
  if (LU_MAP[dayGan] === palaceZhi) { list.push("禄神"); list.push("禄勋"); }

  // 54b. 流霞（日干查）：B928 宫层补建——lib x0xx custom:liuxia（B268 单源：神峰通考 L83664 凶神类
  //  歌「甲鸡乙犬丙羊加，丁是猴乡戊见蛇，己马庚龙辛逐兔，壬猪癸虎是流霞」→ 甲酉/乙戌/丙未/
  //  丁申/戊巳/己午/庚辰/辛卯/壬亥/癸寅）；通会/探源/蓝台/三车零出现→单源只安放不计分（B236 先例）；
  //  旧仅计分面有、宫位面漏显。
  const liuxiaMap: Record<string, string> = { "甲": "酉", "乙": "戌", "丙": "未", "丁": "申", "戊": "巳", "己": "午", "庚": "辰", "辛": "卯", "壬": "亥", "癸": "寅" };
  //  基准：岁干查（B268「岁干查四柱地支」；神峰歌以年干起）——与 lib custom:liuxia 同基准。
  if (palaceZhi === liuxiaMap[yearGan]) list.push("流霞");

  // 54c. 红艳煞（日干查）：B928 宫层补建——lib GAN_MAP.hongyan（甲午/乙申/丙寅/丁未/戊辰/己辰/
  //  庚戌/辛酉/壬子/癸申）；旧仅计分面有、宫位面漏显。
  const hongyanMap: Record<string, string> = { "甲": "午", "乙": "申", "丙": "寅", "丁": "未", "戊": "辰", "己": "辰", "庚": "戌", "辛": "酉", "壬": "子", "癸": "申" };
  if (palaceZhi === hongyanMap[dayGan]) list.push("红艳煞");

  // 54d. 元辰（大耗，阳男阴女冲前一位/阴男阳女冲后一位）：B928 宫层补建——
  //  《五行精纪》【论元辰】烛神经「阳男阴女在冲前一位支辰，阴男阳女在冲后一辰」+三命钤例证
  //  （甲子生男→乙未）+常术口诀；与 lib x041 custom:yuanchen 同规则（B915）；宫层
  //  gender 参由 B924 引入——未提供时按阳男口径（与 B924 驾前默认律一致）。
  {
    const chong = CLASH_MAP[yearZhi];
    if (chong) {
      const yangGanYC = TIANGAN.indexOf(yearGan) % 2 === 0;
      const yangMaleYC = gender === undefined ? true : (yangGanYC && gender === 'male') || (!yangGanYC && gender === 'female');
      const ci = DIZHI.indexOf(chong);
      if (ci >= 0 && palaceZhi === DIZHI[(ci + (yangMaleYC ? 1 : -1) + 12) % 12]) list.push("元辰");
    }
  }

  // 55. 空亡
  if (emptyZhis.includes(palaceZhi)) list.push("空亡");

  // 56. 紫微：B619 无锚废置（B243 先例）——张果/星学大成/三命/神峰/命理探源/协纪全库
  // 无年支系紫微位表（仅紫微垣天文/紫微四辅格/紫微岁前三字非位表）；旧 +10 与
  // 吊客/天狗（B257 锁 +10）撞位且无评分/文案消费端；若后续取得流年紫微
  // 古本位表再实装（登记待办）

  // 57. 红鸾
  if (idx === (15 - yIdx) % 12) list.push("红鸾");

  // 59. 血刃（戌起子年逆数=(10−年支)%12）：B239 对拍勘误——星学大成歌「血刃…戌上分明」
  // +张果星宗表「戌酉申未午巳辰卯寅丑子亥」；旧「年支+7」未起顺行无锚废置
  if (idx === (10 - yIdx + 12) % 12) list.push("血刃");

  // 60. 解神
  const jieshenMap: Record<string, string> = { "寅": "申", "卯": "申", "辰": "亥", "巳": "亥", "午": "寅", "未": "寅", "申": "巳", "酉": "巳", "戌": "寅", "亥": "寅", "子": "巳", "丑": "巳" };
  if (jieshenMap[monthZhi] === palaceZhi) list.push("解神");

  // 61. 豹尾（黄幡三合墓对冲=[10,7,4,1][年支%4]）：B239 对拍勘误——协纪辨方书·广圣历
  // 「黄幡：寅午戌岁在戌，申子辰岁在辰，亥卯未岁在未，巳酉丑岁在丑」+乾坤宝典
  // 「豹尾常居黄幡对冲」，按语四组（官符/白虎/太岁系）全自洽；张果表寅卯组
  // 「未/戌」系抄讣（寅年应戌属寅午戌火局墓）；旧「年支-3」无锚废置
  if (idx === [10, 7, 4, 1][yIdx % 4]) list.push("豹尾");

  // 61b. 黄幡（豹尾对冲=[4,1,10,7][年支%4]，B648 补建）：协纪辨方书·广圣历逐字
  //  「黄幡：寅午戌岁在戌，申子辰岁在辰，亥卯未岁在未，巳酉丑岁在丑」+张果例四表
  //  黄旛行「辰丑未戌…」循环（寅午戌/亥卯未两组与协纪互错系抄讣，B239 判例在案）
//  +「豹尾常居黄幡对冲」互证；旧仅豹尾实装黄幡无 push（显示缺口）。计分不另接。
  if (idx === [4, 1, 10, 7][yIdx % 4]) list.push("黄幡");

  // 62. 贯索（驾前四位=勾神同位）：B612 勘误——驾前神杀歌「四为贯索勾神虑」+星学大成
  // 「四太隂贯索勾绞具」+命理探源古歌「四是勾绞贯索同」三源同位；张果星宗 L1214 命例
  // 实证「壬申生人…勾绞亡神贯索在亥」（申+3=亥）+地支吉凶星例贯索表首列卯（子年位）；
  // 与紫微岁前十二神贯索（岁建+3，B232 锁）同位同构；旧 +4 与官符撞位、仅勾神同句歌诀
  // 却差一位，无锚废置（B239 「贯索复核一致」系漏核）
  if (idx === (yIdx + 3) % 12) list.push("贯索");

  // 63. 阑干 (岁破同位)
  if (idx === (yIdx + 6) % 12) list.push("阑干");

  // 64. 阳刃（B948 基准收敛）：旧为「年干或日干」双基准（宫层孤例——B923 曾引其为双基准先例，
  //  但仅属对既有行为的描述，未经裁定）。羊刃系**禄前一辰**按干定表（《三命通会·论羊刃》
  //  L660「羊刃常居禄前一辰…卯者甲之正位…」），三面中柱层与计分库 x019 均取**日干**
  //  （通行「日主羊刃」），且跨系统锁 b564 要求八字羊刃表 ≡ 紫微擎羊表（皆日干系）
  //  → 宫层收敛为**日干**单基准，消除「宫盘显示阳刃而计分不认」的 B640 不一致。
  if (YANG_REN_MAP[dayGan] === palaceZhi) list.push("阳刃");

  // 65. 飞刃（B948 基准收敛）：旧为「年干或日干」双基准，而计分库 x022 飞刃为**日干**
  //  （`custom:feiren` = 羊刃之冲）→ 同名异基准（B640 不一致）。收敛为**日干**；
  //  张果系的年干同名表沿用「唐符」（见 #14，B628 同名异源并存），不重复推入「飞刃」。
  const checkFeiRen = (gan: string): string => {
    const yr = YANG_REN_MAP[gan];
    if (!yr) return "";
    return DIZHI[(DIZHI.indexOf(yr) + 6) % 12];
  };
  if (checkFeiRen(dayGan) === palaceZhi) list.push("飞刃");

  // 66. 飞廉（岁系）：B918 勘误——旧 (年支+4) **无锚**且与三源表全不符合。
  // 协纪辨方书·广圣历「子年在申丑年在酉寅年在戌卯年在巳辰年在午巳年在未午年在寅
  //  未年在卯申年在辰酉年在亥戌年在子亥年在丑也」逐位明文；与 B647 已实装之果老
  //  大煞歌同表（张果星宗·大煞歌同表+《星学大成》「飞廉煞一名大煞歌」+张果例三
  //  表三源，自注「大煞即飞廉」）——飞廉与大煞同位（岁系与驾前系 B634 位9 别名
  //  同名异源并存，张果版本差异在案）。计分不另接同大煞
  if (palaceZhi === ["申", "酉", "戌", "巳", "午", "未", "寅", "卯", "辰", "亥", "子", "丑"][yIdx]) list.push("飞廉");

  // 67. 驿马
  if (palaceZhi === getYima(yearZhi) || palaceZhi === getYima(dayZhi)) {
    list.push("驿马");
  }

  // 67b. 攀鞍（驿马后一辰）：B927 宫层补建——《三命通会》L525「驿马后一辰为攀鞍，喻人乘马须加鞍也」
  //  +神峰 L1293 马前序列+珞琊子「攀鞍践禄者佩印乘轩」；位表申子辰马寅→丑、寅午戌马申→未、
  //  巳酉丑马亥→戌、亥卯未马巳→辰（与柱层 getPanAn B630 同表同基准：年支或日支，B640）。
  if (inSanhe(["丑", "戌", "未", "辰"])) list.push("攀鞍");

  // 67c. 金舆（禄神顺移两位）：B927 宫层补建——lib j016 ganmap:jinyu:daygan（甲辰/乙巳/丙未/
  //  丁申/戊未/己申/庚戌/辛亥/壬丑/癸寅，日干查）；旧宫层仅柱层/计分有金舆、宫位面漏显。
  const jinyuMap: Record<string, string> = { "甲": "辰", "乙": "巳", "丙": "未", "丁": "申", "戊": "未", "己": "申", "庚": "戌", "辛": "亥", "壬": "丑", "癸": "寅" };
  if (palaceZhi === jinyuMap[dayGan]) list.push("金舆");

  // 68. 黄幡（三合墓：申子辰→辰 寅午戌→戌 巳酉丑→未 亥卯未→丑）
  // B241 对拍勘误——协纪辨方书·广圣历「黄幡者寅午戌岁在戌申子辰岁在辰亥卯未岁在未
  // 巳酉丑岁在丑」+曹震圭「岁君安居之位华盖也故取三合五行墓辰」明文；旧表恰好各局
  // 写成对冲位（与豹尾互为镜像混淆，按语「豹尾常居黄幡对冲」反证），废置
  if (["申", "子", "辰"].includes(yearZhi) && palaceZhi === "辰") list.push("黄幡");
  else if (["寅", "午", "戌"].includes(yearZhi) && palaceZhi === "戌") list.push("黄幡");
  else if (["巳", "酉", "丑"].includes(yearZhi) && palaceZhi === "丑") list.push("黄幡");
  else if (["亥", "卯", "未"].includes(yearZhi) && palaceZhi === "未") list.push("黄幡");

  // 阴刃
  const yinRenMap: Record<string, string> = { "乙": "辰", "丁": "未", "己": "未", "辛": "戌", "癸": "丑" };
  if (yinRenMap[yearGan] === palaceZhi || yinRenMap[dayGan] === palaceZhi) list.push("阴刃");

  // ═══════════════════════════════════════════
  // 扩充神煞（69-128）：对标元亨利贞120+
  // ═══════════════════════════════════════════

  // 【B243 黄黑道十二神混植移除】原此处有天刑(+4)/朱雀(+5)/天牢(+7)/玄武(+11)/勾陈(+8)/
  // 河魁(+10) 六条年支偏移条目，系月日系黄黑道十二神被年支化的无锚混植（同柱层 B243 注记），
  // 全部废置；白虎（B242 有锚）保留

  // 71. 白虎（岁后四辰=(年支+8)%12）：B242 对拍勘误——协纪辨方书·人元秘枢经
  // 「常居岁后四辰」+曹震圭三合后辰例（岁在寅则戌有白虎）+果老驾前白虎@8 同位；
  // 旧 +9 无锚废置（协纪按语「寅申己亥年黄幡即白虎」四组自洽互证）
  if (idx === (yIdx + 8) % 12) {
    list.push("白虎");
    // 飞廉（驾前第九位别名）：B634 补建——神峰流年星耀 L1298「九是飞廉白虎位」
    // +命理探源 L675「九应飞廉白虎位」双源明文（张果版此位无飞廉行系版本差异）；
    // 计分不接（B521）
    list.push("飞廉");
  }

  // 三丘五墓（月系季节位，同柱层 B244 注记）：神峰通考歌「春丑夏龙秋即未，三冬逢犬是三丘，
  // 欲知五墓对宫是」；寅卯辰→丑、巳午未→辰、申酉戌→未、亥子丑→戌；五墓=三丘对宫；暂不计分
  const sqPos = [1, 4, 7, 10][Math.floor(((mIdx - 2 + 12) % 12) / 3)];
  if (idx === sqPos) list.push("三丘");
  if (idx === (sqPos + 6) % 12) list.push("五墓");

  // 【B243 混植移除】原天牢(+7)/玄武(+11)/勾陈(+8)/河魁(+10) 四条年支偏移条目无锚废置（同柱层 B243 注记）

  // 76. 吊客（岁后二辰）：B237 对拍勘误（神峰通考表+协纪蓬瀛书，同柱层）
  if (idx === (yIdx - 2 + 12) % 12) list.push("吊客");

  // 77. 丧门（岁前二辰）：B237 对拍勘误（同上）
  if (idx === (yIdx + 2) % 12) list.push("丧门");

  // 78. 天狗（与26重复但从天干算：年支-2）
  // 已存在，跳过

  // 79. 披麻（年支对冲前一位）
  const pimaMap: Record<string, string> = {
    "子": "酉", "丑": "戌", "寅": "亥", "卯": "子",
    "辰": "丑", "巳": "寅", "午": "卯", "未": "辰",
    "申": "巳", "酉": "午", "戌": "未", "亥": "申"
  };
  if (pimaMap[yearZhi] === palaceZhi) list.push("披麻");

  // 80. 天德（四维支值月）：B259 死代码清理——宫位无干，干值八月与支宫比较永假
  // （干值月由 shensha_calc monthgan:tiande 判定）；仅存维值四键
  const tiandeMap2: Record<string, string> = {
    "卯": "申", "午": "亥", "酉": "寅", "子": "巳"
  };
  if (tiandeMap2[monthZhi] === palaceZhi) list.push("天德");

  // 81. 月德合：B259 死代码移除——干值表与支宫比较全永假（同柱层，DSL 覆盖）

  // 82. 天愿（逐月干支组合：正甲午二甲戌三乙酉四丙子五丁丑六戊午七甲寅八丙辰九辛卯
  // 十戊辰冬甲子腊癸未）：B249 复活勘误——协纪·历例明文+曹震圭月建枝德合神例；旧表
  // 干值比支永假死代码
  const tianyuanMap: Record<string, [string, string]> = {
    "寅": ["甲", "午"], "卯": ["甲", "戌"], "辰": ["乙", "酉"], "巳": ["丙", "子"],
    "午": ["丁", "丑"], "未": ["戊", "午"], "申": ["甲", "寅"], "酉": ["丙", "辰"],
    "戌": ["辛", "卯"], "亥": ["戊", "辰"], "子": ["甲", "子"], "丑": ["癸", "未"]
  };
  const ty = tianyuanMap[monthZhi];
  if (ty && dayGan === ty[0] && palaceZhi === ty[1]) list.push("天愿");

  // 【B250 移除】原天恩条系日家干支组合（协纪历例「常以甲子至戊辰巳卯至癸未巳酉至
  // 癸丑凡一十五日」），与月支/支位宫无涉，旧月支化干组表无锚且干值比支永假死代码，
  // 移除（天恩归 date_selection 日家择日体系）

  // 84. 母仓（春亥子夏寅卯秋辰戌丑未冬申酉，生我者为母积藏为仓）：B251 勘误——协纪·
  // 历例「春亥子夏寅卯秋辰戌丑未冬申酉土王后巳午」+曹震圭生我者例+考原春木水生例；
  // 旧冬组（亥子丑）巳午全错（与夏组镜像互窜），正申酉；土王后巳午系日家用事日段变体，
  // bazi 月支口径不采注记（月系简化同 B244 三丘先例）
  const mucangMap: Record<string, string[]> = {
    "寅": ["亥", "子"], "卯": ["亥", "子"], "辰": ["亥", "子"],
    "巳": ["寅", "卯"], "午": ["寅", "卯"], "未": ["寅", "卯"],
    "申": ["辰", "戌", "丑", "未"], "酉": ["辰", "戌", "丑", "未"],
    "戌": ["辰", "戌", "丑", "未"], "亥": ["申", "酉"],
    "子": ["申", "酉"], "丑": ["申", "酉"]
  };
  if ((mucangMap[monthZhi] || []).includes(palaceZhi)) list.push("母仓");

  // 85. 四相（春丙丁夏戊巳秋壬癸冬甲乙，日干系）：B249 勘误——协纪·历例「春丙丁
  // 夏戊巳秋壬癸冬甲乙」+曹震圭我生者例（夏火王土相；庚辛杀物不用）；旧表夏庚辛错+
  // 干值比支永假死代码，改为日干+季节判
  const sg = ["寅", "卯", "辰"].includes(monthZhi) ? 0 : ["巳", "午", "未"].includes(monthZhi) ? 1 : ["申", "酉", "戌"].includes(monthZhi) ? 2 : 3;
  if ([["丙", "丁"], ["戊", "己"], ["壬", "癸"], ["甲", "乙"]][sg].includes(dayGan)) list.push("四相");

  // 86. 时德
  // 86. 时德（春午夏辰秋子冬寅，四时天德/我生者阳辰）：B249 勘误——总要历「四时天德者
  // 春午夏辰秋子冬寅」+星历考元按语「春木生午火夏火生辰土秋金生子水冬水生寅木…四相
  // 取天干时德取地支」；旧夏酉/冬卯无锚废置
  const shideMap: Record<string, string> = {
    "寅": "午", "卯": "午", "辰": "午", "巳": "辰",
    "午": "辰", "未": "辰", "申": "子", "酉": "子",
    "戌": "子", "亥": "寅", "子": "寅", "丑": "寅"
  };
  if (shideMap[monthZhi] === palaceZhi) list.push("时德");

  // 87. 民日（春午夏酉秋子冬卯，四时死絶之辰）：B252 勘误——协纪·历例明文「民日者
  // 春午夏酉秋子冬卯」+曹震圭「四时死絶之辰庶民之象」（春木死午火焚木例）；旧表
  // 四仲顺行循环（午申戌子寅辰=相日系）仅春组对，夏/秋/冬全错，正季节组表
  const minriMap: Record<string, string> = {
    "寅": "午", "卯": "午", "辰": "午", "巳": "酉",
    "午": "酉", "未": "酉", "申": "子", "酉": "子",
    "戌": "子", "亥": "卯", "子": "卯", "丑": "卯"
  };
  if (minriMap[monthZhi] === palaceZhi) list.push("民日");

  // 88. 三合（与年支成三合局的地支）
  const sanheGroupMap: Record<string, string[]> = {
    "申": ["子", "辰"], "子": ["申", "辰"], "辰": ["申", "子"],
    "寅": ["午", "戌"], "午": ["寅", "戌"], "戌": ["寅", "午"],
    "巳": ["酉", "丑"], "酉": ["巳", "丑"], "丑": ["巳", "酉"],
    "亥": ["卯", "未"], "卯": ["亥", "未"], "未": ["亥", "卯"]
  };
  if ((sanheGroupMap[yearZhi] || []).includes(palaceZhi)) list.push("三合");

  // 89. 临日
  const linriMap: Record<string, string> = {
    "寅": "辰", "卯": "午", "辰": "申", "巳": "戌",
    "午": "子", "未": "寅", "申": "辰", "酉": "午",
    "戌": "申", "亥": "戌", "子": "子", "丑": "寅"
  };
  if (linriMap[monthZhi] === palaceZhi) list.push("临日");

  // 90. 时阴
  // 【B969 废置留注】宫层「时阴」旧表为「月支→干组」（干字与**宫支**比较 → 永假死代码）。
  //   该星在本仓语料中**未见明文起例**（时阴仅零星出现且非星曜起例）→ 无从按干/支基准重建，
  //   按 B243/B260/B266 先例**废置留注**，恢复古籍明文起例后再实装（红线 4 不臆造）。

  // 91. 六仪（正月起辰逆行十二辰=厌对/月厌冲位）：B248 勘误——协纪·历例「六仪者正月
  // 起辰逆行十二辰」+曹震圭「月厌主暗昧六仪与之敌冲」+按语「厌对之即为六仪明甚」
  // （寅月厌在戌则仪在辰）；旧表正起子（偏 4 位）无锚废置
  const liuyiMap: Record<string, string> = {
    "寅": "辰", "卯": "卯", "辰": "寅", "巳": "丑",
    "午": "子", "未": "亥", "申": "戌", "酉": "酉",
    "戌": "申", "亥": "未", "子": "午", "丑": "巳"
  };
  if (liuyiMap[monthZhi] === palaceZhi) list.push("六仪");

  // 92. 续世（正丑未寅申卯酉辰戌巳亥午子）：B246 复活勘误——协纪·歴例「续世者正月丑
  // 二月未三月寅四月申五月卯六月酉七月辰八月戌九月巳十月亥十一月午十二月子」+考原
  // 「月中继续之神，常在益后后一辰」九神对冲结构；旧表值系天干与支宫比较永假死代码
  const xushiMap: Record<string, string> = {
    "寅": "丑", "卯": "未", "辰": "寅", "巳": "申",
    "午": "卯", "未": "酉", "申": "辰", "酉": "戌",
    "戌": "巳", "亥": "亥", "子": "午", "丑": "子"
  };
  if (xushiMap[monthZhi] === palaceZhi) list.push("续世");

  // 【B243 混植移除】原明堂(+1)/青龙(-1)/玉堂/司命(+3)/金匮(-2) 五条系月日系黄黑道十二神
  // 被年支化的无锚混植（玉堂旧注「天乙贵人同位但独立命名」亦无锚），全部废置（同柱层 B243 注记）

  // 98. 天医（寅月起戌顺行）：B246 勘误（协纪历例+曹震圭三合后辰，同柱层注记）。
  // **B947 同名异系注记**：本表属果老流年月神系（B239/B246 裁定）；计分库 j021 天医为
  // 八字命理系（月支后一辰，B453 裁定）——同名异表，两说并存（B628），互不覆盖。
  const tianyiMedMap: Record<string, string> = {
    "寅": "戌", "卯": "亥", "辰": "子", "巳": "丑",
    "午": "寅", "未": "卯", "申": "辰", "酉": "巳",
    "戌": "午", "亥": "未", "子": "申", "丑": "酉"
  };
  if (tianyiMedMap[monthZhi] === palaceZhi) list.push("天医");

  // 99. 圣心（阳月亥巳子午丑未/阴月寅申卯酉辰戌）：B246 勘误——协纪·歴例「正月亥二月巳
  // 三月子四月午五月丑六月未七月寅八月申九月卯十月酉十一月辰十二月戌」+曹震圭阳卦阴卦
  // 顺理例+考原阳建从亥至辰配四阳卦；旧恒等表（月宫同支）无锚废置
  const shengxinMap: Record<string, string> = {
    "寅": "亥", "卯": "巳", "辰": "子", "巳": "午",
    "午": "丑", "未": "未", "申": "寅", "酉": "申",
    "戌": "卯", "亥": "酉", "子": "辰", "丑": "戌"
  };
  if (shengxinMap[monthZhi] === palaceZhi) list.push("圣心");

  // 100. 五合（寅卯支固定，不系月）：B254 复活勘误——协纪·考原「五合者寅卯日也…
  // 使五位相得而各有合者寅卯也故曰五合反此则为申酉」（寅配甲卯配乙六甲乃成）+
  // 「日神不从年月天干起义者唯此三条」（五合/五离/解神日支系）——与 B246 五离申酉
  // 同构对称；旧月支化天干组表（干值比支宫永假死代码）废置
  if (palaceZhi === "寅" || palaceZhi === "卯") list.push("五合");

  // 101. 天仓（正月起寅逆行十二辰，单辰非双）：B255 勘误——协纪·历例「天仓者正月起
  // 寅逆行十二辰」+曹震圭建寅本建共藏例+按语「每居太阳后四辰…天仓者又收之六合」
  // 双证；旧季节组双辰表（寅月丑未等）无锚（丑=天仓二月位、未=斗杓冲）废置
  const tiancangMap: Record<string, string> = {
    "寅": "寅", "卯": "丑", "辰": "子", "巳": "亥",
    "午": "戌", "未": "酉", "申": "申", "酉": "未",
    "戌": "午", "亥": "巳", "子": "辰", "丑": "卯"
  };
  if (tiancangMap[monthZhi] === palaceZhi) list.push("天仓");

  // 102. 五富（同柱层 B252 勘误：卯/未/亥三键正寅）
  const wufuMap: Record<string, string> = {
    "寅": "亥", "卯": "寅", "辰": "巳", "巳": "申",
    "午": "亥", "未": "寅", "申": "巳", "酉": "申",
    "戌": "亥", "亥": "寅", "子": "巳", "丑": "申"
  };
  if (wufuMap[monthZhi] === palaceZhi) list.push("五富");

  // 103. 天巫
  const tianwuMap: Record<string, string> = {
    "寅": "巳", "卯": "申", "辰": "亥", "巳": "寅",
    "午": "巳", "未": "申", "申": "亥", "酉": "寅",
    "戌": "巳", "亥": "申", "子": "亥", "丑": "寅"
  };
  if (tianwuMap[monthZhi] === palaceZhi) list.push("天巫");

  // 104. 天后
  const tianhouMap: Record<string, string> = {
    "寅": "寅", "卯": "巳", "辰": "申", "巳": "亥",
    "午": "寅", "未": "巳", "申": "申", "酉": "亥",
    "戌": "寅", "亥": "巳", "子": "申", "丑": "亥"
  };
  if (tianhouMap[monthZhi] === palaceZhi) list.push("天后");

  // 105. 不将
  // 【B969 废置留注】宫层「不将」旧表为「月支→干组」（干字与**宫支**比较 → 永假死代码），
  //   B265 已就此裁定：不将系**干支日组合**（协纪·天宝历逐月干支表），宫位支模型**不承载**，
  //   实装于柱层与计分库（共用 shensha_lib.BUJIANG_DAY_TABLE 干支日表，B988 起单一来源）。此处于以删除，仅留注（红线 4 不臆造）。

  // 106. 要安（正寅二申三卯四酉五辰六戌七巳八亥九午十子冬未腊丑）：B253 勘误——协纪·
  // 枢要历历例逐月明文+曹震圭「阳建之月历寅卯辰巳午未阴建之月历申酉戌亥子丑」
  // （要安=阳月阴建、阴月阳建对转）；旧表四仲顺行错循环（午申戌子寅辰，与旧民日同源
  // 互窜）仅卯亥两键碰对，正逐月明文表
  const yaoanMap: Record<string, string> = {
    "寅": "寅", "卯": "申", "辰": "卯", "巳": "酉",
    "午": "辰", "未": "戌", "申": "巳", "酉": "亥",
    "戌": "午", "亥": "子", "子": "未", "丑": "丑"
  };
  if (yaoanMap[monthZhi] === palaceZhi) list.push("要安");

  // 107. 月煞：B264 勘误——三命通会「有月煞寅午戌月丑亥卯未月戌申子辰月未巳酉丑
  // 月辰」+协纪三合五行养位双证；旧「月建逆行一位」表柱/宫两层同错（复制污染信号）
  // 废置，与柱层 B264 统一；沈芝「月阴月煞即寅午戌在卯」淫泆异义（沐浴位）不混装
  const yueshaMap: Record<string, string> = {
    "寅": "丑", "卯": "戌", "辰": "未", "巳": "辰",
    "午": "丑", "未": "戌", "申": "未", "酉": "辰",
    "戌": "丑", "亥": "戌", "子": "未", "丑": "辰"
  };
  if (yueshaMap[monthZhi] === palaceZhi) list.push("月煞");

  // 108. 月虚（丑起逆行四季：寅丑卯戌辰未巳辰循环）：B246 勘误——协纪·歴例「月虚者
  // 正月起丑逆行四季」+按语「在岁为岁煞在月为月煞无二义」与岁煞四组逐年同构互证
  // （寅月丑=寅午戌岁煞位、卯月戌=亥卯未组）；旧「月支对冲」无锚废置
  const yuexuMap: Record<string, string> = {
    "寅": "丑", "卯": "戌", "辰": "未", "巳": "辰",
    "午": "丑", "未": "戌", "申": "未", "酉": "辰",
    "戌": "丑", "亥": "戌", "子": "未", "丑": "辰"
  };
  if (yuexuMap[monthZhi] === palaceZhi) list.push("月虚");

  // 【B243 混植移除】原天罡(+7) 系六壬支别名（辰=天罡固定星野）被年支化的无锚混植，废置

  // 110. 天吏（酉起逆行四仲：寅酉卯午辰卯巳子循环）：B246 勘误——协纪·歴例「天吏者
  // 正月起酉逆行四仲」+曹震圭三合死气例（寅月三合寅午戌之墓未前?酉为沐浴败地）；
  // 旧顺行酉戌亥子与「逆行四仲」明文相悖废置
  const tianliMap: Record<string, string> = {
    "寅": "酉", "卯": "午", "辰": "卯", "巳": "子",
    "午": "酉", "未": "午", "申": "卯", "酉": "子",
    "戌": "酉", "亥": "午", "子": "卯", "丑": "子"
  };
  if (tianliMap[monthZhi] === palaceZhi) list.push("天吏");

  // 111. 大时（卯起逆行四仲：寅卯卯子辰酉巳午循环）：B246 勘误——协纪引李鼎祚
  // 「大时者正月起卯逆行四仲」+曹震圭三合沐浴败地例（即咸池）；旧表四仲组内顺序与
  // 「逆行」相反（顺逆镜像）废置
  const dashiMap: Record<string, string> = {
    "寅": "卯", "卯": "子", "辰": "酉", "巳": "午",
    "午": "卯", "未": "子", "申": "酉", "酉": "午",
    "戌": "卯", "亥": "子", "子": "酉", "丑": "午"
  };
  if (dashiMap[monthZhi] === palaceZhi) list.push("大时");

  // 112. 天贼（正月在丑逆行十二辰）：B247 勘误——协纪引李鼎祚「天贼者正月在丑逆行
  // 十二辰」+曹震圭「常居天仓后辰」月厌收日例；旧表逆行起卯（丑→午→亥…5 位错）废置
  const tianzeiMap: Record<string, string> = {
    "寅": "丑", "卯": "子", "辰": "亥", "巳": "戌",
    "午": "酉", "未": "申", "申": "未", "酉": "午",
    "戌": "巳", "亥": "辰", "子": "卯", "丑": "寅"
  };
  if (tianzeiMap[monthZhi] === palaceZhi) list.push("天贼");

  // 113. 血忌
  const xuejiMap: Record<string, string> = {
    "寅": "丑", "卯": "未", "辰": "寅", "巳": "申",
    "午": "卯", "未": "酉", "申": "辰", "酉": "戌",
    "戌": "巳", "亥": "亥", "子": "午", "丑": "子"
  };
  if (xuejiMap[monthZhi] === palaceZhi) list.push("血忌");

  // 114. 血支（正月在丑顺行十二辰）：B247 勘误——星历考元·历例「血支者正月在丑顺行
  // 十二辰」+曹震圭「起于旺建之后生气之前」（协纪引同）；旧表起子（偏一位）废置
  const xuezhiMap: Record<string, string> = {
    "寅": "丑", "卯": "寅", "辰": "卯", "巳": "辰",
    "午": "巳", "未": "午", "申": "未", "酉": "申",
    "戌": "酉", "亥": "戌", "子": "亥", "丑": "子"
  };
  if (xuezhiMap[monthZhi] === palaceZhi) list.push("血支");

  // 115. 往亡
  const wangwangMap: Record<string, string> = {
    "寅": "寅", "卯": "巳", "辰": "申", "巳": "亥",
    "午": "卯", "未": "午", "申": "酉", "酉": "子",
    "戌": "辰", "亥": "未", "子": "戌", "丑": "丑"
  };
  if (wangwangMap[monthZhi] === palaceZhi) list.push("往亡");

  // 116. 五虚（季节空亡支）
  const isSpring = ["寅", "卯", "辰"].includes(monthZhi);
  const isSummer = ["巳", "午", "未"].includes(monthZhi);
  const isAutumn = ["申", "酉", "戌"].includes(monthZhi);
  const isWinter = ["亥", "子", "丑"].includes(monthZhi);
  // B246 勘误——协纪·歴例「五虚者春巳酉丑夏申子辰秋亥卯未冬寅午戌」+曹震圭四时逢绝
  // 例（春木旺巳酉丑金绝…）；旧四季组（春申酉戌等）与明文三合全不符废置
  if (isSpring && ["巳", "酉", "丑"].includes(palaceZhi)) list.push("五虚");
  if (isSummer && ["申", "子", "辰"].includes(palaceZhi)) list.push("五虚");
  if (isAutumn && ["亥", "卯", "未"].includes(palaceZhi)) list.push("五虚");
  if (isWinter && ["寅", "午", "戌"].includes(palaceZhi)) list.push("五虚");

  // 117. 五离（申酉支固定，不系月）：B246 勘误——协纪·歴例「五离者申酉日是也」+
  // 考原按语五合寅卯日反此为申酉（甲寅旬绝于戌亥、未绝而离者申酉）；旧「季节×天干」
  // 月系组合无锚废置
  if (palaceZhi === "申" || palaceZhi === "酉") list.push("五离");

  // 118. 地火（正月起戌逆行十二辰，即月厌）：B247 勘误——协纪·历例「地火者正月起戌
  // 逆行十二辰…地火即是月厌」；旧表即月厌表但寅月位误植为子（对冲），余十一位同，正一位
  const dihuoMap: Record<string, string> = {
    "寅": "戌", "卯": "酉", "辰": "申", "巳": "未",
    "午": "午", "未": "巳", "申": "辰", "酉": "卯",
    "戌": "寅", "亥": "丑", "子": "子", "丑": "亥"
  };
  if (dihuoMap[monthZhi] === palaceZhi) list.push("地火");

  // 119. 归忌
  const guijiMap: Record<string, string> = {
    "寅": "丑", "卯": "寅", "辰": "子", "巳": "丑",
    "午": "寅", "未": "子", "申": "丑", "酉": "寅",
    "戌": "子", "亥": "丑", "子": "寅", "丑": "子"
  };
  if (guijiMap[monthZhi] === palaceZhi) list.push("归忌");

  // 120. 八专（甲寅/乙卯/己未/丁未/庚申/辛酉/戊戌/癸丑日）
  const bazhuanGanzhi = ["甲寅", "乙卯", "己未", "丁未", "庚申", "辛酉", "戊戌", "癸丑"];
  if (bazhuanGanzhi.includes(dayGan + palaceZhi)) list.push("八专");

  // 【B978 废置留注】宫层「四忌」旧实现为「季节 + **干组** 比 **宫支**」——干字与支比较
  //   **永假死代码**（B969 同类：内联数组形态，此前扫描未覆盖）。四忌系**日干**星
  //   （四季对应忌日天干：春甲乙/夏丙丁/秋庚辛/冬壬癸），宫位支模型不承载 →
  //   宫层删除留注；实体规则由计分库 `custom:siji`（季节 + 日干）实装（B978）。

  // 122. 地囊（月支对应）
  // 【B969 废置留注】宫层「地囊」旧表为「月支→干组」（干字与**宫支**比较 → 永假死代码）。
  //   经语料取证：《协纪辨方书·历例》L841「地囊者正月庚子庚午，二月癸未癸丑…十二月乙酉乙未」
  //   系**干支日组合**（曹震圭纳甲说），宫位支模型不承载 → 宫层删除留注；
  //   实体规则已由计分库 `custom:dinang`（逐月干支表）实装（B969）。

  // 123. 天赦（春戊寅夏甲午秋戊申冬甲子）：B249 同柱层复活勘误（旧干值比支永假死代码）
  if ((isSpring && dayGan === "戊" && palaceZhi === "寅") ||
      (isSummer && dayGan === "甲" && palaceZhi === "午") ||
      (isAutumn && dayGan === "戊" && palaceZhi === "申") ||
      (isWinter && dayGan === "甲" && palaceZhi === "子")) list.push("天赦");

  // 124. 月厌（正月起戌逆行=阴建，同柱层 B248 注记）：值表本对（正戌逆行），旧注名义误
  const yueyanMap: Record<string, string> = {
    "寅": "戌", "卯": "酉", "辰": "申", "巳": "未",
    "午": "午", "未": "巳", "申": "辰", "酉": "卯",
    "戌": "寅", "亥": "丑", "子": "子", "丑": "亥"
  };
  if (yueyanMap[monthZhi] === palaceZhi) list.push("月厌");

  // 125. 触水龙（水日逢土支或土日逢水支）
  const dayEl = ELEMENT_MAP[dayGan] || "";
  const palaceEl = ELEMENT_MAP[palaceZhi] || "";
  if ((dayEl === "水" && palaceEl === "土") || (dayEl === "土" && palaceEl === "水")) list.push("触水龙");

  // 126. 鸣吠：B1262 勘正废置（B619/B620/B243 先例）——B975 旧「月支顺行二位」无古籍锚；
  // 协纪·一行经明文鸣吠日＝干支日表「庚午壬申癸酉壬午甲申乙酉庚寅丙申丁酉壬寅丙午己酉庚申辛酉」
  // （五性安葬之辰，大葬），日柱口径，宫层无日柱不可承载 → 择日域（date_selection/mingfei.ts）
  // 与八字神煞库（j053 custom:mingfei）各自以日表实装，本宫层顺行表废置。
  // 127. 鸣吠对：B620 无锚废置（B243/B619 先例）——协纪·一行经明文鸣吠对日=干支日表
  // 「丙寅丁卯丙子辛卯甲午庚子癸卯壬子甲寅乙卯」（一行经，用之破土斩草）；B1262 已在
  // 八字神煞库落表（j054 custom:mingfeidui，与 zeri 模块互锁）。

  // 128. 福德（月建前二辰）：B259 勘误——同柱层，协纪历例+曹震圭例；旧月支+4 废置
  if (idx === (mIdx + 2) % 12) list.push("福德");

  return Array.from(new Set(list));
}
