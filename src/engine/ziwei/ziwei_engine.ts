/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数主排盘引擎
 * 实现完整紫微斗数排盘算法：
 * 1. 定命宫、身宫
 * 2. 定五行局（命宫纳音）
 * 3. 安紫微星系（6星）
 * 4. 安天府星系（8星）
 * 5. 安辅星（文昌文曲左辅右弼、天魁天钺、禄存天马、红鸾天喜）
 * 6. 安煞星（擎羊陀罗火星铃星地空地劫）
 * 7. 安四化（年干四化）
 * 8. 判定7级亮度（庙/旺/得/利/平/不/陷）
 * 9. 排大限
 */

import {
  TIANGAN, DIZHI, PALACE_NAMES,
  WUXING_JU_TABLE, JU_WUXING_NAME, WUHU_DUN_START,
  getSanFangSiZheng,
} from "./ziwei_palace_config.ts";
import { NAYIN_MAP } from "../bazi/ganzhi.ts";
import type { ZiweiMode } from "./ziwei_mode_config.ts";
import type { BorrowStarChartResult } from "./ziwei_borrow_star.ts";
import { analyzeBorrowStarForChart } from "./ziwei_borrow_star.ts";
import { getZiweiModeConfig } from "./ziwei_mode_config.ts";
import {
  SIHUA_TABLE, ZIWEI_TABLE, ZIWEI_SYSTEM_OFFSETS, TIANFU_SYSTEM_OFFSETS,
  WENCHANG_TABLE, WENQU_TABLE, ZUOFU_TABLE, YOUBI_TABLE,
  getKuiyueTables, QINGYANG_TABLE, TUOLUO_TABLE,
  HUOXING_START, LINGXING_START, DIKONG_TABLE, DIJIE_TABLE,
  LUCUN_TABLE, TIANMA_TABLE, HONGLUAN_TABLE,
  BRIGHTNESS_TABLE, DIZHI_INDEX, GAN_YINYANG,
  MAIN_STAR_NAMES,
} from "./ziwei_stars.ts";
import type { SihuaVersion, KuiYueSchool } from "./ziwei_stars.ts";
import { getSihuaTable } from "./ziwei_stars.ts";
import {
  TIANXING_TABLE, TIANYAO_TABLE, TIANKU_TABLE, TIANXU_TABLE,
  LONGCHI_TABLE, FENGGE_TABLE, JIESHEN_TABLE, TIANWU_TABLE, YINSHA_TABLE,
  TIANYUE_MISC_TABLE, TIANCHU_TABLE, TIANFU_MISC_TABLE, TIANGUAN_TABLE,
  EN_GUANG_TABLE, TIANGUI_TABLE,
  TAIFU_TABLE, FENGGAO_TABLE, TIANKONG_TABLE, JIEKONG_TABLE,
  XUNKONG_TABLE, JIELU_TABLE,
  TIANDE_TABLE,
  TIANYI_GUIREN_TABLE, HONGYAN_TABLE, NIANJIE_TABLE,
  TIANGUAN_GUIREN_TABLE, HONGLUAN_MISC_TABLE,
  POSUI_TABLE, GUSU_TABLE, GUCHEN_TABLE, FEILIAN_TABLE,
  BOSHI_START, BOSHI_STARS, JIANGXING_START, LIUNIAN_JIANGQIAN_STARS,
  SUIQIAN_STARS,
  MISC_STAR_PROPERTIES,
} from "./ziwei_misc_stars.ts";

// ============================================================================
// 闰月处理策略配置
// ============================================================================

export interface LeapMonthConfig {
  strategy: "split" | "next" | "solar_term"; // 三种处理方式
  description: string;
}

/** 闰月策略预设（B913 语料锚定：全書原文 + 梁派飞星明文） */
/**
 * B3910：安星表查不到时被**跳过**的星曜名（正常为空）。
 * 旧写法给每张表一个 `?? <数字>` 兜底 ⇒ 星被摆到"编出来的宫位"，报告上看不出异常。
 */
export const ziweiPlacementSkips: string[] = [];

export const LEAP_MONTH_STRATEGIES: Record<string, LeapMonthConfig> = {
  split: { strategy: "split", description: "中州派（王亭之）：闰月上半月归上月，下半月归下月" },
  next: { strategy: "next", description: "三合派/通行本：闰月整月归下月（《紫微斗数全书》安星法「又若闰月正月生者要在二月内起安身命，凡有闰月具要依此为例」）" },
  solar_term: { strategy: "solar_term", description: "飞星派（梁若瑜）：闰月 1-15 日用当月月令、16-30 日用下月月令（B913 勘正：非按节气，系日数 15 日界）" },
};

/**
 * 根据闰月策略调整月数
 * @param lunarMonth 农历月份
 * @param lunarDay 农历日
 * @param isLeapMonth 是否闰月
 * @param strategy 闰月处理策略
 * @returns 调整后的月数（用于排盘）
 * B913：导出供守门对拍（原模块内函数，零测试覆盖）
 */
export function adjustLeapMonth(
  lunarMonth: number,
  lunarDay: number,
  isLeapMonth: boolean,
  strategy: LeapMonthConfig["strategy"],
): number {
  if (!isLeapMonth) return lunarMonth;

  switch (strategy) {
    case "split":
      // 中州派（王亭之）：上半月(1-15)归上月，下半月(16-30)归下月
      return lunarDay <= 15 ? lunarMonth : lunarMonth + 1;
    case "next":
      // 三合派/通行本：整月归下月——《紫微斗数全书》安星法第一节原文
      // 「又若闰月正月生者要在二月内起安身命，凡有闰月具要依此为例」
      return lunarMonth + 1;
    case "solar_term":
      // 飞星派（梁若瑜）：闰月 1~15 日用当月月令、16~30 日用下月月令
      // （B913 勘正：原注「按节气分月（简化处理：视同split策略）」不准确——
      //  梁派非按节气，系按日数 15 日界；行为与 split 同式。
      //  异文注记：梁若瑜个人实务用 10/20 日界「上旬 1-10 当月令、下旬 21-30
      //  下月令、中旬 11-20 需两盘校对」，照录不改，本引擎默认采用其公开规范 15 日界）
      return lunarDay <= 15 ? lunarMonth : lunarMonth + 1;
    default:
      return lunarMonth;
  }
}

// ============================================================================
// 接口定义
// ============================================================================

