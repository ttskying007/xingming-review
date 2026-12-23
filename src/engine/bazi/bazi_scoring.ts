/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 子平八字五维评分系统 (Bazi Five-Dimensional Scoring Engine)
 *
 * 本模块为独立的旺衰量化与五维打分模块，不修改现有排盘逻辑。
 * 评分维度：月令 / 根气 / 透干帮扶 / 合冲刑害 / 调候
 * 衍生输出：旺衰分与等级、十神分值、格局判定、大运流年分值、总评分
 *
 * 参考规则来源：批命/prompts.ts 中"子平八字核心逻辑补全"段（喜忌神划分、调候规则、从格修正等）。
 */

import {
  BaziChart,
  getTenGod,
  ZHI_CANG_GAN,
  get60Ganzhi,
  getTwelveChangsheng,
} from "./bazi_engine.ts";
import { CLASH_MAP } from "../constants.ts";
import {
  SHENG_MAP, KE_MAP, getElement, generates, overcomes,
  elementThatGeneratesMe, elementThatOvercomesMe,
  elementIGenerate, elementIOvercome,
} from "./bazi_wuxing_utils.ts";
import { checkQiongtongMatch, getQiongtongYongShen } from "./bazi_qiongtong.ts";
import { analyzeAllHehua } from "./bazi_hehua.ts";
import { analyzeXingHai, getXingHaiScoreModifier, type XingHaiResult } from "./bazi_xinghai.ts";
import { calculateKongwang, getKongwangScoreModifier } from "./bazi_kongwang.ts";
import { analyzeBingYao, type BingYaoResult } from "./bazi_bingyao.ts";
import type { DayunDetail } from "./bazi_dayun_detail.ts";
import { evaluateWangshuai4D, type Wangshuai4D } from "./bazi_wangshuai_4d.ts";
import { evaluateSishiWangxiang, type SishiWangxiangResult } from "./bazi_sishi_wangxiang.ts";
import { calculateXiaoyun, type XiaoyunResult } from "./bazi_xiaoyun.ts";
import { evaluateHezhang, type HezhangResult } from "./bazi_readings.ts";
import { evaluateTaigongDetail, type TaigongDetailResult } from "./bazi_taigong_detail.ts";
import { perfStart, perfEnd } from "../utils/perf_logger.ts";

// ============================================================
// 〇、神煞评分表（每种神煞对总分的影响）
// ============================================================
// 以 bazi_engine.ts calculatePillarShensha 实际产出的神煞名称为准

const SHENSHA_SCORES: Record<string, number> = {
  // ── 吉神 ──
  '天乙贵人': 5, '天德': 4, '月德': 4, '福德': 3,
  '禄神': 4, '禄勋': 4, '驿马': 3, '将星': 3,
  '文昌': 3, '太极贵人': 3, '天医': 2, '金舆': 2,
  '华盖': 2, '天喜': 2, '红鸾': 2, '国印': 3,
  '天厨': 2, '天贵': 3, '玉贵': 3, '岁合': 2,
  '岁殿': 2, '岁驾': 2, '天德合': 3, '紫微': 3,
  // ── 凶煞 ──
  '羊刃': -5, '阳刃': -5, '劫煞': -4, '劫杀': -4,
  '亡神': -3, '桃花': -2, '白虎': -4,
  '天狗': -3, '丧门': -3, '吊客': -2,
  '空亡': -6, '岁破': -5, '大耗': -4, '病符': -3,
  '灾煞': -3, '孤辰': -2, '寡宿': -2,
  '三刑': -4, '六害': -2, '五鬼': -3,
  '血刃': -3, '飞刃': -3, '阴刃': -4,
  '飞廉': -2, '贯索': -2, '阑干': -3,
  '死符': -3, '小耗': -2, '天耗': -3, '地耗': -3,
  '天厄': -2, '天哭': -2, '大杀': -4,
  '勾神': -2, '绞杀': -2, '卷舌': -2,
  '吞陷': -2, '咸池': -2, '豹尾': -2,
  '黄幡': -2, '披头': -2,  // B260：擎天移除——擎天/游奕系六十花甲隔节布宫干支组合系，年支化混植废置
  // ── 扩充吉神 ──
  '月德合': 3, '天赦': 3, '天愿': 2,
  '母仓': 2, '四相': 2, '时德': 2,  // 【B259 死键清理】'天恩' 系日家十五日干支（B250 已移除引擎产出，DSL stub 不产出），补清
  '民日': 1, '三合': 3, '临日': 1, '时阴': 1,
  '六仪': 2, '续世': 2,  // 【B259 死键清理】'明堂'/'青龙'/'司命'/'金匮' 系黄道年支化混植（B243 移除引擎产出后 DSL 活库残留仍在产分，本轮补清整库），补清
  '圣心': 2, '五合': 2, '鸣吠': 1, '鸣吠对': 1,
  '天仓': 2, '不将': 2, '要安': 1, '五富': 2,
  '天巫': 2, '天后': 2,
  // ── 扩充凶煞（B243：原天刑/朱雀/天牢/玄武/勾陈/河魁/天罡七键系黄黑道混植死键，随引擎移除）
  '五虚': -2, '五离': -2,
  '月厌': -3, '地火': -2, '四忌': -2, '归忌': -2,
  '八专': -3, '触水龙': -2, '地囊': -2, '月煞': -3,
  '月虚': -2, '天吏': -2, '大时': -2,
  '天贼': -3, '血忌': -3, '血支': -2, '往亡': -3,
  '披麻': -3,
};

/** 神煞评分上限（绝对值） */
const SHENSHA_SCORE_CAP = 20;

/** 神煞与十神交互判定表 */
interface ShenshaInteraction {
  shensha: string;
  tenGods: string[];
  bonus: number;
  condition?: 'zhihua' | 'wuzhihua';
  description: string;
}

const SHENSHA_TENGOD_INTERACTIONS: ShenshaInteraction[] = [
  { shensha: '天乙贵人', tenGods: ['正官'], bonus: 3, description: '天乙贵人临正官 → 官运亨通' },
  { shensha: '天乙贵人', tenGods: ['正印'], bonus: 2, description: '天乙贵人临正印 → 贵人扶持学业' },
  { shensha: '羊刃', tenGods: ['七杀'], bonus: 5, condition: 'zhihua', description: '羊刃临七杀有制化 → 武职权贵' },
  { shensha: '羊刃', tenGods: ['七杀'], bonus: -5, condition: 'wuzhihua', description: '羊刃临七杀无制化 → 凶险加重' },
  { shensha: '桃花', tenGods: ['正财', '偏财'], bonus: -3, description: '桃花临财星 → 因色破财' },
  { shensha: '驿马', tenGods: ['偏财'], bonus: 3, description: '驿马临偏财 → 动中求财得利' },
  { shensha: '文昌', tenGods: ['正印', '偏印'], bonus: 2, description: '文昌临印星 → 学业有成' },
  { shensha: '华盖', tenGods: ['偏印'], bonus: 2, description: '华盖临偏印 → 玄学/艺术天赋' },
  { shensha: '禄神', tenGods: ['正财'], bonus: 3, description: '禄神临正财 → 财源稳固' },
  { shensha: '将星', tenGods: ['正官', '七杀'], bonus: 2, description: '将星临官杀 → 掌权之象' },
  { shensha: '空亡', tenGods: ['正印'], bonus: -3, description: '空亡临正印 → 学业/母亲缘薄' },
  { shensha: '大耗', tenGods: ['正财', '偏财'], bonus: -3, description: '大耗临财星 → 破财之兆' },
];

// ============================================================
// 一、五行生克关系表
// ============================================================

/** 地支三合局（成局五行） */
export const SAN_HE: { branches: string[]; element: string }[] = [
  { branches: ["申", "子", "辰"], element: "水" },
  { branches: ["寅", "午", "戌"], element: "火" },
  { branches: ["巳", "酉", "丑"], element: "金" },
  { branches: ["亥", "卯", "未"], element: "木" },
];

/** 地支六合（化气五行） */
const LIU_HE: { branches: [string, string]; element: string }[] = [
  { branches: ["子", "丑"], element: "土" },
  { branches: ["寅", "亥"], element: "木" },
  { branches: ["卯", "戌"], element: "火" },
  { branches: ["辰", "酉"], element: "金" },
  { branches: ["巳", "申"], element: "水" },
  { branches: ["午", "未"], element: "土" },
];

/** 地支六害关系 */
const HARM_MAP: Record<string, string> = {
  "子": "未", "丑": "午", "寅": "巳", "卯": "辰",
  "辰": "卯", "巳": "寅", "午": "丑", "未": "子",
  "申": "亥", "酉": "戌", "戌": "酉", "亥": "申",
};

// ============================================================
// 三、导出接口定义
// ============================================================

export interface DayunScore {
  startAge: number;
  endAge: number;
  ganZhi: string;
  score: number;
  yearlyScores: number[];
}

export interface BaziScoring {
  yuelingScore: number;         // 月令得分（满分30）
  genqiScore: number;           // 根气分（满分30）
  touganbangfuScore: number;    // 透干帮扶（满分20）
  hechongxinghaiScore: number;  // 合冲刑害（满分10，可负）
  tiaohouScore: number;         // 调候分（满分8）
  pillarSum: number;            // 五维总分
  wangshuaiScore: number;       // 旺衰分 = pillarSum/98*100
  wangshuaiLevel: string;       // 极旺/偏旺/中和/偏弱/极弱
  tenGodScores: Record<string, number>;
  xiJiMeta?: { fanNi: { shishangEl: string; motherEl: string; keShishangEl: string; keMotherEl: string } }; // 泛溺态元数据（B209 通道触发时携带）
  geJuScore: number;
  geJuName: string;
  gejuChengBai?: GejuChengBaiResult; // B220 格局成败救应（真诠·成败救应章）
  xiElements: string[];         // 喜用神五行
  jiElements: string[];         // 忌神五行
  dayunScores: DayunScore[];
  shenshaScore: number;         // 神煞评分（上限±20）
  shenshaInteractions: string[];// 神煞与十神交互描述
  dayunDetails?: DayunDetail[]; // 大运详批（由 processor 填充）
  bingYaoResult?: BingYaoResult; // 病药说分析
  wangshuai4D?: Wangshuai4D;    // 《滴天髓》四维量化旺衰
  hezhangResults?: HezhangResult[]; // 何知章八条断命口诀
  xinghaiResult?: XingHaiResult;      // 刑害破穿伏吟判定
  sishiWangxiang?: SishiWangxiangResult; // 四时旺相休囚死量化
  xiaoyunResult?: XiaoyunResult;          // 小运/童限分析
  taigongDetail?: TaigongDetailResult;    // 胎元命宫身宫展开论断
  score: number;                // 总评分(0-100)
}

// ============================================================
// 四、五维评分子函数
// ============================================================

/**
 * 月令得分（满分30）
 * - 日主五行 == 月支本气五行（得令）：30分
 * - 日主五行被月支本气生（印星）：25分
 * - 日主五行 == 月支中气/余气：20分
 * - 日主五行与月支无关（食伤/财）：15分
 * - 日主五行被月支本气克（官杀）：8分
 */
function calcYuelingScore(dayGan: string, monthZhi: string, zhiCangFn?: (zhi: string) => string[]): number {
  const dayElement = getElement(dayGan);
  const cangs = zhiCangFn ? zhiCangFn(monthZhi) : (ZHI_CANG_GAN[monthZhi] || []);
  const benqiElement = cangs.length > 0 ? getElement(cangs[0]) : getElement(monthZhi);

  // 得令：本气同五行
  if (dayElement === benqiElement) return 30;
  // 本气生日主（印星）
  if (generates(benqiElement, dayElement)) return 25;
  // 中气/余气同五行
  for (let i = 1; i < cangs.length; i++) {
    if (getElement(cangs[i]) === dayElement) return 20;
  }
  // 本气克日主（官杀）
  if (overcomes(benqiElement, dayElement)) return 8;
  // 无关（食伤/财星当令）
  return 15;
}

/**
 * 根气分（满分30）
 * 检查年/月/日/时四支藏干中与日主同五行者：
 * - 本气根：+10 / 中气根：+7 / 余气根：+5
 * - 日支本气根额外 +3（坐下有根）
 * - 上限30分
 */
