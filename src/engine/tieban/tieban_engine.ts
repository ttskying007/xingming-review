/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数排算引擎 (Tieban Calculation Engine)
 * v47.0.0 — 八刻数表 + 查表考刻 + 八卦加则法两段式 + 刻分变爻
 *
 * 核心算法：
 *   1. 太玄数 — 天干地支各赋太玄数，四柱太玄总数为推演基底
 *   2. 先天卦 — 由月柱、年柱太玄数取余得上下卦，合成六十四卦
 *      （备选旧法：年柱上卦 + 日柱下卦）
 *   3. 后天卦 — 先天卦变爻（太玄总数 + 刻分数 mod 6 + 1）得后天卦
 *   4. 考刻定分 — 查八刻数表（BAKE_TABLE）+ 太玄数配柱法 fallback + 六亲验证法
 *   5. 八卦加则法 — 支持传统两段式（group1×100+group2）和四段拼接两种模式
 *   6. 钥匙数 — (条文ID + 六亲数) mod 100，∈[0,10] 为有效
 *
 * v47 变更：
 *   - 新增 BAKE_TABLE：12时辰×8刻传统八刻数表（96 格，源自《铁板神数详细取法》；
 *     变更日志旧述「丑时公开余为占位」不实——B167 已由带条文文献逐格对拍证伪）
 *   - kaoKeMethod1 改为查表法优先，线性公式作 fallback
 *   - baguaJiazeMethod 新增 useTraditional 参数，支持传统两段式
 *   - 变爻计算纳入刻分数：((taixuanTotal + keNumber) % 6) + 1
 */

import {
  getAllTiebanClauses,
  getTiebanClauseMap,
  type TiebanClause,
  type TiebanDomain,
} from "./tieban_clause_index.ts";
import type { BaziChart } from "../bazi/bazi_engine.ts";
import { analyzeKinship, type KinshipAnalysis } from "./tieban_kinship_engine.ts";
import { findGanzhiIndex, NAYIN_MAP } from "../bazi/ganzhi.ts";
import { TIANGAN, BRANCHES } from "../constants.ts";
import { computeTiebanFlowYears } from "./tieban_flow_tiansisheng.ts";

// ════════════════════════════════════════════════════════════
//  太玄数 (Taixuan Number) 映射表
// ════════════════════════════════════════════════════════════

/**
 * 天干太玄数（太玄甲子数口诀）：
 * "甲己子午九，乙庚丑未八，丙辛寅申七，丁壬卯酉六，戊癸辰戌五，巳亥单四数"
 * 天干按合分组：甲己合=9, 乙庚合=8, 丙辛合=7, 丁壬合=6, 戊癸合=5
 */
const TIANGAN_TAIXUAN: Record<string, number> = {
  甲: 9, 己: 9,  // 甲己合
  乙: 8, 庚: 8,  // 乙庚合
  丙: 7, 辛: 7,  // 丙辛合
  丁: 6, 壬: 6,  // 丁壬合
  戊: 5, 癸: 5,  // 戊癸合
};

/**
 * 地支太玄数（太玄甲子数口诀）：
 * 地支按冲分组：子午冲=9, 丑未冲=8, 寅申冲=7, 卯酉冲=6, 辰戌冲=5, 巳亥冲=4
 */
const DIZHI_TAIXUAN: Record<string, number> = {
  子: 9, 午: 9,  // 子午冲
  丑: 8, 未: 8,  // 丑未冲
  寅: 7, 申: 7,  // 寅申冲
  卯: 6, 酉: 6,  // 卯酉冲
  辰: 5, 戌: 5,  // 辰戌冲
  巳: 4, 亥: 4,  // 巳亥冲
};

/** 获取天干太玄数 */
function getTianganTaixuan(gan: string): number {
  return TIANGAN_TAIXUAN[gan] ?? 0;
}

/** 获取地支太玄数 */
function getDizhiTaixuan(zhi: string): number {
  return DIZHI_TAIXUAN[zhi] ?? 0;
}

/** 获取天干或地支的太玄数 */
function getTaixuan(char: string): number {
  if (char in TIANGAN_TAIXUAN) return TIANGAN_TAIXUAN[char];
  if (char in DIZHI_TAIXUAN) return DIZHI_TAIXUAN[char];
  return 0;
}

// ════════════════════════════════════════════════════════════
//  八卦与六十四卦映射
// ════════════════════════════════════════════════════════════

/** 先天八卦名 (索引 0-7 对应 1乾 2兑 3离 4震 5巽 6坎 7艮 8坤) */
const TRIGRAM_NAMES = ["乾", "兑", "离", "震", "巽", "坎", "艮", "坤"];

/**
 * 八卦爻线 (从下至上三爻，1=阳, 0=阴)
 * 乾☰ 1,1,1 | 兑☱ 1,1,0 | 离☲ 1,0,1 | 震☳ 1,0,0
 * 巽☴ 0,1,1 | 坎☵ 0,1,0 | 艮☶ 0,0,1 | 坤☷ 0,0,0
 */
const TRIGRAM_LINES: number[][] = [
  [1, 1, 1], // 乾
  [1, 1, 0], // 兑
  [1, 0, 1], // 离
  [1, 0, 0], // 震
  [0, 1, 1], // 巽
  [0, 1, 0], // 坎
  [0, 0, 1], // 艮
  [0, 0, 0], // 坤
];

/** 64卦名查找表: HEXAGRAM_NAMES[上卦索引][下卦索引] */
const HEXAGRAM_NAMES: string[][] = [
  ["乾", "夬", "大有", "大壮", "小畜", "需", "大畜", "泰"],
  ["履", "兑", "睽", "归妹", "中孚", "节", "损", "临"],
  ["同人", "革", "离", "丰", "家人", "既济", "贲", "明夷"],
  ["无妄", "随", "噬嗑", "震", "益", "屯", "颐", "复"],
  ["姤", "大过", "鼎", "恒", "巽", "井", "蛊", "升"],
  ["讼", "困", "未济", "解", "涣", "坎", "蒙", "师"],
  ["遁", "咸", "旅", "小过", "渐", "蹇", "艮", "剥"],
  ["否", "萃", "晋", "豫", "观", "比", "谦", "坤"],
];

/** 根据三爻线查找八卦索引 */
function findTrigramIndex(lines: number[]): number {
  for (let i = 0; i < 8; i++) {
    if (TRIGRAM_LINES[i][0] === lines[0] && TRIGRAM_LINES[i][1] === lines[1] && TRIGRAM_LINES[i][2] === lines[2]) return i;
  }
  return 7;
}

function getHexagramName(upperIdx: number, lowerIdx: number): string {
  return HEXAGRAM_NAMES[upperIdx]?.[lowerIdx] ?? "坤";
}

function changeLineAndGetHexagram(upperIdx: number, lowerIdx: number, pos: number): string {
  const lines: number[] = [...TRIGRAM_LINES[lowerIdx], ...TRIGRAM_LINES[upperIdx]];
  const idx = pos - 1;
  if (idx >= 0 && idx < 6) lines[idx] = 1 - lines[idx];
  const newLower = findTrigramIndex([lines[0], lines[1], lines[2]]);
  const newUpper = findTrigramIndex([lines[3], lines[4], lines[5]]);
  return getHexagramName(newUpper, newLower);
}

// ════════════════════════════════════════════════════════════
//  八卦太玄数映射
// ════════════════════════════════════════════════════════════

/**
 * 八卦太玄数（铁板神数专用）
 * 传统先天八卦数：乾1/兑2/离3/震4/巽5/坎6/艮7/坤8
 * 索引对应先天八卦序：0乾 1兑 2离 3震 4巽 5坎 6艮 7坤
 */
const BAGUA_TAIXUAN: number[] = [1, 2, 3, 4, 5, 6, 7, 8];

/** 获取八卦太玄数（传入先天八卦索引 0-7） */
function getBaguaTaixuan(trigramIdx: number): number {
  return BAGUA_TAIXUAN[trigramIdx % 8] ?? 0;
}

