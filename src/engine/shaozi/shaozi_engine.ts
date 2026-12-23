/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数排算引擎
 *
 * 核心算法：
 * 1. 数取法 — 天干地支转换为数
 * 2. 天数/地数 — 奇数值归天数，偶数值归地数，分别求和
 * 3. 河洛理数起卦 — 天数%25配上卦，地数%30配下卦，阳男阴女天数在上
 * 4. 天命数/地命数/人命数 — 父母年龄与月时气数推导
 * 5. MinuteBase — 出生刻分对应基数（24刻制）
 * 6. 元会运世 — 皇极经世大周期定位
 * 7. 条文 ID 生成 — 范围 1111-7254
 *
 * 与铁板神数的区别：
 * - 邵子偏数理象，铁板偏六亲刻应
 * - 邵子 MinuteBase 一刻=004 起算，铁板 S_Base 一刻=104 起算
 * - 邵子用数取法（戊一乙癸二…），铁板用太玄数（甲九乙八…）
 */

import {
  findNearestClause,
  getAllShaoziClauses,
  type ShaoziClause,
} from "./shaozi_clause_index.ts";
import { TIANGAN } from "../constants.ts";
import { getQishuValue } from "./shaozi_qishu_table.ts";
import { getSoundChar, getHourIndex } from "./shaozi_sound_table.ts";
import { calculateFullCycle } from "./shaozi_yuanhuiyunshi.ts";
import { getClauseByRealId } from "./shaozi_real_id_map.ts";
import { shaoziHuntian, type ShaoziHuntianResult } from "./shaozi_huntian.ts";
import { calcDayunGanzhiClauses, deriveDayunGanzhi, type DayunGanzhiOutput } from "./shaozi_dayun_ganzhi.ts";
import { calcDayunDecadeClauses, type DayunDecadeResult } from "./shaozi_dayun_decade.ts";
import { calcLiunianGuaMethod, type LiunianGuaResult } from "./shaozi_liunian_gua.ts";
import { calcShenshaLiunian, type ShenshaLiunianResult } from "./shaozi_shensha_liunian.ts";
import {
  shaoziShoumingScan,
  shaoziLiunianScan,
  type ShaoziShoumingScanResult,
  type ShaoziLiunianScanResult,
} from "./shaozi_shouming.ts";

// ======================== 数取法映射 ========================

/** 天干数取法（邵子神数起数秘诀）：戊一乙癸二，庚三辛四同，壬甲从六数，丁七丙八宫，己九无差别 */
const GAN_NUMBER: Record<string, number> = {
  "戊": 1, "乙": 2, "癸": 2,
  "庚": 3, "辛": 4,
  "壬": 6, "甲": 6,
  "丁": 7, "丙": 8, "己": 9,
};

/**
 * 地支数取法（传统河图生成数体系）
 *
 * 河图生成数口诀：
 *   "亥子一六水，寅卯三八木，巳午二七火，申酉四九金，辰戌丑未土五十"
 *   即：水1/6, 火2/7, 木3/8, 金4/9, 土5/10
 */
const ZHI_NUMBER: Record<string, number> = {
  子: 1, 亥: 6,   // 水
  寅: 3, 卯: 8,   // 木
  巳: 2, 午: 7,   // 火
  申: 4, 酉: 9,   // 金
  辰: 5, 戌: 5, 丑: 10, 未: 10, // 土
};

export function getGanNumber(gan: string): number { return GAN_NUMBER[gan] ?? 0; }
export function getZhiNumber(zhi: string): number { return ZHI_NUMBER[zhi] ?? 0; }

function getShuzhiValue(char: string): number { return GAN_NUMBER[char] ?? ZHI_NUMBER[char] ?? 0; }

// ======================== 先天八卦序 ========================

const XIANTIAN_BAGUA_NAMES = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

/** 先天八卦数：乾=1, 兑=2, 离=3, 震=4, 巽=5, 坎=6, 艮=7, 坤=8 */
const XIANTIAN_BAGUA_INDEX: Record<string, number> = {
  '乾': 1, '兑': 2, '离': 3, '震': 4,
  '巽': 5, '坎': 6, '艮': 7, '坤': 8,
};

/** 地支序（子=1…亥=12） */
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/**
 * 邵子64卦数表（公式：内卦先天数 × 100 + 外卦先天数）
 * 验证：乾(上乾下乾)=101, 震(上震下震)=404, 离=303, 临(上坤下兑)=208, 萃(上兑下坤)=802
 */
export function getShaoziGuaShu(upperTrigram: string, lowerTrigram: string): number {
  // B3974：卦名不在八卦表 ⇒ 显式报错（旧写法兜 8=坤：未知卦会得到「坤×坤=808」这种合法卦数）
  const inner = XIANTIAN_BAGUA_INDEX[lowerTrigram];
  const outer = XIANTIAN_BAGUA_INDEX[upperTrigram];
  if (!inner || !outer) {
    throw new Error(
      `邵子卦数计算失败：上下卦须为八卦名（收到 上「${upperTrigram}」下「${lowerTrigram}」）`,
    );
  }
  return inner * 100 + outer;
}

// ======================== 卦名→上下卦查找表（内联，避免循环依赖） ========================

/** 64卦名 → {upper, lower}（基于周易卦序；B1209 导出供十年总断大运法复用，单一数据源） */
export const HEXAGRAM_LOOKUP: Record<string, { upper: string; lower: string }> = {
  '乾': { upper: '乾', lower: '乾' }, '坤': { upper: '坤', lower: '坤' },
  '屯': { upper: '坎', lower: '震' }, '蒙': { upper: '艮', lower: '坎' },
  '需': { upper: '坎', lower: '乾' }, '讼': { upper: '乾', lower: '坎' },
  '师': { upper: '坤', lower: '坎' }, '比': { upper: '坎', lower: '坤' },
  '小畜': { upper: '巽', lower: '乾' }, '履': { upper: '乾', lower: '兑' },
  '泰': { upper: '坤', lower: '乾' }, '否': { upper: '乾', lower: '坤' },
  '同人': { upper: '乾', lower: '离' }, '大有': { upper: '离', lower: '乾' },
  '谦': { upper: '坤', lower: '艮' }, '豫': { upper: '震', lower: '坤' },
  '随': { upper: '兑', lower: '震' }, '蛊': { upper: '艮', lower: '巽' },
  '临': { upper: '坤', lower: '兑' }, '观': { upper: '巽', lower: '坤' },
  '噬嗑': { upper: '离', lower: '震' }, '贲': { upper: '艮', lower: '离' },
  '剥': { upper: '艮', lower: '坤' }, '复': { upper: '坤', lower: '震' },
  '无妄': { upper: '乾', lower: '震' }, '大畜': { upper: '艮', lower: '乾' },
  '颐': { upper: '艮', lower: '震' }, '大过': { upper: '兑', lower: '巽' },
  '坎': { upper: '坎', lower: '坎' }, '离': { upper: '离', lower: '离' },
  '咸': { upper: '兑', lower: '艮' }, '恒': { upper: '震', lower: '巽' },
  '遁': { upper: '乾', lower: '艮' }, '大壮': { upper: '震', lower: '乾' },
  '晋': { upper: '离', lower: '坤' }, '明夷': { upper: '坤', lower: '离' },
  '家人': { upper: '巽', lower: '离' }, '睽': { upper: '离', lower: '兑' },
  '蹇': { upper: '坎', lower: '艮' }, '解': { upper: '震', lower: '坎' },
  '损': { upper: '艮', lower: '兑' }, '益': { upper: '巽', lower: '震' },
  '夬': { upper: '兑', lower: '乾' }, '姤': { upper: '乾', lower: '巽' },
  '萃': { upper: '兑', lower: '坤' }, '升': { upper: '坤', lower: '巽' },
  '困': { upper: '兑', lower: '坎' }, '井': { upper: '坎', lower: '巽' },
  '革': { upper: '兑', lower: '离' }, '鼎': { upper: '离', lower: '巽' },
  '震': { upper: '震', lower: '震' }, '艮': { upper: '艮', lower: '艮' },
  '渐': { upper: '巽', lower: '艮' }, '归妹': { upper: '震', lower: '兑' },
  '丰': { upper: '震', lower: '离' }, '旅': { upper: '离', lower: '艮' },
  '巽': { upper: '巽', lower: '巽' }, '兑': { upper: '兑', lower: '兑' },
  '涣': { upper: '巽', lower: '坎' }, '节': { upper: '坎', lower: '兑' },
  '中孚': { upper: '巽', lower: '兑' }, '小过': { upper: '震', lower: '艮' },
  '既济': { upper: '坎', lower: '离' }, '未济': { upper: '离', lower: '坎' },
};

// ======================== 三命数查找表（附表1-2/6/7） ========================

/** 附表6 人命数生辰卦位表（农历月→卦，非闰月行；摘自交付包 shaizi.js v2） */
const SZ_MONTH_GUA: Record<number, string> = {
  1: '丰', 2: '丰', 3: '震', 4: '震', 5: '恒', 6: '恒',
  7: '解', 8: '解', 9: '小过', 10: '小过', 11: '豫', 12: '豫',
};

/** 附表6 闰月行（农历闰月→卦） */
const SZ_MONTH_GUA_LEAP: Record<number, string> = {
  1: '明夷', 2: '明夷', 3: '复', 4: '复', 5: '升', 6: '升',
  7: '师', 8: '师', 9: '谦', 10: '谦', 11: '坤', 12: '坤',
};

/**
 * 农历月份对应卦名（附表6 生辰卦位表直查）
 * 对照例B：农历六月（非闰）→ 恒（卦数 = 下巽5×100 + 上震4 = 504）
 *
 * @param lunarMonth 农历月份 1-12
 * @param lunarDay 农历日期（附表6 仅按月定位，日期不参与；保留参数以兼容旧签名）
 * @param isLeap 是否闰月（闰月查附表6 闰月行）
 */