function calcGenqiScore(dayGan: string, chart: BaziChart, zhiCangFn?: (zhi: string) => string[]): number {
  const dayElement = getElement(dayGan);
  const pillars: { zhi: string; isDay: boolean }[] = [
    { zhi: chart.year.zhi, isDay: false },
    { zhi: chart.month.zhi, isDay: false },
    { zhi: chart.day.zhi, isDay: true },
    { zhi: chart.hour.zhi, isDay: false },
  ];

  let score = 0;
  for (const p of pillars) {
    const cangs = zhiCangFn ? zhiCangFn(p.zhi) : (ZHI_CANG_GAN[p.zhi] || []);
    for (let i = 0; i < cangs.length; i++) {
      if (getElement(cangs[i]) === dayElement) {
        if (i === 0) {
          score += 10; // 本气根
          if (p.isDay) score += 3; // 坐下有根
        } else if (i === 1) {
          score += 7; // 中气根
        } else {
          score += 5; // 余气根
        }
      }
    }
  }
  return Math.min(score, 30);
}

/**
 * 透干帮扶（满分20）
 * 年/月/时天干中与日主同类（比劫）或生日主（印）者：
 * - 紧邻日主（月干/时干）：+7
 * - 非紧邻（年干）：+5
 * - 上限20分
 */
function calcTouganbangfuScore(dayGan: string, chart: BaziChart, tenGodFn?: (dayG: string, otherGan: string) => string): number {
  const godOf = tenGodFn || getTenGod;
  const isHelp = (god: string) =>
    god === "比肩" || god === "劫财" || god === "偏印" || god === "正印";

  let score = 0;
  // 年干（非紧邻）
  if (isHelp(godOf(dayGan, chart.year.gan))) score += 5;
  // 月干（紧邻）
  if (isHelp(godOf(dayGan, chart.month.gan))) score += 7;
  // 时干（紧邻）
  if (isHelp(godOf(dayGan, chart.hour.gan))) score += 7;

  return Math.min(score, 20);
}

/** 取日主之根所在的地支（藏干含日主同五行） */
function getDayRootBranches(dayGan: string, chart: BaziChart): string[] {
  const dayElement = getElement(dayGan);
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const roots: string[] = [];
  for (const zhi of branches) {
    const cangs = ZHI_CANG_GAN[zhi] || [];
    if (cangs.some((cg) => getElement(cg) === dayElement)) {
      roots.push(zhi);
    }
  }
  return roots;
}

/** 四支中是否存在三刑 */
function hasSanXing(branches: string[]): boolean {
  // 寅巳申 / 丑戌未 三刑
  if (["寅", "巳", "申"].every((b) => branches.includes(b))) return true;
  if (["丑", "戌", "未"].every((b) => branches.includes(b))) return true;
  // 子卯相刑
  if (branches.includes("子") && branches.includes("卯")) return true;
  // 自刑：辰辰/午午/酉酉/亥亥
  for (const z of ["辰", "午", "酉", "亥"]) {
    if (branches.filter((b) => b === z).length >= 2) return true;
  }
  return false;
}

/**
 * B217 地支冲合害紧贴关系消解事件（《千里命稿》·地支冲合刑害并见）
 *
 * 权威基准（docs/gj/txt/qianli_minggao.txt L2464-2507）：
 * - 法例一「刑冲合害并见，以紧贴者为有力」：仅紧贴对（位置相邻 |i-j|=1）成立；
 * - 间隔不作论：例「卯酉间辰，故不能冲」「酉虽冲卯，乃不紧贴，不作冲论」
 *   「丑未远隔而不冲」「酉丑隔位而不合」；支害四「两支相害，地位间隔，不以害论」；
 * - 法例二优先级「六冲之力大于六合、六合之力大于刑害」：共享地支的紧贴对竞争时
 *   冲>合>害消解（例 15 丙子辛丑乙未壬午「作丑未冲论，不作子丑及午未合论」；
 *   例 16 丙子辛丑甲午辛未「作子丑合，午未合，不作丑午害」）。
 * 同类型不消解（一支仅一冲/合/害伙伴，同型冲突结构性不存在）。
 */
export interface ZhiPairEvent {
  type: '冲' | '合' | '害';
  i: number; j: number;
  pair: [string, string];
}

export function analyzeZhiPositionRelations(branches: string[]): ZhiPairEvent[] {
  const events: ZhiPairEvent[] = [];
  for (let i = 0; i < branches.length - 1; i++) {
    const a = branches[i];
    const b = branches[i + 1];
    if (CLASH_MAP[a] === b || CLASH_MAP[b] === a) events.push({ type: '冲', i, j: i + 1, pair: [a, b] });
    else if (LIU_HE.some((p) => (p.branches[0] === a && p.branches[1] === b) || (p.branches[0] === b && p.branches[1] === a))) {
      events.push({ type: '合', i, j: i + 1, pair: [a, b] });
    }
    if (HARM_MAP[a] === b || HARM_MAP[b] === a) events.push({ type: '害', i, j: i + 1, pair: [a, b] });
  }
  const PRIORITY: Record<ZhiPairEvent['type'], number> = { '冲': 3, '合': 2, '害': 1 };
  // 法例二「局合之力大于六合」：三支全局成立时，与局支共享的六合对不成立
  // （例 14 丙辰丙申壬子辛丑「申子辰三合水局。子丑虽合，因力不及三合，故不成立」）
  const fullSanHe = SAN_HE.filter((g) => g.branches.every((b) => branches.includes(b)));
  const shares = (e1: ZhiPairEvent, e2: ZhiPairEvent) =>
    e1.i === e2.i || e1.i === e2.j || e1.j === e2.i || e1.j === e2.j;
  const kept: ZhiPairEvent[] = [];
  for (const e of [...events].sort((x, y) => PRIORITY[y.type] - PRIORITY[x.type])) {
    if (e.type === '合'
      && fullSanHe.some((g) => g.branches.includes(e.pair[0]) || g.branches.includes(e.pair[1]))) continue;
    if (kept.some((k) => k.type !== e.type && shares(k, e))) continue;
    kept.push(e);
  }
  return kept;
}

/**
 * 合冲刑害（满分10，可负）
 * 整合合化引擎精细判定：
 * - 三合/六合局成功且帮扶日主：+5~+10
 * - 合化成功且化出用神：额外加分
 * - 地支冲克日主之根：-5~-10
 * - 刑害涉及日主用神：-3~-5
 */
function calcHechongxinghaiScore(dayGan: string, chart: BaziChart, zhiCangFn?: (zhi: string) => string[]): number {
  const dayElement = getElement(dayGan);
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  let score = 0;

  // B217：紧贴冲合害关系消解（法例一/二：紧贴为有力+冲>合>害优先级）
  const relEvents = analyzeZhiPositionRelations(branches);

  // 使用合化引擎综合分析
  const hehuaResults = analyzeAllHehua(chart);
  for (const r of hehuaResults) {
    if (!r.success) continue;
    const weight = r.strength === 'full' ? 10 : r.strength === 'partial' ? 5 : 0;
    // 化出五行帮扶日主（同五行或生日主）
    if (r.transformedElement === dayElement || generates(r.transformedElement, dayElement)) {
      score += weight;
    }
  }

  // 传统三合检查（作为补充）
  for (const group of SAN_HE) {
    const count = group.branches.filter((b) => branches.includes(b)).length;
    if (count >= 3) {
      if (group.element === dayElement || generates(group.element, dayElement)) score += 10;
    } else if (count === 2) {
      if (group.element === dayElement || generates(group.element, dayElement)) score += 5;
    }
  }

  // 六合（B217：仅计消解后紧贴合对——例「酉丑隔位而不合」；原 includes 全局命中违例）
  for (const pair of LIU_HE) {
    const hit = relEvents.find((e) => e.type === '合'
      && ((branches[e.i] === pair.branches[0] && branches[e.j] === pair.branches[1])
        || (branches[e.i] === pair.branches[1] && branches[e.j] === pair.branches[0])));
    if (hit && (pair.element === dayElement || generates(pair.element, dayElement))) score += 5;
  }

  // 冲克日主之根（B217：仅紧贴冲——例「卯酉间辰故不能冲」「乃不紧贴不作冲论」）
  const rootBranches = getDayRootBranches(dayGan, chart);
  for (const root of rootBranches) {
    const clash = CLASH_MAP[root];
    if (!clash) continue;
    const hit = relEvents.find((e) => e.type === '冲'
      && ((branches[e.i] === root && branches[e.j] === clash) || (branches[e.i] === clash && branches[e.j] === root)));
    if (hit) {
      const clashElement = getElement(clash);
      if (overcomes(clashElement, dayElement)) score -= 10;
      else score -= 6;
    }
  }

  // 三刑
  if (hasSanXing(branches)) score -= 5;
  // 六害（B217：仅紧贴害——支害四「两支相害，地位间隔，不以害论」）
  if (relEvents.some((e) => e.type === '害')) score -= 3;

  return Math.max(-10, Math.min(10, score));
}

/**
 * 调候分（满分8）
 * 整合穷通宝鉴十干十二月调候用神表：
 * - 穷通宝鉴匹配度高：+8（主用神透干）/ +6（主用神藏支）
 * - 常规调候（夏月需水/冬月需火）：+8 / +5 / +0
 * - 春秋月默认 +4
 */
function calcTiaohouScore(chart: BaziChart, zhiCangFn?: (zhi: string) => string[]): number {
  const dayStem = chart.day.gan;
  const monthZhi = chart.month.zhi;
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];

  // 获取全部地支藏干
  const branchCangs: string[] = [];
  for (const b of branches) {
    branchCangs.push(...(zhiCangFn ? zhiCangFn(b) : (ZHI_CANG_GAN[b] || [])));
  }

  // 优先使用穷通宝鉴精细调候
  const qtMatch = checkQiongtongMatch(dayStem, monthZhi, stems, branchCangs);
  if (qtMatch.entry) {
    // 穷通宝鉴有对应条目，使用其评分（0-10 映射到 0-8）
    const qtScore = Math.min(8, Math.round(qtMatch.score * 0.8));
    return qtScore;
  }

  // 回退到通用调候逻辑
  const hasElementInStem = (elem: string) => stems.some((s) => getElement(s) === elem);
  const hasElementInBranch = (elem: string) =>
    branches.some((b) => {
      const cangs = zhiCangFn ? zhiCangFn(b) : (ZHI_CANG_GAN[b] || []);
      return cangs.some((cg) => getElement(cg) === elem);
    });

  // 夏月：需水调候
  if (["巳", "午", "未"].includes(monthZhi)) {
    if (hasElementInStem("水")) return 8;
    if (hasElementInBranch("水")) return 5;
    return 0;
  }
  // 冬月：需火调候
  if (["亥", "子", "丑"].includes(monthZhi)) {
    if (hasElementInStem("火")) return 8;
    if (hasElementInBranch("火")) return 5;
    return 0;
  }
  // 秋月：分月细化调候
  if (monthZhi === '申') {
    if (hasElementInStem('水')) return 8;
    if (hasElementInBranch('水')) return 5;
    return 0;
  }
  if (monthZhi === '酉') {
    if (hasElementInStem('火')) return 8;
    if (hasElementInBranch('火')) return 5;
    return 0;
  }
  if (monthZhi === '戌') {
    if (hasElementInStem('火')) return 8;
    if (hasElementInBranch('火')) return 5;
    return 0;
  }
  // 春月：分月细化调候
  if (monthZhi === '寅') {
    if (hasElementInStem('火')) return 7;
    if (hasElementInBranch('火')) return 4;
    return 0;
  }
  if (monthZhi === '卯') {
    return 5; // 气候温和，默认中等分
  }
  if (monthZhi === '辰') {
    if (hasElementInStem('水')) return 7;
    if (hasElementInBranch('水')) return 4;
    return 0;
  }
  // 其他春月默认
  return 4;
}

// ============================================================
// 五、旺衰判定
// ============================================================

/** 禄地支映射（建禄格判定） */
export const LU_MAP: Record<string, string> = {
  '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午',
  '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子',
};