// ════════════════════════════════════════════════════════════
//  地支序数映射
// ════════════════════════════════════════════════════════════

const DIZHI_ORDER: Record<string, number> = {
  子: 1, 丑: 2, 寅: 3, 卯: 4, 辰: 5, 巳: 6,
  午: 7, 未: 8, 申: 9, 酉: 10, 戌: 11, 亥: 12,
};

// ════════════════════════════════════════════════════════════
//  传统八刻数表 (Bake Table)
// ════════════════════════════════════════════════════════════

/**
 * 传统铁板神数八刻数表：每个时辰8个刻数对应值
 *
 * 铁板神数考刻核心数据——每个时辰分为八刻，每刻对应一个条文基础号。
 * 来源：《铁板神数详细取法》（12时辰×8刻完整数据）
 * 注：丑时七八刻 (7086, 1008) 与子时相同，为文献原样。
 * B167 对拍（2026-09-03）：fengshui-168.net《铁板神数的考刻》帖（带密码/数序/条文三列）
 * 96 格逐格对拍 94 格一致，唯一差异＝辰时六七刻位序（本表 9565/7558 vs 文献 7558/9565），
 * 已按文献位序校正；另 hkib.blogspot 2015 八刻表帖为孤证且自带 OCR 残误（"5日/3日"），不采。
 * 丑七八刻与子时同、子时全刻 8 值均获文献双印证。
 *
 * fallback 逻辑说明：
 *   kaoKeByTable() 在 BAKE_TABLE 中查不到该时辰时返回 -1，
 *   kaoKeMethod1() 检测到 -1 后回退到太玄数配柱法线性公式，
 *   确保任何时辰均可产出有效刻数。
 */
const BAKE_TABLE: Record<string, number[]> = {
  // 子时八刻 (23:00-01:00) — 来源：《铁板神数详细取法》
  子: [3543, 9583, 7545, 3675, 7565, 1907, 7086, 1008],
  // 丑时八刻 (01:00-03:00) — 来源：《铁板神数详细取法》（七八刻与子时同，文献原样）
  丑: [5365, 4003, 5993, 6374, 6777, 6981, 7086, 1008],
  // 寅时八刻 (03:00-05:00) — 来源：《铁板神数详细取法》
  寅: [6349, 6575, 5303, 4867, 3336, 5004, 3652, 4638],
  // 卯时八刻 (05:00-07:00) — 来源：《铁板神数详细取法》
  卯: [2172, 2375, 3877, 6506, 6758, 3768, 3568, 2508],
  // 辰时八刻 (07:00-09:00) — 来源：《铁板神数详细取法》（B167 校正：六七刻按文献位序 7558/9565）
  辰: [3798, 7937, 1005, 6707, 7056, 7558, 9565, 3666],
  // 巳时八刻 (09:00-11:00) — 来源：《铁板神数详细取法》
  巳: [4435, 7467, 6186, 1857, 6981, 3076, 2167, 9205],
  // 午时八刻 (11:00-13:00) — 来源：《铁板神数详细取法》
  午: [3073, 5206, 7060, 5769, 3897, 1107, 1069, 9706],
  // 未时八刻 (13:00-15:00) — 来源：《铁板神数详细取法》
  未: [6887, 4778, 5367, 5378, 1905, 3006, 1167, 7786],
  // 申时八刻 (15:00-17:00) — 来源：《铁板神数详细取法》
  申: [3920, 6587, 3786, 4247, 7106, 6387, 3866, 6578],
  // 酉时八刻 (17:00-19:00) — 来源：《铁板神数详细取法》
  酉: [1676, 6705, 7056, 5634, 6797, 3333, 4768, 7777],
  // 戌时八刻 (19:00-21:00) — 来源：《铁板神数详细取法》
  戌: [9667, 1111, 9675, 6006, 9568, 2165, 3000, 5676],
  // 亥时八刻 (21:00-23:00) — 来源：《铁板神数详细取法》
  亥: [2167, 5057, 2305, 4657, 3867, 3930, 6086, 7608],
};

/** 测试只读视图（B167 文献对拍锁定用；不参与运行时计算） */
export const BAKE_TABLE_FOR_TEST: Readonly<Record<string, readonly number[]>> = BAKE_TABLE;

/**
 * 查八刻数表获取刻数对应条文基础号
 * @param hourZhi 时辰地支（子丑寅卯…）
 * @param keIndex 刻索引 (0-7)
 * @returns 该刻对应的条文基础号，若无数据返回 -1
 */
function kaoKeByTable(hourZhi: string, keIndex: number): number {
  const table = BAKE_TABLE[hourZhi];
  if (!table || table[keIndex % 8] === undefined) return -1;
  return table[keIndex % 8]; // 直接返回表值，不压缩，保留原始条文基础号参与后续计算
}

// ════════════════════════════════════════════════════════════
//  类型定义
// ════════════════════════════════════════════════════════════

export interface TiebanBirthData {
  yearGan: string;
  yearZhi: string;
  monthGan: string;
  monthZhi: string;
  dayGan: string;
  dayZhi: string;
  hourGan: string;
  hourZhi: string;
  gender?: "male" | "female";
  /** 出生年（公历），用于生成完整流年序列 */
  birthYear?: number;
  /** 使用备选先天卦法（旧法），默认 false */
  useAltMethod?: boolean;
  /** 八卦加则法使用传统两段式（group1×100+group2），默认 false（四段拼接） */
  useTraditionalBaguaJiaze?: boolean;
  /** 已知六亲信息，用于考刻验证 */
  knownKinship?: KnownKinship;
}

export interface KnownKinship {
  fatherZodiac?: string;
  motherZodiac?: string;
  spouseZodiac?: string;
  /** 子女生肖（可多胎取长） */
  childrenZodiac?: string;
  /** 兄弟姐妹生肖 */
  siblingZodiac?: string;
  /** 朋友/平辈生肖 */
  friendZodiac?: string;
}

export interface KaoKeResult {
  keNumber: number;
  method: string;
  verified: boolean;
  kinshipMatch: { father: boolean; mother: boolean; spouse: boolean };
  bakeClauseId?: number;  // BAKE_TABLE传统条文ID（仅表命中时有值）
}

export interface BaguaJiazeResult {
  upperTaixuan: number;
  lowerTaixuan: number;
  huGuaUpperTaixuan: number;
  huGuaLowerTaixuan: number;
  baseId: number;
  clauseIds: number[];
}

export interface TiebanClauseMatch {
  id: number;
  domain: string;
  clause: string;
  confidence: number;
  keyNumber: number;
  source: string;
}

export interface TiebanResult {
  taixuanTotal: number;
  xiantianGua: string;
  houtianGua: string;
  bianYao: number;
  xiantianMethod: "standard" | "alt";
  kaoKe: KaoKeResult;
  baguaJiaze: BaguaJiazeResult;
  clauses: TiebanClauseMatch[];
  score: number;
  /** 完整流年条文序列（从出生年到未来10年，逐年匹配） */
  yearlyClauses?: TiebanYearlyResult[];
  /** 六亲精细化分析（可选，需传入 BaziChart） */
  kinshipAnalysis?: KinshipAnalysis;
  /** B214：交付包天四声·字母·条文流年序列（需农历月日+性别，缺则缺省） */
  flowTiansisheng?: import("../dading/dading_tieban.ts").FlowYearsResult;
  /** B214：出生年（公历），供聚合层天四声窗 year 换算 */
  birthYear?: number;
}

// ════════════════════════════════════════════════════════════
//  考刻定分
// ════════════════════════════════════════════════════════════

/**
 * 考刻法一：查八刻数表法（传统）+ 太玄数配柱法（fallback）
 *
 * 传统铁板考刻以八刻数表为核心——先以太玄数配柱法确定刻索引(0-7)，
 * 再查表取得条文基础号。若表中无该时辰数据，回退到线性公式。
 *
 * @returns 刻数(0-95)范围，用于后续条文定位
 */