function getMonthDayGua(lunarMonth: number, lunarDay: number, isLeap: boolean = false): string {
  void lunarDay; // 附表6 与日期无关
  const table = isLeap ? SZ_MONTH_GUA_LEAP : SZ_MONTH_GUA;
  // B3966：月份不在 1-12 ⇒ 空串（旧写法兜「乾」：越界月份会静默按乾为天卦数算人命数）
  return table[lunarMonth] ?? '';
}

/** @deprecated 保留旧表供兼容 */
const HOUR_SOUND_TABLE: Record<string, number> = {
  子: 1, 丑: 2, 寅: 3, 卯: 4, 辰: 5, 巳: 6, 午: 7, 未: 8, 申: 9, 酉: 10, 戌: 11, 亥: 12,
};

/** @deprecated 保留旧表供兼容 */
const HOUR_QISHU_TABLE: Record<string, number> = {
  子: 9, 丑: 8, 寅: 7, 卯: 6, 辰: 5, 巳: 4, 午: 9, 未: 8, 申: 7, 酉: 6, 戌: 5, 亥: 4,
};

// ======================== 类型定义 ========================

export interface ShaoziBirthData {
  yearGan: string;
  yearZhi: string;
  monthGan: string;
  monthZhi: string;
  dayGan: string;
  dayZhi: string;
  hourGan: string;
  hourZhi: string;
  birthHour: number;
  birthMinute: number;
  birthYear: number;
  age?: number;
  gender?: "male" | "female";
  fatherAge?: number;
  motherAge?: number;
  lunarMonth?: number;
  lunarDay?: number;
  /** 是否闰月（B597 透传：附表6 人命数生辰卦位表闰月行依赖；主链自 solarToLunar.isLeap 注入） */
  isLeapMonth?: boolean;
  /** 使用旧版FactSum合并计算（兼容选项），默认 false */
  useLegacyFactSum?: boolean;
  /** 已知六亲生肖（可选），用于提升条文匹配准确度 */
  knownKinship?: {
    fatherZodiac?: string;
    motherZodiac?: string;
    spouseZodiac?: string;
    childrenZodiac?: string;
    siblingZodiac?: string;
    friendZodiac?: string;
  };
  /** 起运虚岁（可选，混天流年/寿元扫描所值大运映射用；默认 3，交付包 UI 默认值非推演值） */
  qiyunAge?: number;
}

export interface TianshuDishuResult {
  tianshu: number;
  dishu: number;
  total: number;
}

export interface XiantianMingGua {
  upper: string;
  lower: string;
  upperIdx: number;
  lowerIdx: number;
  /** 天数余数（经特殊规则处理后） */
  tianshuRemainder: number;
  /** 地数余数（经特殊规则处理后） */
  dishuRemainder: number;
}

/** 后天命卦结果 */
export interface HoutianMingGua {
  /** 上卦（连山卦序） */
  upper: string;
  /** 下卦（连山卦序） */
  lower: string;
  /** 上卦序号（连山卦序1-9，5寄中宫） */
  upperNum: number;
  /** 下卦序号 */
  lowerNum: number;
  /** 动爻（1-6） */
  dongYao: number;
  /** 变卦上卦 */
  bianUpper: string;
  /** 变卦下卦 */
  bianLower: string;
}

export interface SanMingShuResult {
  tianmingShu: number;
  dimingShu: number;
  renmingShu: number;
}

export interface ShaoziClauseMatch {
  id: number;
  category: string;
  subcategory?: string;
  clause: string;
  hexagram?: string;
  ageRange?: [number, number];
  source: string;
  /** B6：备选条文（Phase D1 收敛后承接双命中降级条；前端可展开查看，默认不展示） */
  extraClause?: ShaoziClauseMatch;
}

export interface ShaoziResult {
  factSum: number;
  tianshuDishu: TianshuDishuResult;
  xiantianMingGua: XiantianMingGua;
  /** 后天命卦（天命数+天数配连山卦序） */
  houtianMingGua?: HoutianMingGua;
  sanMingShu: SanMingShuResult;
  minuteBase: number;
  yuanHuiYunShi: { yuan: number; hui: number; yun: number; shi: number };
  shaoziBase: number;
  clauses: ShaoziClauseMatch[];
  score: number;
  /** 完整流年条文序列（从出生年到未来10年，逐年匹配） */
  yearlyClauses?: ShaoziYearlyResult[];
  /** Phase D3 考刻校准（仅声明已知六亲事实时计算）：考得时辰刻分与当前输入排名 */
  kaoKe?: {
    bestHourGan: string;
    bestHourZhi: string;
    bestKe: number;
    hitCount: number;
    /** 用户输入时辰刻的排名（1=最优） */
    currentRank: number;
    /** 参与考刻的组合数 */
    total: number;
  };
  /** 混天四推（财运/职业；输入为后天命卦） */
  huntianResult?: ShaoziHuntianResult;
  /** 混天二期收口：寿元全段扫描（交付包寿命卡语义：流年链 13–119 岁逐段 htShouMing，exact 段即寿年） */
  shoumingScan?: ShaoziShoumingScanResult;
  /** 混天二期收口：流年全段扫描（交付包流年卡语义：逐段条文 + 36·死位标注，无臆造分级） */
  liunianScan?: ShaoziLiunianScanResult;
  /** B1207：干支五年分断大运法（陈挕《秘旨》断大运；性别缺失时诚实跳过） */
  dayunGanzhiResult?: DayunGanzhiOutput;
  /** B1209：干支十年总断大运法（基于五年分断产出派生，性别缺失/四象缺失时为空数组） */
  dayunDecadeResult?: DayunDecadeResult[];
  /** B1211：流年卦法（陈捨《秘旨》断流年·两年一断 13-84 岁；依赖大运法产出，缺失时诚实跳过） */
  liunianGuaResult?: LiunianGuaResult;
  /** B1216：神煞流年法（陈捨《秘旨》断流年（二）·一年一断，排岁 1 岁—本卦+变卦总年数；性别/后天命卦缺失时诚实跳过） */
  shenshaLiunianResult?: ShenshaLiunianResult;
}

// ======================== MinuteBase（真正刻分制） ========================

/**
 * 刻分索引：一个时辰=2小时=8刻（每刻15分钟）
 * 12时辰 × 8刻 = 96种keIndex
 * 子时起始于23:00，每个时辰跨2个自然小时
 */
/**
 * B5671（复审 §03 邵子）—— **非法钟点必须拒绝**，不能被静默钳到合法刻号。
 * 旧实现 `hour=24` ⇒ shichenIdx=12 ⇒ 刻号 96–103（超出 0–95）；`minute=60/NaN/小数` 同样静默。
 */
export function assertValidClock(hour: number, minute: number): void {
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) {
    throw new RangeError(`非法钟点：hour=${String(hour)} minute=${String(minute)}（必须是整数）`);
  }
  if (hour < 0 || hour > 23) throw new RangeError(`非法钟点：hour=${hour}（应在 0–23）`);
  if (minute < 0 || minute > 59) throw new RangeError(`非法钟点：minute=${minute}（应在 0–59）`);
}

export function getKeIndex(hour: number, minute: number): number {
  assertValidClock(hour, minute);
  // 时辰序号（0-11）：子=0(23-01), 丑=1(01-03), ..., 亥=11(21-23)
  const shichenIdx = hour === 23 ? 0 : Math.floor((hour + 1) / 2);
  // 时辰内的分钟偏移（0-119）
  const hourInShichen = hour === 23 ? 0 : (hour % 2 === 1 ? 0 : 1);
  const minuteOffset = hourInShichen * 60 + minute;
  // 刻序号（0-7），每刻15分钟
  const keInShichen = Math.min(Math.floor(minuteOffset / 15), 7);
  return shichenIdx * 8 + keInShichen;
}

/**
 * MinuteBase基数：keIndex * 100 + subKe * 12 + base
 * subKe: 刻内2细分（前7.5分钟=0，后7.5分钟=1）
 * 总计：12×8×2 = 192种不同的MinuteBase值
 */
export function getMinuteBase(hour: number, minute: number): number {
  const keIndex = getKeIndex(hour, minute);
  // 刻内细分：计算刻内分钟位置，分2段
  const shichenIdx = hour === 23 ? 0 : Math.floor((hour + 1) / 2);
  const hourInShichen = hour === 23 ? 0 : (hour % 2 === 1 ? 0 : 1);
  const minuteOffset = hourInShichen * 60 + minute;
  const keInShichen = Math.min(Math.floor(minuteOffset / 15), 7);
  const minuteInKe = minuteOffset - keInShichen * 15;
  const subKe = minuteInKe >= 8 ? 1 : 0; // 前7.5分钟=0, 后7.5分钟=1
  const base = 4; // 邵子起算基数
  return keIndex * 100 + subKe * 12 + base;
}

// ======================== 天数/地数计算 ========================

/** 天数/地数分别求和。奇数值归天数，偶数值归地数 */
export function calculateTianshuDishu(data: ShaoziBirthData): TianshuDishuResult {
  const values: number[] = [
    getShuzhiValue(data.yearGan), getShuzhiValue(data.yearZhi),
    getShuzhiValue(data.monthGan), getShuzhiValue(data.monthZhi),
    getShuzhiValue(data.dayGan), getShuzhiValue(data.dayZhi),
    getShuzhiValue(data.hourGan), getShuzhiValue(data.hourZhi),
  ];
  const tianshu = values.filter(v => v % 2 === 1).reduce((a, b) => a + b, 0);
  const dishu = values.filter(v => v % 2 === 0).reduce((a, b) => a + b, 0);
  return { tianshu, dishu, total: tianshu + dishu };
}

// ======================== FactSum ========================

export function calculateFactSum(data: ShaoziBirthData): number {
  return (
    getGanNumber(data.yearGan) + getZhiNumber(data.yearZhi) +
    getGanNumber(data.monthGan) + getZhiNumber(data.monthZhi) +
    getGanNumber(data.dayGan) + getZhiNumber(data.dayZhi) +
    getGanNumber(data.hourGan) + getZhiNumber(data.hourZhi)
  );
}

// ======================== 余数特殊规则 ========================