/** 旺衰分 = pillarSum / 98 * 100（五维满分：30+30+20+10+8=98） */
function calcWangshuaiScore(pillarSum: number): number {
  return (pillarSum / 98) * 100;
}

/** 旺衰等级 */
function calcWangshuaiLevel(wangshuaiScore: number): string {
  if (wangshuaiScore >= 80) return "极旺";
  if (wangshuaiScore >= 60) return "偏旺";
  if (wangshuaiScore >= 40) return "中和";
  if (wangshuaiScore >= 20) return "偏弱";
  return "极弱";
}

// ============================================================
// 六、喜忌神判定
// ============================================================

export interface XiJiElements {
  xi: string[]; // 喜用神五行
  ji: string[]; // 忌神五行
  xiWeight?: number[]; // 喜用权重（中和软喜忌时使用）
  jiWeight?: number[]; // 忌神权重（中和软喜忌时使用）
  fanNi?: { // 泛溺态元数据（B209 触发时携带，供大运带层干层湿燥之辨）
    shishangEl: string; // 泛溺之源（食伤行）
    motherEl: string; // 生食伤行
    keShishangEl: string; // 克食伤行（制泛之行）
    keMotherEl: string; // 克母行
  };
}

/**
 * 喜忌神划分（依据 prompts.ts 规则）：
 * - 身强（旺衰分≥60）：忌比劫/印星，喜官杀/财星/食伤
 * - 身弱（旺衰分≤40）：忌官杀/财星/食伤，喜比劫/印星
 * - 中和（40<旺衰分<60）：微调，喜忌为空（以格局流通论）
 */
export function getXiJiElements(
  dayElement: string,
  wangshuaiScore: number,
  dayGan?: string,
  monthZhi?: string,
  tenGodScores?: Record<string, number>,
  geJuName?: string,
): XiJiElements {
  const self = dayElement; // 比劫
  const yin = elementThatGeneratesMe(self); // 印星（生我者）
  const guansha = elementThatOvercomesMe(self); // 官杀（克我者）
  const cai = elementIOvercome(self); // 财星（我克者）
  const shishang = elementIGenerate(self); // 食伤（我生者）

  // 伤官佩印实装（B215）：《千里命稿》应运篇蒋例（丁亥庚戌己巳庚午）「庚金伤官，既得九秋余气，
  // 矧复双透干头，妙有火印制伤……以伤官佩印为用。运喜逢印，不必再见伤食」——
  // 伤官格+身强+印透干时，印由忌反转入喜、食伤让位于忌（制伤为用则伤食不再喜）。
  const shangGuanPeiYin = geJuName === '伤官格'
    && wangshuaiScore >= 60
    && !!tenGodScores
    && ((tenGodScores['正印'] || 0) + (tenGodScores['偏印'] || 0)) >= 10;

  // ── B2767：从格顺势喜忌分支 ──
  // 此前从格只改格局名，喜忌仍走扶抑（身弱喜印比忌财官食伤）→ 与从势用神链
  // （bazi_yongshen 顺势取财官食伤）同屏矛盾：「用神财木 vs 忌神木」。
  // 古据：《滴天髓》「从势不分财官食伤，只要大势归一」；从强/从旺顺势生扶。
  const isCongGe = typeof geJuName === 'string' && geJuName.startsWith('从');
  if (isCongGe) {
    if (geJuName === '从强格' || geJuName === '从旺格') {
      // 从旺：喜印比（顺势生扶），忌财官食伤（逆势耗克）
      return normalizeXiJiDisjoint({ xi: [self, yin], ji: [guansha, cai, shishang] });
    }
    // 从弱/从财/从杀/从儿/从势：喜财官食伤（顺势），忌印比（逆势生扶破从）
    return normalizeXiJiDisjoint({ xi: [cai, guansha, shishang], ji: [self, yin] });
  }

  if (wangshuaiScore >= 60) {
    if (shangGuanPeiYin) {
      // 伤官佩印：喜印（制伤续用），官杀生印/财滋官杀亦可，忌比劫与伤食（不必再见伤食）
      return normalizeXiJiDisjoint({ xi: [yin, guansha, cai], ji: [self, shishang] });
    }
    // 身强：喜官杀/财星/食伤，忌比劫/印星
    return normalizeXiJiDisjoint({ xi: [guansha, cai, shishang], ji: [self, yin] });
  }
  if (wangshuaiScore <= 40) {
    // 身弱：喜比劫/印星，忌官杀/财星/食伤
    return normalizeXiJiDisjoint({ xi: [self, yin], ji: [guansha, cai, shishang] });
  }

  // ── 中和命局：基于多维度给出软喜忌 ──
  const xi: string[] = [];
  const ji: string[] = [];
  const xiWeight: number[] = [];
  const jiWeight: number[] = [];
  const xiSet = new Set<string>();
  const jiSet = new Set<string>();

  // 维度1: 调候用神（穷通宝鉴）
  if (dayGan && monthZhi) {
    const qtEntry = getQiongtongYongShen(dayGan, monthZhi);
    if (qtEntry) {
      const primaryEl = getElement(qtEntry.primaryYongShen);
      if (primaryEl && !xiSet.has(primaryEl)) {
        xi.push(primaryEl); xiWeight.push(0.8); xiSet.add(primaryEl);
      }
      if (qtEntry.secondaryYongShen) {
        const secEl = getElement(qtEntry.secondaryYongShen);
        if (secEl && !xiSet.has(secEl)) {
          xi.push(secEl); xiWeight.push(0.5); xiSet.add(secEl);
        }
      }
    }
  }

  // 维度2: 十神分布偏好
  if (tenGodScores) {
    const shishangTotal = (tenGodScores['食神'] || 0) + (tenGodScores['伤官'] || 0);
    const yinTotal = (tenGodScores['正印'] || 0) + (tenGodScores['偏印'] || 0);
    const bijieTotal = (tenGodScores['比肩'] || 0) + (tenGodScores['劫财'] || 0);
    const guanshaTotal = (tenGodScores['七杀'] || 0) + (tenGodScores['正官'] || 0);
    const caiTotal = (tenGodScores['正财'] || 0) + (tenGodScores['偏财'] || 0);

    // 食伤旺 → 喜财泄秀
    if (shishangTotal >= 15 && !xiSet.has(cai)) {
      xi.push(cai); xiWeight.push(0.6); xiSet.add(cai);
    }
    // 印星旺 → 喜财制印
    if (yinTotal >= 15 && !xiSet.has(cai)) {
      xi.push(cai); xiWeight.push(0.6); xiSet.add(cai);
    }
    // 比劫旺 → 喜官杀制之
    if (bijieTotal >= 15 && !xiSet.has(guansha)) {
      xi.push(guansha); xiWeight.push(0.5); xiSet.add(guansha);
    }
    // 官杀旺 → 喜印化杀生身
    if (guanshaTotal >= 15 && !xiSet.has(yin)) {
      xi.push(yin); xiWeight.push(0.5); xiSet.add(yin);
    }
    // 财星旺 → 喜比劫帮身担财
    if (caiTotal >= 15 && !xiSet.has(self)) {
      xi.push(self); xiWeight.push(0.5); xiSet.add(self);
    }
  }

  // 维度 2.5: 食伤泛滥泄气入忌（B209）
  // 语料：《千里命稿》潘例「水旺泄气系忧患……最忌为金水」+五行篇弱金「忌水分力……水泄气」
  // +食神之弊「日干弱遂怕食神……何堪再见食神泄气」+沈例「申之助水更形泛滥」。
  // 机制：食伤十神合计≥15（与维度 2「旺」同口径，透干+一藏即达，非新拟合阈值）→
  // 忌[食伤行+生食伤行]（生食伤者为母，泛溺之源）、
  // 喜[泄食伤行（财，化泛滥为流通）+克食伤行（制泛）+克母行（断泛滥之源）]。
  // 克食伤行入喜（B211 修正 B209 过度收窄）：喜忌段明文「最喜为火，土，木」+岁运段
  // 「四十五岁戊申运，以戊字最佳」双证据——用神段「丑中己土激水之怒」否定的是
  // 本命湿土取作用神，非岁运层土全非喜；五行集合层按喜忌段明文收纳，
  // 湿燥之辨（戊燥最佳/己湿不足制水）属带级粒度，无古籍数值表红线 4 defer 登记。
  // 泄水之木（财能救官）与制水之土、断源之火同为岁运喜用。
  // 潘例校验：庚日食伤水旺（癸透+亥子丑全）→ 喜火土木/忌金水，与韦喜忌段全同；
  // 且本维度先于维度 3 默认忌执行，泛溺局不再落入默认 [self,印] 伪忌。
  // 调候守卫：食伤行为调候用神时非泛溺（《穷通宝鉴》如辛金申月用壬水淘洗、金水食伤为秀气），
  // 整通道跳过，避免与调候喜用冲突（bazi_year_composite 1972 命例回归校准点）。
  if (tenGodScores && !(dayGan && monthZhi && getElement(getQiongtongYongShen(dayGan, monthZhi)?.primaryYongShen || '') === shishang)) {
    const shishangSum = (tenGodScores['食神'] || 0) + (tenGodScores['伤官'] || 0);
    if (shishangSum >= 15) {
      const motherEl = elementThatGeneratesMe(shishang); // 生食伤者（潘例=金）
      const keMotherEl = (() => {
        for (const el of ['金', '木', '水', '火', '土']) {
          if (el !== motherEl && elementIOvercome(el) === motherEl) return el;
        }
        return '';
      })();
      if (!jiSet.has(shishang)) { ji.push(shishang); jiWeight.push(0.6); jiSet.add(shishang); }
      if (motherEl && motherEl !== shishang && !jiSet.has(motherEl)) { ji.push(motherEl); jiWeight.push(0.6); jiSet.add(motherEl); }
      if (!xiSet.has(cai)) { xi.push(cai); xiWeight.push(0.5); xiSet.add(cai); } // 泄食伤者即财
      // 克食伤行（制泛，潘例=土，岁运戊字最佳）
      const keShishangEl = (() => {
        for (const el of ['金', '木', '水', '火', '土']) {
          if (el !== shishang && elementIOvercome(el) === shishang) return el;
        }
        return '';
      })();
      if (keShishangEl && !xiSet.has(keShishangEl)) { xi.push(keShishangEl); xiWeight.push(0.4); xiSet.add(keShishangEl); }
      if (keMotherEl && keMotherEl !== shishang && !xiSet.has(keMotherEl) && !jiSet.has(keMotherEl)) { xi.push(keMotherEl); xiWeight.push(0.5); xiSet.add(keMotherEl); }
      return normalizeXiJiDisjoint({ xi, ji, xiWeight, jiWeight, fanNi: { shishangEl: shishang, motherEl, keShishangEl, keMotherEl } });
    }
  }

  // 维度3: 中和默认补充 — 确保至少有基本喜忌
  // B215 修复：补位前查 xiSet 防盲推——维1/2 已把该五行收入喜时不得再盲推入忌
  // （《三命通会》喜忌不两立；实例：马例调候火∈xi 被盲推入忌、王例比劫木∈xi 被盲推入忌，
  //   导致大运 ym 层重叠五行双侧同时计数）。全喜局 fallback 取官杀。若伤官佩印实装触发，
  //   印∈实喜则食伤照旧盲推入忌（「不必再见伤食」）。
  if (xi.length === 0) {
    // 中和命局默认喜食伤（流通）和财星
    xi.push(shishang, cai);
    xiWeight.push(0.4, 0.4);
  }
  if (ji.length === 0) {
    // 中和命局忌过旺的比劫和印星
    if (!xiSet.has(self)) { ji.push(self); jiWeight.push(0.3); }
    if (!xiSet.has(yin) && yin !== self) { ji.push(yin); jiWeight.push(0.3); }
    if (ji.length === 0) { ji.push(guansha); jiWeight.push(0.3); } // 全喜局 fallback
  }

  return normalizeXiJiDisjoint({ xi, ji, xiWeight, jiWeight });
}