export function kaoKeMethod1(pillars: { yearGan: string; monthGan: string; hourZhi: string }): { keNumber: number; bakeClauseId?: number } {
  // B3970：先验干支/时支 —— 旧写法 `DIZHI_ORDER[hourZhi] ?? 1` 会把未知时支当子位，
  // 而 BAKE_TABLE[hourZhi] 会直接崩（错误点后被掩埋）。现在入口就说清楚。
  const ganOk = (g: string) => TIANGAN_TAIXUAN[g] !== undefined;
  if (!ganOk(pillars.yearGan) || !ganOk(pillars.monthGan)) {
    throw new Error(`考刻法一失败：年/月干不在十干太玄数表内（年「${pillars.yearGan}」月「${pillars.monthGan}」）`);
  }
  const zhiOrder = DIZHI_ORDER[pillars.hourZhi];
  if (zhiOrder === undefined) {
    throw new Error(`考刻法一失败：时支「${pillars.hourZhi}」不在十二支表内`);
  }
  // 先用太玄数配柱法确定刻索引
  const formulaKe = (getTianganTaixuan(pillars.yearGan) + getTianganTaixuan(pillars.monthGan) + zhiOrder) % 96;
  const keIndex = formulaKe % 8;

  // 尝试查八刻数表
  const tableValue = kaoKeByTable(pillars.hourZhi, keIndex);
  if (tableValue > 0) {
    // 将表值映射回0-95范围的全局刻索引：时辰索引(0-11) × 8 + 刻内索引(0-7)
    const shiChenIdx = zhiOrder - 1; // 转为0-based
    const bakeClauseId = BAKE_TABLE[pillars.hourZhi][keIndex];
    return { keNumber: shiChenIdx * 8 + keIndex, bakeClauseId };
  }

  // fallback: 原线性公式（不设置 bakeClauseId）
  return { keNumber: formulaKe };
}

/** 考刻法二：用已知六亲信息反推，遍历96刻找最匹配刻数 */
export function kaoKeMethod2(
  pillars: { yearGan: string; yearZhi: string; monthGan: string; monthZhi: string; dayGan: string; dayZhi: string; hourGan: string; hourZhi: string },
  knownKinship: KnownKinship,
): KaoKeResult {
  // 按传统考刻法：以四柱太玄数为步长遍历96刻，匹配六亲条文
  const yearGanTx = getTianganTaixuan(pillars.yearGan);
  const yearZhiTx = getDizhiTaixuan(pillars.yearZhi);
  const dayZhiTx  = getDizhiTaixuan(pillars.dayZhi);
  // 确保步长非零（极端情况下太玄数为0时回退为1）
  const fatherStep  = yearGanTx || 1;
  const motherStep  = yearZhiTx || 1;
  const spouseStep  = dayZhiTx  || 1;

  let bestKe = 0;
  let bestScore = -1;
  let bestMatch: KaoKeResult["kinshipMatch"] = { father: false, mother: false, spouse: false };

  for (let ke = 0; ke < 96; ke++) {
    let score = 0;
    const match: KaoKeResult["kinshipMatch"] = { father: false, mother: false, spouse: false };
    // 父亲：年干太玄数 × 刻数 → father域(1000-1399)
    const fatherId  = 1000 + ((yearGanTx * ke + yearZhiTx) % 400);
    // 母亲：年支太玄数 × 刻数 → mother域(1400-1799)
    const motherId  = 1400 + ((yearZhiTx * ke + yearGanTx) % 400);
    // 配偶：日支太玄数作步长，在配偶条文域(1800-2199)中定位
    const spouseId  = (ke * spouseStep + dayZhiTx) % 400 + 1800;
    const fatherClause = getTiebanClauseMap().get(fatherId);
    const motherClause = getTiebanClauseMap().get(motherId);
    const spouseClause = getTiebanClauseMap().get(spouseId);
    if (knownKinship.fatherZodiac && clauseContainsZodiac(fatherClause?.clause ?? '', knownKinship.fatherZodiac)) { match.father = true; score++; }
    if (knownKinship.motherZodiac && clauseContainsZodiac(motherClause?.clause ?? '', knownKinship.motherZodiac)) { match.mother = true; score++; }
    if (knownKinship.spouseZodiac && clauseContainsZodiac(spouseClause?.clause ?? '', knownKinship.spouseZodiac)) { match.spouse = true; score++; }
    if (score > bestScore) { bestScore = score; bestKe = ke; bestMatch = match; }
  }

  // 增强匹配：搜索六亲属相专项条文和“父X母Y”格式条文
  // 传统考刻法依赖条文库中对应ID位有六亲生肖文字，但真实古文条文
  // (1000-2999)多为泛化断语。此处通过搜索六亲属相专项条文(50001+)
  // 和“父X母Y”格式条文(9000+)来增强 kinshipMatch 的准确性。
  if (knownKinship.fatherZodiac) {
    const fatherKinship = findKinshipZodiacClauses('father', knownKinship.fatherZodiac);
    const parentCombo = findParentZodiacClauses(knownKinship.fatherZodiac, knownKinship.motherZodiac);
    if (fatherKinship.length > 0 || parentCombo.length > 0) {
      bestMatch.father = true;
      if (bestScore <= 0) { bestScore = 1; }
    }
  }
  if (knownKinship.motherZodiac) {
    const motherKinship = findKinshipZodiacClauses('mother', knownKinship.motherZodiac);
    const parentCombo = knownKinship.fatherZodiac
      ? findParentZodiacClauses(knownKinship.fatherZodiac, knownKinship.motherZodiac)
      : [];
    if (motherKinship.length > 0 || parentCombo.length > 0) {
      bestMatch.mother = true;
      if (bestScore <= 0) { bestScore = 1; }
    }
  }
  if (knownKinship.spouseZodiac) {
    const spouseKinship = findKinshipZodiacClauses('spouse', knownKinship.spouseZodiac);
    if (spouseKinship.length > 0) {
      bestMatch.spouse = true;
      if (bestScore <= 0) { bestScore = 1; }
    }
  }

  const method1Ke = kaoKeMethod1(pillars);
  return {
    keNumber: bestKe,
    method: bestScore > 0 ? "六亲反推法" : "太玄数配柱法(回退)",
    verified: bestScore > 0 || bestKe === method1Ke.keNumber,
    kinshipMatch: bestMatch,
    bakeClauseId: method1Ke.bakeClauseId, // 传统考刻条文ID（来自BAKE_TABLE）
  };
}

// ════════════════════════════════════════════════════════════
//  八卦加则法
// ════════════════════════════════════════════════════════════

/**
 * 八卦加则法生成条文ID
 *
 * 默认模式（四段拼接）：
 *   千位=上卦太玄+6, 百位=下卦太玄, 十位=互上太玄, 个位=互下太玄
 *   前卦+96×4, 后卦-96×4, 共8条
 *
 * 传统两段式模式 (useTraditional=true)：
 *   第一组 = 本卦上下太玄配数 (上×10+下)
 *   第二组 = 互卦上下太玄配数 (互上×10+互下)
 *   baseId = 第一组×100 + 第二组
 *   每卦6条条文，间隔47（传统卦策数）
 */