/**
 * 天数余数特殊规则（传统邵子神数）
 * - 天数=25时余5（非0）
 * - 天数=10时余1（非0）
 * - 其余正常 tianshu % 25
 */
function tianshuRemainder(tianshu: number): number {
  if (tianshu === 25) return 5;
  if (tianshu === 10) return 1;
  const r = tianshu % 25;
  return r === 0 ? 25 : r;
}

/**
 * 地数余数特殊规则（传统邵子神数）
 * - 地数=30时余3（非0）
 * - 地数=20时余2（非0）
 * - 地数=10时余1（非0）
 * - 其余正常 dishu % 30
 */
function dishuRemainder(dishu: number): number {
  if (dishu === 30) return 3;
  if (dishu === 20) return 2;
  if (dishu === 10) return 1;
  const r = dishu % 30;
  return r === 0 ? 30 : r;
}

/**
 * 三元配卦：余数为5时根据出生年份所属三元决定配卦
 * 上元(1864-1923): 男配艮，女配坤
 * 中元(1924-1983): 男配坎，女离
 * 下元(1984-2043): 男配艮，女配坤
 * 返回先天八卦索引（0-7对应乾兑离震巽坎艮坤）
 */
function sanyuanGuaIndex(remainder: number, birthYear: number, gender: "male" | "female"): number | null {
  if (remainder !== 5) return null;
  const isMale = gender === "male";
  if (birthYear >= 1864 && birthYear <= 1923) {
    // 上元：男艮(6) 女坤(7)
    return isMale ? 6 : 7;
  } else if (birthYear >= 1924 && birthYear <= 1983) {
    // 中元：男坎(5) 女离(2)
    return isMale ? 5 : 2;
  } else {
    // 下元(1984-2043)及默认：男艮(6) 女坤(7)
    return isMale ? 6 : 7;
  }
}

// ======================== 河洛理数起卦 ========================

/**
 * 天数%25配上卦，地数%30配下卦
 *
 * 上下卦判定采用"阳男阴女"规则（年干阴阳 + 生理性别组合）：
 * - 阳年男命 / 阴年女命：天数在上，地数在下
 * - 阴年男命 / 阳年女命：地数在上，天数在下
 *
 * 余数特殊规则：天数25→余5，天数10→余1，地数30→余3，地数20→余2，地数10→余1
 * 余数为5时启用三元配卦（需birthYear和gender）
 */
export function calculateXiantianMingGua(
  tianshu: number, dishu: number, yearGan: string = "甲",
  gender: "male" | "female" = "male", birthYear: number = 1984,
): XiantianMingGua {
  const tsR = tianshuRemainder(tianshu);
  const dsR = dishuRemainder(dishu);

  // 配卦：余数 % 8 → 先天八卦索引（1-8映射到0-7）
  // 余数5时走三元配卦特殊路径
  let tsIdx: number;
  let dsIdx: number;

  const tsSanyuan = sanyuanGuaIndex(tsR, birthYear, gender);
  const dsSanyuan = sanyuanGuaIndex(dsR, birthYear, gender);

  if (tsSanyuan !== null) {
    tsIdx = tsSanyuan;
  } else {
    tsIdx = ((tsR % 8) - 1 + 8) % 8;
  }

  if (dsSanyuan !== null) {
    dsIdx = dsSanyuan;
  } else {
    dsIdx = ((dsR % 8) - 1 + 8) % 8;
  }

  // 阳男阴女规则：年干阴阳 + 性别组合
  const yearGanIdx = TIANGAN.indexOf(yearGan);
  const isYangYear = yearGanIdx % 2 === 0; // 甲丙戊庚壬为阳
  const isMale = gender === "male";
  // 阳年男命 或 阴年女命 → 天数在上，地数在下
  // 阴年男命 或 阳年女命 → 地数在上，天数在下
  const tianAbove = (isYangYear && isMale) || (!isYangYear && !isMale);
  const upperIdx = tianAbove ? tsIdx : dsIdx;
  const lowerIdx = tianAbove ? dsIdx : tsIdx;
  // B3966：索引越界/非整数 ⇒ 显式拒算（旧写法兜「坤」：NaN 天数会静默起坤为地）
  const nameAt = (idx: number, side: string): string => {
    const name = Number.isInteger(idx) ? XIANTIAN_BAGUA_NAMES[idx] : undefined;
    if (!name) throw new Error(`先天命卦计算失败：${side}索引 ${String(idx)} 不在先天八卦 0-7 内`);
    return name;
  };
  return {
    upper: nameAt(upperIdx, '上卦'),
    lower: nameAt(lowerIdx, '下卦'),
    upperIdx, lowerIdx,
    tianshuRemainder: tsR,
    dishuRemainder: dsR,
  };
}

// ======================== 天命数/地命数/人命数 ========================

/** 天干太玄数（太玄甲子数口诀）："甲己子午九，乙庚丑未八，丙辛寅申七，丁壬卯酉六，戊癸辰戌五，巳亥单四数" */
const TIANGAN_TAIXUAN: Record<string, number> = {
  甲: 9, 己: 9, 乙: 8, 庚: 8, 丙: 7, 辛: 7, 丁: 6, 壬: 6, 戊: 5, 癸: 5,
};

/** 地支太玄数 */
const DIZHI_TAIXUAN: Record<string, number> = {
  子: 9, 午: 9, 丑: 8, 未: 8, 寅: 7, 申: 7, 卯: 6, 酉: 6, 辰: 5, 戌: 5, 巳: 4, 亥: 4,
};

/** @deprecated 保留旧常数供兼容参考 */
const SANMING_BASE_CONSTANT = 502;

/**
 * 天命数计算（《陈抟神数秘旨》附表1-2 权威公式）
 *
 * 公式：余×1000 + 商×10 + 502；余数0时（父岁为12的倍数）：(商-1)×10 + 12502
 * 对照例B（父28）：28÷12=商2余4 → 4×1000+2×10+502 = 4522（条文"父命生君二十八"）
 *
 * @param fatherAge 父亲在命主出生时的虚岁年龄
 * @returns 天命数
 */
export function calculateTianmingShu(fatherAge: number): number {
  const shang = Math.floor(fatherAge / 12);
  const yu = fatherAge % 12;
  if (yu === 0) return (shang - 1) * 10 + 12000 + SANMING_BASE_CONSTANT; // 余0特例
  return yu * 1000 + shang * 10 + SANMING_BASE_CONSTANT;
}

/**
 * 地命数计算（《陈抟神数秘旨》附表1-2 权威公式）
 *
 * 公式：余×1000 + (商+4)×10 + 502；余数0时（母岁为12的倍数）：(商+3)×10 + 12502
 * 修正说明：原实现缺"+4"母岁起算偏移与余0特例（母27 旧算 3522，权威应为 3562，差40）
 * 对照例B（母27）：27÷12=商2余3 → 3×1000+(2+4)×10+502 = 3562（条文"母年方交二十七"）
 *
 * @param motherAge 母亲在命主出生时的虚岁年龄
 * @returns 地命数
 */
export function calculateDimingShu(motherAge: number): number {
  const shang = Math.floor(motherAge / 12);
  const yu = motherAge % 12;
  if (yu === 0) return (shang + 3) * 10 + 12000 + SANMING_BASE_CONSTANT; // 余0特例
  return yu * 1000 + (shang + 4) * 10 + SANMING_BASE_CONSTANT;
}

/**
 * 人命数：基于附表6 生辰卦位表 + 附表7 生辰声音表计算
 * 步骤：1.农历月→附表6查卦名（闰月走闰月行）
 *       2.从卦名得上卦下卦（HEXAGRAM_LOOKUP）
 *       3.用getShaoziGuaShu计算卦数（百位+十位）
 *       4.农历月序奇偶×日期→附表7查声音字母（与时辰无关）
 *       5.查96气数表得气数（千位+个位）
 *       6.人命数 = 卦数 + 气数
 * 对照例B：农历六月十四 → 恒(504) + 照(9040) = 9544（条文"生逢六月十四日"）
 */
export function calculateRenmingShu(
  lunarMonth: number,
  lunarDay: number,
  hourIdx: number,
  isLeap: boolean = false,
): number {
  // 1. 卦数：农历月→附表6查卦名→64卦数表
  const guaName = getMonthDayGua(lunarMonth, lunarDay, isLeap);
  // B3966：月份越界 ⇒ 显式拒算（不再静默按乾为天卦数）
  if (!guaName) {
    throw new Error(`人命数计算失败：农历月 ${String(lunarMonth)} 不在附表6 的 1-12 内（闰月表同）`);
  }
  const guaInfo = HEXAGRAM_LOOKUP[guaName];
  if (!guaInfo) {
    throw new Error(`人命数计算失败：附表6 卦名「${guaName}」不在六十四卦索引表内`);
  }
  const guaShu = getShaoziGuaShu(guaInfo.upper, guaInfo.lower);

  // 2. 气数：附表7声音→96气数表（B597：闰月按双月表，交付包 v2 口径）
  const soundChar = getSoundChar(lunarMonth, lunarDay, hourIdx, isLeap);
  const qishu = getQishuValue(soundChar) ?? 0;

  // 人命数 = 卦数 + 气数
  return guaShu + qishu;
}

// ======================== 后天命卦（连山卦序体系） ========================

/** 连山卦序：坎1, 坤2, 震3, 巽4, 5寄中宫, 乾6, 兑7, 艮8, 离9
 * 与传统先天八卦序（乾1兑2离3震4巽5坎6艮7坤8）不同
 */
const LIANSHAN_GUA_ORDER = ["", "坎", "坤", "震", "巽", "", "乾", "兑", "艮", "离"];

/** 先天八卦爻线表（从下至上三爻，1=阳, 0=阴），按先天八卦序：乾兑离震巽坎艮坤 */
const XIANTIAN_TRIGRAM_LINES: number[][] = [
  [1, 1, 1], // 乾
  [1, 1, 0], // 兑
  [1, 0, 1], // 离
  [1, 0, 0], // 震
  [0, 1, 1], // 巽
  [0, 1, 0], // 坎
  [0, 0, 1], // 艮
  [0, 0, 0], // 坤
];