/**
 * B5636 —— **喜忌不两立**（P0：用户实测「用神土、忌神土」同屏）。
 *
 * 现场成因：中和命局走"多维度软喜忌"分支时，
 * 维度 1（调候）/维度 2（十神偏好）可能已把某五行放进 `xi`，
 * 而维度 2.5（食伤泛滥）**只查 `jiSet`、不查 `xiSet`** 就把「食伤行 / 生食伤之行」推进 `ji`：
 * 语料里"潘例喜火土木/忌金水"是**同一五行集合层**的判例，但当某行既是调候用神又是食伤母行时，两侧同时成立。
 *
 * 处理原则：《三命通会》「喜忌不两立」——同一五行只能是喜或忌。
 * 归一化规则：**喜优先**（调候/格局是主判据），把 `ji` 中与 `xi` 重叠的行剔除；
 * 若剔除后 `ji` 为空，按 官杀 → 印 → 财 → 食伤 的顺序取第一个不在 `xi` 的行兜底（不臆造"忌"）。
 */
function normalizeXiJiDisjoint(r: XiJiElements): XiJiElements {
  const xiSet = new Set(r.xi);
  const keptJi: string[] = [];
  const keptJiWeight: number[] = [];
  r.ji.forEach((el, i) => {
    if (xiSet.has(el)) return;                 // 喜优先：重叠行从忌侧移除
    keptJi.push(el);
    keptJiWeight.push(r.jiWeight?.[i] ?? 0.3);
  });
  if (keptJi.length === 0) {
    // 兜底：取一个"不在喜里"的行；顺序按克泄耗强度，最后才是任意非喜行
    const candidates = ['金', '木', '水', '火', '土'].filter((el) => !xiSet.has(el));
    if (candidates.length > 0) { keptJi.push(candidates[0]); keptJiWeight.push(0.2); }
  }
  return { ...r, ji: keptJi, jiWeight: keptJiWeight };
}

// ============================================================
// 七、十神分值
// ============================================================

/**
 * 十神分值：统计各十神在命局中的力量分布
 * - 天干（年/月/时）透出：+10
 * - 地支藏干：本气 +5 / 中气 +3 / 余气 +2
 */
function calcTenGodScores(dayGan: string, chart: BaziChart, tenGodFn?: (dayG: string, otherGan: string) => string, zhiCangFn?: (zhi: string) => string[]): Record<string, number> {
  const godOf = tenGodFn || getTenGod;
  const scores: Record<string, number> = {};
  const allGods = ["比肩", "劫财", "食神", "伤官", "偏财", "正财", "七杀", "正官", "偏印", "正印"];
  for (const g of allGods) scores[g] = 0;

  // 天干透出（年/月/时，日干为日主本身不计）
  const stems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  for (const s of stems) {
    const god = godOf(dayGan, s);
    if (scores[god] !== undefined) scores[god] += 10;
  }

  // 地支藏干
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  for (const zhi of branches) {
    const cangs = zhiCangFn ? zhiCangFn(zhi) : (ZHI_CANG_GAN[zhi] || []);
    cangs.forEach((cg, idx) => {
      const god = godOf(dayGan, cg);
      const weight = idx === 0 ? 5 : idx === 1 ? 3 : 2;
      if (scores[god] !== undefined) scores[god] += weight;
    });
  }

  return scores;
}

// ============================================================
// 八、格局判定
// ============================================================

/**
 * 格局判定（基于旺衰分与透干情况的简化判定）
 * - 身旺用食伤泄：食神格/伤官格
 * - 身旺用财：正财格/偏财格
 * - 身旺用官杀：正官格/七杀格
 * - 身弱用印：正印格/偏印格
 * - 身弱用比劫：建禄格/羊刃格
 * - 极旺无克：从强格
 * - 极弱无帮：从弱格
 */
/**
 * 两神成象格用神覆盖检测（B206）
 * 古法依据：《滴天髓》「两神成象，须要一神为用」；判例《千里命稿》王元鼎友例。
 * 判定：天干五行+地支主气五行 恰为两种且相生（顺势成象）→ 喜两行+顺泄末行、忌克两行者。
 * 判例口径：以主气论，不含中余气（申藏戊/亥藏甲若计入则金水两行格永无成立，
 * 与《千里命稿》明文判例矛盾）。喜用含顺泄末行：《千里命稿》金水两行后乙卯甲寅
 * 「木之泄秀……宜其平地声雷」（泄秀吉），《滴天髓》顺势条「宜泄不宜克」。
 */
function calcLiangshenYongshenOverride(
  chart: BaziChart,
  cachedZhiCangGan: (zhi: string) => string[],
): { elements: string[]; xi: string[]; ji: string[] } | null {
  const SHENG: Record<string, string> = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const stemEls = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan].map(g => getElement(g));
  const zhiMainEls = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]
    .map(z => getElement((cachedZhiCangGan(z) || [])[0] || ''));
  const els = [...new Set([...stemEls, ...zhiMainEls])];
  if (els.length !== 2) return null;
  const [A, B] = els;
  // 两行相生（顺势）才算成象：如金生水、土生金；比和（如纯木）判据未引，不覆盖
  const xiangsheng = SHENG[A] === B || SHENG[B] === A;
  if (!xiangsheng) return null;
  // 喜用：两行顺势 + 顺泄末行者（如金→水的泄水之木，判例明文吉）
  const last = SHENG[A] === B ? B : A; // 顺势链末行（如金→水的「水」）
  const xie = SHENG[last]; // 泄末行者（水生木）
  const xi = SHENG[A] === B ? [A, B, xie] : [B, A, xie];
  // 忌神：剩余三行中克两行之一者（克金+克水 → 火土；生入/受克方向不强加）
  const KE: Record<string, string[]> = { 木: ['土'], 火: ['金'], 土: ['水'], 金: ['木'], 水: ['火'] };
  const ji = ['木', '火', '土', '金', '水']
    .filter(e => e !== A && e !== B && (KE[e].includes(A) || KE[e].includes(B)));
  return { elements: [A, B], xi, ji };
}

export function calcGeJu(
  dayGan: string,
  chart: BaziChart,
  wangshuaiLevel: string,
  tenGodScores: Record<string, number>,
  tenGodFn?: (dayG: string, otherGan: string) => string,
  zhiCangFn?: (zhi: string) => string[],
  /** B2767：旺衰分数（0-100）——从格判定阈值对齐 detectBaziPatterns 的 B1186 书例锚定 32
   *  （旧口径按 level「极弱」=score<20 判从格，20≤score<32 区间与 patterns 引擎双结论矛盾：
   *  格局卡「正官格」vs 用神卡「从势格成立」同屏并存）。缺省回退 level 口径向后兼容。 */
  wangshuaiScore?: number,
): { name: string; score: number } {
  const godOf = tenGodFn || getTenGod;
  // 透干十神（年/月/时）+ 日支藏干
  const stemGods = [chart.year.gan, chart.month.gan, chart.hour.gan].map((s) =>
    godOf(dayGan, s)
  );
  const dayCangGods = (zhiCangFn ? zhiCangFn(chart.day.zhi) : (ZHI_CANG_GAN[chart.day.zhi] || [])).map((cg) => godOf(dayGan, cg));
  const visibleGods = [...stemGods, ...dayCangGods];

  const has = (god: string) => visibleGods.includes(god) || (tenGodScores[god] || 0) > 0;

  // ── 从格判定（旺衰维度先行，月令法不覆盖从格体系）──
  // B2767：从格阈值对齐 detectBaziPatterns（B1186《千里命稿》书例边界锚定 32），
  //   并加地支藏干根检查（对齐 hasDayMasterRootInBranches 口径——patterns 从势格要求
  //   「地支无藏干根」；此前 calcGeJu 只查天干比劫印，地支有根仍判从弱 → 双引擎矛盾）。
  const congThreshold = typeof wangshuaiScore === 'number' ? wangshuaiScore < 32 : wangshuaiLevel === "极弱";
  const hasRootInBranches = (() => {
    const resolveCang = zhiCangFn ?? ((z: string) => ZHI_CANG_GAN[z] || []);
    const dayElem = getElement(dayGan);
    for (const z of [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi]) {
      const cang = resolveCang(z);
      for (const cg of cang) {
        // 比劫（同我）藏根即破从——对齐 patterns hasDayMasterRootInBranches 口径
        // （「无地人元」只论日主之根，B498 语证：辰中乙木亦为一毫生扶；印根不论）
        if (getElement(cg) === dayElem) return true;
      }
    }
    return false;
  })();
  if (wangshuaiLevel === "极旺" && !has("正官") && !has("七杀")) return { name: "从强格", score: 85 };
  if (congThreshold && !has("比肩") && !has("劫财") && !has("正印") && !has("偏印") && !hasRootInBranches) {
    return { name: "从弱格", score: 80 };
  }

  // ── B208 子平月令定格法（《千里命稿》韦千里四项 + 评断篇「定格局以月支为标准」）──
  // (一) 月支本气透干 → 以为格；(二) 本气不透而透月支所藏之神 → 以该神取格；
  // (三) 皆不透 → 月内人元轻重较量（简化取本气主气——旺度轻重斟择未实装，红线 4 诚实标注）；
  // (四) 比劫不能取格，禄刃非在八格之内（建禄/月刃外格）；非三大月刃之劫刃月
  //      「避去而觅别字为格」（月刃篇：乙日寅月不取刃格，而取寅内丙火伤官或戊土偏财）。
  // 对拍验证：千里命稿评断章 6 例中 5 例有明文格局，原型全中（_tmp_b208_geju 探针）。
  const GOD_TO_GEJU: Record<string, string> = {
    '正官': '正官格', '七杀': '七杀格', '正财': '正财格', '偏财': '偏财格',
    '正印': '正印格', '偏印': '偏印格', '食神': '食神格', '伤官': '伤官格',
  };
  const GEJU_SCORE: Record<string, number> = {
    '正官格': 78, '七杀格': 73, '正财格': 74, '偏财格': 70, '正印格': 72, '偏印格': 68,
    '食神格': 72, '伤官格': 73, '月刃格': 72, '建禄格': 70, '月劫格': 70, '普通格': 60,
  };
  const gejuNamed = (god: string): { name: string; score: number } => {
    // B3909：查不到十神→格局映射 ⇒ "未定格"（旧写法判"普通格"并给 60 分，等于编了一个格局结论）
    const name = GOD_TO_GEJU[god] || '未定格';
    // B3910：B3909 只把**名字**改成"未定格"，但分数仍从 `?? 60` 拿到了**中性偏吉的 60 分**。
    // 未定格 ⇒ 0 分、不参与格局评分（"我不知道是什么格"不能等于"普通格 60 分"）。
    if (name === '未定格') return { name, score: 0 };
    return { name, score: GEJU_SCORE[name] ?? 0 };
  };
  const monthCanggan = zhiCangFn ? zhiCangFn(chart.month.zhi) : (ZHI_CANG_GAN[chart.month.zhi] || []);
  const monthStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const benQi = monthCanggan[0] || '';
  const benQiGod = godOf(dayGan, benQi);

  // B222 用神变化·会合改格（《子平真诠·论用神变化》 L121：因会合而变化）——
  // 月支与另两支凑成三合局（全局口径，B217 千里例6 申子三合不拘紧贴先例）→
  // 「会合变化在前」：月令之气以局五行论格；局五行透干按透干十神定名，不透以局五行阳干主气论；
  // 局五行为比劫者「化为劫」以月劫格论（变之不善，真诠原文仅论变化不立格名，诚实注记）。
  // 免疫：月令本气透干者格不破（L121「丙生寅月午戌会劫而透甲，仍为印格不破」）。
  // 适用于禄刃月（L121「乙生寅月月劫秉令会午会戌则劫化为食伤」明文）。
  if (!monthStems.includes(benQi)) {
    const allZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
    for (const sh of SAN_HE) {
      if (!sh.branches.includes(chart.month.zhi)) continue;
      const others = sh.branches.filter((b) => b !== chart.month.zhi);
      if (!others.every((b) => allZhis.includes(b))) continue;
      const EL_YANG_GAN: Record<string, string> = { '木': '甲', '火': '丙', '土': '戊', '金': '庚', '水': '壬' };
      const touGan = monthStems.find((s) => getElement(s) === sh.element);
      const repGan = touGan || EL_YANG_GAN[sh.element];
      const gName = godOf(dayGan, repGan);
      if (gName === '比肩' || gName === '劫财') {
        return { name: '月劫格', score: GEJU_SCORE['月劫格'] };
      }
      return gejuNamed(gName);
    }
  }

  // (四) 比劫本气：禄刃外格。禄位月（含戊巳/己午寄禄，本气为印非比劫）亦属建禄外格；
  // 月刃格仅限三大刃（甲卯/庚酉/壬子，韦明文），其余劫刃/刃位月按八格取
  // （韦戊午明文透丁正印格、丙午透己伤官格——阳刃位不碍八格）。
  if (benQiGod === '比肩' || benQiGod === '劫财' || LU_MAP[dayGan] === chart.month.zhi) {
    // 三大月刃无别格可取，只得取刃（「除甲日卯月，庚日酉月，壬日子月，无别格可取」）
    if (yangRenOf(dayGan) === chart.month.zhi && ['甲卯', '庚酉', '壬子'].includes(dayGan + chart.month.zhi)) {
      return { name: '月刃格', score: GEJU_SCORE['月刃格'] };
    }
    if (LU_MAP[dayGan] === chart.month.zhi) return { name: '建禄格', score: GEJU_SCORE['建禄格'] };
    // 其余劫刃月「避去而觅别字为格」：月支藏神中非比劫者，透干者优先（两神并透同依法例二斟择），皆不透取次位藏神
    const others = monthCanggan.slice(1).filter((g) => {
      const g0 = godOf(dayGan, g);
      return g0 !== '比肩' && g0 !== '劫财';
    });
    const tu = others.filter((g) => {
      const gd = godOf(dayGan, g);
      return monthStems.includes(g) && gd !== '比肩' && gd !== '劫财';
    });
    const pick = tu.length > 1
      ? pickByWuKeHe(tu, monthStems, dayGan, godOf, tenGodScores, others[0], false)
      : (tu[0] || others[0]);
    if (pick) return gejuNamed(godOf(dayGan, pick));
    return { name: '月劫格', score: GEJU_SCORE['月劫格'] };
  }

  // (一) 本气透干
  if (monthStems.includes(benQi)) return gejuNamed(benQiGod);
  // (二) 本气不透，透月支所藏之神（千里法例二：支藏两神并透，斟择「以有力而无克合者为上」——
  //      被他干合去/被他干所克者损力降序，同分以十神旺度高者优先；比劫透干不取格）
  const tu2 = monthCanggan.filter((g) => {
    if (g === benQi || !monthStems.includes(g)) return false;
    const gd = godOf(dayGan, g);
    return gd !== '比肩' && gd !== '劫财';
  });
  if (tu2.length > 0) {
    const pick2 = pickByWuKeHe(tu2, monthStems, dayGan, godOf, tenGodScores, benQi, false);
    return gejuNamed(godOf(dayGan, pick2));
  }
  // (三) 皆不透：月内人元轻重较量，择一有力而无克合者为格（千里法例三明文；
  //      同分回落本气主气——与原 B208 简化口径兼容）
  {
    const cands = monthCanggan.filter((g) => {
      const gd = godOf(dayGan, g);
      return gd !== '比肩' && gd !== '劫财';
    });
    const pick3 = cands.length > 1
      ? pickByWuKeHe(cands, monthStems, dayGan, godOf, tenGodScores, benQi, true)
      : benQi;
    return gejuNamed(godOf(dayGan, pick3));
  }
}