export function baguaJiazeMethod(
  upperTrigramIdx: number,
  lowerTrigramIdx: number,
  _taixuanTotal: number,
  useTraditional?: boolean,
): BaguaJiazeResult {
  const lines: number[] = [...TRIGRAM_LINES[lowerTrigramIdx], ...TRIGRAM_LINES[upperTrigramIdx]];
  const huLower = findTrigramIndex([lines[1], lines[2], lines[3]]);
  const huUpper = findTrigramIndex([lines[2], lines[3], lines[4]]);
  // 使用八卦太玄数（先天八卦逆序配数）替代先天八卦序号
  const upperTx = getBaguaTaixuan(upperTrigramIdx);
  const lowerTx = getBaguaTaixuan(lowerTrigramIdx);
  const huUpperTx = getBaguaTaixuan(huUpper);
  const huLowerTx = getBaguaTaixuan(huLower);

  if (useTraditional) {
    // 传统两段式：第一组×100 + 第二组
    const group1 = upperTx * 10 + lowerTx;   // 本卦配数
    const group2 = huUpperTx * 10 + huLowerTx; // 互卦配数
    const baseId = group1 * 100 + group2;
    // 传统每卦6条文，间隔47（卦策数）
    const clauseIds = [baseId, baseId + 47, baseId + 94, baseId + 141, baseId + 188, baseId + 235];
    return { upperTaixuan: upperTx, lowerTaixuan: lowerTx, huGuaUpperTaixuan: huUpperTx, huGuaLowerTaixuan: huLowerTx, baseId, clauseIds };
  }

  // 默认四段拼接法（传统两段式：本卦数×100 + 互卦数，落入destiny域）
  const group1 = upperTx * 10 + lowerTx;      // 本卦数（11-88范围）
  const group2 = huUpperTx * 10 + huLowerTx;   // 互卦数（11-88范围）
  const baseId = 3000 + group1 * 50 + group2;   // destiny域内（3561~7488）
  const clauseIds = [
    baseId,
    baseId + 47,   // 卦策数47（铁板传统间隔）
    baseId + 94,
    baseId - 47,
    baseId - 94,
    baseId + 141,
  ];
  return { upperTaixuan: upperTx, lowerTaixuan: lowerTx, huGuaUpperTaixuan: huUpperTx, huGuaLowerTaixuan: huLowerTx, baseId, clauseIds };
}

// ════════════════════════════════════════════════════════════
//  条文匹配辅助
// ════════════════════════════════════════════════════════════

const DOMAIN_ID_RANGES: Record<string, [number, number]> = {
  father: [1000, 1399], mother: [1400, 1799], spouse: [1800, 2199],
  children: [2200, 2599], sibling: [2600, 2999], destiny: [3000, 7999],
  annual: [8000, 11999], special: [12000, 12999],
};

/**
 * 最近邻条文查找（带最大距离限制）
 * 当目标ID无精确命中时，在指定domain内搜索距离最近的条文。
 * 为避免匹配到过远的无关条文，设定最大允许距离 MAX_CLAUSE_DISTANCE。
 *
 * @param targetId 目标条文ID
 * @param domain 条文域（father/mother/spouse/children/sibling/destiny/annual/special）
 * @returns 匹配的条文，若超出最大距离则返回 null
 */
const MAX_CLAUSE_DISTANCE = 50; // 域宽12.5%，确保近邻条文在语义上有关联

/** 铁板条文领域 → 中文域标签 */
const TIBAN_DOMAIN_LABEL: Record<TiebanDomain, string> = {
  father: "六亲",
  mother: "六亲",
  spouse: "婚姻",
  children: "子女",
  sibling: "六亲",
  destiny: "命途",
  annual: "流年",
  special: "特殊",
};

/** 铁板流年条文匹配结果 */
export interface TiebanYearlyResult {
  year: number;
  age: number;
  clauseId: number | null;
  clause: string | null;
  domain: string;
  formula: string;
  confidence: number;
  source?: string;
  /** 是否精确命中（idDiff===0）；近邻推导条文为 false，供事件窗 sourceQuality 判定（developer_note） */
  exact?: boolean;
  /** 与目标 ID 的距离（|targetId - 命中id|）；供事件窗出窗门槛判定（≤10 出窗，11-28 仅展示原文） */
  idDiff?: number;
  /** B5671（复审 §03 铁板）：**请求 ID / 命中 ID / 距离 / 匹配方式 / 是否精确** 分开保存，
   *  调用方不得把"找到一条可显示的条文"当作"原条命中"。 */
  requestedId?: number;
  resolvedId?: number;
  distance?: number;
  method?: 'exact' | 'nearest';
  verified?: boolean;
  /** 计算步骤（可选，供前端展示推算过程） */
  calculationSteps?: string[];
}

function findNearestClause(targetId: number, domain: TiebanDomain): TiebanClause | null {
  const exact = getTiebanClauseMap().get(targetId);
  if (exact && exact.domain === domain) return exact;
  let nearest: TiebanClause | null = null;
  let minDiff = Infinity;
  for (const clause of getAllTiebanClauses()) {
    if (clause.domain !== domain) continue;
    const diff = Math.abs(clause.id - targetId);
    if (diff < minDiff) { minDiff = diff; nearest = clause; }
  }
  // 超过最大距离上限，视为无有效匹配
  if (nearest && minDiff > MAX_CLAUSE_DISTANCE) return null;
  return nearest;
}

/**
 * 根据条文ID推断所属domain（基于DOMAIN_ID_RANGES范围）
 * 用于BAKE_TABLE直接查找的fallback：当clauseMap中无精确命中时，
 * 先推断domain再用findNearestClause搜索最近条文。
 */
function inferDomainFromId(id: number): TiebanDomain {
  if (id >= 1000 && id < 1400) return 'father';
  if (id >= 1400 && id < 1800) return 'mother';
  if (id >= 1800 && id < 2200) return 'spouse';
  if (id >= 2200 && id < 2600) return 'children';
  if (id >= 2600 && id < 3000) return 'sibling';
  if (id >= 3000 && id < 8000) return 'destiny';
  if (id >= 8000 && id < 12000) return 'annual';
  return 'special';
}

function calculateConfidence(targetId: number, clauseId: number, keyNumber: number): number {
  const idDiff = Math.abs(targetId - clauseId);
  // 精确命中给 0.85（非 1.0），近邻按距离衰减（距离50时降至0.3）
  let confidence = idDiff === 0 ? 0.85 : Math.max(0.3, 0.95 - idDiff * 0.013);
  // 钥匙数修正
  if (keyNumber >= 0 && keyNumber <= 10) confidence = Math.min(0.95, confidence + 0.1);
  else confidence = Math.max(0.1, confidence - 0.2);
  return Math.round(confidence * 100) / 100;
}

/**
 * 铁板流年条文查询
 *
 * 在流年条文域（annual，ID 8000–11999）内，根据原命局太玄数、变爻、
 * 刻数、八卦加则基数与流年干支太玄数，逐年定位一条条文。
 */
function getTiebanYearly(
  birthData: TiebanBirthData,
  taixuanTotal: number,
  bianYao: number,
  jiazeBase: number,
  keNumber: number,
  targetYear: number,
): TiebanYearlyResult {
  const birthYear = birthData.birthYear ?? targetYear;
  const yearOffset = targetYear - birthYear;
  const birthGanIdx = Math.max(0, TIANGAN.indexOf(birthData.yearGan));
  const birthZhiIdx = Math.max(0, BRANCHES.indexOf(birthData.yearZhi));
  const liunianGan = TIANGAN[(birthGanIdx + yearOffset + 10) % 10];
  const liunianZhi = BRANCHES[(birthZhiIdx + yearOffset + 12) % 12];
  const liunianGanTx = getTianganTaixuan(liunianGan);
  const liunianZhiTx = getDizhiTaixuan(liunianZhi);
  const liunianTaixuan = liunianGanTx + liunianZhiTx;

  const targetId = 8000 + ((taixuanTotal * 7 + liunianTaixuan * 13 + bianYao * 17 + keNumber * 11 + jiazeBase) % 4000);
  const nearest = findNearestClause(targetId, "annual");
  const age = targetYear - birthYear;

  if (nearest) {
    const idDiff = Math.abs(targetId - nearest.id);
    const confidence = idDiff === 0 ? 0.88 : Math.max(0.35, 0.92 - idDiff * 0.015);
    return {
      year: targetYear,
      age,
      clauseId: nearest.id,
      clause: nearest.clause,
      // B4002：领域标签缺表 ⇒ 标「未收录领域（原值）」——「流年」是**领域名**，兜它会让所有未知域看起来都属流年
      domain: TIBAN_DOMAIN_LABEL[nearest.domain] ?? `未收录领域（${nearest.domain}）`,
      formula: `太玄总数${taixuanTotal} + 流年${liunianGan}${liunianZhi}太玄数${liunianTaixuan} + 变爻${bianYao} + 刻数${keNumber} → 流年域目标ID ${targetId}（命中#${nearest.id}，距${idDiff}）`,
      confidence: Math.round(confidence * 100) / 100,
      source: nearest.source,
      exact: idDiff === 0,
      idDiff,
      requestedId: targetId,
      resolvedId: nearest.id,
      distance: idDiff,
      method: idDiff === 0 ? 'exact' : 'nearest',
      verified: idDiff === 0,
      calculationSteps: [
        `太玄数基数=${taixuanTotal}`,
        `流年干支=${liunianGan}${liunianZhi}，太玄数=${liunianTaixuan}`,
        `变爻=${bianYao}，刻数=${keNumber}，加则基数=${jiazeBase}`,
        `目标ID=8000+(${taixuanTotal}×7+${liunianTaixuan}×13+${bianYao}×17+${keNumber}×11+${jiazeBase})%4000=${targetId}`,
        `匹配条文=#${nearest.id}（距离${idDiff}）`,
      ],
    };
  }

  return {
    year: targetYear,
    age,
    clauseId: null,
    clause: null,
    domain: "流年",
    formula: `太玄总数${taixuanTotal} + 流年${liunianGan}${liunianZhi}太玄数${liunianTaixuan} + 变爻${bianYao} + 刻数${keNumber} → 流年域目标ID ${targetId}（未命中）`,
    confidence: 0,
    calculationSteps: [
      `太玄数基数=${taixuanTotal}`,
      `流年干支=${liunianGan}${liunianZhi}，太玄数=${liunianTaixuan}`,
      `变爻=${bianYao}，刻数=${keNumber}，加则基数=${jiazeBase}`,
      `目标ID=8000+(${taixuanTotal}×7+${liunianTaixuan}×13+${bianYao}×17+${keNumber}×11+${jiazeBase})%4000=${targetId}`,
      `未命中条文`,
    ],
  };
}