/** 连山卦序号 → 先天八卦索引（0-7）映射，5寄中宫默认为坤(7) */
const LIANSHAN_TO_XIANTIAN_IDX = [-1, 5, 7, 3, 4, 7, 0, 1, 6, 2];

/** 根据三爻线查找先天八卦索引 */
function findXiantianIdx(lines: number[]): number {
  for (let i = 0; i < 8; i++) {
    if (XIANTIAN_TRIGRAM_LINES[i][0] === lines[0] &&
        XIANTIAN_TRIGRAM_LINES[i][1] === lines[1] &&
        XIANTIAN_TRIGRAM_LINES[i][2] === lines[2]) return i;
  }
  return 7;
}

/** 连山卦序号 → 先天八卦名 映射（5寄中宫默认为坤） */
function lianshanToGuaName(num: number): string {
  if (num >= 1 && num <= 9 && num !== 5) return LIANSHAN_GUA_ORDER[num];
  return "坤"; // 5寄中宫
}

/**
 * 数字各位相加（如4522 → 4+5+2+2=13）
 */
function digitSum(n: number): number {
  let sum = 0;
  let v = Math.abs(Math.floor(n));
  while (v > 0) {
    sum += v % 10;
    v = Math.floor(v / 10);
  }
  return sum;
}

/**
 * 后天命卦计算（传统邵子神数）
 *
 * 算法：
 * 1. 天命数各位数相加 + 天数 → ÷9取余 → 查连山卦序配上卦
 * 2. 地命数各位数相加 + 地数 → ÷9取余 → 配下卦
 * 3. 阳男阴女/阴男阳女决定上下卦位置
 * 4. 人命数各位数相加 ÷ 6取余 → 动爻 → 变卦
 *
 * @param tianmingShu 天命数（四位数）
 * @param dimingShu 地命数（四位数）
 * @param renmingShu 人命数
 * @param tianshu 天数
 * @param dishu 地数
 * @param gender 性别
 * @param yearGan 年干（用于阳男阴女判定）
 * @returns 后天命卦结果
 */
export function calculateHoutianMingGua(
  tianmingShu: number,
  dimingShu: number,
  renmingShu: number,
  tianshu: number,
  dishu: number,
  gender: "male" | "female",
  yearGan: string = "甲",
): HoutianMingGua {
  // 1. 天命数各位相加 + 天数，÷9取余
  const tianSum = digitSum(tianmingShu) + tianshu;
  let tianRemainder = tianSum % 9;
  if (tianRemainder === 0) tianRemainder = 9; // 整除取9

  // 2. 地命数各位相加 + 地数，÷9取余
  const diSum = digitSum(dimingShu) + dishu;
  let diRemainder = diSum % 9;
  if (diRemainder === 0) diRemainder = 9;

  // 3. 5寄中宫处理
  const tianGuaNum = tianRemainder === 5 ? 5 : tianRemainder;
  const diGuaNum = diRemainder === 5 ? 5 : diRemainder;

  // 4. 阳男阴女决定上下卦
  const yearGanIdx = TIANGAN.indexOf(yearGan);
  const isYangYear = yearGanIdx % 2 === 0;
  const isMale = gender === "male";
  const tianAbove = (isYangYear && isMale) || (!isYangYear && !isMale);

  const upperNum = tianAbove ? tianGuaNum : diGuaNum;
  const lowerNum = tianAbove ? diGuaNum : tianGuaNum;
  const upper = lianshanToGuaName(upperNum);
  const lower = lianshanToGuaName(lowerNum);

  // 5. 动爻：人命数各位数相加 ÷ 6取余
  const renDigitSum = digitSum(renmingShu);
  let dongYao = renDigitSum % 6;
  if (dongYao === 0) dongYao = 6; // 整除取6

  // 6. 变卦：动爻所在经卦变（1-3爻在下卦，4-6爻在上卦）
  // 根据动爻位，将对应爻阴变阳或阳变阴，然后重新读取上下卦
  // B3974：连山卦序号必须命中转换表（表首项 -1 表示“中宫/不参与”）——
  // 旧写法 `?? 7` 会把越界索引当成先天兑，再拿 -1 取值会直接崩在下一行。
  const upperXiantianIdx = LIANSHAN_TO_XIANTIAN_IDX[upperNum];
  const lowerXiantianIdx = LIANSHAN_TO_XIANTIAN_IDX[lowerNum];
  if (upperXiantianIdx === undefined || upperXiantianIdx < 0) {
    throw new Error(`后天命卦失败：上卦序 ${String(upperNum)} 无对应先天卦（连山序 1-4/6-9）`);
  }
  if (lowerXiantianIdx === undefined || lowerXiantianIdx < 0) {
    throw new Error(`后天命卦失败：下卦序 ${String(lowerNum)} 无对应先天卦（连山序 1-4/6-9）`);
  }
  const hexLines: number[] = [
    ...XIANTIAN_TRIGRAM_LINES[lowerXiantianIdx],
    ...XIANTIAN_TRIGRAM_LINES[upperXiantianIdx],
  ];
  // 翻转对应爻线：阴变阳或阳变阴
  const yaoIdx = dongYao - 1;
  hexLines[yaoIdx] = 1 - hexLines[yaoIdx];
  // 重新读取上下卦
  const newLowerIdx = findXiantianIdx([hexLines[0], hexLines[1], hexLines[2]]);
  const newUpperIdx = findXiantianIdx([hexLines[3], hexLines[4], hexLines[5]]);
  // B3966：索引越界 ⇒ 显式拒算（旧写法兜「坤」）
  const bianNameAt = (idx: number, side: string): string => {
    const name = Number.isInteger(idx) ? XIANTIAN_BAGUA_NAMES[idx] : undefined;
    if (!name) throw new Error(`变卦计算失败：${side}索引 ${String(idx)} 不在先天八卦 0-7 内`);
    return name;
  };
  const bianUpper = bianNameAt(newUpperIdx, '变卦上卦');
  const bianLower = bianNameAt(newLowerIdx, '变卦下卦');

  return {
    upper, lower,
    upperNum, lowerNum,
    dongYao,
    bianUpper, bianLower,
  };
}

// ======================== 元会运世 ========================

export function calculateYuanHuiYunShi(
  birthYear: number, age: number = 0,
): { yuan: number; hui: number; yun: number; shi: number } {
  void age;
  const level = calculateFullCycle(birthYear);
  return {
    yuan: level.yuan,
    hui: level.hui,
    yun: level.yun,
    shi: level.shi,
  };
}

export function calculateShaoziBase(birthYear: number): number {
  return 2263 + (birthYear % 60);
}

// ======================== 条文 ID 生成 ========================

const CLAUSE_ID_MIN = 1111;
const CLAUSE_ID_MAX = 7254;

export const KINSHIP_CONFIG: Record<string, { baseOffset: number; rangeSize: number; getCorrection: (d: ShaoziBirthData) => number; idRange: [number, number] }> = {
  // 六亲条文ID差异化：getCorrection内联计算日柱和月柱信息，减少对minuteBase的单一依赖
  // rangeSize 必须与 idRange 区间宽度一致（含端点），避免生成 ID 越界后被压缩到端点
  father:   { baseOffset: 4183, rangeSize: 256, getCorrection: (d) => getGanNumber(d.yearGan) + TIANGAN.indexOf(d.dayGan) * 3 + getDayGanZhiIndex(d.dayGan, d.dayZhi) % 17, idRange: [4183, 4438] },
  mother:   { baseOffset: 4439, rangeSize: 256, getCorrection: (d) => getZhiNumber(d.yearZhi) + DIZHI.indexOf(d.dayZhi) * 5 + getDayGanZhiIndex(d.dayGan, d.dayZhi) % 23, idRange: [4439, 4694] },
  spouse:   { baseOffset: 4695, rangeSize: 256, getCorrection: (d) => getZhiNumber(d.dayZhi) + TIANGAN.indexOf(d.monthGan) * 4 + ((TIANGAN.indexOf(d.monthGan) * 13 + DIZHI.indexOf(d.monthZhi) * 7) % 97) % 19, idRange: [4695, 4950] },
  children: { baseOffset: 4951, rangeSize: 256, getCorrection: (d) => getGanNumber(d.hourGan) + getZhiNumber(d.hourZhi) + getDayGanZhiIndex(d.dayGan, d.dayZhi) % 13, idRange: [4951, 5206] },
  sibling:  { baseOffset: 5207, rangeSize: 256, getCorrection: (d) => getGanNumber(d.monthGan) + getZhiNumber(d.monthZhi) + ((TIANGAN.indexOf(d.monthGan) * 13 + DIZHI.indexOf(d.monthZhi) * 7) % 97) % 11, idRange: [5207, 5462] },
  friend:   { baseOffset: 5463, rangeSize: 256, getCorrection: (d) => getGanNumber(d.yearGan) + getZhiNumber(d.hourZhi) + getDayGanZhiIndex(d.dayGan, d.dayZhi) % 29, idRange: [5463, 5718] },
};

const DESTINY_CONFIG: Record<string, { baseOffset: number; rangeSize: number; idRange: [number, number] }> = {
  // rangeSize 必须与 idRange 区间宽度一致（含端点）
  career:   { baseOffset: 5719, rangeSize: 256, idRange: [5719, 5974] },
  wealth:   { baseOffset: 5975, rangeSize: 256, idRange: [5975, 6230] },
  marriage: { baseOffset: 6231, rangeSize: 256, idRange: [6231, 6486] },
  health:   { baseOffset: 6487, rangeSize: 256, idRange: [6487, 6742] },
  disaster: { baseOffset: 6743, rangeSize: 256, idRange: [6743, 6998] },
  lawsuit:  { baseOffset: 6999, rangeSize: 256, idRange: [6999, 7254] },
};