/**
 * B221 千里法例二/三「有力而无克合」斟择器。
 * 文本次序忠实（红线 5：不臆造罚分权重）：
 *  - 法例三「轻重较量，择一有力而无克合者」：轻重较量为主动词 → 旺度优先，克合同分才参与裁决；
 *  - 法例二「支藏两神并透，以有力而无克合者为上」：克合层优先（被合去=结构失用最重，被克次之），
 *    同层以旺度分高下；
 *  - 终同分回落藏神序（本气主气优先，兼容 B208 简化口径）。
 * 克/合判据：被他干所克（五行克）／被他干合去（五合对方透出）。
 */
function pickByWuKeHe(
  cands: string[],
  monthStems: string[],
  dayGan: string,
  godOf: (dayGan: string, other: string) => string,
  tenGodScores: Record<string, number>,
  fallback: string,
  strengthFirst: boolean,
): string {
  const TIANGAN_HE_P: Record<string, string> = {
    '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
    '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
  };
  const tierOf = (c: string): number => {
    // 无克合=0；被克=1；被合去=2（合而不化为先天待变，失用最重）
    let tier = 0;
    for (const og of monthStems) {
      if (og === c) continue;
      if (TIANGAN_HE_P[og] === c) return 2;
      if (overcomes(getElement(og), getElement(c))) tier = Math.max(tier, 1);
    }
    return tier;
  };
  const strength = (c: string) => tenGodScores[godOf(dayGan, c)] || 0;
  return [...cands].sort((a, b) => {
    if (strengthFirst) {
      // 法例三：轻重较量主导，克合同分裁决
      const dS = strength(b) - strength(a);
      if (dS !== 0) return dS;
    } else {
      // 法例二：无克合者上，同层比旺度
      const dT = tierOf(a) - tierOf(b);
      if (dT !== 0) return dT;
    }
    if (!strengthFirst) {
      const dS = strength(b) - strength(a);
      if (dS !== 0) return dS;
    } else {
      const dT = tierOf(a) - tierOf(b);
      if (dT !== 0) return dT;
    }
    return cands.indexOf(a) - cands.indexOf(b); // 藏神序（本气优先）
  })[0];
  void fallback;
}

/** 羊刃地支映射（取自 bazi_engine 内部规则，此处复刻以解耦） */
function yangRenOf(dayGan: string): string {
  const map: Record<string, string> = {
    "甲": "卯", "乙": "辰", "丙": "午", "丁": "未", "戊": "午",
    "己": "未", "庚": "酉", "辛": "戌", "壬": "子", "癸": "丑",
  };
  return map[dayGan] || "";
}

// ============================================================
// 八b、格局成败救应（《子平真诠》第九章 L110-113）
// ============================================================

export interface GejuChengBaiResult {
  /** 成：破格因素（败因）清单，空=成格 */
  baiFactors: string[];
  /** 救应清单（败中有成） */
  jiuyingFactors: string[];
  /** 结论：成/败而救/败 */
  verdict: '成' | '败而救' | '败';
  /** 明文依据 */
  readings: string[];
}

const TIANGAN_HE_220: Record<string, string> = {
  '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
  '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
};

/**
 * B220 原局格局成败救应评估（真诠逐格明文，无例证不施权重——判定性结论非阈值拟合）。
 *
 * 权威基准（docs/gj/txt/ziping_zhenquan.txt L110-113）：
 * 「何谓败？官逢伤克刑冲，官格败也；财轻比重，财透七煞，财格败也；印轻逢财，或身强印重而透煞，
 *  印格败也；食神逢枭，或生财露煞，食神格败也；七煞逢财无制，七煞格败也；伤官非金水而见官，
 *  或生财而带煞，或佩印而伤轻身旺，伤官格败也；阳刃无官煞，刃格败也」
 * 「何谓救应？如官逢伤而透印以解之……刑冲而会合以解之……」
 * 透干=年/月/时干；会合以 B217 紧贴口径（月支参与的紧贴六合）。
 */
export function analyzeGejuChengBai(chart: BaziChart, geJuName: string): GejuChengBaiResult {
  const dayGan = chart.day.gan;
  const out: GejuChengBaiResult = { baiFactors: [], jiuyingFactors: [], verdict: '成', readings: [] };
  const otherGans = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const god = (g: string) => getTenGod(dayGan, g);
  const hasStem = (...gods: string[]) => otherGans.some((g) => gods.includes(god(g)));
  const otherZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].filter((_, i) => i !== 1);
  // 月支紧贴刑冲（B217 口径：月-年/月-日相邻位冲）
  const monthBranch = chart.month.zhi;
  const adjacent = [chart.year.zhi, chart.day.zhi];
  const DIZHI_HE_220: Record<string, string> = {
    '子': '丑', '丑': '子', '寅': '亥', '亥': '寅', '卯': '戌', '戌': '卯',
    '辰': '酉', '酉': '辰', '巳': '申', '申': '巳', '午': '未', '未': '午',
  };
  const monthChong = adjacent.some((z) => CLASH_MAP[z] === monthBranch || CLASH_MAP[monthBranch] === z);
  // 紧贴六合解冲（会合可以解冲：L106）
  const heJie = monthChong && adjacent.some((z) => DIZHI_HE_220[z] === monthBranch);
  const godsInZhi = (z: string) => (ZHI_CANG_GAN[z] || []).map((cg) => god(cg));
  const godInChart = (...gods: string[]) =>
    otherGans.some((g) => gods.includes(god(g))) ||
    otherZhis.some((z) => godsInZhi(z).some((g) => gods.includes(g)));

  switch (geJuName) {
    case '正官格': {
      if (hasStem('伤官')) {
        out.baiFactors.push('官逢伤');
        out.readings.push('「官逢伤克刑冲，官格败也」（真诠·成败救应）；官逢伤而透印以解之');
        if (hasStem('正印', '偏印')) out.jiuyingFactors.push('透印解伤');
        // 合伤留官（「杂煞而合煞以清之」同构：伤被合去）
        const shangGan = otherGans.find((g) => god(g) === '伤官');
        if (shangGan && otherGans.some((g) => g !== shangGan && TIANGAN_HE_220[g] === shangGan)) out.jiuyingFactors.push('伤被合去');
      }
      if (monthChong) {
        out.baiFactors.push('官逢刑冲');
        out.readings.push('「官逢伤克刑冲，官格败也」；刑冲而会合以解之');
        if (heJie) out.jiuyingFactors.push('会合解冲');
      }
      break;
    }
    case '正财格':
    case '偏财格': {
      // 财轻比重：比劫党众（透干+藏支合计三处及以上，无例证不细化）
      const bijieCount = otherGans.filter((g) => ['比肩', '劫财'].includes(god(g))).length
        + otherZhis.filter((z) => godsInZhi(z).some((g) => ['比肩', '劫财'].includes(g))).length;
      if (bijieCount >= 3) {
        out.baiFactors.push('财轻比重');
        out.readings.push('「财轻比重，财透七煞，财格败也」；财逢劫而透食以化之，生官以制之');
        if (hasStem('食神')) out.jiuyingFactors.push('透食化劫');
        if (hasStem('正官')) out.jiuyingFactors.push('透官制劫');
      }
      if (hasStem('七杀')) {
        out.baiFactors.push('财透七煞');
        out.readings.push('「财透七煞，财格败也」；逢煞而食神制煞以生财');
        if (hasStem('食神')) out.jiuyingFactors.push('食神制煞');
        const shaGan = otherGans.find((g) => god(g) === '七杀');
        if (shaGan && otherGans.some((g) => g !== shaGan && TIANGAN_HE_220[g] === shaGan)) out.jiuyingFactors.push('合煞存财');
      }
      // B493：千里命稿「八格之破坏：正偏财为格…（二）遇刑冲破害」
      if (monthChong) {
        out.baiFactors.push('提纲刑冲');
        out.readings.push('「遇刑冲破害」（《千里命稿》八格之破坏·正偏财为格）；刑冲而会合以解之');
        if (heJie) out.jiuyingFactors.push('会合解冲');
      }
      break;
    }
    case '正印格':
    case '偏印格': {
      // 印轻逢财：财透而印无强根（印星仅月令一处=轻，简化：财透干即警）
      if (hasStem('正财', '偏财')) {
        out.baiFactors.push('印轻逢财');
        out.readings.push('「印轻逢财，印格败也」；印逢财而劫财以解之，或合财而存印');
        if (hasStem('比肩', '劫财')) out.jiuyingFactors.push('劫财解财');
        const caiGan = otherGans.find((g) => ['正财', '偏财'].includes(god(g)));
        if (caiGan && otherGans.some((g) => g !== caiGan && TIANGAN_HE_220[g] === caiGan)) out.jiuyingFactors.push('合财存印');
      }
      if (hasStem('七杀')) {
        out.baiFactors.push('身强印重透煞');
        out.readings.push('「身强印重而透煞，印格败也」');
      }
      // B493：千里命稿「八格之破坏：偏正印为格…（三）遇刑冲破害」
      if (monthChong) {
        out.baiFactors.push('提纲刑冲');
        out.readings.push('「遇刑冲破害」（《千里命稿》八格之破坏·偏正印为格）；刑冲而会合以解之');
        if (heJie) out.jiuyingFactors.push('会合解冲');
      }
      break;
    }
    case '食神格': {
      if (hasStem('偏印')) {
        out.baiFactors.push('食神逢枭');
        out.readings.push('「食神逢枭，食神格败也」；食逢枭而就煞以成格，或生财以护食');
        if (hasStem('七杀')) out.jiuyingFactors.push('弃食就煞');
        if (hasStem('正财', '偏财')) out.jiuyingFactors.push('财护食');
      }
      if (hasStem('七杀') && hasStem('正财', '偏财')) {
        out.baiFactors.push('生财露煞');
        out.readings.push('「生财露煞，食神格败也」');
      }
      // B493：千里命稿「八格之破坏：食神为格…（三）遇刑冲破害」
      if (monthChong) {
        out.baiFactors.push('提纲刑冲');
        out.readings.push('「遇刑冲破害」（《千里命稿》八格之破坏·食神为格）；刑冲而会合以解之');
        if (heJie) out.jiuyingFactors.push('会合解冲');
      }
      break;
    }
    case '七杀格': {
      if (hasStem('正财', '偏财') && !godInChart('食神') && !godInChart('伤官') && !godInChart('正印', '偏印')) {
        out.baiFactors.push('煞逢财无制');
        out.readings.push('「七煞逢财无制，七煞格败也」');
      }
      // B493：千里命稿「八格之破坏：七杀为格（一）遇刑冲破害」
      if (monthChong) {
        out.baiFactors.push('提纲刑冲');
        out.readings.push('「遇刑冲破害」（《千里命稿》八格之破坏·七杀为格）；刑冲而会合以解之');
        if (heJie) out.jiuyingFactors.push('会合解冲');
      }
      break;
    }
    case '伤官格': {
      // 非金水伤官见官（金水伤官见官为「用官」变格不忌）
      const dayEl = getElement(dayGan);
      const isJinShui = dayEl === '金' && (getElement(chart.month.zhi) === '水');
      if (hasStem('正官') && !isJinShui) {
        out.baiFactors.push('伤官见官');
        out.readings.push('「伤官非金水而见官，伤官格败也」；透财则伤官生财来生官反可以解');
        if (hasStem('正财', '偏财')) out.jiuyingFactors.push('财通关');
      }
      if (hasStem('七杀') && hasStem('正财', '偏财')) {
        out.baiFactors.push('生财带煞');
        out.readings.push('「生财而带煞，伤官格败也」；透煞而煞逢合为救');
        const shaGan = otherGans.find((g) => god(g) === '七杀');
        if (shaGan && otherGans.some((g) => g !== shaGan && TIANGAN_HE_220[g] === shaGan)) out.jiuyingFactors.push('煞逢合');
      }
      // B493：千里命稿「八格之破坏：伤官为格…（四）遇刑冲破害」
      if (monthChong) {
        out.baiFactors.push('提纲刑冲');
        out.readings.push('「遇刑冲破害」（《千里命稿》八格之破坏·伤官为格）；刑冲而会合以解之');
        if (heJie) out.jiuyingFactors.push('会合解冲');
      }
      break;
    }
    case '月刃格': {
      if (!godInChart('正官', '七杀')) {
        out.baiFactors.push('刃无官煞');
        out.readings.push('「阳刃无官煞，刃格败也」');
      }
      break;
    }
    case '建禄格':
    case '月劫格': {
      if (!godInChart('正官', '七杀', '正财', '偏财', '食神', '伤官')) {
        out.baiFactors.push('无财官');
        out.readings.push('「建禄月劫，无财官，透煞印，建禄月劫之格败也」');
      }
      break;
    }
    default:
      break; // 从格/普通格不适用真诠八格成败框架
  }

  if (out.baiFactors.length === 0) {
    out.verdict = '成';
  } else if (out.jiuyingFactors.length > 0) {
    out.verdict = '败而救';
  } else {
    out.verdict = '败';
  }
  return out;
}