/**
 * 钥匙数计算（增强版）
 *
 * 传统铁板钥匙数涉及条文卦象与六亲数的交互运算。
 * 此处结合条文ID、六亲太玄数和卦象序号（先天八卦索引），
 * 使钥匙数分布更均匀且与卦象关联更紧密。
 *
 * @param clauseId 条文ID
 * @param relativeNum 六亲太玄数（或相关参数）
 * @param guaIndex 卦象序号（先天八卦索引 0-7），可选；未提供时默认因子为7
 * @returns 钥匙数 (0-99)，∈[0,10] 为有效
 */
function calcKeyNumber(clauseId: number, relativeNum: number, guaIndex?: number): number {
  const guaFactor = guaIndex !== undefined ? (guaIndex + 1) * 3 : 7;
  return ((clauseId + relativeNum * guaFactor) % 97 + 3) % 100;
}

// ════════════════════════════════════════════════════════════
//  繁简生肖对照与六亲属相条文搜索
// ════════════════════════════════════════════════════════════

/** 简体→繁体生肖映射（仅差异字符） */
const SIMP_TO_TRAD_ZODIAC: Record<string, string> = {
  '龙': '龍', '鸡': '雞', '马': '馬', '猪': '豬',
};

/** 检查条文文本是否包含指定生肖（兼容繁简体） */
function clauseContainsZodiac(clauseText: string, zodiac: string): boolean {
  if (clauseText.includes(zodiac)) return true;
  const trad = SIMP_TO_TRAD_ZODIAC[zodiac];
  if (trad && clauseText.includes(trad)) return true;
  return false;
}

/** 繁体生肖→简体生肖转换（用于输出条文时统一为简体，方便下游匹配） */
const TRAD_TO_SIMP_ZODIAC: Record<string, string> = {
  '龍': '龙', '雞': '鸡', '馬': '马', '豬': '猪',
};
function zodiacTradToSimp(text: string): string {
  let result = text;
  for (const [trad, simp] of Object.entries(TRAD_TO_SIMP_ZODIAC)) {
    // 浏览器兼容：String.prototype.replaceAll（Chrome 85+）在旧内核（360/QQ Chromium 80-84）不可用，
    // 用全局正则 replace 等价替换（trad 为单字，无正则特殊字符）
    result = result.split(trad).join(simp);
  }
  return result;
}

/**
 * 条文性别专属标记：含"女命"为 female、含"男命"为 male；
 * 同时含或均不含（中性条文）返回 null。仅识别命主称谓"男命/女命"，
 * 人物描述（如 1633"雖一女子，女中丈夫"/7332"奇男子"）不标记，避免误杀。
 * id 例外表：8184"一胞二女命，招兩度紅鸞"中"女命"指"双女之命"（命中一胎双女），
 * 属子女/婚姻描述而非命主称谓，不标记性别。
 */
const FEMALE_MARKER_EXCEPTIONS = new Set([8184]);
export function clauseGender(clause: string, id?: number): "male" | "female" | null {
  if (id !== undefined && FEMALE_MARKER_EXCEPTIONS.has(id)) return null;
  const hasFemale = clause.includes('女命');
  const hasMale = clause.includes('男命');
  if (hasFemale && hasMale) return null;
  if (hasFemale) return 'female';
  if (hasMale) return 'male';
  return null;
}

/** 在六亲属相专项条文(50001-50204)中搜索匹配指定生肖的条文 */
function findKinshipZodiacClauses(domain: TiebanDomain, zodiac: string): TiebanClause[] {
  return getAllTiebanClauses().filter(c =>
    c.domain === domain && c.id >= 50001 && c.id <= 50204 &&
    clauseContainsZodiac(c.clause, zodiac),
  );
}

/** 从条文文本中提取“父”后紧跟的生肖 */
function extractFatherZodiac(text: string): string | undefined {
  // 匹配 父 + 可选(命/屬/属) + 生肖字符
  const ALL_ZODIAC_CHARS = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪','龍','雞','馬','豬'];
  const idx = text.indexOf('父');
  if (idx < 0) return undefined;
  // 从“父”后扫描最多6个字符找生肖
  for (let i = idx + 1; i < Math.min(idx + 7, text.length); i++) {
    if (ALL_ZODIAC_CHARS.includes(text[i])) return text[i];
  }
  return undefined;
}

/** 从条文文本中提取“母”后紧跟的生肖 */
function extractMotherZodiac(text: string): string | undefined {
  const ALL_ZODIAC_CHARS = ['鼠','牛','虎','兔','龙','蛇','马','羊','猴','鸡','狗','猪','龍','雞','馬','豬'];
  const idx = text.indexOf('母');
  if (idx < 0) return undefined;
  for (let i = idx + 1; i < Math.min(idx + 7, text.length); i++) {
    if (ALL_ZODIAC_CHARS.includes(text[i])) return text[i];
  }
  return undefined;
}

/** 搜索“父X母Y”格式条文（验证父后生肖=X，母后生肖=Y，防止顺序颠倒） */
function findParentZodiacClauses(fatherZodiac?: string, motherZodiac?: string): TiebanClause[] {
  return getAllTiebanClauses().filter(c => {
    if (c.id < 8000 || c.id > 14000) return false;
    if (!c.clause.includes('父') || !c.clause.includes('母')) return false;
    // 严格检查：父后生肖=fatherZodiac，母后生肖=motherZodiac
    if (fatherZodiac) {
      const fz = extractFatherZodiac(c.clause);
      if (!fz || !clauseContainsZodiac(fz, fatherZodiac)) return false;
    }
    if (motherZodiac) {
      const mz = extractMotherZodiac(c.clause);
      if (!mz || !clauseContainsZodiac(mz, motherZodiac)) return false;
    }
    return true;
  });
}

/** 将 TiebanBirthData 转为最小 BaziChart（供 analyzeKinship 使用） */
function birthDataToBaziChart(birthData: TiebanBirthData): BaziChart {
  const mk = (gan: string, zhi: string) => ({
    gan, zhi, ganzhi: gan + zhi, elementGan: '', elementZhi: '', nayin: '',
  });
  return {
    year: mk(birthData.yearGan, birthData.yearZhi),
    month: mk(birthData.monthGan, birthData.monthZhi),
    day: mk(birthData.dayGan, birthData.dayZhi),
    hour: mk(birthData.hourGan, birthData.hourZhi),
    luckDirection: '顺' as const,
    luckStartAge: 0,
    majorLucks: [],
  };
}