/** 计算日柱60甲子序号（0-59）：基于天干地支中国剩余定理 */
function getDayGanZhiIndex(dayGan: string, dayZhi: string): number {
  const g = TIANGAN.indexOf(dayGan);
  const z = DIZHI.indexOf(dayZhi);
  if (g < 0 || z < 0) return 0;
  // 60甲子中同时满足 n≡g(mod10) 且 n≡z(mod12)
  return ((6 * g - 5 * z) % 60 + 60) % 60;
}

/** 生肖简体→繁体映射（邵子条文为传统繁体） */
const ZODIAC_TRADITIONAL: Record<string, string> = {
  '鼠': '鼠', '牛': '牛', '虎': '虎', '兔': '兔',
  '龙': '龍', '蛇': '蛇', '马': '馬', '羊': '羊',
  '猴': '猴', '鸡': '雞', '狗': '狗', '猪': '豬',
};

function matchesZodiac(clause: string, zodiac: string): boolean {
  if (clause.includes(zodiac)) return true;
  const trad = ZODIAC_TRADITIONAL[zodiac];
  return trad !== undefined && trad !== zodiac && clause.includes(trad);
}

/**
 * 六亲主题匹配配置：
 * - ownRe：专属句式正则，精确断言"亲属+生肖"关系（捕获生肖字符）
 * - topicKeys：宽泛主题词，结合生肖过滤并排除其他亲属专属捕获后兜底
 * 条文库为繁体传统条文，正则使用繁体生肖字符集。
 */
const KINSHIP_TOPIC: Record<string, { ownRe: RegExp; topicKeys: string[] }> = {
  father: {
    ownRe: /(?:父|椿)(?:命|相|屬|親)?[屬是]([鼠牛虎兔龍蛇馬羊猴雞狗豬])/,
    topicKeys: ['父', '椿庭', '椿堂'],
  },
  mother: {
    ownRe: /(?:母|慈母)(?:命|相|屬|親)?[屬是]([鼠牛虎兔龍蛇馬羊猴雞狗豬])/,
    topicKeys: ['母', '慈母'],
  },
  spouse: {
    ownRe: /(?:妻|元配|繼配|結髮|佳人|發妻)(?:命|宮|房|相)?[屬是]([鼠牛虎兔龍蛇馬羊猴雞狗豬])/,
    topicKeys: ['妻', '元配', '繼配', '結髮', '佳人', '發妻'],
  },
  children: {
    ownRe: /(?:長子|長郎|子息|兒郎|子宮|子嗣|麟兒)(?:[屬是]([鼠牛虎兔龍蛇馬羊猴雞狗豬]))?/,
    topicKeys: ['子息', '兒郎', '子宮', '子嗣', '丹桂', '麟兒', '長子', '長郎'],
  },
  sibling: {
    ownRe: /(?:兄弟|手足|姐妹|姊妹|弟兄|同胞|雁行)(?:[屬是]([鼠牛虎兔龍蛇馬羊猴雞狗豬]))?/,
    topicKeys: ['兄弟', '手足', '姐妹', '姊妹', '弟兄', '同胞', '雁行'],
  },
  friend: {
    ownRe: /(?:朋友|賓友|知交|故友)(?:[屬是]([鼠牛虎兔龍蛇馬羊猴雞狗豬]))?/,
    topicKeys: ['朋友', '賓友', '知交', '故友'],
  },
};

/**
 * 按亲属类别+生肖匹配条文（主题校验版）。
 * 阶段1：目标六亲区间内 专属句式断言（ownRe 捕获生肖 == 目标生肖）
 * 阶段2：目标六亲区间内 主题词+生肖（排除其他亲属专属句式声明了该生肖的条文）
 * 阶段3：全库 同阶段1/2 条件（邵子神数六亲生肖描述散见于先天/后天区间）
 * 全部无匹配返回 undefined，调用方回退传统数理算法。
 *
 * 核心原则：不再返回与目标亲属主题无关的生肖条文，
 * 避免"母命屬鼠父屬馬"被误作父属鼠等张冠李戴。
 */
export function findKinshipClauseByZodiac(
  zodiac: string,
  cat: string,
  minId: number,
  maxId: number,
): ShaoziClause | undefined {
  if (!zodiac || zodiac.length === 0) return undefined;
  const topic = KINSHIP_TOPIC[cat];
  if (!topic) return undefined;
  const tradZodiac = ZODIAC_TRADITIONAL[zodiac] ?? zodiac;

  const sameZodiac = (z: string): boolean => z === zodiac || z === tradZodiac;
  // 专属句式断言：ownRe 捕获的生肖与目标生肖一致
  const isOwnExact = (clause: string): boolean => {
    const mm = clause.match(topic.ownRe);
    return mm !== null && mm[1] !== undefined && sameZodiac(mm[1]);
  };
  // 宽泛主题：含目标亲属主题词且含生肖，且无其他亲属专属句式声明该生肖
  // 已知局限（登记，不修逻辑）：单字主题键+含生肖字符仍可能被“白虎/青龍”等神煞嵌入字误匹配，属既有局限收窄，留待后续黑名单加固
  const isTopicMatch = (clause: string): boolean => {
    if (!topic.topicKeys.some((k) => clause.includes(k))) return false;
    for (const [otherCat, otherTopic] of Object.entries(KINSHIP_TOPIC)) {
      if (otherCat === cat) continue;
      const mm = clause.match(otherTopic.ownRe);
      if (mm !== null && mm[1] !== undefined && sameZodiac(mm[1])) return false;
    }
    return true;
  };

  const scan = (min: number, max: number, exactOnly: boolean): ShaoziClause | undefined => {
    const center = (min + max) / 2;
    let best: ShaoziClause | undefined;
    let bestDist = Infinity;
    for (const c of getAllShaoziClauses()) {
      if (c.id < min || c.id > max) continue;
      if (!matchesZodiac(c.clause, zodiac)) continue;
      const ok = exactOnly ? isOwnExact(c.clause) : isOwnExact(c.clause) || isTopicMatch(c.clause);
      if (!ok) continue;
      const dist = Math.abs(c.id - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return best;
  };

  // 阶段1：区间内专属句式 → 阶段2：区间内宽泛主题 → 阶段3：全库（先专属后宽泛）
  const rangeExact = scan(minId, maxId, true);
  if (rangeExact) return rangeExact;
  const rangeTopic = scan(minId, maxId, false);
  if (rangeTopic) return rangeTopic;
  const globalExact = scan(CLAUSE_ID_MIN, CLAUSE_ID_MAX, true);
  if (globalExact) return globalExact;
  return scan(CLAUSE_ID_MIN, CLAUSE_ID_MAX, false);
}

function generateClauseId(
  minuteBase: number, factSum: number, correction: number,
  rangeSize: number, baseOffset: number,
  tianshu: number = 0, dishu: number = 0,
  dayGanZhiIdx: number = 0, monthFactor: number = 0,
  /** 传统方法输入：天命数、地命数、人命数、后天卦序 */
  traditionalInputs?: { tianmingShu: number; dimingShu: number; renmingShu: number; houtianUpperNum: number; houtianLowerNum: number },
): number {
  let rawId: number;

  if (traditionalInputs) {
    // ===== 传统方法：卦数 + 气数 + 五行配数 =====
    // 基于天命数、地命数、人命数和后天命卦卦序推导条文ID
    // 这是邵子神数传统中"数→卦→条文"的核心路径
    const { tianmingShu, dimingShu, renmingShu, houtianUpperNum, houtianLowerNum } = traditionalInputs;
    const guaFactor = houtianUpperNum * 100 + houtianLowerNum; // 后天卦数（百位+个位）
    const qiFactor = (digitSum(tianmingShu) + digitSum(dimingShu) + digitSum(renmingShu)) % 97; // 气数因子
    const wuxingFactor = (tianmingShu % 5 + dimingShu % 5 + renmingShu % 5) % 12; // 五行配数
    const traditionalEntropy = guaFactor * 13 + qiFactor * 37 + wuxingFactor * 53
      + (tianshu + dishu) * 7 + correction * 11;
    rawId = (traditionalEntropy % rangeSize) + baseOffset;
  } else {
    // ===== 工程近似方法（fallback）：哈希混合 =====
    // 引入日柱60甲子序号、月柱混合因子，提升不同命盘的区分度
    // 使用乘法混合而非简单加法，增强不同维度间的交互
    const entropy = minuteBase * 7 + factSum * 13 + correction * 3
      + tianshu * 11 + dishu * 17
      + dayGanZhiIdx * 23 + monthFactor * 19
      + (minuteBase ^ (factSum * 3)) * 5; // XOR混合增加非线性
    rawId = (entropy % rangeSize) + baseOffset;
  }

  return Math.max(CLAUSE_ID_MIN, Math.min(CLAUSE_ID_MAX, rawId));
}

// ======================== 条文匹配 ========================

const CATEGORY_LABEL: Record<string, string> = { "先天": "先天卦数", "后天": "后天运数", "六亲": "六亲数", "事类": "事类数" };

/** 将条文中常见繁体生肖字转换为简体，便于后续关键词匹配 */
function normalizeZodiacChars(clause: string): string {
  return clause
    .replace(/龍/g, '龙')
    .replace(/馬/g, '马')
    .replace(/雞/g, '鸡')
    .replace(/豬/g, '猪');
}

function toClauseMatch(clause: ShaoziClause): ShaoziClauseMatch {
  return { id: clause.id, category: CATEGORY_LABEL[clause.category] ?? clause.category, subcategory: clause.subcategory, clause: normalizeZodiacChars(clause.clause), hexagram: clause.hexagram, ageRange: clause.ageRange, source: clause.source };
}

function calculateScore(tianshuDishu: TianshuDishuResult, minuteBase: number, clauseCount: number): number {
  let score = 30; // 降低基准，扩展区分空间
  score += (tianshuDishu.tianshu + tianshuDishu.dishu) % 30;  // 0-29
  score += minuteBase % 15;                                    // 0-14
  score += Math.min(clauseCount * 3, 30);                      // 0-30
  score += tianshuDishu.tianshu > tianshuDishu.dishu ? 8 : 0; // 0或8
  score += Math.abs(tianshuDishu.tianshu - tianshuDishu.dishu) % 10; // 0-9 天数地数差异
  return Math.min(100, Math.max(5, Math.round(score))); // 范围5-100
}

// ======================== 流年太玄数（传统天干合分组） ========================

/** 天干太玄数：甲己合=9, 乙庚合=8, 丙辛合=7, 丁壬合=6, 戊癸合=5 */
const TIANGAN_TAIXUAN_SHAOZI: Record<string, number> = {
  甲: 9, 己: 9, 乙: 8, 庚: 8, 丙: 7, 辛: 7, 丁: 6, 壬: 6, 戊: 5, 癸: 5,
};

// ======================== 主函数 ========================

// ======================== 考刻（考时定刻，Phase D3） ========================

/** 天干表（考刻五鼠遁用；与 shaozi_hour_reverse 同源，避免循环 import） */
const KAOKE_TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
/** 五鼠遙：日干 → 子时天干索引（同 hour_reverse） */
const KAOKE_WUZHI_START: Record<string, number> = {
  甲: 0, 己: 0, 乙: 2, 庚: 2, 丙: 4, 辛: 4, 丁: 6, 壬: 6, 戊: 8, 癸: 8,
};

/** 单个时辰×刻候选（考刻） */
export interface KaoKeCandidate {
  hourGan: string;
  hourZhi: string;
  /** 时辰内刻序（0-7，每刻15分钟） */
  keInShichen: number;
  /** 该刻中点对应的出生分钟（供前端回填校准） */
  minute: number;
  /** 已知六亲事实命中数（声明生肖与条文断语一致） */
  hitCount: number;
  /** 命中详情（六亲域 → 条文） */
  hits: { domain: string; clauseId: number; text: string }[];
}

export interface ShaoziKaoKeResult {
  /** 全部 96 组合按命中数降序（并列按序） */
  ranked: KaoKeCandidate[];
  best?: KaoKeCandidate;
  /** 用户输入的时辰刻排名（1=最优） */
  currentRank: number;
}

/**
 * 邵子考刻（考时定刻）——以已知六亲生肖事实校验时辰刻分。
 *
 * 算法口径（不臆造公式）：枚举 五鼠遙12时辰 × 8刻 共 96 种组合，
 * 逐组合完整排盘后统计六亲条文与用户声明生肖（knownKinship）的
 * 一致命中数；命中最高者为"考得"之时辰刻分。
 *
 * 依据：交付包 v42 逆向分析确认邵子考刻区以六亲事实（父母肖/妻命）
 * 为验证锚点；fi/mi 线性公式多解未唯一验证（红线：无据不臆造），
 * 故采用已验证的事实命中率法而非未证公式。
 *
 * @param birthData 完整出生数据（需含 knownKinship 至少一项事实）
 */
export function kaoKeShaozi(birthData: ShaoziBirthData): ShaoziKaoKeResult {
  const known = birthData.knownKinship ?? {};
  const facts = Object.entries(known).filter(([, z]) => typeof z === 'string' && (z as string).length > 0) as [string, string][];
  const candidates: KaoKeCandidate[] = [];
  if (facts.length === 0) return { ranked: [], currentRank: 0 };

  // B3986：日干缺表 ⇒ 报错（旧写法兜 0：六亲考刻的时辰干支全从甲子起）
  const startGan = KAOKE_WUZHI_START[birthData.dayGan];
  if (startGan === undefined) {
    throw new Error(`六亲考刻失败：日干「${String(birthData.dayGan)}」不在五子遁表内`);
  }

  for (let zhiIdx = 0; zhiIdx < 12; zhiIdx++) {
    const hourZhi = DIZHI[zhiIdx];
    const hourGan = KAOKE_TIANGAN[(startGan + zhiIdx) % 10];
    for (let ke = 0; ke < 8; ke++) {
      // 刻中点分钟：子时起23:00，每刻15min；自然小时换算见 getKeIndex 口径
      const minuteOffset = ke * 15 + 7;
      const hourInShichen = Math.floor(minuteOffset / 60);
      const minute = minuteOffset % 60;
      let birthHour: number;
      if (zhiIdx === 0) birthHour = 23; // 子时回23点（后半子时0-1点亦属子，取代表刻）
      else birthHour = (zhiIdx - 1) * 2 + hourInShichen;
      const probe: ShaoziBirthData = { ...birthData, hourGan, hourZhi, birthHour, birthMinute: minute };
      let result: ShaoziResult;
      try {
        result = calculateShaozi(probe);
      } catch {
        continue;
      }
      const hits: KaoKeCandidate['hits'] = [];
      for (const [domain, zodiac] of facts) {
        const config = KINSHIP_CONFIG[domain];
        if (!config) continue;
        const hit = result.clauses.find(
          (c) => c.id >= config.idRange[0] && c.id <= config.idRange[1] && matchesZodiac(c.clause, zodiac),
        );
        if (hit) hits.push({ domain, clauseId: hit.id, text: hit.clause });
      }
      candidates.push({ hourGan, hourZhi, keInShichen: ke, minute, hitCount: hits.length, hits });
    }
  }

  candidates.sort((a, b) => b.hitCount - a.hitCount || DIZHI.indexOf(a.hourZhi) - DIZHI.indexOf(b.hourZhi) || a.keInShichen - b.keInShichen);
  const curKe = getKeIndex(birthData.birthHour, birthData.birthMinute) % 8;
  let currentRank = candidates.length;
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c.hourZhi === birthData.hourZhi && c.hourGan === birthData.hourGan && c.keInShichen === curKe) {
      currentRank = i + 1;
      break;
    }
  }
  return { ranked: candidates, best: candidates[0], currentRank };
}