// ============================================================
// 九、大运流年分值
// ============================================================

/**
 * 大运流年分值
 * - 大运基础分 = 动态化（根据命局旺衰调整）
 *   - 身旺命：走官杀基础分高（55），走印比基础分低（45）
 *   - 身弱命：走印比基础分高（55），走官杀基础分低（40）
 * - 大运天干为喜用神：+15~+20 / 为忌神：-15~-20
 * - 大运地支为喜用神：+15~+20 / 为忌神：-15~-20
 * - 流年修正 = 大运基础分 × (1 ± 5%~10% 流年作用)
 */
// B716：十神吉凶分类统一消费 geju_dayun_interaction 单源（B640 互锁裁定）
import { TENGOD_JI as TENGOD_JI_LIST, TENGOD_XIONG as TENGOD_XIONG_LIST } from './geju_dayun_interaction.ts';

function calcDayunScores(
  chart: BaziChart,
  xiJi: XiJiElements,
  dayGan: string,
  tenGodScores: Record<string, number>,
  wangshuaiScore?: number,
): DayunScore[] {
  const results: DayunScore[] = [];
  const { xi, ji, xiWeight, jiWeight } = xiJi;
  const isSoft = (xiWeight && xiWeight.length > 0) || false;
  const dayElement = getElement(dayGan);

  // 原局四柱
  const pillars = [
    { gan: chart.year.gan, zhi: chart.year.zhi },
    { gan: chart.month.gan, zhi: chart.month.zhi },
    { gan: chart.day.gan, zhi: chart.day.zhi },
    { gan: chart.hour.gan, zhi: chart.hour.zhi },
  ];

  // 统计原局十神旺度用于中和局
  const shishangTotal = (tenGodScores['食神'] || 0) + (tenGodScores['伤官'] || 0);
  const yinTotal = (tenGodScores['正印'] || 0) + (tenGodScores['偏印'] || 0);
  const bijieTotal = (tenGodScores['比肩'] || 0) + (tenGodScores['劫财'] || 0);

  for (const luck of chart.majorLucks) {
    const gan = luck.ganzhi[0];
    const zhi = luck.ganzhi[1];
    const ganElement = getElement(gan);
    // ── 运支会局替换（B206）：古法成局即变，运支五行以成局五行论 ──
    // 《千里命稿》王元鼎友判「迨辰运之曾成水局……宜其平地声雷」——辰运本土，
    // 与原局申子凑局后以水论吉凶（替换机制，非加法叠分）。
    let zhiElement = getElement(zhi);
    let sanheJiao = false; // 是否会局成（用于冲提判定的优先级处理）
    {
      const otherZhis = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
      for (const sh of SAN_HE) {
        if (!sh.branches.includes(zhi)) continue;
        const have = sh.branches.filter(b => b !== zhi && otherZhis.includes(b));
        if (have.length === 2) {
          zhiElement = sh.element;
          sanheJiao = true;
          break;
        }
      }
    }

    let baseScore = 50;

    // ── 维度1: 十神吉凶基底 (±8分) ──
    const ganGod = getTenGod(dayGan, gan);

    // ── B207 格局取运通道（《子平真诠》论喜运/忌运 + 《千里命稿》蒋例/陈例判词）──
    // ①伤官佩印：伤官格+身旺+运干印（或运干官杀+运支主气印续格）→ 吉。
    //   语料：《千里命稿》蒋例「夫以伤官佩印为用。运喜逢印，不必再见伤食。迨丙午运。
    //   火候功深。风去际会」；《子平真诠》「伤官佩印，而运行官煞……皆美运也」（乙巳
    //   七杀+巳中正印续格同吉）。
    // ②伤官见官：伤官格+身旺+运干官杀+运支主气非印（财支无解）→ 重罚。
    //   语料：《滴天髓阐微》「身旺而伤官旺者，见财而不见官」；《子平真诠》「伤官见官，
    //   为格之忌」；蒋例「甲辰运伤官见官。解组归田，是为上策」（甲官透干、辰为财地、
    //   局中财不透无解）。
    // ③杀印相生：身弱+运干官杀+运支主气印 → 吉。语料：《渊海子平》「杀不离印，印不
    //   离杀；杀印相生，功名显达」；《神峰通考》「杀印相生格局明。运入火乡尤发达」
    //   （陈例己酉：己杀透干、酉中偏印，韦判「行运之善，青云直上」）。
    const ws = wangshuaiScore ?? 50;
    const zhiMainD = (ZHI_CANG_GAN[zhi] || [])[0];
    const zhiGodD = zhiMainD ? getTenGod(dayGan, zhiMainD) : '';
    const zhiIsYin = ['正印', '偏印'].includes(zhiGodD);
    // B208：伤官佩印改为组合判定（伤官与印俱透，《子平真诠》「有伤官而兼佩印者」；
    // 蒋例丁偏印+庚伤官俱透，月令法定格后为月劫格，若依 geJuName 触发则通道失效）
    const luTou = [chart.year.gan, chart.month.gan, chart.hour.gan];
    const shangGuanTou = luTou.some(s => getTenGod(dayGan, s) === '伤官');
    const yinTou = luTou.some(s => ['正印', '偏印'].includes(getTenGod(dayGan, s)));
    let gejuTake: 'peiyin' | 'shangguanjiangui' | 'shayin' | null = null;
    if (shangGuanTou && yinTou && ws >= 60) {
      if (['正印', '偏印'].includes(ganGod)) gejuTake = 'peiyin';
      else if (['正官', '七杀'].includes(ganGod)) gejuTake = zhiIsYin ? 'peiyin' : 'shangguanjiangui';
    } else if (ws <= 40 && ['正官', '七杀'].includes(ganGod) && zhiIsYin) {
      gejuTake = 'shayin';
    }

    // ── 动态基础分：根据命局旺衰+大运十神类型调整 ──
    if (wangshuaiScore !== undefined) {
      const isStrong = wangshuaiScore >= 60;
      const isWeak = wangshuaiScore <= 40;
      if (isStrong) {
        // 身旺命：走官杀基础分高（55），走印比基础分低（45）
        if (['正官', '七杀'].includes(ganGod)) baseScore = 55;
        else if (['正印', '偏印', '比肩', '劫财'].includes(ganGod)) baseScore = 45;
      } else if (isWeak) {
        // 身弱命：走印比基础分高（55），走官杀基础分低（40）
        if (['正印', '偏印', '比肩', '劫财'].includes(ganGod)) baseScore = 55;
        else if (['正官', '七杀'].includes(ganGod)) baseScore = 40;
      }
    }
    if (TENGOD_JI_LIST.includes(ganGod)) {
      baseScore += (ganGod === '正官' || ganGod === '正印') ? 8 : 5;
    } else if (TENGOD_XIONG_LIST.includes(ganGod)) {
      baseScore -= (ganGod === '七杀' || ganGod === '劫财') ? 8 : 5;
    }
    // 地支藏干主气十神
    const zhiMainCang = (ZHI_CANG_GAN[zhi] || [])[0];
    if (zhiMainCang) {
      const zhiGod = getTenGod(dayGan, zhiMainCang);
      if (TENGOD_JI_LIST.includes(zhiGod)) baseScore += 3;
      else if (TENGOD_XIONG_LIST.includes(zhiGod)) baseScore -= 3;
    }

    // ── 维度1.5: 冲提纲为用重罚（B206）──
    // 古法依据：《渊海子平》/《神峰通考》「月令提纲不可冲，十冲九命返为凶；
    // 惟有财官逢墓库，运行到此反成功」；《千里命稿》「未运冲提纲」自判凶例、
    // 王元鼎友「寅运冲申终属不利」。收窄条件（真值校准，反例：郑君乙卯冲酉提
    // 真值最吉带——月支为忌神时冲去忌神反吉，不罚）：
    // (a) 仅当运支未会局（成局即变，冲性已被局化解，不罚）；
    // (b) 仅当月支主气五行属喜用（提纲为用）时重罚。
    // 财官墓库例外（《渊海》明文「惟有财官逢墓库，运行到此反成功」）不在此处理。
    // 配套：determineYongshenMatch（bazi_dayun_detail）同步判忌（用神提纲被冲即忌）。
    if (!sanheJiao && CLASH_MAP[zhi] === chart.month.zhi) {
      const monthMainEl = getElement((ZHI_CANG_GAN[chart.month.zhi] || [])[0] || '');
      // 纯喜用才罚（软喜忌重叠行如土在兰英史例同时入 xi/ji，冲去不构成灾，真值校准）
      if (xi.includes(monthMainEl) && !ji.includes(monthMainEl)) {
        baseScore -= 30; // 冲提为用：十冲九凶
      }
    }

    // ── 维度2: 大运与原局生克合冲 (±15分) ──
    let relationScore = 0;
    for (const pillar of pillars) {
      // 天干五合
      const heMap: Record<string, string> = {
        '甲': '己', '乙': '庚', '丙': '辛', '丁': '壬', '戊': '癸',
        '己': '甲', '庚': '乙', '辛': '丙', '壬': '丁', '癸': '戊',
      };
      if (heMap[gan] === pillar.gan) relationScore += 4;
      // 地支六合
      const zhiHeMap: Record<string, string> = {
        '子': '丑', '丑': '子', '寅': '亥', '卯': '戌',
        '辰': '酉', '巳': '申', '午': '未', '未': '午',
        '申': '巳', '酉': '辰', '戌': '卯', '亥': '寅',
      };
      if (zhiHeMap[zhi] === pillar.zhi) relationScore += 4;
      // 地支六冲
      if (CLASH_MAP[zhi] === pillar.zhi) relationScore -= 5;
      // 天干生克
      if (SHENG_MAP[ganElement] === getElement(pillar.gan)) relationScore += 2;
      else if (KE_MAP[ganElement] === getElement(pillar.gan)) relationScore -= 2;
    }
    relationScore = Math.max(-15, Math.min(15, relationScore));
    baseScore += relationScore;

    // ── 维度3: 十二长生阶段 (±8分) ──
    // B521 勘误：帝旺 5→8（原压分无注释无古籍锚）。理论锚：《滴天髓阐微》任氏注
    // 「帝旺者，壮盛之极，犹人之辅帝而大有为也」——帝旺为十二长生旺衰极点，
    // 与临官（禄位）同列最强档；旧值低于长生（初生之气）与古法旺衰次序相悖。
    // 真值敏感性验证：6 组真值对拍 + 八字全家桶 + accuracy_regression 共 238 例全绿无回归。
    const changsheng = getTwelveChangsheng(dayGan, zhi);
    const csBonus: Record<string, number> = {
      '长生': 8, '冠带': 6, '临官': 8, '帝旺': 8,
      '衰': -3, '病': -5, '死': -8, '墓': -2,
      '绝': -8, '胎': 3, '养': 4, '沐浴': -2,
    };
    // B522 档位锚定审计（负结果，不改数值）：
    // ①沐浴 -2：表面与递强序列（长生→沐浴→冠带）矛盾，但《三命通会·论五行寄生十二宫》
    //   明文「沐浴又曰败…形体柔脆易为所损…至困絶也」+「死絶病败为四忌」——沐浴属败/四忌，
    //   负分有锚；《子平真诠》沈氏/《滴天髓》任氏注则为中性递强描述，两派口径并存，
    //   现取轻负折中（developer_note 量化口径，非古籍明文数值）。
    // ②胎 3/养 4 正分：任氏注「后之气续而结胎」有生发之续意，弱而有继，胜于墓库纯藏；
    //   养 4 > 胎 3 与循环次序（胎→养→长生递强）一致。
    // ③墓 -2：任氏注「就使逢库，亦为有根」轻负可辩护。
    // ④死/绝 -8 同档最弱：两注「气之尽而无余」/「前之气绝」一致。
    // 整表系 developer 量化（±8 尺度），B521 仅帝旺 5 与旺衰极点义直接相悖故改 8。
    baseScore += (csBonus[changsheng] || 0);

    // ── 维度4: 喜忌匹配 (±20分) ──
    if (!isSoft) {
      // 干：格局取运优先；官杀干在喜位（身强喜官杀）保留 +18 不降格
      if (gejuTake === 'shangguanjiangui') {
        baseScore -= 25; // 伤官见官重罚（为祸百端，覆盖喜位）
      } else if (gejuTake === 'peiyin' && ['正印', '偏印'].includes(ganGod)) {
        baseScore += 12; // 伤官佩印运喜逢印（原忌位 -18 翻吉）
      } else if (gejuTake === 'peiyin' && ['正官', '七杀'].includes(ganGod)) {
        baseScore += xi.includes(ganElement) ? 18 : 6; // 官煞生印续格（《子平真诠》美运条）
      } else if (gejuTake === 'shayin' && ['正官', '七杀'].includes(ganGod)) {
        baseScore += 8; // 杀印相生化杀为权（原忌位 -18 翻吉）
      } else if (xi.includes(ganElement)) baseScore += 18;
      else if (ji.includes(ganElement)) baseScore -= 18;
      // 支：印支解救/续格优先（佩印印有根、杀印印化伤化杀）；伤官见官财地生官党杀不给分
      if (gejuTake === 'shangguanjiangui') {
        if (zhiIsYin) baseScore += 12; // 有财有印乃解（《子平真诠》）
        else if (ji.includes(zhiElement)) baseScore -= 20;
      } else if (gejuTake && zhiIsYin) {
        baseScore += gejuTake === 'peiyin' ? 12 : 8;
      } else if (xi.includes(zhiElement)) baseScore += 20;
      else if (ji.includes(zhiElement)) baseScore -= 20;
    } else {
      // 软喜忌：按权重加减分
      // B3976：权重缺失 ⇒ 该项 0 分（不加不减）。旧写法 `|| 0.5` 会让缺失项照样 ±8 分，
      // 而 0.5 是“中等权重”——读者看不出这条喜忌其实没有权重依据。
      const xiIdx = xi.indexOf(ganElement);
      if (xiIdx >= 0 && xiWeight) baseScore += Math.round(15 * (xiWeight[xiIdx] ?? 0));
      const jiIdx = ji.indexOf(ganElement);
      if (jiIdx >= 0 && jiWeight) baseScore -= Math.round(15 * (jiWeight[jiIdx] ?? 0));
      const xiZIdx = xi.indexOf(zhiElement);
      if (xiZIdx >= 0 && xiWeight) baseScore += Math.round(16 * (xiWeight[xiZIdx] ?? 0));
      const jiZIdx = ji.indexOf(zhiElement);
      if (jiZIdx >= 0 && jiWeight) baseScore -= Math.round(16 * (jiWeight[jiZIdx] ?? 0));
    }

    // ── 中和局额外维度：十神分布偏好修正 ──
    if (isSoft) {
      // 食伤旺的大运在食伤旺的命局中有利（泄秀）
      if (['食神', '伤官'].includes(ganGod) && shishangTotal < 10) {
        baseScore += 5; // 命局食伤不足，大运补之
      }
      // 印星旺的大运在印星弱的命局中有利
      if (['正印', '偏印'].includes(ganGod) && yinTotal < 10) {
        baseScore += 5;
      }
      // 比劫大运在比劫弱的命局中有利
      if (['比肩', '劫财'].includes(ganGod) && bijieTotal < 10) {
        baseScore += 4;
      }
    }

    baseScore = Math.max(0, Math.min(100, baseScore));

    // ── 流年修正（10年） ──
    const yearlyScores: number[] = [];
    for (let i = 0; i < 10; i++) {
      const year = luck.startYear + i;
      const yearIdx = (((year - 4) % 60) + 60) % 60;
      const yearGanzhi = get60Ganzhi(yearIdx);
      const yearGanChar = yearGanzhi[0];
      const yearZhiChar = yearGanzhi[1];
      const yearGanElement = getElement(yearGanChar);
      const yearZhiElement = getElement(yearZhiChar);

      let modifier = 0;

      // 五行喜忌修正
      if (!isSoft) {
        if (xi.includes(yearGanElement)) modifier += 5;
        if (xi.includes(yearZhiElement)) modifier += 5;
        if (ji.includes(yearGanElement)) modifier -= 5;
        if (ji.includes(yearZhiElement)) modifier -= 5;
      } else {
        const yxiG = xi.indexOf(yearGanElement);
        if (yxiG >= 0 && xiWeight) modifier += Math.round(6 * (xiWeight[yxiG] ?? 0));
        const yjiG = ji.indexOf(yearGanElement);
        if (yjiG >= 0 && jiWeight) modifier -= Math.round(6 * (jiWeight[yjiG] ?? 0));
        const yxiZ = xi.indexOf(yearZhiElement);
        if (yxiZ >= 0 && xiWeight) modifier += Math.round(6 * (xiWeight[yxiZ] ?? 0));
        const yjiZ = ji.indexOf(yearZhiElement);
        if (yjiZ >= 0 && jiWeight) modifier -= Math.round(6 * (jiWeight[yjiZ] ?? 0));
      }

      // 流年十神吉凶修正
      const yearGod = getTenGod(dayGan, yearGanChar);
      if (TENGOD_JI_LIST.includes(yearGod)) modifier += 3;
      if (TENGOD_XIONG_LIST.includes(yearGod)) modifier -= 3;

      // 流年冲日支: -8分
      if (CLASH_MAP[yearZhiChar] === chart.day.zhi) modifier -= 8;
      // 流年合日支: +8分
      const zhiHeMap2: Record<string, string> = {
        '子': '丑', '丑': '子', '寅': '亥', '卯': '戌',
        '辰': '酉', '巳': '申', '午': '未', '未': '午',
        '申': '巳', '酉': '辰', '戌': '卯', '亥': '寅',
      };
      if (zhiHeMap2[yearZhiChar] === chart.day.zhi) modifier += 8;

      // 流年与原局年柱天克地冲: -10分
      const yearPillarGanEl = getElement(chart.year.gan);
      const yearPillarZhiEl = getElement(chart.year.zhi);
      const isTianKe = (
        (overcomes(yearGanElement, yearPillarGanEl)) ||
        (overcomes(yearPillarGanEl, yearGanElement))
      );
      const isDiChong = CLASH_MAP[yearZhiChar] === chart.year.zhi;
      if (isTianKe && isDiChong) modifier -= 10;

      const yearly = Math.max(0, Math.min(100, baseScore + modifier));
      yearlyScores.push(yearly);
    }

    results.push({
      startAge: luck.age,
      endAge: luck.age + 9,
      ganZhi: luck.ganzhi,
      score: Math.round(baseScore),
      yearlyScores,
    });
  }

  return results;
}