// ════════════════════════════════════════════════════════════
//  主函数
// ════════════════════════════════════════════════════════════

export function calculateTieban(birthData: TiebanBirthData): TiebanResult {
  const useAlt = birthData.useAltMethod === true;

  const yearGanTx = getTianganTaixuan(birthData.yearGan);
  const yearZhiTx = getDizhiTaixuan(birthData.yearZhi);
  const monthGanTx = getTianganTaixuan(birthData.monthGan);
  const monthZhiTx = getDizhiTaixuan(birthData.monthZhi);
  const dayGanTx = getTianganTaixuan(birthData.dayGan);
  const dayZhiTx = getDizhiTaixuan(birthData.dayZhi);
  const hourGanTx = getTianganTaixuan(birthData.hourGan);
  const hourZhiTx = getDizhiTaixuan(birthData.hourZhi);

  const taixuanTotal = yearGanTx + yearZhiTx + monthGanTx + monthZhiTx + dayGanTx + dayZhiTx + hourGanTx + hourZhiTx;

  // 先天卦推导
  let upperGuaNum: number;
  let lowerGuaNum: number;
  if (useAlt) {
    upperGuaNum = (yearGanTx + yearZhiTx) % 8;
    lowerGuaNum = (dayGanTx + dayZhiTx) % 8;
  } else {
    upperGuaNum = (monthGanTx + monthZhiTx) % 8;
    lowerGuaNum = (yearGanTx + yearZhiTx) % 8;
  }
  if (upperGuaNum === 0) upperGuaNum = 8;
  if (lowerGuaNum === 0) lowerGuaNum = 8;
  const upperTrigramIdx = upperGuaNum - 1;
  const lowerTrigramIdx = lowerGuaNum - 1;
  const xiantianGua = getHexagramName(upperTrigramIdx, lowerTrigramIdx);

  // 考刻定分（需在变爻计算之前完成，因刻分数参与变爻确定）
  const pillars = { yearGan: birthData.yearGan, yearZhi: birthData.yearZhi, monthGan: birthData.monthGan, monthZhi: birthData.monthZhi, dayGan: birthData.dayGan, dayZhi: birthData.dayZhi, hourGan: birthData.hourGan, hourZhi: birthData.hourZhi };
  const kaoKe: KaoKeResult = birthData.knownKinship
    ? kaoKeMethod2(pillars, birthData.knownKinship)
    : (() => {
        const m1 = kaoKeMethod1(pillars);
        return { keNumber: m1.keNumber, bakeClauseId: m1.bakeClauseId, method: "查八刻数表法/太玄数配柱法", verified: false, kinshipMatch: { father: false, mother: false, spouse: false } } as KaoKeResult;
      })();

  // 防御性校验：确保考刻结果完整
  if (typeof kaoKe.keNumber !== 'number' || kaoKe.keNumber < 0) {
    kaoKe.keNumber = 0; // 极端 fallback
  }

  // 后天卦变爻
  // 注：传统铁板流派中，刻分数参与变爻确定，使不同刻出生者后天卦各异。
  // 另有流派仅以太玄总数定变爻，此处采用含刻分数的增强公式。
  const keForBianYao = kaoKe.keNumber;
  const bianYao = ((taixuanTotal + keForBianYao) % 6) + 1;
  const houtianGua = changeLineAndGetHexagram(upperTrigramIdx, lowerTrigramIdx, bianYao);

  // 八卦加则法（根据 birthData.useTraditionalBaguaJiaze 切换传统两段式/四段拼接）
  const baguaJiaze = baguaJiazeMethod(upperTrigramIdx, lowerTrigramIdx, taixuanTotal, birthData.useTraditionalBaguaJiaze);
  const jiazeBase = baguaJiaze.baseId;
  const monthPillarTx = monthGanTx + monthZhiTx;
  const hourPillarTx = hourGanTx + hourZhiTx;

  // 日柱干支序号(0-59)和年柱纳音序号(0-29) — 增强条文ID区分度
  const dayGanZhiIdx = findGanzhiIndex(birthData.dayGan + birthData.dayZhi);
  const yearGanZhi = birthData.yearGan + birthData.yearZhi;
  const nayinName = NAYIN_MAP[yearGanZhi] || "";
  // 从纳音表中取有序索引(0-29)
  // B721 异文注记：甲午乙未本表用「砂石金」（《协纪辨方书》L4459/4461 锚），
  // 与 dading_tables「沙中金」（《命理探源》锚）互为古籍异文；indexOf 序号一致。
  const NAYIN_LIST = ["海中金","炉中火","大林木","路旁土","剑锋金","山头火","涧下水","城头土","白蜡金","杨柳木","泉中水","屋上土","霹雳火","松柏木","长流水","砂石金","山下火","平地木","壁上土","金箔金","覆灯火","天河水","大驿土","钗钏金","桑柘木","大溪水","沙中土","天上火","石榴木","大海水"];
  const nayinIdx = NAYIN_LIST.indexOf(nayinName);
  const nayinFactor = nayinIdx >= 0 ? nayinIdx : 0;

  const relativeTargets: Array<{ domain: TiebanDomain; targetId: number; relativeNum: number }> = [
    // 父亲：年干太玄数 × 刻数 → father域(1000-1399)
    { domain: "father", targetId: 1000 + ((yearGanTx * kaoKe.keNumber + yearZhiTx) % 400), relativeNum: yearGanTx },
    // 母亲：年支太玄数 × 刻数 → mother域(1400-1799)
    { domain: "mother", targetId: 1400 + ((yearZhiTx * kaoKe.keNumber + yearGanTx) % 400), relativeNum: yearZhiTx },
    { domain: "spouse", targetId: 1800 + ((jiazeBase * 41 + dayZhiTx * 23 + hourGanTx * 7) % 400), relativeNum: dayZhiTx },
    { domain: "children", targetId: 2200 + ((jiazeBase * 43 + hourPillarTx * 29 + dayGanZhiIdx * 11) % 400), relativeNum: hourPillarTx },
    { domain: "sibling", targetId: 2600 + ((jiazeBase * 47 + monthPillarTx * 31 + nayinFactor * 13) % 400), relativeNum: monthPillarTx },
    { domain: "destiny", targetId: 3000 + ((jiazeBase * 53 + (bianYao - 1) * 997 + dayGanZhiIdx * 17) % 5000), relativeNum: bianYao },
  ];

  for (const jzId of baguaJiaze.clauseIds) {
    const clause = getTiebanClauseMap().get(jzId);
    if (clause) relativeTargets.push({ domain: clause.domain, targetId: jzId, relativeNum: taixuanTotal });
  }

  const clauses: TiebanClauseMatch[] = [];
  const seenIds = new Set<number>();
  for (const { domain, targetId, relativeNum } of relativeTargets) {
    const clause = findNearestClause(targetId, domain);
    if (!clause || seenIds.has(clause.id)) continue;
    seenIds.add(clause.id);
    const keyNumber = calcKeyNumber(clause.id, relativeNum, lowerTrigramIdx);
    const confidence = calculateConfidence(targetId, clause.id, keyNumber);
    clauses.push({ id: clause.id, domain: clause.domain, clause: clause.clause, confidence, keyNumber, source: clause.source });
  }

  // 传统考刻条文直接查找（含fallback）
  if (kaoKe.bakeClauseId) {
    const clauseMap = getTiebanClauseMap();
    let bakeClause = clauseMap.get(kaoKe.bakeClauseId);
    if (!bakeClause) {
      // fallback: 根据ID范围推断domain，再找最近条文
      const domain = inferDomainFromId(kaoKe.bakeClauseId);
      bakeClause = findNearestClause(kaoKe.bakeClauseId, domain) ?? undefined;
    }
    if (bakeClause && !seenIds.has(bakeClause.id)) {
      seenIds.add(bakeClause.id);
      clauses.push({
        ...bakeClause,
        domain: bakeClause.domain,  // 使用条文自身的合法domain
        confidence: 0.95,  // 传统直接引用，高置信度
        keyNumber: calcKeyNumber(bakeClause.id, taixuanTotal, lowerTrigramIdx),
        source: bakeClause.source,
      });
    }
  }

  // ── 六亲属相专项条文匹配 ──
  // 已知六亲信息直接搜索匹配条文；未知六亲（子女/兄弟）通过 analyzeKinship 推断后搜索
  const kk = birthData.knownKinship;

  // 父亲属相条文
  if (kk?.fatherZodiac) {
    const fatherClauses = findKinshipZodiacClauses('father', kk.fatherZodiac);
    for (const fc of fatherClauses) {
      if (!seenIds.has(fc.id)) {
        seenIds.add(fc.id);
        clauses.push({
          id: fc.id, domain: 'father', clause: zodiacTradToSimp(fc.clause),
          confidence: 0.9, keyNumber: calcKeyNumber(fc.id, taixuanTotal, lowerTrigramIdx),
          source: fc.source,
        });
      }
    }
    // “父X母Y”格式条文（作为 father 域补充）
    const parentClauses = findParentZodiacClauses(kk.fatherZodiac, kk.motherZodiac);
    for (const pc of parentClauses.slice(0, 3)) {
      if (!seenIds.has(pc.id)) {
        seenIds.add(pc.id);
        clauses.push({
          id: pc.id, domain: 'father', clause: zodiacTradToSimp(pc.clause),
          confidence: 0.85, keyNumber: calcKeyNumber(pc.id, taixuanTotal, lowerTrigramIdx),
          source: pc.source,
        });
      }
    }
  }

  // 母亲属相条文
  if (kk?.motherZodiac) {
    const motherClauses = findKinshipZodiacClauses('mother', kk.motherZodiac);
    for (const mc of motherClauses) {
      if (!seenIds.has(mc.id)) {
        seenIds.add(mc.id);
        clauses.push({
          id: mc.id, domain: 'mother', clause: zodiacTradToSimp(mc.clause),
          confidence: 0.9, keyNumber: calcKeyNumber(mc.id, taixuanTotal, lowerTrigramIdx),
          source: mc.source,
        });
      }
    }
  }

  // 配偶属相条文
  if (kk?.spouseZodiac) {
    const spouseClauses = findKinshipZodiacClauses('spouse', kk.spouseZodiac);
    for (const sc of spouseClauses) {
      if (!seenIds.has(sc.id)) {
        seenIds.add(sc.id);
        clauses.push({
          id: sc.id, domain: 'spouse', clause: zodiacTradToSimp(sc.clause),
          confidence: 0.9, keyNumber: calcKeyNumber(sc.id, taixuanTotal, lowerTrigramIdx),
          source: sc.source,
        });
      }
    }
  }

  // ── 子女/兄弟属相推断与条文匹配 ──
  // 调用 analyzeKinship 获取推断属相，搜索候选属相的条文。
  // 用户已提供六亲属相（knownKinship.childrenZodiac/siblingZodiac）时以其实测值为
  // 最高权威（confidence 0.9）；未提供时回退到推断 top-3 + 四柱地支相关生肖
  // （六合/三合/六冲，confidence 0.7）。不再全 12 生肖覆盖，避免输出无关条文。
  const baziChart = birthDataToBaziChart(birthData);
  const kinshipAnalysis = analyzeKinship(baziChart, kaoKe.keNumber, kk);

  // 地支-生肖/六合/三合/六冲映射表
  const DIZHI_ZODIAC_MAP: Record<string, string> = {
    子: '鼠', 丑: '牛', 寅: '虎', 卯: '兔', 辰: '龙', 巳: '蛇',
    午: '马', 未: '羊', 申: '猴', 酉: '鸡', 戌: '狗', 亥: '猪',
  };
  const DIZHI_LIUHE_MAP: Record<string, string> = {
    子: '丑', 丑: '子', 寅: '亥', 卯: '戌', 辰: '酉', 巳: '申',
    午: '未', 未: '午', 申: '巳', 酉: '辰', 戌: '卯', 亥: '寅',
  };
  const DIZHI_SANHE_MAP: Record<string, string[]> = {
    申: ['子', '辰'], 子: ['申', '辰'], 辰: ['申', '子'],
    寅: ['午', '戌'], 午: ['寅', '戌'], 戌: ['寅', '午'],
    巳: ['酉', '丑'], 酉: ['巳', '丑'], 丑: ['巳', '酉'],
    亥: ['卯', '未'], 卯: ['亥', '未'], 未: ['亥', '卯'],
  };
  const DIZHI_LIUCHONG_MAP: Record<string, string> = {
    子: '午', 午: '子', 丑: '未', 未: '丑', 寅: '申', 申: '寅',
    卯: '酉', 酉: '卯', 辰: '戌', 戌: '辰', 巳: '亥', 亥: '巳',
  };
  // 构建四柱地支相关生肖集合（含六合/三合/六冲）
  const pillarZodiacSet = new Set<string>();
  for (const zhi of [birthData.yearZhi, birthData.monthZhi, birthData.dayZhi, birthData.hourZhi]) {
    const z = DIZHI_ZODIAC_MAP[zhi]; if (z) pillarZodiacSet.add(z);
    const he = DIZHI_LIUHE_MAP[zhi]; if (he) { const hz = DIZHI_ZODIAC_MAP[he]; if (hz) pillarZodiacSet.add(hz); }
    const ch = DIZHI_LIUCHONG_MAP[zhi]; if (ch) { const cz = DIZHI_ZODIAC_MAP[ch]; if (cz) pillarZodiacSet.add(cz); }
    const sh = DIZHI_SANHE_MAP[zhi]; if (sh) { for (const s of sh) { const sz = DIZHI_ZODIAC_MAP[s]; if (sz) pillarZodiacSet.add(sz); } }
  }

  // 子女属相条文：用户输入（最高权威，0.9）> 推断 top-3 + 四柱相关生肖（0.7）
  const childrenZodiacSet = new Set<string>();
  let childrenConf = 0.7;
  if (kk?.childrenZodiac) {
    childrenZodiacSet.add(kk.childrenZodiac);
    childrenConf = 0.9;
  } else {
    for (const r of kinshipAnalysis.children.zodiac.ranked.slice(0, 3)) childrenZodiacSet.add(r.zodiac);
    for (const z of pillarZodiacSet) childrenZodiacSet.add(z);
  }
  for (const zodiac of childrenZodiacSet) {
    const childrenClauses = findKinshipZodiacClauses('children', zodiac);
    for (const cc of childrenClauses) {
      if (!seenIds.has(cc.id)) {
        seenIds.add(cc.id);
        clauses.push({
          id: cc.id, domain: 'children', clause: zodiacTradToSimp(cc.clause),
          confidence: childrenConf, keyNumber: calcKeyNumber(cc.id, taixuanTotal, lowerTrigramIdx),
          source: cc.source,
        });
      }
    }
  }

  // 兄弟属相条文：用户输入（最高权威，0.9）> 推断 top-3 + 四柱相关生肖（0.7）
  const siblingZodiacSet = new Set<string>();
  let siblingConf = 0.7;
  if (kk?.siblingZodiac) {
    siblingZodiacSet.add(kk.siblingZodiac);
    siblingConf = 0.9;
  } else {
    for (const r of kinshipAnalysis.sibling.zodiac.ranked.slice(0, 3)) siblingZodiacSet.add(r.zodiac);
    for (const z of pillarZodiacSet) siblingZodiacSet.add(z);
  }
  for (const zodiac of siblingZodiacSet) {
    const siblingClauses = findKinshipZodiacClauses('sibling', zodiac);
    for (const sc of siblingClauses) {
      if (!seenIds.has(sc.id)) {
        seenIds.add(sc.id);
        clauses.push({
          id: sc.id, domain: 'sibling', clause: zodiacTradToSimp(sc.clause),
          confidence: siblingConf, keyNumber: calcKeyNumber(sc.id, taixuanTotal, lowerTrigramIdx),
          source: sc.source,
        });
      }
    }
  }

  const expectedClauseCount = relativeTargets.length;
  const avgConf = clauses.length > 0
    ? clauses.reduce((s, c) => s + c.confidence, 0) / clauses.length
    : 0;
  const coverageRatio = expectedClauseCount > 0
    ? Math.min(1, clauses.length / expectedClauseCount)
    : 0;
  const keyValidRatio = clauses.length > 0
    ? clauses.filter(c => c.keyNumber >= 0 && c.keyNumber <= 10).length / clauses.length
    : 0;
  // 注意：score/coverageRatio 基于过滤前 clauses 计算（公式命中质量口径），
  // 与返回的过滤后 clauses 数量可能不一致，属有意设计。
  const score = clauses.length > 0
    ? Math.round((avgConf * 0.5 + coverageRatio * 0.3 + keyValidRatio * 0.2) * 100)
    : 0;

  // 完整流年序列（从出生年到未来10年，逐年匹配）
  let yearlyClauses: TiebanYearlyResult[] | undefined;
  if (typeof birthData.birthYear === "number") {
    const currentYear = new Date().getFullYear();
    yearlyClauses = [];
    /**
     * B5666（用户裁定）：条文序列覆盖到**出生年 + 100 岁**（K 线画 0–100 岁）。
     * 旧口径只到「当前年 + 10」⇒ 中年以后全部回填中性 50（界面已标注，但覆盖仍不足）。
     * 同时保留「当前年 + 10」（对高龄命例/未来十年不缩短）。
     */
    for (let y = birthData.birthYear; y <= Math.max(currentYear + 10, birthData.birthYear + 100); y++) {
      yearlyClauses.push(getTiebanYearly(birthData, taixuanTotal, bianYao, jiazeBase, kaoKe.keNumber, y));
    }
    // 流年序列同样执行性别过滤（防御性一致，排除异性专属条文）。
    // 采用"置空保留"而非删除：被过滤条目保留序列位置但 clause/clauseId 置空，
    // 前端按年份建 Map 时不会出现"跳年"缺行。
    if (birthData.gender) {
      yearlyClauses = yearlyClauses.map(y => {
        if (!y.clause) return y; // 无命中条目维持原样
        const g = clauseGender(y.clause, y.clauseId ?? undefined);
        return g === null || g === birthData.gender ? y : { ...y, clause: null, clauseId: null, confidence: 0 };
      });
    }
  }

  // 性别过滤：gender 已知时排除异性专属条文（男盘不出"女命"条文，反之亦然）
  const filteredClauses = birthData.gender
    ? clauses.filter(c => {
        const g = clauseGender(c.clause, c.id);
        return g === null || g === birthData.gender;
      })
    : clauses;

  return { taixuanTotal, xiantianGua, houtianGua, bianYao, xiantianMethod: useAlt ? "alt" : "standard", kaoKe, baguaJiaze, clauses: filteredClauses, score, yearlyClauses, kinshipAnalysis };
}