/**
 * B3969：四柱干支入口校验 —— 太玄数表只覆盖 10 干/12 支，非法干支一旦进来，
 * 天命数/地命数/流年条文 ID 会全部按「5」算出一个看起来完全正常的数（如 5502）。
 * 口径同 B3919b：能推导就推导，推导不了就**拒排**，不拿默认值冒充。
 */
function assertShaoziGanzhiOk(birthData: ShaoziBirthData): void {
  const pairs: [string, string, readonly string[]][] = [
    ['年干', birthData.yearGan, TIANGAN],
    ['年支', birthData.yearZhi, DIZHI],
    ['月干', birthData.monthGan, TIANGAN],
    ['月支', birthData.monthZhi, DIZHI],
    ['日干', birthData.dayGan, TIANGAN],
    ['日支', birthData.dayZhi, DIZHI],
    ['时干', birthData.hourGan, TIANGAN],
    ['时支', birthData.hourZhi, DIZHI],
  ];
  for (const [label, value, domain] of pairs) {
    if (!domain.includes(value)) {
      throw new Error(`邵子排盘失败：${label}「${String(value)}」不在${domain.length === 10 ? '十干' : '十二支'}表内`);
    }
  }
  if (!TIANGAN_TAIXUAN[birthData.yearGan]) {
    throw new Error(`邵子排盘失败：年干「${birthData.yearGan}」不在太玄数表内`);
  }
  if (!DIZHI_TAIXUAN[birthData.yearZhi]) {
    throw new Error(`邵子排盘失败：年支「${birthData.yearZhi}」不在太玄数表内`);
  }
}