// ============================================================
// 十〇、神煞评分与交互判定
// ============================================================

/**
 * 统计四柱神煞并计算评分与交互
 * - 遍历四柱 shensha 数组，累加 SHENSHA_SCORES 分值（上限 ±20）
 * - 检测神煞与十神的交互组合（天乙贵人临正官等）
 */
function calcShenshaScore(
  chart: BaziChart,
  dayGan: string,
  tenGodFn: (dayG: string, otherGan: string) => string
): { score: number; interactions: string[] } {
  const pillars = [chart.year, chart.month, chart.day, chart.hour];
  let rawScore = 0;

  // 1. 统计四柱神煞分值
  for (const pillar of pillars) {
    if (!pillar.shensha) continue;
    for (const ss of pillar.shensha) {
      const s = SHENSHA_SCORES[ss];
      if (s !== undefined) rawScore += s;
    }
  }
  rawScore = Math.max(-SHENSHA_SCORE_CAP, Math.min(SHENSHA_SCORE_CAP, rawScore));

  // 2. 神煞与十神交互判定
  const interactions: string[] = [];
  // 检查原局是否存在制化七杀的十神（食神/伤官制杀）
  const allStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const allCangStems: string[] = [];
  for (const p of pillars) {
    allCangStems.push(...(ZHI_CANG_GAN[p.zhi] || []));
  }
  const allGans = [...allStems, ...allCangStems];
  const hasZhihua = allGans.some(g => {
    const god = tenGodFn(dayGan, g);
    return god === '食神' || god === '伤官';
  });

  for (const pillar of pillars) {
    if (!pillar.shensha) continue;
    const stemGod = pillar.gan !== dayGan ? tenGodFn(dayGan, pillar.gan) : '';
    const cangGods = (ZHI_CANG_GAN[pillar.zhi] || []).map(cg => tenGodFn(dayGan, cg));
    const allGods = [stemGod, ...cangGods].filter(Boolean);

    for (const interaction of SHENSHA_TENGOD_INTERACTIONS) {
      if (!pillar.shensha.includes(interaction.shensha)) continue;
      if (!interaction.tenGods.some(tg => allGods.includes(tg))) continue;

      // 制化条件判定
      if (interaction.condition === 'zhihua' && !hasZhihua) continue;
      if (interaction.condition === 'wuzhihua' && hasZhihua) continue;

      rawScore += interaction.bonus;
      interactions.push(interaction.description);
    }
  }

  // 重新应用上限
  rawScore = Math.max(-SHENSHA_SCORE_CAP, Math.min(SHENSHA_SCORE_CAP, rawScore));

  return { score: rawScore, interactions };
}