export interface ZiweiBirthData {
  lunarYear: number;
  lunarMonth: number;
  lunarDay: number;
  hour: number;           // 0-11 对应子-亥
  yearGan: string;
  yearZhi: string;
  gender: "male" | "female";
  isLeapMonth?: boolean;
  leapMonthStrategy?: LeapMonthConfig["strategy"];
  /** 排盘模式（飞星/三合/四化），缺省为飞星盘 */
  ziweiMode?: ZiweiMode;
  /** 四化版本（北派/中州派/钦天门），缺省为北派 */
  sihuaVersion?: SihuaVersion;
  /**
   * B5677（复审 §03 紫微）—— **年份字段的历法口径必须显式声明**：
   * 'lunar'（默认，`lunarYear`/`year` 按农历年解释）或 'gregorian'（必须同时给 `yearGan/yearZhi`，
   * 否则拒绝排盘——公历年不能直接当农历年，尤其春节前）。
   */
  calendar?: 'lunar' | 'gregorian';
  /** 年界：农历新年（默认）或立春；仅作声明记录，安星仍按农历年干支 */
  yearBoundary?: 'lunar-new-year' | 'lichun';
  /** 天魁天钺门派（quanshu=全书字序[默认] / quancheng=全集系 / fanxu=反序派） */
  kuiyueSchool?: KuiYueSchool;
}

export interface ZiweiPalace {
  index: number;          // 宫位序号 0-11（对应地支宫：0=子, 1=丑, ..., 11=亥）
  name: string;           // 事项宫名（命宫、兄弟、夫妻...）
  dizhi: string;          // 地支名（子、丑、寅...）
  mainStars: string[];   // 主星
  auxStars: string[];     // 辅星
  shaStars: string[];     // 煞星
  miscStars: string[];    // 杂曜（30+颗中天星系、吉曜、凶曜、空亡等）
  sihua: string[];        // 四化（化禄/化权/化科/化忌）
  brightness: string;     // 庙旺利陷（首主星亮度，空宫则为"空宫"）
}

export interface ZiweiChart {
  mingGong: number;       // 命宫所在的地支宫索引(0-11)
  shenGong: number;       // 身宫所在的地支宫索引(0-11)
  wuxingJu: number;       // 五行局（2-6）
  nayin: string;          // 命宫纳音
  mingGanzhi: string;     // 命宫干支
  palaces: ZiweiPalace[]; // 十二宫数据
  /** B960：本次排盘**实际生效**的闰月策略（供大限/流年/流月等下游链路与主链一致；
   *  缺省时下游按 mode 配置 → 'split' 回退） */
  leapMonthStrategy?: LeapMonthConfig["strategy"];
  sihua: { lu: string; quan: string; ke: string; ji: string };
  /**
   * 大限序列。
   *
   * B4474：此前只有 `{startAge,endAge,palace}` 三个字段 —— 盘对象这一层的"大限"是个骨架，
   * 想看"这一步大限里有什么星/什么亮度"必须自己再 `palaces[palace]` 查一遍（
   * 面板与导出各写一遍，容易只查一半）。现补上**纯查表**得到的字段：
   * `palaceName/dizhi/mainStars/auxStars/shaStars/brightness`。
   * 明确**不在这一层放大限四化/评分**：那属于 `ziwei_dayun_report`（19 字段的详批层），
   * 放两处会变成"同一结论两套算法"（B3922/B4428 的教训）。
   */
  daxian: {
    startAge: number;
    endAge: number;
    palace: number;
    /** 事项宫名（命宫/兄弟/夫妻…） */
    palaceName: string;
    /** 该大限所在宫的地支 */
    dizhi: string;
    mainStars: string[];
    auxStars: string[];
    shaStars: string[];
    /** 首主星亮度（空宫为"空宫"） */
    brightness: string;
  }[];
  score: number;
  /** B3915：查不到时为 `null`（旧写法默认"贪狼"，等于给出了一颗具体的星） */
  mingzhuStar: string | null; // 命主星（《紫微斗数全书》：以命宫地支起）
  /** B3915：同上（旧写法默认"火星"） */
  shenzhuStar: string | null; // 身主星（《紫微斗数全书》：以生年地支起）
  birthYear?: number;           // 出生公历年份
  yearGanzhi?: string;          // 出生年干支（如"甲子"）
  birthYearZhiIndex?: number;   // 出生年地支索引(0-11)
  birthLunarMonth?: number;     // 本命农历月（1-12，闰月调整后，批次63 斗君推算用）
  birthHourIdx?: number;        // 本命时辰索引（0=子…11=亥，批次63 斗君推算用）
  mode?: ZiweiMode;              // 排盘模式（飞星/三合/四化）
  sihuaVersion?: SihuaVersion;   // 四化版本（北派/中州派/钦天门）
  borrowStarResult?: BorrowStarChartResult; // 借星安宫结果
  gender?: 'male' | 'female';   // 性别（从出生数据传入）
  /** B5677：年界/历法/干支来源（explicit-ganzhi / derived-from-lunar-year / assumed-lunar-year-from-year） */
  yearBasis?: {
    calendar: 'lunar' | 'gregorian';
    boundary: 'lunar-new-year' | 'lichun';
    source: 'explicit-ganzhi' | 'derived-from-lunar-year' | 'assumed-lunar-year-from-year';
  };
}

// ============================================================================
// 星曜分类集合
// ============================================================================

const MAIN_STAR_SET = new Set(MAIN_STAR_NAMES);

const AUX_STAR_NAMES = [
  "文昌", "文曲", "左辅", "右弼", "天魁", "天钺", "禄存", "天马", "红鸾", "天喜",
];

const SHA_STAR_NAMES = [
  "擎羊", "陀罗", "火星", "铃星", "地空", "地劫",
];

const AUX_STAR_SET = new Set(AUX_STAR_NAMES);
const SHA_STAR_SET = new Set(SHA_STAR_NAMES);

// 杂曜名称集合（用于分类）
const MISC_STAR_NAMES = MISC_STAR_PROPERTIES.map(s => s.name);
const MISC_STAR_SET = new Set(MISC_STAR_NAMES);

// ============================================================================
// 命主星 / 身主星映射表（《紫微斗数全书》）
//   命主：以【命宫】地支起；身主：以【生年】地支起
// ============================================================================

/** 命主星（按命宫支）：子→贪狼、丑→巨门、寅→禄存、卯→文曲、辰→廉贞、巳→武曲、午→破军、未→武曲、申→廉贞、酉→文曲、戌→禄存、亥→巨门 */
const MINGZHU_MAP: Record<number, string> = {
  0: "贪狼", 1: "巨门", 2: "禄存", 3: "文曲", 4: "廉贞", 5: "武曲",
  6: "破军", 7: "武曲", 8: "廉贞", 9: "文曲", 10: "禄存", 11: "巨门",
};