export function calculateShaozi(birthData: ShaoziBirthData): ShaoziResult {
  assertShaoziGanzhiOk(birthData);
  const minuteBase = getMinuteBase(birthData.birthHour, birthData.birthMinute);
  const tianshuDishu = calculateTianshuDishu(birthData);
  const factSum = birthData.useLegacyFactSum ? calculateFactSum(birthData) : tianshuDishu.total;

  const xiantianMingGua = calculateXiantianMingGua(
    tianshuDishu.tianshu, tianshuDishu.dishu, birthData.yearGan,
    birthData.gender ?? "male", birthData.birthYear,
  );

  // 天命数fallback：使用年干太玄数（与父亲相关）
  // B3969：入口已校验年干支在表（assertShaoziGanzhiOk）⇒ 此处缺表就是表失配，直接报错不再兜 5
  const tianmingFallback = TIANGAN_TAIXUAN[birthData.yearGan];
  if (!tianmingFallback) throw new Error(`天命数计算失败：年干「${birthData.yearGan}」不在太玄数表内`);
  // 地命数fallback：使用年支太玄数（与母亲相关）
  const dimingFallback = DIZHI_TAIXUAN[birthData.yearZhi];
  if (!dimingFallback) throw new Error(`地命数计算失败：年支「${birthData.yearZhi}」不在太玄数表内`);

  const tianmingShu = birthData.fatherAge !== undefined
    ? calculateTianmingShu(birthData.fatherAge)
    : calculateTianmingShu(tianmingFallback); // 年干太玄数替代常数502
  const dimingShu = birthData.motherAge !== undefined
    ? calculateDimingShu(birthData.motherAge)
    : calculateDimingShu(dimingFallback); // 年支太玄数替代常数502
  const renmingShu = calculateRenmingShu(
    birthData.lunarMonth ?? 1,
    birthData.lunarDay ?? 1,
    getHourIndex(birthData.hourZhi),
    birthData.isLeapMonth ?? false, // B597：闰月透传（附表6 闰月行）
  );
  const sanMingShu: SanMingShuResult = { tianmingShu, dimingShu, renmingShu };

  // 后天命卦计算
  const houtianMingGua = calculateHoutianMingGua(
    tianmingShu, dimingShu, renmingShu,
    tianshuDishu.tianshu, tianshuDishu.dishu,
    birthData.gender ?? "male", birthData.yearGan,
  );

  const yuanHuiYunShi = calculateYuanHuiYunShi(birthData.birthYear, birthData.age);
  const shaoziBase = calculateShaoziBase(birthData.birthYear);
  const flowCorrection = shaoziBase % 100;

  const clauses: ShaoziClauseMatch[] = [];

  // 先天卦数条文（使用64卦数表）
  const guaShu = getShaoziGuaShu(xiantianMingGua.upper, xiantianMingGua.lower);
  const xiantianId = Math.max(CLAUSE_ID_MIN, Math.min(CLAUSE_ID_MAX, CLAUSE_ID_MIN + (shaoziBase + guaShu) % 1536));
  const xiantianClause = findNearestClause(xiantianId, CLAUSE_ID_MIN, CLAUSE_ID_MIN + 1535);
  if (xiantianClause) clauses.push(toClauseMatch(xiantianClause));

  // 预计算日柱60甲子序号和月柱混合因子（供六亲和事类条文共用）
  const dayGanZhiIdx = getDayGanZhiIndex(birthData.dayGan, birthData.dayZhi);
  const monthGanNum = TIANGAN.indexOf(birthData.monthGan);
  const monthZhiNum = DIZHI.indexOf(birthData.monthZhi);
  const monthFactor = ((monthGanNum >= 0 ? monthGanNum : 0) * 13 + (monthZhiNum >= 0 ? monthZhiNum : 0) * 7) % 97;

  // 构建传统方法输入（天命数+地命数+人命数+后天卦序）
  const traditionalInputs = {
    tianmingShu, dimingShu, renmingShu,
    houtianUpperNum: houtianMingGua.upperNum,
    houtianLowerNum: houtianMingGua.lowerNum,
  };

  // 六亲条文：优先使用已知生肖匹配，未提供时回退到传统算法
  const KINSHIP_ZODIAC_KEY: Record<string, keyof NonNullable<ShaoziBirthData['knownKinship']>> = {
    father: 'fatherZodiac',
    mother: 'motherZodiac',
    spouse: 'spouseZodiac',
    children: 'childrenZodiac',
    sibling: 'siblingZodiac',
    friend: 'friendZodiac',
  };
  // 六亲条文按 id 去重：与先天/后天条文共用同一集合（双推两条同 id 不重复）
  const kinshipSeenIds = new Set(clauses.map((c) => c.id));
  const pushKinshipClause = (cl: ShaoziClause | ShaoziClauseMatch): void => {
    if (kinshipSeenIds.has(cl.id)) return;
    kinshipSeenIds.add(cl.id);
    // 已是 Match（Phase D1 收敛后的主断+备选）直接入列；原始 Clause 则转换
    clauses.push('sourceVerification' in cl ? toClauseMatch(cl) : (cl as ShaoziClauseMatch));
  };
  for (const [cat, config] of Object.entries(KINSHIP_CONFIG)) {
    const zodiacKey = KINSHIP_ZODIAC_KEY[cat];
    const zodiac = zodiacKey ? birthData.knownKinship?.[zodiacKey] : undefined;
    let clause: ShaoziClause | undefined;
    if (typeof zodiac === 'string' && zodiac.length > 0) {
      // 主题校验版匹配：六亲区间→全库，确保命中条文主题归属与目标生肖一致
      clause = findKinshipClauseByZodiac(zodiac, cat, config.idRange[0], config.idRange[1]);
    }
    // 传统数理算法保底：保证目标六亲区间始终有条文（subcategory 归属正确，UI 六亲域不空）
    const fallbackId = generateClauseId(minuteBase, factSum, config.getCorrection(birthData), config.rangeSize, config.baseOffset, tianshuDishu.tianshu, tianshuDishu.dishu, dayGanZhiIdx, monthFactor, traditionalInputs);
    const fallbackClause = findNearestClause(fallbackId, config.idRange[0], config.idRange[1]);
    // Phase D1 收敛：每六亲域仅 1 条主断（对齐交付包 shaizi.js 参考口径：
    // 天命/地命/人命/性情/祖业各一断）。双命中时主断取区间内保底条
    // （subcategory 归属正确，UI 六亲栏不空，遵循数理算法），
    // 生肖内容命中条降入 extraClause 备选（前端可展开查看）——
    // 原双保留导致子女类等多条同屏、观感"条文过多"。
    if (clause && fallbackClause && (clause.id < config.idRange[0] || clause.id > config.idRange[1])) {
      const primary = toClauseMatch(fallbackClause);
      primary.extraClause = toClauseMatch(clause);
      pushKinshipClause(primary);
    } else {
      const pick = clause ?? fallbackClause;
      if (pick) pushKinshipClause(pick);
    }
  }

  // 事类条文（传统方法：卦数+气数+五行配数）
  for (const [_cat, config] of Object.entries(DESTINY_CONFIG)) {
    const id = generateClauseId(minuteBase, factSum, flowCorrection, config.rangeSize, config.baseOffset, tianshuDishu.tianshu, tianshuDishu.dishu, dayGanZhiIdx, monthFactor, traditionalInputs);
    const clause = findNearestClause(id, config.idRange[0], config.idRange[1]);
    if (clause) clauses.push(toClauseMatch(clause));
  }

  // 三命数条文：数字条文直查（天命/地命/人命数本身即传统真实条文号，如 4522/3562/9544）
  // 命中真实 ID 集合时直接取用对应条文（去重）；全部未命中时回退到工程近似取模，保证回归不破坏
  const sanMingReal: ShaoziClause[] = [];
  for (const shu of [tianmingShu, dimingShu, renmingShu]) {
    const realClause = getClauseByRealId(shu);
    if (realClause && !sanMingReal.some((c) => c.id === realClause.id)) sanMingReal.push(realClause);
  }
  if (sanMingReal.length > 0) {
    for (const realClause of sanMingReal) clauses.push(toClauseMatch(realClause));
  } else {
    const sanMingId = Math.max(CLAUSE_ID_MIN, Math.min(CLAUSE_ID_MAX, (tianmingShu + dimingShu + renmingShu) % (CLAUSE_ID_MAX - CLAUSE_ID_MIN + 1) + CLAUSE_ID_MIN));
    const sanMingClause = findNearestClause(sanMingId, CLAUSE_ID_MIN, CLAUSE_ID_MAX);
    if (sanMingClause) clauses.push(toClauseMatch(sanMingClause));
  }

  // 大运条文（后天运数 dayun 区间 2647-3158，宽度 512）
  if (birthData.age !== undefined) {
    const dayunIdx = Math.max(0, Math.min(Math.floor(birthData.age / 10), 7));
    // 将各类因子归一化到 0-511 范围内，避免 2647+426+... 超出区间上限
    const dayunOffset = (426 + dayunIdx * 64 + ((factSum + minuteBase + tianshuDishu.tianshu * 3 + tianshuDishu.dishu * 5) % 64)) % 512;
    const dayunId = 2647 + dayunOffset;
    const clause = findNearestClause(dayunId, 2647, 3158);
    if (clause) clauses.push(toClauseMatch(clause));
  }

  // 流年条文（偏移到3159+范围，加入流年完整干支太玄数提升分辨力）
  const currentYear = new Date().getFullYear();
  const yearOffset = currentYear - birthData.birthYear;
  // B3998：**负偏移必须正模** —— 流年早于出生年时 `(a + offset) % 10` 为负，`TIANGAN[-1]` 是 undefined，
  // B3969 把“太玄数缺表”改成抛错后，这个负索引会直接把整个邵子模块打成跳过（2100-12-31 边界实测）
  const liunianGanIdx = ((((birthData.yearGan ? TIANGAN.indexOf(birthData.yearGan) : 0) + yearOffset) % 10) + 10) % 10;
  const liunianZhiIdx = ((((birthData.yearZhi ? DIZHI.indexOf(birthData.yearZhi) : 0) + yearOffset) % 12) + 12) % 12;
  const liunianGan = TIANGAN[liunianGanIdx];
  const liunianZhi = DIZHI[liunianZhiIdx];
  // 使用传统太玄数：天干按合分组（甲己=9,乙庚=8,丙辛=7,丁壬=6,戊癸=5），地支太玄数另算
  // B3969：liunianGan 由本命年干顺推得出（已校验合法）⇒ 表缺项即表失配，显式报错不再兜 5
  const liunianGanTaixuan = TIANGAN_TAIXUAN_SHAOZI[liunianGan];
  if (!liunianGanTaixuan) throw new Error(`流年太玄数计算失败：天干「${String(liunianGan)}」不在太玄数表内`);
  const liunianZhiTaixuan = ((liunianZhiIdx % 6) + 4); // 地支太玄数：子午=9,丑未=8,寅申=7,卯酉=6,辰戌=5,巳亥=4
  const liunianTaixuan = liunianGanTaixuan + liunianZhiTaixuan;
  const liunianId = 3159 + ((shaoziBase + liunianTaixuan) % 512);
  const liunianClause = findNearestClause(liunianId, 3159, 3670);
  if (liunianClause) clauses.push(toClauseMatch(liunianClause));

  // 完整流年条文序列（从出生年到未来10年，逐年匹配）
  const yearlyClauses: ShaoziYearlyResult[] = [];
  /**
   * B5666（用户裁定）：条文序列覆盖到**出生年 + 100 岁**（K 线画 0–100 岁）；
   * 同时保留「当前年 + 10」（对高龄命例不缩短）。
   */
  for (let y = birthData.birthYear; y <= Math.max(currentYear + 10, birthData.birthYear + 100); y++) {
    yearlyClauses.push(getShaoziYearly(shaoziBase, birthData.birthYear, y));
  }

  const score = calculateScore(tianshuDishu, minuteBase, clauses.length);

  // 混天四推（第一期：财运/职业）：输入为后天命卦上/下卦 + 人命数（详解 0.2 红线：混天输入源只能是后天命卦）
  const huntianResult = houtianMingGua
    ? shaoziHuntian({ upper: houtianMingGua.upper, lower: houtianMingGua.lower, renMingShu: sanMingShu.renmingShu })
    : undefined;

  // 混天二期收口：流年（36·死位）/ 寿元 全段扫描 —— 交付包大定数排盘.html 权威调用语义。
  // 顺逆依赖性别（阳男阴女顺、余逆），性别缺失时诚实跳过（不臆造顺逆）。
  let shoumingScan: ShaoziShoumingScanResult | undefined;
  let liunianScan: ShaoziLiunianScanResult | undefined;
  let dayunGanzhiResult: DayunGanzhiOutput | undefined;
  let dayunDecadeResult: DayunDecadeResult[] | undefined;
  let liunianGuaResult: LiunianGuaResult | undefined;
  let shenshaLiunianResult: ShenshaLiunianResult | undefined;
  if (birthData.gender) {
    const scanInput = {
      pillars: [
        birthData.yearGan + birthData.yearZhi,
        birthData.monthGan + birthData.monthZhi,
        birthData.dayGan + birthData.dayZhi,
        birthData.hourGan + birthData.hourZhi,
      ] as const,
      sex: (birthData.gender === "female" ? "女" : "男") as "男" | "女",
      tianMing: sanMingShu.tianmingShu,
      diMing: sanMingShu.dimingShu,
      renMing: sanMingShu.renmingShu,
      qiyunAge: birthData.qiyunAge,
    };
    shoumingScan = shaoziShoumingScan(scanInput);
    liunianScan = shaoziLiunianScan(scanInput);

    // B1207：干支五年分断大运法（陈挕《秘旨》卷二断大运；排向同子平：阳男阴女顺排）
    const isMale = birthData.gender === "male";
    const isYangYear = TIANGAN.indexOf(birthData.yearGan) % 2 === 0;
    const forward = (isMale && isYangYear) || (!isMale && !isYangYear);
    const dayunGanzhi = deriveDayunGanzhi(birthData.monthGan, birthData.monthZhi, forward);
    dayunGanzhiResult = calcDayunGanzhiClauses({
      pillars: scanInput.pillars as unknown as string[],
      dayunGanzhi,
      tianMingShu: sanMingShu.tianmingShu,
      diMingShu: sanMingShu.dimingShu,
      renMingShu: sanMingShu.renmingShu,
    });
    // B1209：干支十年总断大运法（书例锚点：丁酉10626/丙申9426/乙未8616/甲午7113/癸巳6153/壬辰5656/辛卯4343/庚寅3646）
    dayunDecadeResult = calcDayunDecadeClauses(dayunGanzhiResult, birthData.gender);
    // B1211：流年卦法（两年一断 13-84 岁；复用大运法干支条文序数作所值大运输入）
    liunianGuaResult = calcLiunianGuaMethod({
      pillars: scanInput.pillars as unknown as string[],
      tianMingShu: sanMingShu.tianmingShu,
      diMingShu: sanMingShu.dimingShu,
      renMingShu: sanMingShu.renmingShu,
      dayunGanzhi,
      dayunClauses: dayunGanzhiResult.results.map((r) => [r.ganClause, r.zhiClause] as const),
      qiyunAge: birthData.qiyunAge,
    });
    // B1216：神煞流年法（一年一断；本卦=后天命卦+动爻，变卦动爻=（混天和+人命数）%6）
    if (houtianMingGua) {
      shenshaLiunianResult = calcShenshaLiunian({
        pillars: scanInput.pillars as unknown as string[],
        renMingShu: sanMingShu.renmingShu,
        benUpper: houtianMingGua.upper,
        benLower: houtianMingGua.lower,
        benDongYao: houtianMingGua.dongYao,
        bianUpper: houtianMingGua.bianUpper,
        bianLower: houtianMingGua.bianLower,
        dayunGanzhi,
        qiyunAge: birthData.qiyunAge,
      });
    }
  }

  return { factSum, tianshuDishu, xiantianMingGua, houtianMingGua, sanMingShu, minuteBase, yuanHuiYunShi, shaoziBase, clauses, score, yearlyClauses, huntianResult, shoumingScan, liunianScan, dayunGanzhiResult, dayunDecadeResult, liunianGuaResult, shenshaLiunianResult };
}