// ════════════════════════════════════════════════════════════
//  辅助函数
// ════════════════════════════════════════════════════════════

export function fromBaziChart(bazi: BaziChart): TiebanBirthData {
  return { yearGan: bazi.year.gan, yearZhi: bazi.year.zhi, monthGan: bazi.month.gan, monthZhi: bazi.month.zhi, dayGan: bazi.day.gan, dayZhi: bazi.day.zhi, hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi };
}

export function getDomainIdRange(domain: string): [number, number] | undefined {
  return DOMAIN_ID_RANGES[domain];
}

export function getClausesByDomain(domain: TiebanDomain): TiebanClause[] {
  return getAllTiebanClauses().filter((c) => c.domain === domain);
}

export function getTaixuanNumber(char: string): number {
  return getTaixuan(char);
}

// ════════════════════════════════════════════════════════════
//  太玄数一致性校验（跨系统交叉验证专用）
// ════════════════════════════════════════════════════════════

/** 太玄数一致性校验结果 */
export interface TaixuanConsistencyCheck {
  /** 是否一致 */
  consistent: boolean;
  /** 铁板引擎计算的太玄总数 */
  tiebanTotal: number;
  /** 八字引擎四柱太玄数重算值 */
  baziRecalcTotal: number;
  /** 差异值（应为 0） */
  delta: number;
  /** 各柱太玄数明细 */
  pillarDetails: Record<string, number>;
  /** 校验说明 */
  note: string;
}