/** 身主星：子→火星、丑→天相、寅→天梁、卯→天同、辰→文昌、巳→天机、午→火星、未→天相、申→天梁、酉→天同、戌→文昌、亥→天机 */
const SHENZHU_MAP: Record<number, string> = {
  0: "火星", 1: "天相", 2: "天梁", 3: "天同", 4: "文昌", 5: "天机",
  6: "火星", 7: "天相", 8: "天梁", 9: "天同", 10: "文昌", 11: "天机",
};

// ============================================================================
// T4 杂曜安放规则表（查法来源见各表注释；旬空在步骤6已安放，勿重复）
// ============================================================================

/** 天医：B266 勘误——协纪·总要历「天医者正月起戌顺行十二辰」（曹震圭：三合后辰=月建墓库支，
 *  正月寅→戌=月建+8）顺行十二辰（month 1-12 → 宫位索引）；八字 DSL 层同律已锚（bazi_fude_deadcode
 *  对拍「正月起戌」）。旧「正月起丑」表（疑形讹：戌↔丑 字形无据，与协纪律矛盾）废置 */
const TIANYI_TABLE = [10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
// 天赦：B266 defer 移除——紫微侧「春寅夏午秋申冬子」季节→支表系八字天赦日柱干支组合
// （春戊寅夏甲午秋戊申冬甲子，见协纪）丢干存支混植；干支组合系宫位层不可诚实表达，
// 待有紫微本系古籍锚再议（B243/B260 移除先例）
/** 禄勋：B266 勘误——张果星宗·地支吉凶星例「禄勋：主勋禄，寅卯巳午巳午申酉亥子」即年干十干
 *  禄位（甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子，与同表天厨行 B263 勘误表全互证）；
 *  旧年支三合墓库表（mod4）无锚废置 */
const LUXUN_TABLE: Record<string, number> = { "甲": 2, "乙": 3, "丙": 5, "丁": 6, "戊": 5, "己": 6, "庚": 8, "辛": 9, "壬": 11, "癸": 0 };
/** 金匮：B266 换锚——协纪·选择宗镜「打头火即三合旺方又为金匮将星」明文（寅午戌年在午/巳酉丑在
 *  酉/申子辰在子/亥卯未在卯）=三合旺方；数值与旧「三合帝旺」表全等（旺方=帝旺位），以协纪明文
 *  为锚替换无出处注记 */
const JINKUI_TABLE: Record<number, number> = { 0: 0, 1: 9, 2: 6, 3: 3 };
// 地解：B267 移除——紫微侧「两年一宫」表（子丑申/寅卯戌/…）无可溯源出处：《全书》安星诀/卷二
// 诸星论均无此星，中州派《深造讲义·杂曜总论》27 组杂曜全文亦无地解，iztro 不实现；果老系地解
// （张果星宗/星学大成双源同表「未未申申酉酉戌戌亥亥午午」年系六阴位）已由 B240 落码八字引擎，
// 紫微 T4 表与该锚数值全异且无独立出处→移除（B243/B260/B266 天赦先例）
/** 天德合：天德（年支）之六合（B233 勘误：随 B232 天德改顺行 z+9，天德合=partner(z+9)=(4−z)%12，
 *  旧表 z+4 为旧逆行天德 partner(9−z)=(z+4)%12 的残余——两表子/午年同值（4/10）故仅其余十支显偏） */
const TIANDEHE_TABLE = [4, 3, 2, 1, 0, 11, 10, 9, 8, 7, 6, 5];
/** 月德合：月德（年支本宫，B234 裁决从《全书》明文）之六合 partner(z)=(1−z)%12 */
const YUEDEHE_TABLE = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
// 月空：B266 移除——协纪/星历考原·天宝历明文「正五九月壬二六十月庚三七十一月丙四八十二月甲」
// （曹震圭：寅午戌月火王壬水无用故空）系月干日神（月空日=当月指定干之日），需日柱承载；紫微
// 宫位层无日柱不可诚实表达，旧「正月起申逆行十二宫」表无锚废置（B243 黄黑道先例：择日系不混）
// 天财/天耗：B266 移除——张果星宗「天财」=月躔箕宿化名（月宿系）、「天耗」=十干化曜第四曜
// （随年干变五行），均非紫微宫位安星；紫微本系已有天才（命宫+年支）与博士十二神天耗（禄存起，
// 「天耗伏兵至宫府」），T4 年干顺行表无锚且致同盘双天耗，废置（B243/B260 异系同名先例）

// ============================================================================
// 辅助函数
// ============================================================================

/** 取模运算，保证结果为非负数 */
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * 获取星曜在地支宫位的7级亮度
 * @param starName 星曜名称
 * @param palaceIndex 地支宫索引(0-11)
 * @returns 7级亮度字符串（庙/旺/得/利/平/不/陷），未知则返回"平"
 */
export function getBrightness(starName: string, palaceIndex: number): string {
  const table = BRIGHTNESS_TABLE[starName];
  if (table && palaceIndex >= 0 && palaceIndex < 12) {
    return table[palaceIndex];
  }
  return "平";
}

/**
 * 根据事项宫名从命盘中获取对应宫位
 */
// B1018：原实现与 ziwei_hepan 逐字重复 ⇒ 已抽为 ziwei_chart_query 唯一实现；
//   此处**再导出**以保持既有 API（调用方 import 路径不变）。
export { getPalaceByName, findStarPalaceIndex } from './ziwei_chart_query.ts';
import { getPalaceByName as _getPalaceByName } from './ziwei_chart_query.ts';

/**
 * 根据地支名从命盘中获取对应宫位
 */
export function getPalaceByDizhi(chart: ZiweiChart, dizhi: string): ZiweiPalace | undefined {
  return chart.palaces.find((p) => p.dizhi === dizhi);
}

/**
 * 获取某宫位三方四正中所有星曜
 */
export function getStarsInSanFangSiZheng(chart: ZiweiChart, palaceIndex: number): string[] {
  const indices = getSanFangSiZheng(palaceIndex);
  const stars: string[] = [];
  for (const idx of indices) {
    const p = chart.palaces[idx];
    if (p) {
      stars.push(...p.mainStars, ...p.auxStars, ...p.shaStars);
    }
  }
  return stars;
}

// ============================================================================
// 主排盘函数
// ============================================================================

/**
 * 紫微斗数排盘主函数
 * @param data 出生数据（农历年月日时、年干支、性别）
 * @returns 完整紫微斗数命盘
 */
export function calculateZiweiChart(data: ZiweiBirthData): ZiweiChart {
  const { hour, gender, isLeapMonth } = data;
  // B3972：年干支缺失时**先从农历年推导**（紫微本以农历年定干支，B3919b：能推导→降级→才轮到拒排）。
  // 部分调用方（如宽泛扫描盘）只给 lunarYear 而不给 yearGan/yearZhi，旧实现靠各表 `?? 0` 静默按子/甲年排盘。
  // 兜底年限来源：lunarYear（标准字段）→ year（部分调用方只传公历年，按农历年口径处理）
  const hasExplicitGanzhi = !!data.yearGan && !!data.yearZhi;
  if (data.calendar === 'gregorian' && !hasExplicitGanzhi) {
    // 公历年 ≠ 农历年（春节前差一年）⇒ 不猜，直接拒排（runner 会写 ziweiSkippedReason）
    throw new Error('紫微排盘：calendar="gregorian" 时必须提供 yearGan/yearZhi（公历年不能直接当农历年）');
  }
  const srcYear = Number.isFinite(data.lunarYear)
    ? data.lunarYear
    : Number.isFinite((data as { year?: number }).year) ? (data as { year?: number }).year! : NaN;
  const yearSource = hasExplicitGanzhi
    ? 'explicit-ganzhi'
    : (Number.isFinite(data.lunarYear) ? 'derived-from-lunar-year' : 'assumed-lunar-year-from-year');
  const derivedYearGan = Number.isFinite(srcYear)
    ? TIANGAN[(((srcYear - 4) % 10) + 10) % 10]
    : '';
  const derivedYearZhi = Number.isFinite(srcYear)
    ? DIZHI[(((srcYear - 4) % 12) + 12) % 12]
    : '';
  const yearGan = data.yearGan || derivedYearGan;
  const yearZhi = data.yearZhi || derivedYearZhi;
  const sihuaVersion = data.sihuaVersion ?? "beipai";

  // ------------------------------------------------------------------
  // 闰月处理：根据策略调整月数
  // **实际优先级**（复审 §03：旧注释与实现相反，已改正）：
  //   1) 显式 `leapMonthStrategy` 字段（调用方指定）
  //   2) `ziweiMode` 的模式配置
  //   3) 缺省 'split'
  // 返回值里的 `effectiveStrategy` 记录最终生效值，调用方不必再猜。
  // ------------------------------------------------------------------
  const modeConfig = getZiweiModeConfig(data.ziweiMode);
  const leapStrategy = data.leapMonthStrategy ?? modeConfig.leapMonthStrategy ?? "split";
  const adjustedMonth = adjustLeapMonth(
    data.lunarMonth, data.lunarDay,
    isLeapMonth ?? false, leapStrategy,
  );

  // 输入校验与钳制
  const month = Math.max(1, Math.min(12, adjustedMonth));
  const day = Math.max(1, Math.min(30, data.lunarDay));
  const hourIdx = Math.max(0, Math.min(11, hour));
  // B3972：年干支必须合法 —— 它们决定命宫干（五虎遁）、禄存/擎羊/陀罗/天魁天钺等十几颗星的落宫。
  // 旧写法各表 `?? 0`：未知年干会把一串星全摆到寅/子位（位置错了比少一颗星严重，B3902/B3910 同族）。
  const zhiIdxRaw = DIZHI_INDEX[yearZhi];
  if (zhiIdxRaw === undefined) {
    throw new Error(`紫微排盘失败：年支「${String(yearZhi)}」不在十二支表内`);
  }
  const zhiIdx = zhiIdxRaw;
  if (!TIANGAN.includes(yearGan)) {
    throw new Error(`紫微排盘失败：年干「${String(yearGan)}」不在十干表内`);
  }

  // ------------------------------------------------------------------
  // 步骤1：定命宫
  // 从寅宫(2)起正月，顺数到生月；再从生月所在宫起子时，逆数到生时
  // ------------------------------------------------------------------
  const monthPos = mod(2 + (month - 1), 12);   // 正月=寅(2), 二月=卯(3), ...
  const mingGong = mod(monthPos - hourIdx, 12); // 从生月宫逆数到生时

  // ------------------------------------------------------------------
  // 步骤2：定身宫
  // 从寅宫(2)起正月，顺数到生月；再从生月所在宫起子时，顺数到生时
  // ------------------------------------------------------------------
  const shenGong = mod(monthPos + hourIdx, 12);

  // ------------------------------------------------------------------
  // 步骤3：定命宫干支与五行局
  // 使用五虎遁月法确定命宫天干，再查纳音确定五行局
  // ------------------------------------------------------------------
  const startStemIdx = WUHU_DUN_START[yearGan];
  if (startStemIdx === undefined) {
    throw new Error(`紫微排盘失败：年干「${yearGan}」不在五虎遁表内`);
  }
  const branchOffsetFromYin = mod(mingGong - 2, 12);
  const mingGanIdx = mod(startStemIdx + branchOffsetFromYin, 10);
  const mingGan = TIANGAN[mingGanIdx];
  const mingDizhi = DIZHI[mingGong];
  const mingGanzhi = mingGan + mingDizhi;
  // B3971：命宫干支纳音 / 五行局缺表 ⇒ 显式报错（旧写法先兜「海中金」再兜局数 2：
  // 五行局决定紫微星位、长生起点与起运岁数，是整个大限链的根骨（B3919 同族））
  const nayin = NAYIN_MAP[mingGanzhi];
  if (!nayin) {
    throw new Error(`紫微排盘失败：命宫干支「${mingGanzhi}」不在六十甲子纳音表内`);
  }
  const wuxingJu = WUXING_JU_TABLE[nayin];
  if (!wuxingJu) {
    throw new Error(`紫微排盘失败：纳音「${nayin}」不在五行局表内`);
  }

  // ------------------------------------------------------------------
  // 步骤4：初始化十二宫位
  // ------------------------------------------------------------------
  const palaces: ZiweiPalace[] = [];
  for (let i = 0; i < 12; i++) {
    // 十二宫布向：《全书》安十二宫例第二十一「男女俱从逆转切忌莫顺去」——兄弟在命宫逆时针
    // （P-1）、父母在 P+1；iztro PALACES 序（soul+1=父母）同证。B229 修正——旧实现
    // PALACE_NAMES[mod(i - mingGong)] 为顺布（兄弟=P+1），与诀文明文相反，致全盘十二宫名错位。
    const lifePalaceIdx = mod(mingGong - i, 12);
    palaces.push({
      index: i,
      name: PALACE_NAMES[lifePalaceIdx],
      dizhi: DIZHI[i],
      mainStars: [],
      auxStars: [],
      shaStars: [],
      miscStars: [],
      sihua: [],
      brightness: "",
    });
  }

  /** 将星曜放入指定宫位 */
  /**
   * B3910：安星表查不到时**不摆**并登记。
   * 旧写法 `GUSU_TABLE[zhiIdx] ?? 10` 会把星摆到"第 11 个宫"这种编出来的位置 ——
   * 与 B3902「星落中宫」同族：位置错了的结论比"少一颗星"严重得多。
   */
  const placeStarIfResolved = (palaceIdx: number | undefined, starName: string) => {
    if (palaceIdx === undefined || !Number.isFinite(palaceIdx)) {
      if (!ziweiPlacementSkips.includes(starName)) ziweiPlacementSkips.push(starName);
      return;
    }
    placeStar(palaceIdx, starName);
  };

  const placeStar = (palaceIdx: number, starName: string) => {
    const idx = mod(palaceIdx, 12);
    if (MAIN_STAR_SET.has(starName)) {
      palaces[idx].mainStars.push(starName);
    } else if (AUX_STAR_SET.has(starName)) {
      palaces[idx].auxStars.push(starName);
    } else if (SHA_STAR_SET.has(starName)) {
      palaces[idx].shaStars.push(starName);
    } else if (MISC_STAR_SET.has(starName)) {
      if (!palaces[idx].miscStars.includes(starName)) {
        palaces[idx].miscStars.push(starName);
      }
    }
  };

  /** 查找星曜所在宫位索引 */
  const findStarPalace = (starName: string): number => {
    for (let i = 0; i < 12; i++) {
      const p = palaces[i];
      if (p.mainStars.includes(starName) ||
          p.auxStars.includes(starName) ||
          p.shaStars.includes(starName)) {
        return i;
      }
    }
    return -1;
  };

  // ------------------------------------------------------------------
  // 步骤5：安紫微星及紫微星系（6星）
  // 紫微位置由生日数和五行局查紫微起例表确定
  // 其余5星按固定偏移逆行安星
  // ------------------------------------------------------------------
  const ziweiPos = ZIWEI_TABLE[wuxingJu][day - 1];
  for (const [starName, offset] of Object.entries(ZIWEI_SYSTEM_OFFSETS)) {
    const pos = mod(ziweiPos + offset, 12);
    placeStar(pos, starName);
  }

  // ------------------------------------------------------------------
  // 步骤6：安天府星系（8星）
  // 天府与紫微以寅申线对称：天府 = (4 - 紫微 + 12) % 12
  // 其余7星按固定偏移顺行安星
  // ------------------------------------------------------------------
  const tianfuPos = mod(4 - ziweiPos, 12);
  for (const [starName, offset] of Object.entries(TIANFU_SYSTEM_OFFSETS)) {
    const pos = mod(tianfuPos + offset, 12);
    placeStar(pos, starName);
  }

  // ------------------------------------------------------------------
  // 步骤7：安辅星
  // 文昌文曲按时辰、左辅右弼按月份、天魁天钺按年干、禄存按年干、天马按年支、红鸾天喜按年支
  // ------------------------------------------------------------------
  // 文昌：从戌起子时逆行
  placeStar(WENCHANG_TABLE[hourIdx], "文昌");
  // 文曲：从辰起子时顺行
  placeStar(WENQU_TABLE[hourIdx], "文曲");
  // 左辅：从辰起正月顺行
  placeStar(ZUOFU_TABLE[month - 1], "左辅");
  // 右弼：从戌起正月逆行
  placeStar(YOUBI_TABLE[month - 1], "右弼");
  // 天魁天钺：按年干（门派可配，缺省《紫微斗数全书》清刊本字序派）
  const kuiyue = getKuiyueTables(data.kuiyueSchool ?? "quanshu");
  // B3972：年干已校验（入口）⇒ 缺表即表失配，改用「不摆并登记」而不是静默摆到子位
  placeStarIfResolved(kuiyue.kui[yearGan], "天魁");
  placeStarIfResolved(kuiyue.yue[yearGan], "天钺");
  // 禄存：按年干
  placeStarIfResolved(LUCUN_TABLE[yearGan], "禄存");
  // 天马：按年支三合局
  const tianmaGroup = mod(zhiIdx, 4);
  placeStarIfResolved(TIANMA_TABLE[tianmaGroup], "天马");
  // 红鸾：从卯起子年逆行
  const hongluanPos = HONGLUAN_TABLE[zhiIdx];
  placeStarIfResolved(hongluanPos, "红鸾");
  // 天喜：红鸾对宫
  if (hongluanPos !== undefined) placeStarIfResolved(mod(hongluanPos + 6, 12), "天喜");

  // ------------------------------------------------------------------
  // 步骤8：安煞星
  // 擎羊陀罗按年干、火星铃星按年支+时辰、地空地劫按时辰
  // ------------------------------------------------------------------
  // 擎羊：禄前一位
  placeStarIfResolved(QINGYANG_TABLE[yearGan], "擎羊");
  // 陀罗：禄后一位
  placeStarIfResolved(TUOLUO_TABLE[yearGan], "陀罗");
  // 火星：按年支三合局起子时顺行
  const huoxingStart = HUOXING_START[tianmaGroup];
  if (huoxingStart !== undefined) placeStarIfResolved(mod(huoxingStart + hourIdx, 12), "火星");
  // 铃星：按年支三合局起子时顺行
  const lingxingStart = LINGXING_START[tianmaGroup];
  if (lingxingStart !== undefined) placeStarIfResolved(mod(lingxingStart + hourIdx, 12), "铃星");
  // 地空：从亥起子时逆行（《全书》天空地劫诀：逆向便是天空乡）
  placeStar(DIKONG_TABLE[hourIdx], "地空");
  // 地劫：从亥起子时顺行（《全书》注文：丑时生者劫顺在子宫）
  placeStar(DIJIE_TABLE[hourIdx], "地劫");

  // ------------------------------------------------------------------
  // 步骤8.5：安杂曜（中天星系、吉曜、凶曜）
  // ------------------------------------------------------------------
  // 中天星系
  // 长生十二神（批次64 补全遗漏）：《全书》卷二「安长生沐浴… 男命顺数、女命
  // 逆数。火局命寅起长生。木局命亥起长生。水局命申起长生。金局命巳起长生。
  // 土局命申起长生」——紫微土五局同水二局俱起申（与八字土长生寅不同，
  // 体系独立勿混淆）
  const CHANGSHENG_START_BY_JU: Record<number, number> = {
    2: 8, 3: 11, 4: 5, 5: 8, 6: 2, // 水二局申 木三局亥 金四局巳 土五局申 火六局寅
  };
  const CHANGSHENG_STAGES = [
    "长生", "沐浴", "冠带", "临官", "帝旺", "衰",
    "病", "死", "墓", "绝", "胎", "养",
  ];
  // B3912：局数查不到 ⇒ 整组长生十二神**不摆**（旧写法 `?? 8` 会把 12 颗星从"申宫"起排，全盘错位）
  const csStart = CHANGSHENG_START_BY_JU[wuxingJu];
  if (csStart === undefined) {
    ziweiPlacementSkips.push("长生十二神");
  } else {
    for (let st = 0; st < 12; st++) {
      const csIdx = gender === "male" ? mod(csStart + st, 12) : mod(csStart - st, 12);
      placeStar(csIdx, CHANGSHENG_STAGES[st]);
    }
  }

  placeStar(TIANXING_TABLE[month - 1], "天刑");
  placeStar(TIANYAO_TABLE[month - 1], "天姚");
  // 《紫微斗数全书》卷二：「安天哭天虚星诀论本生年支……哭逆巳兮虚顺未，
  // 数到生年便居中」「安龙池凤阁诀论本生年支龙池子顺辰，凤阁子戌逆」
  // ——四星均按年支（批次60 原文修正，旧实现按生时查表）
  placeStar(TIANKU_TABLE[zhiIdx], "天哭");
  placeStar(TIANXU_TABLE[zhiIdx], "天虚");
  placeStar(LONGCHI_TABLE[zhiIdx], "龙池");
  placeStar(FENGGE_TABLE[zhiIdx], "凤阁");
  placeStar(JIESHEN_TABLE[month - 1], "解神");
  // 天巫：B236 裁决改月系诀（正五九月在巳…，旧年支三合局系类比无锚废置）
  placeStar(TIANWU_TABLE[month - 1], "天巫");
  placeStar(TIANYUE_MISC_TABLE[month - 1], "天月");
  // 阴煞：B236 补建（通行系月系星，卷二无载；安阴煞诀语料锚 laiboyee+iztro 同式）
  placeStar(YINSHA_TABLE[month - 1], "阴煞");
  if (TIANCHU_TABLE[yearGan] !== undefined) placeStar(TIANCHU_TABLE[yearGan], "天厨");
  if (TIANFU_MISC_TABLE[yearGan] !== undefined) placeStar(TIANFU_MISC_TABLE[yearGan], "天福");
  if (TIANGUAN_TABLE[yearGan] !== undefined) placeStar(TIANGUAN_TABLE[yearGan], "天官");
  
  // 吉曜
  // 《紫微斗数全书》安三台八座二星诀：「三台寻左辅将初一日加在左辅宫，顺数至
  // 本生日安之。八座寻右弼将初一加右弼宫逆数至本生日安之」（批次61 原文修正，
  // 旧实现按生月查静态表与原文不符）——三台=左辅宫+(日-1)顺行，八座=右弼宫-(日-1)逆行
  const zuofuIdx = ZUOFU_TABLE[month - 1];
  const youbiIdx = YOUBI_TABLE[month - 1];
  placeStar(mod(zuofuIdx + day - 1, 12), "三台");
  placeStar(mod(youbiIdx - (day - 1), 12), "八座");
  if (EN_GUANG_TABLE[yearGan] !== undefined) placeStar(EN_GUANG_TABLE[yearGan], "恩光");
  if (TIANGUI_TABLE[yearGan] !== undefined) placeStar(TIANGUI_TABLE[yearGan], "天贵");
  // 台辅/封诰按生时（全书原文「由午宫起子顺数至本生时」「由寅起宫子顺数至本生时」✓）
  placeStar(TAIFU_TABLE[hourIdx], "台辅");
  placeStar(FENGGAO_TABLE[hourIdx], "封诰");
  
  // 凶曜
  placeStarIfResolved(POSUI_TABLE[zhiIdx], "破碎");
  placeStarIfResolved(GUSU_TABLE[zhiIdx], "寡宿");
  placeStarIfResolved(GUCHEN_TABLE[zhiIdx], "孤辰");
  placeStarIfResolved(FEILIAN_TABLE[zhiIdx], "蜚廉");
  
  // 天才、天寿（动态计算）
  const tiancaiPos = mod(mingGong + zhiIdx, 12);
  placeStar(tiancaiPos, "天才");
  const tianshouPos = mod(shenGong + zhiIdx, 12);
  placeStar(tianshouPos, "天寿");
  
  // 天空
  placeStar(TIANKONG_TABLE[hourIdx], "天空");

  // 截空（按年干，占两个宫位）
  const jiekong = JIEKONG_TABLE[yearGan];
  if (jiekong) {
    placeStar(jiekong[0], "截空");
    placeStar(jiekong[1], "截空");
  }

  // 旬空（按年干支算旬首干支再查表；XUNKONG_TABLE 键为旬首格式，如庚午→甲子旬）
  // 60 甲子序 = mod(ganSeq*6 - zhiIdx*5, 60)；旬首序 = 序 - 序%10；yearGan 上游已校验合法，无需防御
  const ganSeq = TIANGAN.indexOf(yearGan);
  const ganzhiSeq = mod(ganSeq * 6 - zhiIdx * 5, 60);
  const xunShouZhiIdx = mod(ganzhiSeq - (ganzhiSeq % 10), 12);
  const xunkong = XUNKONG_TABLE["甲" + DIZHI[xunShouZhiIdx]];
  if (xunkong) {
    placeStar(xunkong[0], "旬空");
    placeStar(xunkong[1], "旬空");
  }

  // 截路（按时辰，占两个宫位）
  const jielu = JIELU_TABLE[hourIdx];
  if (jielu) {
    placeStar(jielu[0], "截路");
    placeStar(jielu[1], "截路");
  }

  // 新增杂曜安放（天伤/天使/天德/月德/天乙贵人/红艳/年解/天官贵人）
  // 《紫微斗数全书》安天伤天使诀第三十三：「天伤安在奴仆宫，天使安在疾厄宫」（由命宫定，
  // 批次59 原文修正——旧实现按年支查表与原文不符）
  // 逆布宫索引（B229 同步修正）：奴仆(交友)=P+5≡P-7，疾厄=P+7≡P-5
  placeStar(mod(mingGong + 5, 12), "天伤");
  placeStar(mod(mingGong + 7, 12), "天使");
  // B3972：天德表缺项 ⇒ 不摆并登记（不再兜 9=亥位）
  placeStarIfResolved(TIANDE_TABLE[zhiIdx], "天德");
  // 月德：B234 裁决——《全书》安天德月德解神诀明文「月德星从子上起子，顺数至流年太岁上是也」
  // （维基文库卷二/古文岛第四十四/识典古籍明刊本 SDZJ0170 三独立转录源一致）→ 月德位=年支本宫；
  // 旧三合局表（申子辰→亥等）无古籍锚、iztro 巳起（z+5）系中州派现代变体，均不采
  placeStar(zhiIdx, "月德");
  if (TIANYI_GUIREN_TABLE[yearGan] !== undefined) placeStar(TIANYI_GUIREN_TABLE[yearGan], "天乙贵人");
  if (HONGYAN_TABLE[yearGan] !== undefined) placeStar(HONGYAN_TABLE[yearGan], "红艳");
  // 年解：B235 裁决改年系（《全书》卷二解神诀戌起子逆数至当生年太岁，旧申起正月逆数无锚废置）
  placeStar(NIANJIE_TABLE[zhiIdx], "年解");
  if (TIANGUAN_GUIREN_TABLE[yearGan] !== undefined) placeStar(TIANGUAN_GUIREN_TABLE[yearGan], "天官贵人");

  // 杂曜安放（10 颗，查法来源见各表注释；旬空已在步骤6安放，红鸾/天喜在辅星系安放）
  placeStar(TIANYI_TABLE[month - 1], "天医");
  if (LUXUN_TABLE[yearGan] !== undefined) placeStar(LUXUN_TABLE[yearGan], "禄勋");
  const jinkuiGroup = mod(zhiIdx, 4);
  if (JINKUI_TABLE[jinkuiGroup] !== undefined) placeStar(JINKUI_TABLE[jinkuiGroup], "金匮");
  placeStar(TIANDEHE_TABLE[zhiIdx], "天德合");
  // 月德合：月德（年支本宫，B234 裁决）之六合 partner(z)=(1−z)%12：子年月德子合丑(1)、
  // 丑年丑合子(0)、寅年寅合亥(11)、卯年卯合戌(10)、辰年辰合酉(9)、巳年巳合申(8)、
  // 午年午合未(7)、未年未合午(6)、申年申合巳(5)、酉年酉合辰(4)、戌年戌合卯(3)、亥年亥合寅(2)
  placeStar(YUEDEHE_TABLE[zhiIdx], "月德合");
  // 天福：已按年干安放（见上 步骤8.5 TIANFU_MISC_TABLE，评分走 MISC_STAR_SCORES["天福"]）

  // 博士十二神（按年干起始，阳男阴女顺行，阴男阳女逆行）
  // B3910：查不到年干起始宫 ⇒ 跳过整组博士十二神（不再从"第 12 宫"开始摆 12 颗星）
  const boshiStart = BOSHI_START[yearGan];
  if (boshiStart === undefined) ziweiPlacementSkips.push("博士十二神");
  const boshiForward =
    (GAN_YINYANG[yearGan] === "阳" && gender === "male") ||
    (GAN_YINYANG[yearGan] === "阴" && gender === "female");
  for (let i = 0; boshiStart !== undefined && i < BOSHI_STARS.length; i++) {
    const pos = boshiForward ? mod(boshiStart + i, 12) : mod(boshiStart - i, 12);
    placeStar(pos, BOSHI_STARS[i]);
  }

  // 流年将前十二神（按年支三合局起始，顺行）
  // B3983：将前十二神按三合局起宫 —— 4 组全覆盖，缺组即表失配
  const jiangxingStart = JIANGXING_START[mod(zhiIdx, 4)];
  if (jiangxingStart === undefined) {
    throw new Error(`流年将前十二神安位失败：三合组 ${mod(zhiIdx, 4)} 不在将星起宫表内`);
  }
  for (let i = 0; i < LIUNIAN_JIANGQIAN_STARS.length; i++) {
    placeStar(mod(jiangxingStart + i, 12), LIUNIAN_JIANGQIAN_STARS[i]);
  }

  // 岁前十二神（B232 通行《全书》口径：岁建起生年支顺行，详见 SUIQIAN_STARS 注释）
  // 注意：小耗/大耗/病符/天德 与博士十二神/吉星区同名，placeStar 按宫去重（同宫仅存一份）
  for (let i = 0; i < SUIQIAN_STARS.length; i++) {
    const pos = mod(zhiIdx + i, 12);
    if (!palaces[pos].miscStars.includes(SUIQIAN_STARS[i])) {
      palaces[pos].miscStars.push(SUIQIAN_STARS[i]);
    }
  }

  // ------------------------------------------------------------------
  // 步骤9：安四化（年干四化，根据版本切换）
  // 查十天干四化表，将四化标签附加到对应星曜所在宫位
  // ------------------------------------------------------------------
  const sihuaTable = getSihuaTable(sihuaVersion);
  // B3961：年干缺表/非法 => 不落四化标签（旧写法兜甲年：整盘静默变成「廉破武阳」）
  // 安星链其它表（禄存/擎羊…）仍走 `?? 0`，属 B3919 runner 层「缺年干支拒排」的前置守卫；
  // 此处至少不再伪造四化。findStarPalace('') 返回 -1 ⇒ 自然跳过。
  const sihuaInfo = sihuaTable[yearGan] ?? SIHUA_TABLE[yearGan] ?? { lu: '', quan: '', ke: '', ji: '' };
  const sihuaPairs: { star: string; label: string }[] = [
    { star: sihuaInfo.lu, label: "化禄" },
    { star: sihuaInfo.quan, label: "化权" },
    { star: sihuaInfo.ke, label: "化科" },
    { star: sihuaInfo.ji, label: "化忌" },
  ];
  for (const { star, label } of sihuaPairs) {
    const palaceIdx = findStarPalace(star);
    if (palaceIdx >= 0) {
      palaces[palaceIdx].sihua.push(label);
    }
  }

  // ------------------------------------------------------------------
  // 步骤10：判定7级亮度
  // 对每宫首主星查亮度表；空宫标"空宫"
  // ------------------------------------------------------------------
  for (let i = 0; i < 12; i++) {
    const palace = palaces[i];
    if (palace.mainStars.length > 0) {
      const firstStar = palace.mainStars[0];
      palace.brightness = getBrightness(firstStar, i);
    } else {
      palace.brightness = "空宫";
    }
  }

  // ------------------------------------------------------------------
  // 步骤11：排大限
  // 依据：《紫微斗数全书》卷二安大限诀（维基文库逐字）：「阳男阴女从命前一宫起顺行
  // （前是父母宫）；阴男阳女从命后一宫起逆行（后是兄弟宫）」——顺行=命→父母→福德
  // 方向（mingGong+i），与 B229 修正后的宫序（兄弟=P-1、父母=P+1）配套自洽。
  // 起运年龄 = 五行局数（水二局2岁起，木三局3岁起，...）
  // 每限10年，共12限
  // ------------------------------------------------------------------
  // B3992：年干阴阳缺表 ⇒ 报错（旧写法兜「阳」：大限**顺逆**直接由它决定，
  // 而阳男/阴女顺行、阴男/阳女逆行 —— 兜错方向会让 12 个大限整体镜像，且看不出来）
  const ganYinYang = GAN_YINYANG[yearGan];
  if (ganYinYang !== '阳' && ganYinYang !== '阴') {
    throw new Error(`紫微排大限失败：年干「${String(yearGan)}」不在十干阴阳表内`);
  }
  const isForward =
    (ganYinYang === "阳" && gender === "male") ||
    (ganYinYang === "阴" && gender === "female");

  const daxian: ZiweiChart['daxian'] = [];
  const startAge = wuxingJu;
  for (let i = 0; i < 12; i++) {
    const palaceIdx = isForward
      ? mod(mingGong + i, 12)
      : mod(mingGong - i, 12);
    /**
     * B4474：**纯查表**补上"这一步大限落在哪个宫、宫里有什么"（不重算任何结论）。
     * `palaces` 已在上面构造完成；缺失时给出显式空值，不编造星曜（B3864「缺数据不许给吉」）。
     */
    const p = palaces[palaceIdx];
    daxian.push({
      startAge: startAge + i * 10,
      endAge: startAge + (i + 1) * 10 - 1,
      palace: palaceIdx,
      palaceName: p?.name ?? '未知',
      dizhi: p?.dizhi ?? '',
      mainStars: [...(p?.mainStars ?? [])],
      auxStars: [...(p?.auxStars ?? [])],
      shaStars: [...(p?.shaStars ?? [])],
      brightness: p?.brightness ?? '',
    });
  }

  // ------------------------------------------------------------------
  // 构建并返回完整命盘
  // ------------------------------------------------------------------
  // 命主：《紫微斗数全书》以命宫地支起（身主方以年支起）
  // B3915：命主/身主查不到 ⇒ `null` + 登记（默认给"贪狼/火星"是最容易被当真的一种兜底）
  const mingzhuStar = MINGZHU_MAP[mingGong] ?? null;
  const shenzhuStar = SHENZHU_MAP[zhiIdx] ?? null;
  if (mingzhuStar === null && !ziweiPlacementSkips.includes("命主")) ziweiPlacementSkips.push("命主");
  if (shenzhuStar === null && !ziweiPlacementSkips.includes("身主")) ziweiPlacementSkips.push("身主");

  const chart: ZiweiChart = {
    mingGong,
    shenGong,
    wuxingJu,
    nayin,
    mingGanzhi,
    palaces,
    sihua: {
      lu: sihuaInfo.lu,
      quan: sihuaInfo.quan,
      ke: sihuaInfo.ke,
      ji: sihuaInfo.ji,
    },
    daxian,
    score: 0, // 评分由 ziwei_scoring.ts 计算
    mingzhuStar,
    shenzhuStar,
    birthYear: data.lunarYear,
    yearGanzhi: yearGan + yearZhi,
    birthYearZhiIndex: zhiIdx,
    birthLunarMonth: month,
    birthHourIdx: hourIdx,
    mode: data.ziweiMode ?? "feixing",
    leapMonthStrategy: leapStrategy, // B960：记录生效策略（如未显式传则由 mode 配置决定）
    sihuaVersion,
    gender,
    /** B5677：年界/历法/干支来源随盘记录（调用方不必再猜"这个 year 是公历还是农历"） */
    yearBasis: {
      calendar: data.calendar ?? 'lunar',
      boundary: data.yearBoundary ?? 'lunar-new-year',
      source: yearSource,
    },
  };

  // ------------------------------------------------------------------
  // 步骤12：借星安宫分析（空宫借对宫星曜）
  // ------------------------------------------------------------------
  try {
    chart.borrowStarResult = analyzeBorrowStarForChart(chart);
  } catch (_err) {
    // 借星安宫分析失败不影响主流程
  }

  return chart;
}

// ============================================================================
// 附加工具函数
// ============================================================================

/**
 * 获取命盘的五行局名称（如"水二局"、"木三局"等）
 */
export function getWuxingJuName(chart: ZiweiChart): string {
  return JU_WUXING_NAME[chart.wuxingJu] || `未知(${chart.wuxingJu}局)`;
}

/**
 * 获取命盘的身宫所在的事项宫名
 */
export function getShenGongName(chart: ZiweiChart): string {
  const palace = chart.palaces[chart.shenGong];
  return palace ? palace.name : "未知";
}

/**
 * 获取大限信息描述
 */
export function getDaxianDescription(chart: ZiweiChart): string[] {
  return chart.daxian.map((d) => {
    const palace = chart.palaces[d.palace];
    const palaceName = palace ? palace.name : "未知";
    const stars = palace
      ? [...palace.mainStars, ...palace.auxStars, ...palace.shaStars].join("、")
      : "无星";
    return `${d.startAge}-${d.endAge}岁 ${palaceName}宫 [${stars || "空宫"}]`;
  });
}

/**
 * 获取命盘中的所有星曜及其所在宫位
 */
export function getAllStarPositions(chart: ZiweiChart): Record<string, { palace: number; palaceName: string; type: string }> {
  const result: Record<string, { palace: number; palaceName: string; type: string }> = {};
  for (let i = 0; i < 12; i++) {
    const p = chart.palaces[i];
    for (const star of p.mainStars) {
      result[star] = { palace: i, palaceName: p.name, type: "主星" };
    }
    for (const star of p.auxStars) {
      result[star] = { palace: i, palaceName: p.name, type: "辅星" };
    }
    for (const star of p.shaStars) {
      result[star] = { palace: i, palaceName: p.name, type: "煞星" };
    }
    for (const star of p.miscStars) {
      result[star] = { palace: i, palaceName: p.name, type: "杂曜" };
    }
  }
  return result;
}

/**
 * 验证命盘完整性
 */
export function validateChart(chart: ZiweiChart): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // 检查14主星是否都已安放
  for (const starName of MAIN_STAR_NAMES) {
    let found = false;
    for (const p of chart.palaces) {
      if (p.mainStars.includes(starName)) {
        found = true;
        break;
      }
    }
    if (!found) {
      errors.push(`主星${starName}未安放`);
    }
  }

  // 检查宫位数量
  if (chart.palaces.length !== 12) {
    errors.push(`宫位数量应为12，实际为${chart.palaces.length}`);
  }

  // 检查大限数量
  if (chart.daxian.length !== 12) {
    errors.push(`大限数量应为12，实际为${chart.daxian.length}`);
  }

  // 检查五行局范围
  if (chart.wuxingJu < 2 || chart.wuxingJu > 6) {
    errors.push(`五行局数应在2-6之间，实际为${chart.wuxingJu}`);
  }

  return { valid: errors.length === 0, errors };
}