// ======================== 流年条文查询接口 ========================

/** 邵子子分类/关键词 → 中文域标签 */
function mapShaoziDomain(subcategory: string, category: string): string {
  const subMap: Record<string, string> = {
    官: "事业", 财: "财运", 婚: "婚姻", 病: "健康", 行: "迁移", 讼: "官非",
    父: "六亲", 母: "六亲", 妻: "婚姻", 子: "子女", 兄弟: "六亲", 朋友: "六亲",
    流年: "流年", 大运: "大运", 流月: "流月",
  };
  return subMap[subcategory] ?? (category === "六亲" ? "六亲" : category === "事类" ? "事类" : "综合");
}

/** 邵子流年条文匹配结果 */
export interface ShaoziYearlyResult {
  /** 流年年份 */
  year: number;
  /** 命主该年虚岁 */
  age: number;
  /** 流年条文 ID */
  clauseId: number | null;
  /** 条文内容 */
  clause: string | null;
  /** 条文子分类 */
  subcategory: string;
  /** 匹配方式 */
  matchMethod: 'exact' | 'nearest' | 'none';
  /** 流年太玄数 */
  liunianTaixuan: number;
  /** 中文域标签 */
  domain: string;
  /** 计算公式说明 */
  formula: string;
  /** 置信度 0-1 */
  confidence: number;
  /** 古籍出处 */
  source?: string;
  /** 推导过程（可选，供前端展示推算步骤） */
  derivationProcess?: string[];
}

/**
 * 邵子流年条文查询
 *
 * ⚠️ 当前为简化实现（3159+hash%512），混天流年算法待二期对齐（详见 B0 差异对照表），
 * 非《三神数算法详解》权威流年推法；为防回归不改动其输出，仅作工程占位。
 *
 * 基于原命局参数（shaoziBase）+ 流年干支太玄数，
 * 在流年条文区间（3159–3670）内定位该年条文。
 *
 * 算法：
 *   1. 由 birthYear 与 targetYear 计算流年天干地支
 *   2. 天干太玄数（甲己合=9, 乙庚合=8, 丙辛合=7, 丁壬合=6, 戊癸合=5）
 *   3. 地支太玄数（子午=9, 丑未=8, 寅申=7, 卯酉=6, 辰戌=5, 巳亥=4）
 *   4. 条文 ID = 3159 + (shaoziBase + 天干太玄 + 地支太玄) % 512
 *   5. 精确查找 → 最近邻回退
 *
 * @param shaoziBase 邵子基数（由 calculateShaoziBase 计算）
 * @param birthYear 出生年
 * @param targetYear 目标流年
 * @returns 流年条文匹配结果
 */
export function getShaoziYearly(
  shaoziBase: number,
  birthYear: number,
  targetYear: number,
): ShaoziYearlyResult {
  const age = targetYear - birthYear;
  // 流年干支
  const yearOffset = targetYear - birthYear;
  const birthYearGanIdx = ((birthYear - 4) % 10 + 10) % 10;
  const birthYearZhiIdx = ((birthYear - 4) % 12 + 12) % 12;
  // B3998：同上，负偏移正模（否则边界/回看年份会得到 undefined 天干）
  const liunianGanIdx = (((birthYearGanIdx + yearOffset) % 10) + 10) % 10;
  const liunianZhiIdx = (((birthYearZhiIdx + yearOffset) % 12) + 12) % 12;
  const liunianGan = TIANGAN[liunianGanIdx];
  const liunianZhi = DIZHI[liunianZhiIdx];

  // 天干太玄数（传统合分组）
  // B3969：liunianGan 由本命年干顺推得出（已校验合法）⇒ 表缺项即表失配，显式报错不再兜 5
  const liunianGanTaixuan = TIANGAN_TAIXUAN_SHAOZI[liunianGan];
  if (!liunianGanTaixuan) throw new Error(`流年太玄数计算失败：天干「${String(liunianGan)}」不在太玄数表内`);
  // 地支太玄数：子午=9,丑未=8,寅申=7,卯酉=6,辰戌=5,巳亥=4
  const liunianZhiTaixuan = (liunianZhiIdx % 6) + 4;
  const liunianTaixuan = liunianGanTaixuan + liunianZhiTaixuan;

  // 条文 ID 计算
  const targetId = 3159 + ((shaoziBase + liunianTaixuan) % 512);

  // 在流年条文区间（3159–3670）查找
  const nearest = findNearestClause(targetId, 3159, 3670);
  if (nearest) {
    const isExact = nearest.id === targetId;
    const idDiff = Math.abs(targetId - nearest.id);
    const confidence = isExact ? 0.9 : Math.max(0.55, 0.88 - idDiff * 0.012);
    return {
      year: targetYear,
      age,
      clauseId: nearest.id,
      clause: nearest.clause,
      subcategory: nearest.subcategory,
      matchMethod: isExact ? 'exact' : 'nearest',
      liunianTaixuan,
      domain: mapShaoziDomain(nearest.subcategory, nearest.category),
      formula: `邵子基数${shaoziBase} + 流年${liunianGan}${liunianZhi}太玄数${liunianTaixuan} → 流年区间目标ID ${targetId}（命中#${nearest.id}，距${idDiff}）`,
      confidence: Math.round(confidence * 100) / 100,
      source: nearest.source,
      derivationProcess: [
        `刻数基数(shaoziBase)=${shaoziBase}`,
        `流年干支=${liunianGan}${liunianZhi}，天干太玄=${liunianGanTaixuan}，地支太玄=${liunianZhiTaixuan}，合计=${liunianTaixuan}`,
        `条文ID=3159+(${shaoziBase}+${liunianTaixuan})%512=${targetId}`,
        `匹配方式=${isExact ? '精确命中' : '最近邻'}，命中#${nearest.id}（距离${idDiff}）`,
      ],
    };
  }

  return {
    year: targetYear,
    age,
    clauseId: null,
    clause: null,
    subcategory: '流年',
    matchMethod: 'none',
    liunianTaixuan,
    domain: '综合',
    formula: `邵子基数${shaoziBase} + 流年${liunianGan}${liunianZhi}太玄数${liunianTaixuan} → 流年区间目标ID ${targetId}（未命中）`,
    confidence: 0,
    derivationProcess: [
      `刻数基数(shaoziBase)=${shaoziBase}`,
      `流年干支=${liunianGan}${liunianZhi}，天干太玄=${liunianGanTaixuan}，地支太玄=${liunianZhiTaixuan}，合计=${liunianTaixuan}`,
      `条文ID=3159+(${shaoziBase}+${liunianTaixuan})%512=${targetId}`,
      `未命中条文`,
    ],
  };
}