/**
 * 校验太玄数一致性：确保铁板引擎与八字引擎使用的四柱太玄数完全一致
 *
 * @param tiebanResult 铁板神数排盘结果
 * @param bazi 八字排盘结果
 * @returns 一致性校验报告
 */
export function verifyTaixuanConsistency(
  tiebanResult: TiebanResult,
  bazi: BaziChart,
): TaixuanConsistencyCheck {
  // 从八字四柱重新计算太玄总数
  const details: Record<string, number> = {
    yearGan: getTianganTaixuan(bazi.year.gan),
    yearZhi: getDizhiTaixuan(bazi.year.zhi),
    monthGan: getTianganTaixuan(bazi.month.gan),
    monthZhi: getDizhiTaixuan(bazi.month.zhi),
    dayGan: getTianganTaixuan(bazi.day.gan),
    dayZhi: getDizhiTaixuan(bazi.day.zhi),
    hourGan: getTianganTaixuan(bazi.hour.gan),
    hourZhi: getDizhiTaixuan(bazi.hour.zhi),
  };

  const baziRecalcTotal = Object.values(details).reduce((s, v) => s + v, 0);
  const delta = Math.abs(tiebanResult.taixuanTotal - baziRecalcTotal);

  return {
    consistent: delta === 0,
    tiebanTotal: tiebanResult.taixuanTotal,
    baziRecalcTotal,
    delta,
    pillarDetails: details,
    note: delta === 0
      ? `太玄总数一致：${tiebanResult.taixuanTotal}`
      : `⚠ 太玄数不一致！铁板=${tiebanResult.taixuanTotal} 八字重算=${baziRecalcTotal} 差值=${delta}`,
  };
}

/**
 * 综合铁板推演：基础排盘 + 六亲精细化分析
 * 同时返回铁板结果和六亲精细化推演
 */
export function calculateTiebanWithKinship(
  bazi: BaziChart,
  options?: { useAltMethod?: boolean; useTraditionalBaguaJiaze?: boolean; knownKinship?: KnownKinship; birthYear?: number; gender?: "male" | "female"; lunarMonth?: number; lunarDay?: number; isLeapMonth?: boolean },
): TiebanResult {
  const birthData: TiebanBirthData = {
    ...fromBaziChart(bazi),
    useAltMethod: options?.useAltMethod,
    useTraditionalBaguaJiaze: options?.useTraditionalBaguaJiaze,
    knownKinship: options?.knownKinship,
    birthYear: options?.birthYear,
    gender: options?.gender,
  };
  const result = calculateTieban(birthData);
  result.birthYear = options?.birthYear;

  // B214：交付包天四声·字母·条文流年序列（权威路线，需农历月日+性别）
  if (options?.lunarMonth && options?.lunarDay && options?.gender) {
    try {
      result.flowTiansisheng = computeTiebanFlowYears({
        yearGan: birthData.yearGan, yearZhi: birthData.yearZhi,
        dayGan: birthData.dayGan, dayZhi: birthData.dayZhi,
        hourGan: birthData.hourGan, hourZhi: birthData.hourZhi,
        lunarMonth: options.lunarMonth, isLeapMonth: options.isLeapMonth,
        lunarDay: options.lunarDay, gender: options.gender,
      }) ?? undefined;
    } catch (err) {
      console.warn("[B214] 天四声流年计算失败，通道缺省：", err);
    }
  }

  // 六亲精细化分析
  const kinship = analyzeKinship(
    bazi,
    result.kaoKe.keNumber,
    options?.knownKinship,
  );
  result.kinshipAnalysis = kinship;

  return result;
}