// ============================================================
// 十一、主函数：五维评分总入口
// ============================================================

/**
 * 计算子平八字五维评分
 * @param baziData 由 calculateBazi() 返回的 BaziChart 排盘数据
 * @returns BaziScoring 五维评分结果
 */
export function calculateBaziScoring(baziData: BaziChart): BaziScoring {
  perfStart('[perf] 八字五维评分');
  const dayGan = baziData.day.gan;

  // 预计算缓存：getTenGod 结果与 ZHI_CANG_GAN 查找
  const tenGodCache = new Map<string, string>();
  const cachedGetTenGod = (dayG: string, otherGan: string): string => {
    const key = `${dayG}|${otherGan}`;
    let val = tenGodCache.get(key);
    if (val === undefined) {
      val = getTenGod(dayG, otherGan);
      tenGodCache.set(key, val);
    }
    return val;
  };

  const zhiCangCache = new Map<string, string[]>();
  const cachedZhiCangGan = (zhi: string): string[] => {
    let val = zhiCangCache.get(zhi);
    if (val === undefined) {
      val = ZHI_CANG_GAN[zhi] || [];
      zhiCangCache.set(zhi, val);
    }
    return val;
  };

  // 预填充四柱的藏干缓存
  const allBranches = [baziData.year.zhi, baziData.month.zhi, baziData.day.zhi, baziData.hour.zhi];
  for (const zhi of allBranches) cachedZhiCangGan(zhi);
  // 预填充所有天干的十神缓存
  const allStems = [baziData.year.gan, baziData.month.gan, baziData.hour.gan];
  for (const s of allStems) cachedGetTenGod(dayGan, s);

  // 1. 五维评分
  const yuelingScore = calcYuelingScore(dayGan, baziData.month.zhi, cachedZhiCangGan);
  const genqiScore = calcGenqiScore(dayGan, baziData, cachedZhiCangGan);
  const touganbangfuScore = calcTouganbangfuScore(dayGan, baziData, cachedGetTenGod);
  const hechongxinghaiScore = calcHechongxinghaiScore(dayGan, baziData, cachedZhiCangGan);
  const tiaohouScore = calcTiaohouScore(baziData, cachedZhiCangGan);

  // 2. 五维总分与旺衰
  const pillarSum =
    yuelingScore +
    genqiScore +
    touganbangfuScore +
    hechongxinghaiScore +
    tiaohouScore;

  const wangshuaiScore = calcWangshuaiScore(pillarSum);
  const wangshuaiLevel = calcWangshuaiLevel(wangshuaiScore);

  // 3. 十神分值
  const tenGodScores = calcTenGodScores(dayGan, baziData, cachedGetTenGod, cachedZhiCangGan);

  // 4. 格局判定
  const geJu = calcGeJu(dayGan, baziData, wangshuaiLevel, tenGodScores, cachedGetTenGod, cachedZhiCangGan, wangshuaiScore); // B2767：传 score 对齐从格阈值 32
  // B220：格局成败救应评估（真诠·成败救应章 L110-113 逐格明文）
  const gejuChengBai = analyzeGejuChengBai(baziData, geJu.name);

  // 5. 喜忌神
  const dayElement = getElement(dayGan);
  // B215：伤官佩印实装需格局名（伤官格+身强+印透→印反喜）；此时 geJu 已算，安全前移
  let xiJi = getXiJiElements(dayElement, wangshuaiScore, dayGan, baziData.month.zhi, tenGodScores, geJu.name);

  // 5.5 两神成象格用神覆盖（B206）
  // 古法依据：《滴天髓》「两神成象，须要一神为用」；《千里命稿》金水两行成象判例——
  // 火土运悖格碌碌（火克金、土克水为忌），辰运成水局后木运泄秀吉（顺势两行不忌泄）。
  // 判定口径：天干+地支主气恰为两种五行且相生/比和（韦千里「金水各居其半」以主气论，
  // 不含中余气——申藏戊/亥藏甲若计入则无成象格，与判例矛盾）。
  // 红线4诚实标注：相生两行的顺势方向推导自「忌逆势克破」格局含义，无逐行古籍数值表。
  const liangshenOverride = calcLiangshenYongshenOverride(baziData, cachedZhiCangGan);
  if (liangshenOverride) {
    xiJi = { xi: liangshenOverride.xi, ji: liangshenOverride.ji };
  }

  // 6. 大运流年分值
  const dayunScores = calcDayunScores(baziData, xiJi, dayGan, tenGodScores, wangshuaiScore);

  // 6.5 神煞评分与交互
  const shenshaResult = calcShenshaScore(baziData, dayGan, cachedGetTenGod);

  // 空亡修正：用神落空亡扣分，忌神落空亡减轻凶力
  let kongwangPenalty = 0;
  const kwResult = baziData.kongwang || calculateKongwang(baziData);
  const kwModifier = getKongwangScoreModifier(kwResult, xiJi.xi, xiJi.ji);
  // 用神落空亡：合冲刑害分打半折（损失量）
  if (kwModifier.yongshenModifier < 1 && hechongxinghaiScore > 0) {
    kongwangPenalty -= Math.round(hechongxinghaiScore * (1 - kwModifier.yongshenModifier));
  }
  // 忌神落空亡：凶分减半（即扣回的分数减少，相当于加分）
  if (kwModifier.jishenModifier < 1 && hechongxinghaiScore < 0) {
    kongwangPenalty += Math.round(Math.abs(hechongxinghaiScore) * (1 - kwModifier.jishenModifier));
  }

  // 7. 总评分（0-100）—— 扩大基准范围，提升区分度
  // 基准分由旺衰+格局+大运三维综合决定，好命与差命分差应>40分
  const dayunAvg =
    dayunScores.length > 0
      ? dayunScores.reduce((a, d) => a + d.score, 0) / dayunScores.length
      : 50;

  // 基础分：以旺衰平衡度+格局分+大运均分综合计算，范围约15-85
  let baseScore = 50;
  // 旺衰平衡度（中和为佳，拉开极旺极弱与中和的差距）
  if (wangshuaiLevel === "中和") baseScore += 18;
  else if (wangshuaiLevel === "偏旺") baseScore += 8;
  else if (wangshuaiLevel === "偏弱") baseScore += 5;
  else baseScore -= 10; // 极旺/极弱
  // 从格修正：从强/从弱/从旺本身为贵格
  if (geJu.name === "从强格" || geJu.name === "从弱格" || geJu.name === "从旺格") baseScore += 12;
  // 格局贡献（格局分60-90映射到±21分，系数0.5→0.7）
  baseScore += (geJu.score - 60) * 0.7;
  // 大运平均贡献（拉开好运与差运的差距，系数0.4→0.5）
  baseScore += (dayunAvg - 50) * 0.5;
  // 调候奖励（系数0.6→0.4，保持合理权重）
  baseScore += (tiaohouScore - 4) * 0.4;

  let total = baseScore;
  // 神煞贡献（归一化到 ±5 分范围）
  total += shenshaResult.score * 0.25;
  // 空亡修正
  total += kongwangPenalty;

  // 7. 病药说分析
  let bingYaoResult: BingYaoResult | undefined;
  try {
    bingYaoResult = analyzeBingYao(baziData, { geJuName: geJu.name }); // B2745 从格旁路（geJu 上方已定）
    // 病药说评分贡献（±5分范围）
    total += (bingYaoResult.score - 50) * 0.1;
  } catch (_err) {
    // 病药说引擎调用失败，不影响主流程
  }

  // 8. 《滴天髓》四维量化旺衰
  let wangshuai4D: Wangshuai4D | undefined;
  let hezhangResults: HezhangResult[] | undefined;
  try {
    wangshuai4D = evaluateWangshuai4D(baziData);
    // 四维量化与五维评分趋势一致性校验（差异过大则微调总分）
    const ws4dDelta = (wangshuai4D.total - 50) * 0.05;
    total += ws4dDelta;
    // 何知章八条断命口诀
    hezhangResults = evaluateHezhang(wangshuai4D, tenGodScores);
    // 命中富贵吉寿加分，命中贫贱凶夭减分
    const matchedHezhang = hezhangResults.filter(r => r.matched);
    const positiveCount = matchedHezhang.filter(r => ['富', '贵', '吉', '寿'].includes(r.name)).length;
    const negativeCount = matchedHezhang.filter(r => ['贫', '贱', '凶', '夭'].includes(r.name)).length;
    total += (positiveCount - negativeCount) * 2;
  } catch (_err) {
    // 四维量化引擎调用失败，不影响主流程
  }

  // 9. 四时旺相休囚死量化
  let sishiWangxiang: SishiWangxiangResult | undefined;
  try {
    sishiWangxiang = evaluateSishiWangxiang(baziData);
    // 日主当令加分，失令减分
    const sishiDelta = (sishiWangxiang.dayMasterScore - 50) * 0.04;
    total += sishiDelta;
  } catch (_err) {
    // 四时引擎调用失败不影响主流程
  }

  // 10. 小运/童限分析
  let xiaoyunResult: XiaoyunResult | undefined;
  try {
    xiaoyunResult = calculateXiaoyun(baziData);
    // 童限均分影响总分（微调）
    const xyDelta = (xiaoyunResult.overallScore - 60) * 0.02;
    total += xyDelta;
  } catch (_err) {
    // 小运引擎调用失败不影响主流程
  }

  // 11. 刑害破穿伏吟判定
  let xinghaiResult: XingHaiResult | undefined;
  try {
    xinghaiResult = analyzeXingHai(baziData);
    const xhModifier = getXingHaiScoreModifier(xinghaiResult);
    // 刑害分影响总评分（负分拉低总分）
    total += xhModifier * 0.3;
  } catch (_err) {
    // 刑害引擎调用失败不影响主流程
  }

  // 12. 胎元命宫身宫展开论断
  let taigongDetail: TaigongDetailResult | undefined;
  try {
    taigongDetail = evaluateTaigongDetail(baziData);
    // 三宫详批评分贡献（综合评分0-100，影响±5分）
    total += (taigongDetail.overallScore - 50) * 0.1;
  } catch (_err) {
    // 胎元命宫身宫引擎调用失败不影响主流程
  }

  // Sigmoid拉伸：使好命和差命的分差更明显，压缩中间区间、拉伸两端
  const rawTotal = Math.max(0, Math.min(100, total));
  const center = 50;
  const stretched = center + (rawTotal - center) * 1.3;
  const score = Math.max(0, Math.min(100, Math.round(stretched)));

  perfEnd('[perf] 八字五维评分');
  return {
    yuelingScore,
    genqiScore,
    touganbangfuScore,
    hechongxinghaiScore,
    tiaohouScore,
    pillarSum,
    wangshuaiScore: Math.round(wangshuaiScore * 100) / 100,
    wangshuaiLevel,
    tenGodScores,
    geJuScore: geJu.score,
    geJuName: geJu.name,
    gejuChengBai,
    xiElements: xiJi.xi,
    jiElements: xiJi.ji,
    xiJiMeta: xiJi.fanNi ? { fanNi: xiJi.fanNi } : undefined,
    dayunScores,
    shenshaScore: shenshaResult.score,
    shenshaInteractions: shenshaResult.interactions,
    bingYaoResult,
    wangshuai4D,
    hezhangResults,
    xinghaiResult,
    sishiWangxiang,
    xiaoyunResult,
    taigongDetail,
    score,
  };
}
