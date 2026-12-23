/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余·大运流年分析引擎
 *
 * 职责：
 * 1. 以本命 AstroChart 为基础，推算每步大限的限主、命度主关系、恩用仇难转换、
 *    入限星曜及各星力量变化。
 * 2. 逐年计算七政四余流年躔度，分析流曜过宫对本命十二宫的影响、流年神煞作用、
 *    古籍引用与吉凶判断。
 * 3. 输出结构化 TypeScript 接口，供前端大运流年面板直接消费。
 */

import type {

  AstroChart,
  TimingPeriod,
  AnnualTransitChart,
  EnnYongChouNan,
  StarPower,
  SystemVersionConfig,
} from "../types.ts";
import { BRANCHES, TIANGAN, CLASH_MAP } from "../constants.ts";
import { get60Ganzhi, findGanzhiIndex } from "../bazi/ganzhi.ts"; // B514 年
import { getGanzhiEmpty } from "../bazi/ganzhi.ts"; // B645 旬空同源复用柱锚定大限干支；B3003 改引 ganzhi 纯工具（免拉 engine-bazi 大 chunk）
import { anjiaOf } from './qizheng_angjia.ts';
import { dunGanOf } from './qizheng_shensha_wei.ts'; // B2723 天经地纬五虎遁同源
import { getZhangguoYueshen } from './zhangguo_yueshen.ts';
import { getBianYaoTable, type BianYaoName } from './qizheng_bianyao.ts'; // B2782 化吉曜变曜同源

import { calculateAnnualTransitChart } from "../processor_annual.ts";
import { calculateBaziLimitTimeline } from "../processor_limit.ts";
import {
  calculateEnnYongChouNan,
  STAR_ELEMENTS_MAP,
  ELEMENT_GENERATES_MAP,
  ELEMENT_OVERCOMES_MAP,
  locatePalaceAndMansion,
} from "../processor_natal.ts";
import { calculateLimitTiyong, type LimitTiyong } from "../limit_tiyong.ts";
// B1891：统论限说限段注记（B1887 引擎接线到大限段）
import { assessXianlun, type XianlunNote } from "../qizheng/qizheng_xianlun.ts";
import { buildXianShenshaForPeriod, assessGuiJianGui, judgeSanGuan, assessSanMieGuan, assessShaDieSha, type XianShenshaNote } from "../qizheng/qizheng_xianlun_shensha.ts"; // B3360/B3362/B3363/B3364 限运神煞接线
import { assessTaiyinDaoxian, type FandianNote as DaoxianNote } from "../qizheng/qizheng_fandian_shangsu.ts"; // B2225 太阴倒限
import { analyzeDuQianShen } from "./qizheng_du_qianshen.ts"; // B2643 宿度浅深/岐界注记
// B2707 时令用本文件既有 getSeasonalStrength（L459，与 processor_natal 同构——注意该本地版
// 「休」误写为「胎」的表已同步修正（B2750 与 processor_natal 同源：春水/夏木/秋土/冬金=「休」）
// B1891：诸煞倒限十忌照录
import { ZHUSHI } from "../qizheng/qizheng_zhusha_daoxian.ts";
import { MANSION_CONFIG, resolveMansionSystem, resolveMansionArc } from "../mansion_config.ts";
import { isInMiaoPalace, isInXingduNu } from "../qizheng/qizheng_miao_table.ts"; // B2529 事件断言状态联动
import {
  calculateProgressedMingduRuler,
  HONGLUAN_TABLE,
  getGuchenGuasu,
  getTianxingTianyao,
  getYimaBranch,
  getTaohuaBranch,
  getTianyiNobles,
  getWenchangBranch,
  getJieshaBranch,
  branchRelation,
} from "./qizheng_liunian_helpers.ts";
/**
 * B3958: 星曜五行统一入口 —— 查不到 **空串**（旧写法 `STAR_ELEMENTS_MAP[star] || "木"` 出现 7 次，
 * 让未知星按木参与恩用仇难/生克判断，进而改限运吉凶）。
 */
function starElementOf(star: string | undefined | null): string {
  if (!star) return '';
  return (STAR_ELEMENTS_MAP as Record<string, string>)[star] ?? '';
}

// ── 常量与类型 ──

/** 吉凶方向 */
export type QizhengDirection = "吉" | "凶" | "平" | "动而不稳";

/** 古籍来源标注 */
export interface ClassicCitation {
  book: string;
  chapter: string;
  quote: string;
  sourceVerification: "verified_original" | "verified_paraphrase" | "paraphrased" | "traditional";
}

/** 七政四余神煞条目 */
export interface QizhengShensha {
  name: string;
  type: "auspicious" | "inauspicious" | "neutral";
  branch: string;
  derivedHouse: string;
  relation: "临" | "冲" | "合" | "无";
  description: string;
  effect: number; // 对年度评分的贡献
}

/** 流曜过宫影响 */
export interface TransitHit {
  star: string;
  branchPalace: string;
  derivedHouse: string;
  mansionName: string;
  role: "恩" | "用" | "仇" | "难" | "体" | "平";
  isRetrograde: boolean;
  effect: "auspicious" | "inauspicious" | "neutral";
  note: string;
}

/** 单步大限分析 */
export interface QizhengDayunStep {
  palace: string;
  branch: string;
  startAge: number;
  endAge: number;
  startYear: number;
  /** 大限起始年干支（B514 后年柱锚定：虚岁一=出生年柱干支，与八字年柱口径一致） */
  ganzhi: string;
  endYear: number;
  limitRuler: string;
  limitElement: string;
  /** 本命固定命度主星 */
  mingduRuler: string;
  mingduElement: string;
  /** 大限行进后命度所躔宿度之主星，体现命度主在限中的变化 */
  progressedMingduRuler: string;
  progressedMingduElement: string;
  relation: LimitTiyong["relation"];
  relationText: string;
  score: number;
  analysis: string;
  /** 以限主为体重新计算的恩用仇难 */
  limitEycn: EnnYongChouNan;
  /** 入限星曜（命度主星与各曜力量变化） */
  starsInLimit: {
    star: string;
    role: "恩" | "用" | "仇" | "难" | "体" | "平";
    brightness: string;
    power: number;
    note: string;
  }[];
  /** 限内七政四余所有流曜位置 */
  allStarPositions?: { star: string; palace: string; brightness: string }[];
  /** 恩用仇难完整矩阵 */
  eycnMatrix?: { enStar: string; yongStar: string; chouStar: string; nanStar: string };
  /** B1891：统论限说限段注记（分值/忌星入限/空限/三方主不亡/伏段限） */
  xianlunNotes?: XianlunNote[];
  /** B3360：限运神煞注记（空中空/太岁冲） */
  xianShenshaNotes?: XianShenshaNote[];
  /** B3365：限运神煞逐年滚动（每年各自成注；空年不占位） */
  xianShenshaByYear?: { year: number; notes: XianShenshaNote[] }[];
  daoxianNotes?: DaoxianNote[]; // B2225 太阴倒限警示
  /** B1889：诸煞倒限十忌照录（限段域挂载） */
  zhushiClauses?: readonly string[];
  classic: ClassicCitation;
}

/** 单年度流年分析 */
export interface QizhengLiunianYear {
  year: number;
  age: number;
  /** 行年小限宫支（B643 接线：命宫起逆行一年一宫，星学大成 L1193-1195 逐字） */
  xiaoxianBranch?: string;
  ganZhi: string;
  taiSuiBranch: string;
  limitPalace: string;
  direction: QizhengDirection;
  score: number;
  /** 评分依据明细（B303：供前端展示判吉凶依据） */
  reasons?: string[];
  transitStarSummary: string;
  hits: TransitHit[];
  shensha: QizhengShensha[];
  mingduTransitHouse: string;
  /** 增强版神煞输出（含推算依据与吉凶效果描述） */
  shenshaDetailed?: { name: string; basis: string; effect: string }[];
  /** 当年所有星曜与本命宫位比较 */
  starComparison?: { star: string; natalPalace: string; currentPalace: string; change: "升" | "降" | "平" }[];
  /** 基于星曜组合的事件推断 */
  eventPredictions?: { domain: string; probability: "高" | "中" | "低"; description: string }[];
  /** B2611 太岁冲限注记（张果星宗 L1096「如太岁冲限…皆主凶危，人离财耗」）：流年太岁支冲大限宫支） */
  taisuiChongxian?: { chong: boolean; level: "冲限" | "限值黄泉路" | "限值鬼门关" | "无"; note: string };
  /** B2613 余奴犯度注记（同段「或余奴犯度，皆主凶危」）：四余流年星入本命限度宫。
   *  B2640 严格义度级升级：limit=度级（四余流年宿与限主所躔宿同躔）、palace=宫级近似兑底 */
  yunuFandu?: {
    stars: string[];
    palace: string;
    /** B2640：限主所躔宿名（度级基准） */
    duRulerMansion?: string;
    /** B2640：同躔宿的四余星（度级严格义命中集） */
    strictHits?: string[];
    /** B2640：判定层级——度级（同躔限主宿）/宫级（入限宫近似兑底） */
    level: "度级" | "宫级";
    note: string;
    /** B2643：度级命中年份的宿内浅深/岐界注记（《观星要诀》「度有浅深」条，analyzeDuQianShen 同源） */
    qianshen?: { mansion: string; degreeIn宿: number; level: "浅" | "中" | "深" | "岐界"; note: string; quote: string };
  };
  /** B2618 杀星聚到注记（同段「命限值会更加杀星聚到，其灾必没」）：克限难星≥2 聚入限度宫；
   *  B2626 强度分档：2 颗=聚档、≥3 颗=其灾必没档 */
  shaxingJudao?: { stars: string[]; palace: string; intensity: "聚" | "其灾必没"; note: string };
  /** B2624 克限之星临限注记（同段「但逢克限之星，便是兴灾之日。如限主属木，所忌金星伤克」）：
   *  流年临限之星五行克限主五行（克方视角，natal 难星集为受克方口径的并集补充） */
  keXianStars?: { stars: string[]; limitRuler: string; limitElement: string; palace: string; note: string };
  /** B2620 岁君赶杀注记（L1096「岁君赶杀填命，又会限度，多主倒限」）：刑/压/逼限+难星临限 */
  suijunGansha?: { relation: "刑" | "压" | "逼"; taiSui: string; limitBranch: string; daoxian: boolean; note: string };
  /** B2707 衰旺注记（《通元赋》郑注 L1038 衰旺段）：身命主星流年宫支的十二长生位+
   *  时令五分（原文衰=通行死态）+升殿居垣免衰判定 */
  shengwang?: {
    stars: { star: string; branch: string; stage: string; seasonal: string; verdict: "旺" | "衰" | "免衰（升殿居垣）" | "不记（沐浴）" }[];
    note: string;
  };
  /** B2708 掩蚀冲制注记（《通元赋》郑注 L1038）：①蚀=流年日月遇朔朢（黄经差近似）且躔
   *  命宫日度/月度；②冲=流年星与忌星对宫相克；③制=克身度主/命度主之星——仇难星得冲制反吉 */
  yanchichongzhi?: {
    shi: boolean;
    shiNote: string;
    chongStars: string[];
    zhiStars: string[];
    note: string;
  };
  /** B2709 朝拱夹辅分会引从对守十二字注记（《通元赋》郑注 L1038）：宫级可判十字命中集，
   *  截/漏/岐（度级/结构性）诚实登记未实装 */
  chaogongShierzi?: {
    chars: string[];
    detail: string;
    note: string;
  };
  /** B2711 四元注记（《通元赋》郑注 L1037 四元段）：仁元/寿元/禄元/马元四星流年落强宫与限随 */
  siyuanLiunian?: {
    stars: { yuan: "仁元" | "寿元" | "禄元" | "马元"; star: string; pos: string }[];
    note: string;
  };
  /** B2712 罗计四格流年注记（《通元赋》郑注 L1038-1039）：子午中分五五/乾坤定位拱天庭/
   *  寅申阴阳两关/首尾横天阴阳居正——流年罗计宫位结构判定 */
  luojiSige?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2713 日月坎离+两班向背注记（《通元赋》郑注 L1039） */
  riyueKanli?: {
    kanli: string[];
    xiangbei: string;
    note: string;
  };
  /** B2714 五曜连珠+二星合壁注记（《通元赋》郑注 L1039）：流年五星连珠/日月同宫合壁 */
  lianzhuHebi?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2715 文武两班+君臣庆会注记（《通元赋》郑注 L1039） */
  wenwuJunchen?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2716 守一空一+居三隔三注记（《通元赋》郑注 L1039） */
  shouyiJusan?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2718 四余变格注记（《通元赋》郑注 L1039）：太乙抱蟾/计都朝斗/朝天拱斗/背君朝主 */
  siyuBianGe?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2719 天地清宁+日月丽正注记（《通元赋》郑注 L1039） */
  tiandiQingning?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2720 群星朝北+众曜拱南注记（《通元赋》郑注 L1039） */
  qunbeiZhongnan?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2721 八卦合格/失格注记（《通元赋》郑注 L1039）：开明/通气/既济/鼓舞 vs 否塞/相薄/相射/沉埋 */
  baguaGe?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2722 贵无伤富无耗+格高星困+官福刃雄注记（《通元赋》郑注 L1039） */
  guiFuWuShang?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2723 会三元+月扶斗柄+天经地纬防斗柄注记（《通元赋》郑注 L1039） */
  sanyuanDouBing?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2724 夹吉拱凶近远论+官魁夹命禄马拱身注记（《通元赋》郑注 L1039） */
  jiaJiGongXiong?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2725 日蚀朔月蚀朢+气罗水孛+火逼金龙水溺玉犬注记（《通元赋》郑注 L1039） */
  shiEJiXiong?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2726 勾绞会凶+剑锋四凶+血刃金孛+浮沉土计+飞廉金罗注记（《通元赋》郑注 L1039） */
  shaHuiXiong?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2727 天狗华盖+孤辰寡宿+崇勋爵禄岁驾+刃劫宫+雄雌耗宫注记（《通元赋》郑注 L1039） */
  tiangouHuagai?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2728 杀重总断+华盖紫气天乙荫星+三方有曜+四角无星注记（《通元赋》郑注 L1039） */
  shaZhongSijiao?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2729 妇人纲领（身福为重/坐贵冲贵/淫星守命）+金水桃花骑马注记（《通元赋》郑注 L1039） */
  fuRenGangLing?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2778 四耗侵凌注记（《通元赋》郑注 L1036「福禄相随」段：大小天地四耗守田财二宫+八座空陷→破祖亡家） */
  sihaoQinling?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2780 火罗计孛守四强注记（《通元赋》郑注 L1042：命宫田宅夫妻官禄谓之四强，火罗计孛守此数宫，
   *  或居庙乐或为生恩或化吉曜方为合格；惟宜独行怕相混杂，顺之乃吉逆之为凶；独立至贵，混处灾害；
   *  罗孛交战/计孛夹身必夭折遭刑宪而祸及身） */
  huoLuoJiBeiSiQiang?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2730 天元玉册总束收尾注（《通元赋》末段 L1039——举纲领/细辨盈虚，盘面义=本年通元赋注记 ge 发动计数） */
  tianyuanZongshu?: {
    fired: number;
    total: number;
    geNames: string[];
    detail: string;
    note: string;
  };
  /** B2785 通元赋后段六格注记（郑注 L1072-1074）：官令同岁驾/日月夹命垣·登岁殿/君临帝座·身坐崇勋/
   *  命主得局朝元/太阳引远从近/计罗截断漏星 */
  houduan6?: {
    ge: string[];
    detail: string;
    note: string;
  };
  /** B2706 生杀向背注记（《通元赋》郑注 L1037「向背为贵贱之本」）：流年恩用仇难星相对身命宫的
   *  环向方位——吉星在后相向主贵/凶星在后相向反凶/吉星在前相背反贱/凶星在前相背乃吉 */
  xiangbei?: {
    xiangStars: string[];
    beiStars: string[];
    jiBeiStars: string[];
    mingBranch: string;
    note: string;
  };
  /** B2748 生克义单列注记（通元赋 L1037「大凡诸星，生我者则吉，克我者则凶」）：
   *  流年星五行相对命度主五行——生我者吉/克我者凶单列，与向背（宫位关系）分列 */
  shengke?: {
    shengWoStars: string[];
    keWoStars: string[];
    mingduRuler: string;
    mingduElement: string;
    note: string;
  };
  classic: ClassicCitation;
}

/** 大运流年完整报告 */
export interface QizhengLiunianReport {
  mingduRuler: string;
  mingduElement: string;
  birthYear: number;
  startYear: number;
  endYear: number;
  dayunSteps: QizhengDayunStep[];
  yearly: QizhengLiunianYear[];
  overallScore: number;
  summary: string;
  sources: ClassicCitation[];
}

export interface QizhengLiunianOptions {
  startYear?: number;
  endYear?: number;
  config?: SystemVersionConfig;
  timeline?: TimingPeriod[];
}

const BENEFIC_STARS = new Set(["太阳", "太阴", "木星", "金星", "水星", "紫气"]);
const MALEFIC_STARS = new Set(["火星", "土星", "罗睺", "计都", "月孛"]);

// ★B348 勘误：旧集 {命宫、财帛、官禄、夫妻、迁移、疾厄} 与语料相反——迁移、疾厄
// 系《张果星宗》明文五弱宫，田宅、男女、福德系明文七强宫被漏。
// 语料锚（zhangguo_xingzong.txt）：「强宫者，谓命宫、官禄、田宅、妻妾、男女、
// 福德、财帛」「弱宫者，谓兄弟、奴仆、疾厄、相貌、迁移」；同库
// qizheng_classic_link.ts QI_QIANG 早已按语料实现，两口径矛盾。凡
// 重要宫判定（星迁升降/照垣破垣/流年计分 ±3）统一取七强口径。
export const QI_QIANG_HOUSES = new Set(["命宫", "官禄", "田宅", "夫妻", "男女", "福德", "财帛"]);

// 十二宫顺序（限宫/流年星方位判定用）
const PALACE_ORDER_12 = ["命宫", "财帛", "兄弟", "田宅", "男女", "奴仆", "夫妻", "疾厄", "迁移", "官禄", "福德", "相貌"];

// 限宫照临吉星集（《统论限说》以气孛罗计为恶，余为善星主）
const GOOD_STARS_SET = new Set(["太阳", "太阴", "木星", "金星", "水星", "紫气"]);

// ── 古籍引用库 ──
// B132 校对登记（2026-09，d5168 四库本原文核对）：
//   ① 原 6 处《星命总括》引用章名「大限论/流年论/神煞论」失实——卷上实际结构为
//      28条断例/通关例/论倒限/煞诗二十首/十要等，已按原文逐条替换为 verified_original；
//   ② 《果老星宗》原「限运章」章名失实——实际为 统论限说/流年论/捷见限论，已修正；
//   ③ 「杂曜章」（天刑/文昌）与《天步真原》「岁星篇」、《星命易学》章名待各书原文
//      逐条核证（本次未取到各书全文，维持 paraphrased 标注不臆改）。

const CLASSIC_QUOTES: Record<string, ClassicCitation[]> = {
  limit_sheng: [
    {
      book: "《果老星宗》",
      chapter: "捷见限论（限度互躔生克）",
      quote: "逢生者吉、值剋者凶。……土躔火，火躔土，限至土度必发（火土互生，乃限元受资也）。",
      sourceVerification: "verified_original",
    },
  ],
  limit_ke: [
    {
      book: "《果老星宗》",
      chapter: "捷见限论（限度互躔生克）",
      quote: "土躔木，木躔土，限至土度必死（此谓木土互剋，乃限主被剋也）。",
      sourceVerification: "verified_original",
    },
  ],
  limit_bihe: [
    {
      book: "《星命总括》",
      chapter: "卷上·断例（五行之性）",
      quote: "生我者父母，我生者子孙，克我者官鬼，我克者妻财，比和者同类。",
      sourceVerification: "verified_original",
    },
  ],
  limit_xie: [
    {
      book: "《星命总括》",
      chapter: "卷上·断例（五行之性）",
      quote: "五行相克，便知先者受伤；两曜相生，必是后来泄气。",
      sourceVerification: "verified_original",
    },
  ],
  limit_hao: [
    {
      book: "《果老星宗》",
      chapter: "捷见限论（限度互躔生克）",
      quote: "限主被剋者凶，逢生者吉（限度互躔生克转述：命主克限主，费力可取，先难后易）。",
      sourceVerification: "paraphrased",
    },
  ],
  annual_ji: [
    {
      book: "《果老星宗》",
      chapter: "流年论",
      quote: "如立命于子，木气为难、火罗为恩，若火罗照命限，未可以为凶，乃恩星也，必得意。",
      sourceVerification: "verified_original",
    },
  ],
  annual_xiong: [
    {
      book: "《果老星宗》",
      chapter: "流年论",
      quote: "凶难守照命宫则祸轻，临照限宫则祸重，吉凶亦然。",
      sourceVerification: "verified_original",
    },
  ],
  annual_ping: [
    {
      book: "《果老星宗》",
      chapter: "流年论",
      quote: "流年祸福，必从当生祸福为準，以立命宫为定，方判吉凶。",
      sourceVerification: "verified_original",
    },
  ],
  annual_dong: [
    {
      book: "《果老星宗》",
      chapter: "统论限说",
      quote: "凡一限中见吉凶星同聚，即以入宫先后及逆顺而断吉凶。",
      sourceVerification: "verified_original",
    },
  ],
  shensha_hongluan: [
    {
      book: "《果老星宗》",
      chapter: "流年论",
      quote: "遇红鸾天喜有喜，併阳刃、亡劫、空亡、太岁亦不降福。",
      sourceVerification: "verified_original",
    },
  ],
  shensha_guchen: [
    {
      book: "《星命总括》",
      chapter: "卷上·断例",
      quote: "孤而带寡，妻子难为（原注：男忌孤，女怕寡）。",
      sourceVerification: "verified_original",
    },
  ],
  shensha_tianxing: [
    {
      book: "《果老星宗》",
      chapter: "杂曜章",
      quote: "天刑主刑伤、官非、手术，亦主自律刚直。",
      sourceVerification: "paraphrased",
    },
  ],
  shensha_yima: [
    {
      book: "《星命总括》",
      chapter: "卷上·断例",
      quote: "驿马临官，出祖成家（原注：如申子辰马在寅，命在亥宫上，官禄在寅，必主出祖成家外发矣）。",
      sourceVerification: "verified_original",
    },
  ],
  shensha_taohua: [
    {
      book: "《星命总括》",
      chapter: "卷上·断例",
      quote: "见合不宜见滛（原注：合者阴阳之偶也，若逢水孛争宠，岁君与合限亦然，女人最忌）。",
      sourceVerification: "verified_original",
    },
  ],
  shensha_wenchang: [
    {
      book: "《果老星宗》",
      chapter: "杂曜章",
      quote: "文昌主科甲、文书、印绶，临命则聪明有学。",
      sourceVerification: "paraphrased",
    },
  ],
  shensha_tianyi: [
    {
      book: "《星命总括》",
      chapter: "卷上·断例",
      quote: "坐贵不宜冲贵（原注：如命坐亥，壬癸生人贵在巳，为冲破，一生近贵不得力）；亥为天乙（原注）。",
      sourceVerification: "verified_original",
    },
  ],
  limit_progression: [
    {
      book: "《果老星宗》",
      chapter: "捷见限论（限度互躔生克）",
      quote: "逢生者吉、值剋者凶；互躔互剋，限主受伤（限度运行生克转述）。",
      sourceVerification: "paraphrased",
    },
  ],
};

function pickQuote(
  key: string,
  seed = 0
): ClassicCitation {
  const list = CLASSIC_QUOTES[key] || CLASSIC_QUOTES.annual_ping;
  return list[seed % list.length];
}

// ── 基础工具函数 ──

function normalizeAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}

function getYearGanZhi(year: number): { gan: string; zhi: string; gz: string } {
  // B514 诚实标注：七政流年层为整年聚合（无参照日），保持公历年整口径
  //（与 B487 紫微流年聚合裁定一致）；立春前 34 天窗与八字年柱界差一年，
  // 全链（太岁支/流年神煞/流年干支）同口径自洽。
  const yearIndex = (year - 4) % 60;
  const gan = TIANGAN[(yearIndex % 10 + 10) % 10];
  const zhi = BRANCHES[(yearIndex % 12 + 12) % 12];
  return { gan, zhi, gz: `${gan}${zhi}` };
}

/** 年份 → 六十甲子干支（2026→丙午）。供大限/流年干支一致性消费 */
export function ganzhiOfYear(year: number): string {
  return getYearGanZhi(year).gz;
}

function getEycnRole(starName: string, eycn: EnnYongChouNan): TransitHit["role"] {
  if (starName === eycn.tiStar) return "体";
  if (eycn.enStars.includes(starName)) return "恩";
  if (eycn.yongStars.includes(starName)) return "用";
  if (eycn.chouStars.includes(starName)) return "仇";
  if (eycn.nanStars.includes(starName)) return "难";
  return "平";
}

function relationBetween(elA: string, elB: string): LimitTiyong["relation"] {
  if (elA === elB) return "比和";
  if (ELEMENT_GENERATES_MAP[elA] === elB) return "泄";
  if (ELEMENT_OVERCOMES_MAP[elA] === elB) return "耗";
  if (ELEMENT_GENERATES_MAP[elB] === elA) return "生";
  if (ELEMENT_OVERCOMES_MAP[elB] === elA) return "克";
  return "比和";
}

function getPalaceByBranch(
  chart: AstroChart,
  branch: string
): { palaceName: string; rulerStar: string } | null {
  for (const [name, p] of Object.entries(chart.palaces)) {
    if (p.branchPalace === branch) {
      return { palaceName: name, rulerStar: p.rulerStar };
    }
  }
  return null;
}

function getSeasonFromMonthZhi(monthZhi: string): string {
  if (["寅", "卯", "辰"].includes(monthZhi)) return "春";
  if (["巳", "午", "未"].includes(monthZhi)) return "夏";
  if (["申", "酉", "戌"].includes(monthZhi)) return "秋";
  return "冬";
}

function getSeasonalStrength(monthZhi: string, starName: string): string {
  const el = STAR_ELEMENTS_MAP[starName];
  if (!el) return "平";
  const season = getSeasonFromMonthZhi(monthZhi);
  // B2750：「休」误写「胎」修正（与 processor_natal L314 同源——2026-08-30 三系审计批次21已修主表，
  // 本地历史表此轮同步；本表仅取旺/死两档的 B2707 消费点不受影响，纯数据源一致性修正）
  const matrix: Record<string, Record<string, string>> = {
    春: { 木: "旺", 火: "相", 土: "死", 金: "囚", 水: "休" },
    夏: { 火: "旺", 土: "相", 金: "死", 水: "囚", 木: "休" },
    秋: { 金: "旺", 水: "相", 木: "死", 火: "囚", 土: "休" },
    冬: { 水: "旺", 木: "相", 火: "死", 土: "囚", 金: "休" },
  };
  return matrix[season]?.[el] || "平";
}

function starPowerFromChart(
  chart: AstroChart,
  starName: string
): { power: number; note: string } {
  const star = chart.stars[starName];
  const sp: StarPower | undefined = chart.starPowers?.[starName];
  if (sp) {
    return { power: Math.round(sp.totalPower), note: sp.breakdown };
  }
  if (!star) return { power: 50, note: "无星曜数据" };
  let power = 50;
  if (star.brightness === "明") power += 15;
  else if (star.brightness === "暗") power -= 15;
  else power += 0;
  if (star.isRetrograde) power -= 10;
  const ss = chart.seasonalStrength?.[starName];
  if (ss === "旺" || ss === "相") power += 10;
  else if (ss === "死" || ss === "囚") power -= 10;
  power = Math.max(5, Math.min(100, power));
  return { power, note: `亮度${star.brightness}，四时${ss || "平"}` };
}

// ── 七政四余流曜位置与事件推断辅助 ──

const ALL_STAR_NAMES = ["太阳", "太阴", "金星", "木星", "水星", "火星", "土星", "罗睺", "计都", "紫气", "月孛"];

/** 从地支推十二宫名 */
function getDerivedHouseFromBranch(chart: AstroChart, branch: string): string {
  const palace = getPalaceByBranch(chart, branch);
  return palace?.palaceName || branch;
}

/** 由季节强度与亮度推算综合亮度描述 */
function getComprehensiveBrightness(chart: AstroChart, starName: string): string {
  const star = chart.stars[starName];
  if (!star) return "无数据";
  const seasonalStr = chart.seasonalStrength?.[starName] || "平";
  if (seasonalStr === "旺" || star.brightness === "明") return "明亮";
  if (seasonalStr === "死" || star.brightness === "暗") return "暗弱";
  return star.brightness === "半" ? "半明" : "平";
}

/** 计算限内所有七政四余流曜位置 */
function computeAllStarPositions(
  chart: AstroChart,
  limitBranch: string
): { star: string; palace: string; brightness: string }[] {
  const result: { star: string; palace: string; brightness: string }[] = [];
  for (const starName of ALL_STAR_NAMES) {
    const star = chart.stars[starName];
    const branch = star?.branchPalace || "";
    const derivedHouse = branch ? getDerivedHouseFromBranch(chart, branch) : "未知";
    const brightness = getComprehensiveBrightness(chart, starName);
    result.push({ star: starName, palace: `${derivedHouse}(${branch})`, brightness });
  }
  return result;
}

/** 从恩用仇难构建矩阵摘要 */
function buildEycnMatrix(eycn: EnnYongChouNan): {
  enStar: string; yongStar: string; chouStar: string; nanStar: string;
} {
  return {
    enStar: eycn.enStars.join("、") || "无",
    yongStar: eycn.yongStars.join("、") || "无",
    chouStar: eycn.chouStars.join("、") || "无",
    nanStar: eycn.nanStars.join("、") || "无",
  };
}

/** 本命星曜与流年星曜宫位比较 */
function computeStarComparison(
  chart: AstroChart,
  transitChart: AnnualTransitChart
): { star: string; natalPalace: string; currentPalace: string; change: "升" | "降" | "平" }[] {
  const result: { star: string; natalPalace: string; currentPalace: string; change: "升" | "降" | "平" }[] = [];
  for (const starName of ALL_STAR_NAMES) {
    const natalStar = chart.stars[starName];
    const natalHouse = natalStar?.derivedHouse || "未知";
    const transitStar = transitChart.transitStars[starName];
    const currentHouse = transitStar?.derivedHouseHit || "未知";
    let change: "升" | "降" | "平" = "平";
    if (QI_QIANG_HOUSES.has(currentHouse) && !QI_QIANG_HOUSES.has(natalHouse)) change = "升";
    else if (!QI_QIANG_HOUSES.has(currentHouse) && QI_QIANG_HOUSES.has(natalHouse)) change = "降";
    result.push({ star: starName, natalPalace: natalHouse, currentPalace: currentHouse, change });
  }
  return result;
}

/** 基于流曜组合的事件推断 */
function computeEventPredictions(
  chart: AstroChart,
  transitChart: AnnualTransitChart
): { domain: string; probability: "高" | "中" | "低"; description: string }[] {
  const predictions: { domain: string; probability: "高" | "中" | "低"; description: string }[] = [];
  const sunTransit = transitChart.transitStars["太阳"];
  const moonTransit = transitChart.transitStars["太阴"];
  const marsTransit = transitChart.transitStars["火星"];
  const saturnTransit = transitChart.transitStars["土星"];
  const jupiterTransit = transitChart.transitStars["木星"];

  // 太阳入命度：事业有利（B2529 状态联动：入庙宫注记「入庙，吉倍」——语证入庙歌；
  //   太阳无度级怒宿语证（论怒段仅五星），怒宿降档不适用于太阳——红线 4 无据不臆造）
  const sunMiao = isInMiaoPalace("太阳", transitChart.taiSuiBranch, "rumiao") || isInMiaoPalace("太阳", transitChart.taiSuiBranch, "chengwang");
  const sunStateNote = sunMiao ? "（太阳入庙，吉倍）" : "";
  if (sunTransit?.derivedHouseHit === "命宫") {
    predictions.push({ domain: "事业", probability: "高", description: `太阳入命宫，事业运旺，得贵人扶持，宜主动进取${sunStateNote}` });
  } else if (sunTransit?.derivedHouseHit === "官禄") {
    predictions.push({ domain: "事业", probability: "高", description: `太阳入官禄宫，升迁有望，事业显达${sunStateNote}` });
  } else if (sunTransit?.derivedHouseHit === "迁移") {
    predictions.push({ domain: "事业", probability: "中", description: `太阳入迁移宫，利于外出发展、拓展事业${sunStateNote}` });
  }

  // 太阴入夫妻宫：感情变化
  if (moonTransit?.derivedHouseHit === "夫妻") {
    predictions.push({ domain: "感情", probability: "高", description: "太阴入夫妻宫，感情活跃，婚姻有利变化" });
  } else if (moonTransit?.derivedHouseHit === "命宫") {
    predictions.push({ domain: "感情", probability: "中", description: "太阴入命宫，情感敏感，人际关系活跃" });
  }

  // 火星/土星入命：健康注意
  const marsNu = marsTransit ? isInXingduNu("火星", marsTransit.longitude) : false;
  const saturnNu = saturnTransit ? isInXingduNu("土星", saturnTransit.longitude) : false;
  const maleNuNote = (marsNu || saturnNu) ? "（凶星躔怒宿，灾象加重）" : "";
  if (marsTransit?.derivedHouseHit === "命宫" || saturnTransit?.derivedHouseHit === "命宫") {
    predictions.push({ domain: "健康", probability: "高", description: `火/土星入命宫，健康需注意，宜谨慎作息${maleNuNote}` });
  } else if (marsTransit?.derivedHouseHit === "疾厄" || saturnTransit?.derivedHouseHit === "疾厄") {
    predictions.push({ domain: "健康", probability: (marsNu || saturnNu) ? "高" : "中", description: `火/土星入疾厄宫，旧疾复发或体力透支，宜调养${maleNuNote}` });
  }

  // 木星入财帛宫：财运亨通
  const jupiterNu = jupiterTransit ? isInXingduNu("木星", jupiterTransit.longitude) : false;
  const jupiterMiao = isInMiaoPalace("木星", transitChart.taiSuiBranch, "rumiao") || isInMiaoPalace("木星", transitChart.taiSuiBranch, "chengwang");
  const jupiterNote = jupiterNu ? "（木星躔怒宿，财气受损，吉减）" : jupiterMiao ? "（木星入庙，吉倍）" : "";
  if (jupiterTransit?.derivedHouseHit === "财帛") {
    predictions.push({ domain: "财运", probability: jupiterNu ? "中" : "高", description: `木星入财帛宫，财运亨通，宜把握投资机会${jupiterNote}` });
  } else if (jupiterTransit?.derivedHouseHit === "命宫") {
    predictions.push({ domain: "财运", probability: "中", description: `木星入命宫，整体运势上扬，财禄渐丰${jupiterNote}` });
  } else if (jupiterTransit?.derivedHouseHit === "官禄") {
    predictions.push({ domain: "财运", probability: "中", description: `木星入官禄宫，事业带财，以正财为主${jupiterNote}` });
  }

  // 太阴入疾厄宫
  if (moonTransit?.derivedHouseHit === "疾厄") {
    predictions.push({ domain: "健康", probability: "低", description: "太阴入疾厄宫，情绪波动影响健康，宜调节心态" });
  }

  // 紫气/月孛特殊星曜
  const ziqiTransit = transitChart.transitStars["紫气"];
  if (ziqiTransit?.derivedHouseHit === "命宫") {
    predictions.push({ domain: "学业", probability: "中", description: "紫气入命宫，利于学识进修、技艺提升" });
  }
  const yueboTransit = transitChart.transitStars["月孛"];
  if (yueboTransit?.derivedHouseHit === "夫妻") {
    predictions.push({ domain: "感情", probability: "低", description: "月孛入夫妻宫，感情纠葛增多，宜理性对待" });
  }

  const probOrder = { "高": 3, "中": 2, "低": 1 };
  return predictions.sort((a, b) => (probOrder[b.probability] ?? 0) - (probOrder[a.probability] ?? 0));
}

/** 将神煞列表转换为增强版（含推算依据与吉凶效果描述） */
function buildShenshaDetailed(shenshaList: QizhengShensha[]): { name: string; basis: string; effect: string }[] {
  const basisMap: Record<string, string> = {
    "红鸾": "以年支起卯逆行推算",
    "天喜": "红鸾对冲之支",
    "孤辰": "按年支三合局推算",
    "寡宿": "按年支三合局推算",
    "天刑": "以月支起酉顺行推算",
    "天姚": "以月支起丑逆行推算",
    "驿马": "以年支三合局冲支推算",
    "桃花": "以年支三合局推算",
    "文昌": "以日干查表推算",
    "劫煞": "以年支三合局推算",
    "天乙贵人": "以日干查表推算",
    "血刃": "驾后神煞：子年加戌逆数至生年（《张果星宗》驾后神煞歌）",
    "浮沉": "驾后神煞：戌起子年逆数（与血刃/天解同宫共断）",
    "天解": "驾后神煞：戌起子年逆数（解难之宫）",
    "天哭": "驾后神煞：子年加午逆数至生年",
    "披头": "驾后神煞：子年加辰逆数至生年",
  };
  const effectMap: Record<string, string> = {
    "auspicious": "吉",
    "inauspicious": "凶",
    "neutral": "中性",
  };
  return shenshaList.map((s) => ({
    name: s.name,
    // B4002：依据缺表 ⇒ 标「未收录依据」（“传统神煞推算”听起来像有据，实际什么都没说）
    basis: basisMap[s.name] ?? "未收录依据（该神煞暂无出处条目）",
    effect: `${effectMap[s.type] ?? "吉凶未收录"}：${s.description}`,
  }));
}

// ── 七政四余神煞计算 ──

/**
 * 果老行年小限（B642 实装）——《星学大成》L1193-1195 逐字：
 * 「要识星行祸福时　须在流年位上推　起于东出常为例　一宫一岁逆移之　
 *   交来每遇生日后　不问阴阳总若斯」+注「自一岁从命宫起逆行一年移一宫，
 *   遇生日即交也，不论男女皆同，行所行之宫但只看其宫内有何星照临而消息祸福」。
 * 规则：1 岁起命宫，逆行一年一宫（不分阴阳男女）；生日交按周岁简化
 * （诚实注记：日粒度交限未按生日精确切分，限内生日前后同支）。
 * 同名异法分野（B628 法）：紫微小限（安身主起宫按性别不同）为另一体系，不混装。
 * 诚实注记：阳九限（L1191「命宫坐一岁二年财帛逐年临只待平期二十五移入限中」）
 * 宫序仅明文两宫，全序不足定，登记待办不臆造。
 */
export function calculateXingnianXiaoxian(mingBranch: string, age: number): string {
  if (age < 1) return mingBranch; // 0 岁/无岁按命宫本位
  const idx = BRANCHES.indexOf(mingBranch);
  if (idx < 0) return mingBranch;
  return BRANCHES[(((idx - (age - 1)) % 12) + 12) % 12];
}

/**
 * 限遇空亡判定（B645 实装，评分接线待真值标定）——《星学大成》L723-725 逐字：
 * 「坐命行限遇空亡——立身立命空亡中坐，福不见福，祸不见祸；马遇空亡奔波到老，
 *   禄入空亡终身僧道，妻入空亡一妻难保，奴入空亡自防自扫，贵入空亡少离褪褓，
 *   财落空亡财帛自耗」+「空亡隂怕阳空，阳怕隂空，前后最验」。
 * 核心应期机制：限宫落空亡则吉凶效应俱减（福不见福祸不见祸）；
 * 空亡基准：七政系用生年旬空（年柱旬空，同 B604 xunkong 体系）。
 * 不接评分：限宫空亡减效改变全流年分值，待真值命例标定衰减系数（B521/B641 模式）。
 */
export function isKongwangLimit(limitBranch: string, yearGan: string, yearZhi: string): boolean {
  // 复用八字旬空体系（B640 双计算器教训：与 getGanzhiEmpty 全等同源，防漂移）
  return getGanzhiEmpty(yearGan, yearZhi).includes(limitBranch);
}

/** 神煞落宫参照（B303：驾前/驾后流年神煞以落命限所临之地为应） */
export interface QizhengShenshaCtx {
  mingBranch?: string;    // 本命命宫支
  shenBranch?: string;    // 身宫支（若有）
  limitBranch?: string;   // 当前大限宫支
  xiaoxianBranch?: string; // 小限支（若有）
}

export function calculateQizhengShensha(
  chart: AstroChart,
  year: number,
  ctx?: QizhengShenshaCtx
): QizhengShensha[] {
  const bz = chart.bazi;
  if (!bz) return [];

  const natalYearZhi = bz.year.zhi;
  const monthZhi = bz.month.zhi;
  const dayGan = bz.day.gan;
  const yearZhi = getYearGanZhi(year).zhi;
  const taiSuiZhiIdx = BRANCHES.indexOf(yearZhi);

  const { guchen, guasu } = getGuchenGuasu(natalYearZhi);
  const { tianxing, tianyao } = getTianxingTianyao(monthZhi);
  const hongluan = HONGLUAN_TABLE[yearZhi];
  const tianxi = CLASH_MAP[hongluan];
  const yima = getYimaBranch(natalYearZhi);
  const taohua = getTaohuaBranch(natalYearZhi);
  const jiesha = getJieshaBranch(natalYearZhi);
  const wenchang = getWenchangBranch(dayGan);
  const tianyi = getTianyiNobles(dayGan);

  const candidates: {
    name: string;
    type: QizhengShensha["type"];
    branch: string;
    baseEffect: number;
    /** B303：随流年支移动的驾前/驾后神煞，须落命限所临之地方为应（见结果循环注） */
    flowAnchored?: boolean;
    desc: (relation: QizhengShensha["relation"], house: string) => string;
  }[] = [
    {
      name: "红鸾",
      type: "auspicious",
      branch: hongluan,
      baseEffect: 4,
      desc: (r, h) =>
        r === "临"
          ? `红鸾临${h}，主婚嫁喜庆、姻缘成就`
          : r === "冲"
          ? `红鸾冲${h}，感情变动、喜事临门`
          : `红鸾照${h}，人缘桃花活跃`,
    },
    {
      name: "天喜",
      type: "auspicious",
      branch: tianxi,
      baseEffect: 3,
      desc: (r, h) =>
        r === "临"
          ? `天喜临${h}，主添丁纳福、心情愉悦`
          : `天喜照${h}，喜庆之事可期`,
    },
    {
      name: "孤辰",
      type: "inauspicious",
      branch: guchen,
      baseEffect: -3,
      desc: (r, h) =>
        r === "临"
          ? `孤辰临${h}，主孤独少助、六亲缘薄`
          : r === "冲"
          ? `孤辰冲${h}，人际疏离、易感寂寞`
          : `孤辰照${h}，性情清高、少助力`,
    },
    {
      name: "寡宿",
      type: "inauspicious",
      branch: guasu,
      baseEffect: -3,
      desc: (r, h) =>
        r === "临"
          ? `寡宿临${h}，主晚婚或感情清冷`
          : `寡宿照${h}，婚姻宜迟、独处为多`,
    },
    {
      name: "天刑",
      type: "inauspicious",
      branch: tianxing,
      baseEffect: -4,
      desc: (r, h) =>
        r === "临"
          ? `天刑临${h}，防刑伤、官非、手术`
          : r === "冲"
          ? `天刑冲${h}，突发刑克、谨守法规`
          : `天刑照${h}，约束加重、宜自律`,
    },
    {
      name: "天姚",
      type: "neutral",
      branch: tianyao,
      baseEffect: 0,
      desc: (r, h) =>
        r === "临"
          ? `天姚临${h}，风流多情、才艺显露`
          : `天姚照${h}，感情纠葛或艺术灵感`,
    },
    {
      name: "驿马",
      type: "neutral",
      branch: yima,
      baseEffect: 0,
      desc: (r, h) =>
        r === "临"
          ? `驿马临${h}，主迁移变动、奔波远行`
          : r === "冲"
          ? `驿马冲${h}，变动加剧、出行频繁`
          : `驿马照${h}，动中得机`,
    },
    {
      name: "桃花",
      type: "auspicious",
      branch: taohua,
      baseEffect: 2,
      desc: (r, h) =>
        r === "临"
          ? `桃花临${h}，人缘畅旺、感情活跃`
          : r === "冲"
          ? `桃花冲${h}，感情波动、异性缘来去`
          : `桃花照${h}，社交得利`,
    },
    {
      name: "文昌",
      type: "auspicious",
      branch: wenchang,
      baseEffect: 3,
      desc: (r, h) =>
        r === "临"
          ? `文昌临${h}，利于文书、考试、签约`
          : `文昌照${h}，才思敏捷`,
    },
    {
      name: "劫煞",
      type: "inauspicious",
      branch: jiesha,
      baseEffect: -3,
      desc: (r, h) =>
        r === "临"
          ? `劫煞临${h}，防突发破财、盗骗是非`
          : r === "冲"
          ? `劫煞冲${h}，意外波折、谨守财物`
          : `劫煞照${h}，小有阻滞`,
    },
    ...tianyi.map((br) => ({
      name: "天乙贵人",
      type: "auspicious" as const,
      branch: br,
      baseEffect: 4,
      desc: (r: QizhengShensha["relation"], h: string) =>
        r === "临"
          ? `天乙贵人临${h}，逢凶化吉、贵人扶持`
          : `天乙贵人照${h}，暗中得助`,
    })),
    // ── 驾前神煞 12 位（B93 补全：《张果星宗》「驾前神杀歌，以年顺数」） ──
    // 太岁宫为流年支本位，顺数 12 宫：太岁剑锋伏尸 / 天空 / 丧门地雌孝服 /
    // 贯索勾神 / 官符五鬼飞符 / 死符小耗月德 / 岁破大耗阑干 / 暴败天厄 /
    // 白虎天雄 / 天德绞杀卷舌 / 吊客天狗 / 病符蓦越
    // developer_note：每宫取主煞名入表（剑锋/伏尸/地雌/五鬼/飞符等副煞不单列），
    // 吉凶语义按古籍歌诀（月德/天德吉，余以凶/中性计）。
    ...Array.from({ length: 12 }, (_, i) => {
      const branch = BRANCHES[((taiSuiZhiIdx + i) % 12 + 12) % 12];
      const jiaQian = [
        { name: "太岁", type: "inauspicious", eff: -4, d: "太岁临，流年值太岁，动中求稳；视与命限有情无情" },
        { name: "天空", type: "inauspicious", eff: -3, d: "天空临，防虚耗落空" },
        { name: "丧门", type: "inauspicious", eff: -4, d: "丧门临命限，孝服悲伤之象" },
        { name: "贯索", type: "inauspicious", eff: -3, d: "贯索临命限，防纠缠束缚" },
        { name: "官符", type: "inauspicious", eff: -3, d: "官符临命限，防口舌官非" },
        { name: "死符", type: "inauspicious", eff: -3, d: "死符临命限，身心疲惫之象" },
        { name: "岁破", type: "inauspicious", eff: -4, d: "岁破临命限（大耗），防破财损耗" },
        { name: "暴败", type: "inauspicious", eff: -3, d: "暴败临命限（天厄），防骤发之灾" },
        { name: "白虎", type: "inauspicious", eff: -4, d: "白虎临命限（天雄），防刑伤血光" },
        { name: "天德", type: "auspicious", eff: 4, d: "天德临命限，逢凶化吉、贵人解厄" },
        { name: "吊客", type: "inauspicious", eff: -3, d: "吊客临命限（天狗），防吊丧之扰" },
        { name: "病符", type: "inauspicious", eff: -3, d: "病符临命限（蓦越），防疾病缠身" },
      ][i];
      return {
        name: jiaQian.name,
        type: jiaQian.type as "auspicious" | "inauspicious" | "neutral",
        branch,
        baseEffect: jiaQian.eff,
        flowAnchored: true as const,
        desc: (r: QizhengShensha["relation"], h: string) =>
          r === "临"
            ? `${jiaQian.name}临${h}，${jiaQian.d}`
            : r === "冲"
            ? `${jiaQian.name}冲${h}，冲煞之应`
            : `${jiaQian.name}照${h}`,
      };
    }),
    // ── 驾后神煞 5 位（B273 补全：《张果星宗》驾后神煞歌「以年逆数：子年红鸾卯为首，
    // 天喜对宫在于酉。血刃浮沈及解神，戌上分明牢掣肘。天哭还从午上寻，披头更向辰宫究」；
    // 地支吉凶星例 12 支横取表互证：血刃/浮沉/天解三表逐位同=戌起子年逆数（三煞同宫共断）、
    // 天哭午起逆、披头辰起逆；《星学大成》@21560 明文「血刃以子年加戌逆数」「天哭以子年加午逆数」「披头以子年加辰逆数」三源一致） ──
    ...([
      { name: "血刃", type: "inauspicious", off: 10, eff: -3, d: "血刃临，防血光刑伤" },
      { name: "浮沉", type: "inauspicious", off: 10, eff: -2, d: "浮沉临，防溺没起伏" },
      { name: "天解", type: "auspicious", off: 10, eff: 3, d: "天解临，凶中得解" },
      { name: "天哭", type: "inauspicious", off: 6, eff: -2, d: "天哭临，防哭泣孝服" },
      { name: "披头", type: "inauspicious", off: 4, eff: -2, d: "披头临，孝服悲凄之象" },
    ] as const).map((jiaHou) => ({
      name: jiaHou.name,
      type: jiaHou.type,
      branch: BRANCHES[((jiaHou.off - taiSuiZhiIdx) % 12 + 12) % 12],
      baseEffect: jiaHou.eff,
      flowAnchored: true as const,
      desc: (r: QizhengShensha["relation"], h: string) =>
        r === "临" ? `${jiaHou.name}临${h}，${jiaHou.d}` : r === "冲" ? `${jiaHou.name}冲${h}，凶象动而应` : `${jiaHou.name}照${h}`,
    })),
    // B451：张果星宗卷三月建六神（月廉/月杀/天耗/地耗/月符/注受）——按本命月支取，
    // 例表未附吉凶注，零评分存目（effect 0/neutral），不参与效价扰动
    ...getZhangguoYueshen(monthZhi).map((ys) => ({
      name: ys.name,
      type: "neutral" as const,
      branch: ys.branch,
      baseEffect: 0,
      flowAnchored: false as const,
      desc: (r: QizhengShensha["relation"], h: string) =>
        r === "临" ? `${ys.name}临${h}（星宗月建神煞，例表未附吉凶注，存目）` : `${ys.name}照${h}（存目）`,
    })),
  ];

  // B303 神煞落宫为应（《果老星宗·流年论》语料锚）：
  // 「有丧门、白虎守命限，则有孝服」「从命限所临之地，流年星辰吉凶以定祸福」
  // 「太岁守命限……止从纳音生克与命宫限度有情无情冲守」——驾前/驾后流年神煞
  // 须落在命限（命宫/大限宫）所在之地（或冲照）方起作用。旧实现以流年支自比
  // （太岁恒临 −4、岁破恒冲 −3），年年固定 −7 起，为结构性效价偏差，
  // 与语料「从命限所临之地」相悖。本命固定神煞（红鸾天喜孤辰等）仍按流年引动。
  // 补充口径：①「限」指大限宫，身宫不入参照（语料言「命限」不言身宫）；
  // ②「有偏有正，正则必祸，偏则无妨」——正垣临为全效，冲照为偏减半；
  // ③「当生有一恩照则吉」——本命恩用星守命宫时凶煞减半（制化解厄，developer_note）。
  const mingBranchCtx = ctx?.mingBranch ?? chart.palaces?.["命宫"]?.branchPalace ?? "";
  const targets = [mingBranchCtx, ctx?.limitBranch]
    .filter((b): b is string => !!b);
  const clashTargets = targets.map((b) => CLASH_MAP[b]).filter(Boolean);
  // 恩用制化：本命恩用星守照命宫（本宫/对照/三合）——语料③「当生有一恩照则吉」
  // 仅对本命盘生效：ctx 注入的非本命命宫（合成检验用）不启用制化。
  const natalMingBranch = chart.palaces?.["命宫"]?.branchPalace ?? "";
  const guardApplies = !mingBranchCtx || mingBranchCtx === natalMingBranch;
  let enYongGuard = false;
  if (chart.ennYongChouNan) {
    const guard = [...chart.ennYongChouNan.enStars, ...chart.ennYongChouNan.yongStars];
    // 星位 palaceName 为地支宫（如 "子"，见 types.ts StarPosition），先映射为十二宫名再判照位
    const branchToPalace = new Map<string, string>();
    for (const [name, p] of Object.entries(chart.palaces ?? {})) branchToPalace.set(p.branchPalace ?? "", name);
    const mingIdx = PALACE_ORDER_12.indexOf("命宫");
    for (const s of guard) {
      const palace = branchToPalace.get(chart.stars?.[s]?.palaceName ?? "");
      if (!palace) continue;
      const idx = PALACE_ORDER_12.indexOf(palace);
      if (idx < 0) continue;
      const diff = ((idx - mingIdx) % 12 + 12) % 12;
      if (diff === 0 || diff === 6 || diff === 4 || diff === 8) {
        enYongGuard = true;
        break;
      }
    }
  }

  const results: QizhengShensha[] = [];
  for (const c of candidates) {
    // B3967：神煞落支未解析（年支/日干缺表）⇒ 不落此煞（否则会以空支参与“临/冲”比较）
    if (!c.branch) continue;
    const relation = branchRelation(yearZhi, c.branch);
    const palace = getPalaceByBranch(chart, c.branch);
    const derivedHouse = palace?.palaceName || "未知";
    let effect = 0;
    let dispRel: QizhengShensha["relation"] = relation;
    if (c.flowAnchored) {
      const onTarget = targets.includes(c.branch);
      const clashTarget = clashTargets.includes(c.branch);
      if (!onTarget && !clashTarget) continue; // 不落命限所临之地，不为应
      effect = onTarget ? c.baseEffect : Math.round(c.baseEffect * 0.5);
      // 恩用制化：凶煞减半（吉煞不减——贵人天德本为解厄而设）
      if (enYongGuard && guardApplies && effect < 0) effect = Math.round(effect * 0.5);
      dispRel = onTarget ? "临" : "冲";
    } else {
      if (relation === "无") continue;
      if (relation === "临") effect = c.baseEffect;
      else if (relation === "冲") effect = Math.round(c.baseEffect * 0.8);
      else effect = Math.round(Math.abs(c.baseEffect) * 0.3) * Math.sign(c.baseEffect || 1);
    }
    results.push({
      name: c.name,
      type: c.type,
      branch: c.branch,
      derivedHouse,
      relation: dispRel,
      description: c.desc(dispRel, derivedHouse),
      effect,
    });
  }

  return results.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}

// ── 大限分析 ──

/**
 * B3365：限运神煞·逐年构建（空中空/太岁冲/鬼见鬼/三灭关/煞迭煞）
 * 此前（B3360/62/63/64）只用限段首年干支与流年星，逐年滚动后每年各自成注。
 */
function buildXianNotesForYear(
  chart: AstroChart,
  period: TimingPeriod,
  birthYear: number,
  year: number,
): XianShenshaNote[] {
  const natalGZ = `${(chart as unknown as { bazi?: { year?: { gan?: string; zhi?: string } } }).bazi?.year?.gan ?? ''}${(chart as unknown as { bazi?: { year?: { gan?: string; zhi?: string } } }).bazi?.year?.zhi ?? ''}`;
  const liunianGZ = ganzhiOfYear(year);
  const mingDuEl = starElementOf(chart.mingDuRuler); // B3958
  const limitEycnLocal = calculateEnnYongChouNan(chart.mingDuRuler);
  const out = buildXianShenshaForPeriod({
    mingGong: chart.mingGongName, shenGong: chart.shenGongName,
    limitGong: period.palaceName, natalGanzhi: natalGZ, liunianGanzhi: liunianGZ,
  });
  out.push(...assessGuiJianGui({
    mingDuEl, limitGong: period.palaceName,
    transitStars: (() => {
      try {
        const t = calculateAnnualTransitChart(year, chart);
        return Object.fromEntries(Object.entries(t.transitStars).map(([k, v]) => [k, { branchPalace: v.branchPalace }]));
      } catch { return {}; }
    })(),
  }));
  out.push(...assessSanMieGuan({
    guan: judgeSanGuan(year - birthYear + 1, period.startAge, period.endAge) ?? '初关',
    limitGong: period.palaceName,
    shaStars: [...new Set([...(limitEycnLocal.nanStars ?? []), ...(limitEycnLocal.chouStars ?? [])])]
      .filter((n) => !!n && !!chart.stars[n] && chart.stars[n].derivedHouse === period.palaceName),
  }));
  out.push(...assessShaDieSha({
    limitGong: period.palaceName,
    natalYearZhi: natalGZ[1] ?? '',
    liunianYearZhi: liunianGZ[1] ?? '',
    extraSha: ['劫煞', '羊刃'].filter((s) => !!chart.stars[s] && chart.stars[s].derivedHouse === period.palaceName),
  }));
  return out;
}
function buildDayunStep(
  chart: AstroChart,
  period: TimingPeriod,
  birthYear: number
): QizhengDayunStep {
  const tiyong = calculateLimitTiyong(chart, period);
  const palaceEntry = chart.palaces[period.palaceName];
  const branch = palaceEntry?.branchPalace || "";
  const limitRuler = tiyong.limitRuler;
  const limitElement = starElementOf(limitRuler); // B3958
  const mingduRuler = chart.mingDuRuler;
  const mingduElement = starElementOf(mingduRuler); // B3958

  // 大限行进后的命度主星：以限度所躔宿度之主星为 progressed 命度主
  const progressedMingduRuler = calculateProgressedMingduRuler(period);
  const progressedMingduElement = starElementOf(progressedMingduRuler); // B3958

  // 以限主为体重新计算恩用仇难
  const limitEycn = calculateEnnYongChouNan(limitRuler);

  // 入限星曜力量变化
  const starsInLimit: QizhengDayunStep["starsInLimit"] = [];
  for (const [starName, star] of Object.entries(chart.stars)) {
    if (star.derivedHouse !== period.palaceName) continue;
    const role = getEycnRole(starName, chart.ennYongChouNan || calculateEnnYongChouNan(mingduRuler));
    const { power, note } = starPowerFromChart(chart, starName);
    let roleNote = "";
    if (role === "恩") roleNote = "恩星入限，得生扶之力";
    else if (role === "用") roleNote = "用星入限，同气相助";
    else if (role === "仇") roleNote = "仇星入限，多有克伐";
    else if (role === "难") roleNote = "难星入限，阻滞难免";
    else if (role === "体") roleNote = "命度主星入限，本气发动";
    starsInLimit.push({
      star: starName,
      role,
      brightness: star.brightness,
      power,
      note: `${note}。${roleNote}`,
    });
  }
  starsInLimit.sort((a, b) => b.power - a.power);

  let quoteKey = "limit_bihe";
  if (tiyong.relation === "生") quoteKey = "limit_sheng";
  else if (tiyong.relation === "克") quoteKey = "limit_ke";
  else if (tiyong.relation === "泄") quoteKey = "limit_xie";
  else if (tiyong.relation === "耗") quoteKey = "limit_hao";

  return {
    palace: period.palaceName,
    branch,
    startAge: period.startAge,
    endAge: period.endAge,
    startYear: birthYear + period.startAge - 1,
    endYear: birthYear + period.endAge - 1,
    // B514：大限干支改年柱锚定（虚岁一之太岁=出生年柱；旧公历年整直推在
    // 立春前出生（1/1~立春段）者虚岁一标注与八字年柱错位一年）。锚缺失时回退旧口径。
    ganzhi: ((): string => {
      const anchor = chart.bazi?.year?.ganzhi;
      if (anchor) {
        // B514：非整数 startAge（洞微限线小数岁）取 floor 归到限首所在虚岁；
        // 旧口径对小数岁产生 undefined 干支（NaN 索引）。
        const startAgeInt = Math.floor(period.startAge);
        return get60Ganzhi((findGanzhiIndex(anchor) + startAgeInt - 1) % 60);
      }
      return ganzhiOfYear(birthYear + Math.floor(period.startAge) - 1);
    })(),
    limitRuler,
    limitElement,
    mingduRuler,
    mingduElement,
    progressedMingduRuler,
    progressedMingduElement,
    relation: tiyong.relation,
    relationText: `${limitRuler}(${limitElement})对${mingduRuler}(${mingduElement})呈${tiyong.relation}关系；限中命度主转为${progressedMingduRuler}(${progressedMingduElement})`,
    score: tiyong.score,
    analysis: tiyong.analysis.overall,
    limitEycn,
    starsInLimit,
    allStarPositions: computeAllStarPositions(chart, branch),
    eycnMatrix: buildEycnMatrix(limitEycn),
    // B1891：统论限说限段注记（单段调用 B1887 引擎）+ 十忌照录
    xianlunNotes: assessXianlun(chart, [{
      startAge: period.startAge, endAge: period.endAge, palaceName: period.palaceName,
    }]),
    // B3360/62/63/64 → B3365：限运神煞（限段首年汇总 + 逐年滚动）
    xianShenshaNotes: buildXianNotesForYear(chart, period, birthYear, birthYear + Math.floor(period.startAge) - 1),
    xianShenshaByYear: Array.from({ length: Math.max(0, Math.round(period.endAge - period.startAge) + 1) }, (_, i) => {
      const y = birthYear + Math.floor(period.startAge) - 1 + i;
      return { year: y, notes: buildXianNotesForYear(chart, period, birthYear, y) };
    }).filter((x) => x.notes.length > 0),
    daoxianNotes: assessTaiyinDaoxian({ mingDuName: chart.mingDuName, limitPalace: period.palaceName }),
    zhushiClauses: ZHUSHI,
    classic: pickQuote(quoteKey, period.startAge),
  };
}

// ── 流年分析 ──

function analyzeTransitHits(
  chart: AstroChart,
  transitChart: AnnualTransitChart
): { hits: TransitHit[]; summary: string } {
  const hits: TransitHit[] = [];
  const eycn = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
  const houseMap: Record<string, string[]> = {};

  for (const [starName, pos] of Object.entries(transitChart.transitStars)) {
    const derivedHouse = pos.derivedHouseHit || "未知";
    if (!houseMap[derivedHouse]) houseMap[derivedHouse] = [];
    houseMap[derivedHouse].push(starName);

    let effect: TransitHit["effect"] = "neutral";
    let note = `${starName}入${derivedHouse}`;
    const role = getEycnRole(starName, eycn);

    // B303 恩用仇难优先（《果老星宗·流年论》语料锚，原文见 CLASSIC_QUOTES.annual_ji）：
    // 「切不可一例以火罗计孛为凶星，以木气金水土为善星」
    // 「如立命于子，木气为难、火罗为恩，若火罗照命限，未可以为凶，乃恩星也，必得意」
    // 「如当生有一恩照则吉」——恩用星不因星性属凶而转凶，仇难星不因星性属吉而转吉。
    // 旧实现先按吉凶星性预判（凶星入要宫即判凶）、恩用仅在非凶时翻吉，致火星/罗睺等
    // 恩星照命限仍判凶，与语料明文相反，为「几乎无吉」的主因。
    if (role === "恩" || role === "用") {
      effect = "auspicious";
      note += `，为${role}星（恩用照临必得意）`;
    } else if (role === "仇" || role === "难") {
      effect = "inauspicious";
      note += `，为${role}星`;
    } else if (role === "体" && derivedHouse === "命宫") {
      // 命主守垣（体星入命宫）：古法入垣主吉（《果老星宗》入门看法·体用）
      effect = "auspicious";
      note += "，命主守垣";
    } else if (BENEFIC_STARS.has(starName)) {
      if (QI_QIANG_HOUSES.has(derivedHouse)) {
        effect = "auspicious";
        note += "，吉星照垣";
      }
    } else if (MALEFIC_STARS.has(starName)) {
      if (QI_QIANG_HOUSES.has(derivedHouse)) {
        effect = "inauspicious";
        note += "，凶星破垣";
      }
    }

    hits.push({
      star: starName,
      branchPalace: pos.branchPalace,
      derivedHouse,
      mansionName: pos.mansionName,
      role,
      isRetrograde: false,
      effect,
      note,
    });
  }

  // 生成一句话摘要：命宫、官禄、财帛等重点宫位的星曜
  const priorityHouses = ["命宫", "官禄", "财帛", "夫妻", "迁移", "疾厄"];
  const summaryParts: string[] = [];
  // B303：摘要改按 hits 的最终 effect 归类（恩用星虽星性属凶不再写「犯」）
  const effMap = new Map(hits.map((x) => [x.star, x.effect]));
  for (const h of priorityHouses) {
    const list = houseMap[h];
    if (!list || list.length === 0) continue;
    const aus = list.filter((s) => effMap.get(s) === "auspicious");
    const ina = list.filter((s) => effMap.get(s) === "inauspicious");
    if (aus.length) summaryParts.push(`${aus.join("、")}入${h}`);
    if (ina.length) summaryParts.push(`${ina.join("、")}犯${h}`);
  }
  // B710 诚实化注记：流年行度取年中快照（processor_annual midYear 7-1 12:00 UTC），
  // 非逐日行度——跨宫边界附近（前后数日）判定可能位移，逐日扫描面另见
  // qizheng_monthly_transit/qizheng_month。
  const summary = summaryParts.length > 0 ? summaryParts.join("；") + "（流曜行度取年中快照）" : "流曜平和，无显著引动（流曜行度取年中快照）";

  return { hits, summary };
}

function calculateLiunianScore(
  chart: AstroChart,
  year: number,
  hits: TransitHit[],
  shensha: QizhengShensha[],
  mingduTransitHouse: string,
  limitPalaceName?: string,
  transitChartForYear?: AnnualTransitChart | null,
): { score: number; direction: QizhengDirection; reasons: string[] } {
  let score = 50;
  const reasons: string[] = [];
  let auspiciousCount = 0;
  let inauspiciousCount = 0;
  // B303：恩用仇难矩阵（限宫照临/洞微/八煞共用）
  const eycn = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);

  // 计分对称（B303）：古籍无吉凶数值权重明文（红线4），旧 ±3/+1 vs −4/−2 的不对称
  // 权重系 developer 臆设，与恩用压制叠加构成系统性负偏。改为七强宫 ±3、其余 ±1
  // （★B348：「重要宫」集换锚《张果星宗》强宫论七强，旧集误含五弱迁移/疾厄）
  for (const h of hits) {
    if (h.effect === "auspicious") {
      score += QI_QIANG_HOUSES.has(h.derivedHouse) ? 3 : 1;
      auspiciousCount++;
    } else if (h.effect === "inauspicious") {
      score -= QI_QIANG_HOUSES.has(h.derivedHouse) ? 3 : 1;
      inauspiciousCount++;
    }
  }

  // ── 限宫星曜照临衰减（《张果星宗·统论限说》明文） ──
  // 「凡限本宫见星灾福应十分，对照七分、三合四分」
  // 「善星陷逆则福慢，顺行则福紧；凶星陷逆则灾紧，顺行则灾慢」
  // 「若遇恶星他宫则其数减半」
  // 「凡一限中见吉凶星同聚，即以入宫先后及逆顺而断吉凶」
  if (limitPalaceName && chart.palaces && chart.palaces[limitPalaceName]) {
    const pIdx = PALACE_ORDER_12.indexOf(limitPalaceName);
    if (pIdx >= 0 && transitChartForYear) {
      let limitStars = 0; // 限宫本宫见星计数
      let k=0;
      for (const [starName, star] of Object.entries(transitChartForYear.transitStars)) {
        const hit = star.derivedHouseHit;
        if (!hit) continue;
        const hitIdx = PALACE_ORDER_12.indexOf(hit);
        if (hitIdx < 0) continue;
        const diff = ((hitIdx - pIdx) % 12 + 12) % 12;
        const aspect = diff === 0 ? "本宫" : diff === 6 ? "对照" : (diff === 4 || diff === 8) ? "三合" : null;
        if (!aspect) continue;
        // B303：限宫照临吉凶亦以恩用仇难为先（《流年论》恩星照限必得意），星性仅作无角色时回退
        const role = getEycnRole(starName, eycn);
        const isGood = role === "恩" || role === "用" || (role !== "仇" && role !== "难" && GOOD_STARS_SET.has(starName));
        const retro = (star as any).isRetrograde === true;
        limitStars++;
        // 古籍系数：本宫十分 / 对照七分 / 三合四分
        const factor = aspect === "本宫" ? 1.0 : aspect === "对照" ? 0.7 : 0.4;
        // 顺逆：善星顺行福紧、逆则福慢；凶星逆则灾紧、顺则灾慢（减半）
        let delta = isGood ? 4 : -4;
        if (isGood && retro) delta = Math.round(delta * 0.6);
        if (!isGood && !retro) delta = Math.round(delta * 0.5); // 凶星顺行则其数减半
        delta = Math.round(delta * factor);
        score += delta;
        k++;
        if (k <= 3) reasons.push(`${aspect}限宫${isGood ? "吉星" : "凶星"}【${starName}】${retro ? "逆行" : "顺行"}（${Math.round(factor * 10)}成力）`);
      }
      // 空限（《统论限说》：「凡遇本限及对照三合并不见一星，名曰空限，主多灾凶」）
      if (limitStars === 0) {
        score -= 6;
        reasons.push("空限：本限及对照三合并不见一星，主多灾凶（《统论限说》）");
      }
    }
  }

  // ── 弔起有功（B111 补全；B325 出处换锚）──
  // 《星学大成》：「钓起有功」「飞来有庆」（语料实锚 xingxue_dacheng.txt，
  // 旧标注《望斗经》系 d5168.com 转录出处，本地语料无《望斗经》原文文件）——
  // 本宫无星（空限）但三方吊照得吉星 → 钓起有功主吉庆
  // （区别于统论限说空限主凶：空限而三方有吉星吊照则反吉）。
  if (limitPalaceName && transitChartForYear) {
    const pIdx = PALACE_ORDER_12.indexOf(limitPalaceName);
    if (pIdx >= 0) {
      let benGongStars = 0;
      let diaoJi = 0;
      for (const [starName, star] of Object.entries(transitChartForYear.transitStars ?? {})) {
        const hit = star.derivedHouseHit;
        if (!hit) continue;
        const hitIdx = PALACE_ORDER_12.indexOf(hit);
        if (hitIdx < 0) continue;
        const diff = ((hitIdx - pIdx) % 12 + 12) % 12;
        const hitRole = getEycnRole(starName, eycn);
        if (diff === 0) benGongStars++;
        else if ((diff === 6 || diff === 4 || diff === 8) && (GOOD_STARS_SET.has(starName) || hitRole === "恩" || hitRole === "用")) diaoJi++;
      }
      if (benGongStars === 0 && diaoJi > 0) {
        score += 3;
        reasons.push(`弔起有功：本宫无星而三方${diaoJi}吉曜吊照，暗中有庆（《星学大成》钓起有功）`);
      }
    }
  }

  // ── 洞微行限忌星（B105 补全；B331 出处勘误） ──
  // ★B331：旧署《壁奥经》「洞微最怕忌辰星…昼是火星夜是土，限行值此事
  //  无成」本地语料零命中（《壁奥经》未收录，d5168 转录不采）。换锚语料
  //  实文：《张果星宗·倒限要诀》「凡命忌星行限十有九凶，日生火，夜生土
  //  为煞则灾重」（zhangguo_xingzong.txt 实锚）＋《星学大成》
  //  「忌星行限福星救却増寿算灭灾危」——昼火星/夜土星忌行限机制同源，
  //  与《统论限说》
  //  「夜忌土星，昼忌火」呼应，本规则加限宫语境。
  if (limitPalaceName && transitChartForYear) {
    const day = chart.isDaytime !== false; // 缺省昼
    const jiStar = day ? "火星" : "土星";
    const jiHit = transitChartForYear.transitStars?.[jiStar];
    const jiPalace = jiHit?.derivedHouseHit;
    if (jiPalace && jiPalace === limitPalaceName) {
      // B303：忌星若为恩用星则化吉（《流年论》「火罗照命限未可以为凶乃恩星也」）
      const jiRole = getEycnRole(jiStar, eycn);
      if (jiRole === "恩" || jiRole === "用") {
        reasons.push(`洞微忌【${jiStar}】临${limitPalaceName}，然${jiStar}为命主${jiRole}星，恩用照限化吉（《流年论》）`);
      } else {
        score -= 6;
        reasons.push(`洞微行限忌【${jiStar}】临${limitPalaceName}（${day ? "昼" : "夜"}生）：忌星行限十有九凶（《张果星宗》倒限要诀：日生火，夜生土为煞）`);
      }
    }
  }

  // ── 八煞有星权不小（B106 补全；B331 出处勘误） ──
  // ★B331：旧署《壁奥经》「八煞有星权不少」系 d5168 转录伪署＋讹字。
  //  语料实锚：《星学大成》收录《玉衢真经》（太史星翁刘世民编缉）篇
  //  「八煞有星权不小，七强无防贱堪言」（xingxue_dacheng.txt @304622 篇名
  //  实锚；语料「防」系转录替换字）。八煞（疾厄）宫限内见星主掌权；
  //  《张果星宗》「八煞疾厄也」「八杀宫坐命不喜杀星来生」——
  //  吉星入八煞主权势、煞星入八煞主夭（限行语境）。
  if (limitPalaceName === "疾厄" && transitChartForYear) {
    let hasJi = false, hasSha = false;
    for (const [starName, star] of Object.entries(transitChartForYear.transitStars ?? {})) {
      if (star.derivedHouseHit !== "疾厄") continue;
      // B303：恩用星不作风煞断（《流年论》恩星照临未可为凶）
      const role = getEycnRole(starName, eycn);
      if (GOOD_STARS_SET.has(starName) || role === "恩" || role === "用") hasJi = true;
      else if (["火星", "罗睺", "计都", "月孛"].includes(starName)) hasSha = true;
    }
    if (hasJi) {
      score += 5;
      reasons.push("八煞（疾厄）宫限内吉星照临，主掌权柄（《星学大成·玉衢真经》八煞有星权不小）");
    }
    if (hasSha && !hasJi) {
      score -= 5;
      reasons.push("八煞（疾厄）宫限内煞星守照，主夭疾之虞（《张果星宗》八杀宫不喜杀星来生）");
    }
  }

  // ── 暗加补断（B109 补全；B325 出处换锚）──
  // 《三命滴髓》相通例（sanming_dimi.txt 逐字锚）：「子卯相通丑寅相通辰亥相通
  // 巳戌相通午酉相通未申相通如人立命子通关卯若卯宫有禄贵殿驾…一生吉利如通
  // 刄刼破碎…一生迍蹇」；《星学大成》加盘：「正者正盘暗者加盘天机祸福多在
  // 加盘」「暗中有救」「暗中受伤」——
  // 限宫支的暗加（相通）宫有吉星补吉、凶星补凶（暗宫星曜照临）。
  // ★B325：旧注释《望斗经》暗加例系伪造引用（语料零命中），已删；
  // 通关≡相通组（语料「立命子通关卯」＝暗加配对），非顺数递加。
  if (limitPalaceName && transitChartForYear) {
    const limitPalaceObj = chart.palaces?.[limitPalaceName];
    const limitZhi = limitPalaceObj?.branchPalace ?? "";
    const anjiaZhi = anjiaOf(limitZhi);
    if (anjiaZhi) {
      let anJi = 0, anSha = 0;
      for (const [starName, star] of Object.entries(transitChartForYear.transitStars ?? {})) {
        if (star.branchPalace !== anjiaZhi) continue;
        if (GOOD_STARS_SET.has(starName)) anJi++;
        else if (["火星", "罗睺", "计都", "月孛"].includes(starName)) anSha++;
      }
      if (anJi > 0) {
        score += 2 * anJi;
        reasons.push(`暗加宫【${anjiaZhi}】吉星${anJi}曜照临，暗中有吉（《三命滴髓》相通例）`);
      }
      if (anSha > 0 && anJi === 0) {
        score -= 2 * anSha;
        reasons.push(`暗加宫【${anjiaZhi}】凶星${anSha}曜暗照，暗中受伤（《三命滴髓》相通例）`);
      }
    }
  }

  // ── 主宾欺破（B110 补全；B325 出处换锚＋引文勘误）──
  // 《星学大成》主宾论原文：「主去欺賔为财为库尤还浊富賔来尅主作福作官宜守
  // 清贫相违则破相顺则成」（★B325 勘误：旧引「尢还独富/宾来欺主」系转录讹
  // 字，语料实为「尤还浊富/宾来尅主」；旧引「决无成立之人」系转录自加句，
  // 语料主宾段无此句，已删）——实例：「假如子宫命土为主木为賔木飞入主生
  // 春令是宾来尅主…俭假无情」「假如土为命主飞入申宫土旺四季是主去欺賔
  // 其宫有水为财库则取财不义」——
  // 主=命主星（mingDuRuler），宾=限宫所临星曜；主克宾主富（钓起而欺宾取财）、
  // 宾克主主贵守清贫、相顺则成、相违则破。
  if (limitPalaceName && transitChartForYear) {
    const zhuEl = STAR_ELEMENTS_MAP[chart.mingDuRuler ?? ""];
    // 宾星=限宫所临星曜（derivedHouseHit === limitPalaceName）
    let binEls: string[] = [];
    for (const [starName, star] of Object.entries(transitChartForYear.transitStars ?? {})) {
      if (star.derivedHouseHit !== limitPalaceName) continue;
      const el = STAR_ELEMENTS_MAP[starName];
      if (el) binEls.push(el);
    }
    if (zhuEl && binEls.length > 0) {
      let zhuKeBin = 0, binKeZhu = 0, xiangSheng = 0;
      for (const bel of binEls) {
        if (ELEMENT_OVERCOMES_MAP[zhuEl] === bel) zhuKeBin++;
        else if (ELEMENT_OVERCOMES_MAP[bel] === zhuEl) binKeZhu++;
        else if (ELEMENT_GENERATES_MAP[zhuEl] === bel || ELEMENT_GENERATES_MAP[bel] === zhuEl) xiangSheng++;
      }
      if (zhuKeBin > 0 && binKeZhu === 0) {
        score += 3;
        reasons.push(`主去欺宾：命主【${chart.mingDuRuler}】克限宫星（${binEls.join("/")}），为财为库尤还浊富（《星学大成》主宾论）`);
      } else if (binKeZhu > 0 && zhuKeBin === 0) {
        score += 1;
        reasons.push(`宾来尅主：限宫星（${binEls.join("/")}）克命主【${chart.mingDuRuler}】，作福作官宜守清贫（《星学大成》主宾论）`);
      } else if (zhuKeBin === 0 && binKeZhu === 0 && xiangSheng === 0) {
        score -= 2;
        reasons.push(`主宾相违：命主【${chart.mingDuRuler}】与限宫星（${binEls.join("/")}）无生克，相违则破（《星学大成》主宾论）`);
      }
    }
  }

  // 命度主星入重要宫位
  if (["命宫", "官禄", "财帛"].includes(mingduTransitHouse)) {
    const md = chart.stars[chart.mingDuRuler];
    if (md?.brightness === "明") {
      score += 5;
      reasons.push("命度主星明亮入要宫");
    } else {
      score += 2;
    }
  } else if (["疾厄", "奴仆"].includes(mingduTransitHouse)) {
    score -= 3;
    reasons.push("命度主星落陷宫");
  }

  // 神煞（B303：驾前/驾后流年神煞以落命限所临之地为应，见 calculateQizhengShensha ctx）
  for (const s of shensha) {
    score += s.effect;
    if (s.effect !== 0) reasons.push(s.description);
  }

  // 太岁临/冲命宫（B303 去重：已并入驾前太岁神煞 flowAnchored 计分，此处不再重复扣）
  // 语料锚（《流年论》）：「太岁守命限……止从纳音生克与命宫限度有情无情冲守」——
  // 太岁应期单一来源，避免同象双计。
  // B1014：原此处以 `void getTaiSuiBranch; void CLASH_MAP;` 保留死代码（防未用告警）。
  //   经审计：太岁支**唯一来源**为 `getYearGanZhi(year).zhi`（下方 live 路径），
  //   旧 `getTaiSuiBranch`（(year-1984)%12）与前者同值但属**双源公式**，已删除；
  //   `CLASH_MAP` 若本文件不再使用则同步移除其导入。

  score = Math.max(0, Math.min(100, Math.round(score)));

  let direction: QizhengDirection = "平";
  // 阈值对称化（B303，developer_note：古籍无分值阈值明文）：
  // 旧 65/38 对基准 50 不对称（吉需 +15、凶仅需 −12），叠加负偏致「几乎无吉」。
  // 改为对称 ±10：吉≥60、凶≤40。
  if (score >= 60) direction = "吉";
  else if (score <= 40) direction = "凶";
  else if (auspiciousCount > 0 && inauspiciousCount > 0) direction = "动而不稳";

  return { score, direction, reasons };
}

/**
 * B2620：岁君-运限宫位关系四式（张果星宗 L1225 刑冲压逼）。
 * 语证逐例：「运限到巳，太岁在亥，谓之冲（六冲）；运限到卯，太岁在子，谓之刑（子卯相刑）；
 * 运限到辰，太岁在巳，谓之压（太岁=限支+1）；运限到巳，太岁在辰，谓之逼（太岁=限支-1）」。
 * 同段刑对全列：「寅刑巳，巳刑申，子刑卯，卯刑子，丑刑未，未刑丑，丑刑戌，戌刑丑，
 * 辰刑辰，午刑午，酉刑酉，亥刑亥谓自刑」——刑=三刑对（含自刑）；压/逼=相邻支两向；冲=六冲优先。
 * 工程锚定：压/逼仅原文辰巳一例，推广到全部相邻支（诚实登记）。
 */
export function suijunXianRelation(taiSuiZhi: string, limitZhi: string): "冲" | "刑" | "压" | "逼" | null {
  const BR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  const t = BR.indexOf(taiSuiZhi), l = BR.indexOf(limitZhi);
  if (t < 0 || l < 0) return null;
  const diff = (l - t + 12) % 12; // 限支相对太岁支顺时针距离
  if (diff === 6) return "冲";
  // 三刑对（含自刑，L1225 全列）：子卯互刑/寅巳/巳申/丑未/丑戌互刑/辰午酉亥自刑
  const XING: Array<[string, string]> = [["子", "卯"], ["卯", "子"], ["寅", "巳"], ["巳", "寅"], ["巳", "申"], ["申", "巳"], ["丑", "未"], ["未", "丑"], ["丑", "戌"], ["戌", "丑"], ["辰", "辰"], ["午", "午"], ["酉", "酉"], ["亥", "亥"]];
  if (XING.some(([a, b]) => a === limitZhi && b === taiSuiZhi)) return "刑";
  if (diff === 11) return "压"; // 太岁=限支+1（限辰岁巳例）
  if (diff === 1) return "逼";  // 太岁=限支-1（限巳岁辰例）
  return null;
}

function analyzeLiunianYear(
  chart: AstroChart,
  year: number,
  limit: TimingPeriod | undefined,
  transitChart: AnnualTransitChart
): QizhengLiunianYear {
  const { gz } = getYearGanZhi(year);
  const taiSuiBranch = transitChart.taiSuiBranch;
  const { hits, summary } = analyzeTransitHits(chart, transitChart);
  const shensha = calculateQizhengShensha(chart, year, {
    mingBranch: chart.palaces?.["命宫"]?.branchPalace,
    limitBranch: limit ? chart.palaces?.[limit.palaceName]?.branchPalace : undefined,
  });

  const mingduTransit = transitChart.transitStars[chart.mingDuRuler];
  const mingduTransitHouse = mingduTransit?.derivedHouseHit || "未知";

  const { score, direction, reasons } = calculateLiunianScore(
    chart,
    year,
    hits,
    shensha,
    mingduTransitHouse,
    limit?.palaceName,
    transitChart
  );

  const age = year - (parseInt(chart.birthTime.split("-")[0]) || year) + 1;
  // 行年小限（B642 诀：命宫起逆行一年一宫）接线：流入岁输出供前端展示；
  // 神煞 targets 不扩（行年小限诀「看其宫内星照临」系行星非神煞，无锚不臆造）
  const xiaoxianBranch = calculateXingnianXiaoxian(
    chart.palaces?.["命宫"]?.branchPalace ?? "", age
  );

  let quoteKey = "annual_ping";
  if (direction === "吉") quoteKey = "annual_ji";
  else if (direction === "凶") quoteKey = "annual_xiong";
  else if (direction === "动而不稳") quoteKey = "annual_dong";

  // ── B2611 太岁冲限注记（张果星宗 L1096：「如太岁冲限或余奴犯度，皆主凶危，人离财耗，
  // 黄泉路，鬼门关岂非险地。子午卯酉为黄泉路，寅申巳亥为鬼门关，命限值会，更加杀星聚到，其灾必没」）──
  // 口径：流年太岁支冲大限宫支（六冲：子午/丑未/寅申/卯酉/辰戌/巳亥）；限支值子午卯酉=黄泉路、寅申巳亥=鬼门关；
  // 「命限值会更加杀星聚到」的杀星聚到联动未实装（需限段凶星聚合判据，诚实登记）。
  let taisuiChongxian: QizhengLiunianYear["taisuiChongxian"] | undefined;
  {
    const limitPalaceName = limit?.palaceName;
    const limitBranch = limitPalaceName ? chart.palaces?.[limitPalaceName]?.branchPalace : undefined;
    if (limitBranch && taiSuiBranch && limitPalaceName) {
      const CHONG: Record<string, string> = { 子: "午", 午: "子", 丑: "未", 未: "丑", 寅: "申", 申: "寅", 卯: "酉", 酉: "卯", 辰: "戌", 戌: "辰", 巳: "亥", 亥: "巳" };
      const chong = CHONG[taiSuiBranch] === limitBranch;
      if (chong) {
        taisuiChongxian = { chong: true, level: "冲限", note: `流年太岁${taiSuiBranch}冲大限${limitPalaceName}（${limitBranch}）——凶危、人离财耗（张果星宗 L1096）` };
      } else if (["子", "午", "卯", "酉"].includes(limitBranch)) {
        taisuiChongxian = { chong: false, level: "限值黄泉路", note: `大限${limitPalaceName}值${limitBranch}（黄泉路）——命限值会更加杀星聚到则灾必没，本年仅记位` };
      } else if (["寅", "申", "巳", "亥"].includes(limitBranch)) {
        taisuiChongxian = { chong: false, level: "限值鬼门关", note: `大限${limitPalaceName}值${limitBranch}（鬼门关）——命限值会更加杀星聚到则灾必没，本年仅记位` };
      } else {
        taisuiChongxian = { chong: false, level: "无", note: "" };
      }
    }
  }

  // ── B2613 余奴犯度注记（张果星宗 L1096 同段：「如太岁冲限或余奴犯度，皆主凶危，人离财耗」）──
  // B2640 严格义度级升级：「犯度」严格义为犯限度主所躔宿度——限主所躔宿 = 本命 limitRuler 星
  // mansionName；四余流年星 mansionName 与之同躔 → 度级命中（level:"度级"）；
  // 未同躔但四余入限度宫（derivedHouseHit）→ 宫级近似兑底（level:"宫级"，保留诚实注记）。
  let yunuFandu: QizhengLiunianYear["yunuFandu"] | undefined;
  {
    const YUNU = ["罗睺", "计都", "月孛", "紫气"];
    const limitPalaceName2 = limit?.palaceName;
    if (limitPalaceName2) {
      // 度级基准：限主所躔宿（B2640；限主经 calculateLimitTiyong 同源口径）
      const limitRulerName = limit ? calculateLimitTiyong(chart, limit).limitRuler : "";
      const duRulerMansion = limitRulerName && chart.stars?.[limitRulerName]?.mansionName || "";
      const strictHits = duRulerMansion
        ? YUNU.filter((s) => transitChart.transitStars[s]?.mansionName === duRulerMansion)
        : [];
      const palaceHits = YUNU.filter((s) => transitChart.transitStars[s]?.derivedHouseHit === limitPalaceName2);
      if (strictHits.length > 0) {
        // B2643：度级命中叠加宿内浅深/岐界注记（《观星要诀》「度有浅深」条）——
        // 四余流年星黄经 → B954 同源自算宿内度（resolveMansionArc - startArc，本命宿度体系同源）；
        // 历元用本命盘 jd（岁差移位 1900-2100 误差<0.2°，注记级足够）
        const hitStar = transitChart.transitStars[strictHits[0]];
        const chartSchool = (chart.mansionSystem ?? "CLASSICAL_LIMIT") as Parameters<typeof analyzeDuQianShen>[2];
        const mList = resolveMansionSystem(chartSchool);
        const qianshen = (() => {
          if (!duRulerMansion || !hitStar) return null;
          const m = mList.find((x) => x.name === duRulerMansion);
          if (!m) return null;
          const arc = resolveMansionArc(hitStar.longitude, mList, chart.jd);
          // B2643：宿界邻域 K 移位误差带（B953/B954 结构性近似，壁宿例 9.38>9）——夹取 [0, span]；
          // 越界星本身即在宿界交割邻域，按浅度/岐界语义落在界侧是诚实近似
          const rawDegree = arc - m.startArc;
          const clamped = Math.min(Math.max(rawDegree, 0), m.spanArc);
          return analyzeDuQianShen(duRulerMansion, clamped, chartSchool, chart.jd);
        })();
        yunuFandu = {
          stars: strictHits,
          palace: limitPalaceName2,
          duRulerMansion,
          strictHits,
          level: "度级",
          note: `${strictHits.join("、")}流年同躔限主${limitRulerName}所躔之${duRulerMansion}宿——余奴犯度（度级严格义），主凶危、人离财耗（张果星宗 L1096）${qianshen ? `；${qianshen.note}` : ""}`,
          ...(qianshen ? { qianshen: { mansion: qianshen.mansion, degreeIn宿: qianshen.degreeIn宿, level: qianshen.level, note: qianshen.note, quote: qianshen.quote } } : {}),
        };
      } else if (palaceHits.length > 0) {
        yunuFandu = {
          stars: palaceHits,
          palace: limitPalaceName2,
          duRulerMansion: duRulerMansion || undefined,
          strictHits: [],
          level: "宫级",
          note: `${palaceHits.join("、")}流年入本命限度宫${limitPalaceName2}——余奴犯度，主凶危、人离财耗（张果星宗 L1096；入宫近似口径，未同躔限主${duRulerMansion ? `所躔${duRulerMansion}宿` : "宿度"}）`,
        };
      }
    }
  }

  // ── B2618 杀星聚到注记（张果星宗 L1096 同段：「命限值会，更加杀星聚到，其灾必没」）──
  // 口径：同段「杀星不宜作党……但逢克限之星，便是兴灾之日。如限主属木，所忌金星伤克」
  // ——克限之星=限主之难星（恩用仇难「难」位五行之星，getEycnRole(natal eycn)）；
  // 聚到=流年难星（七政+四余全集）≥2 颗同入本命限度宫（杀星作党）→ 记位警示。
  // 单星难星临限已有洞微忌星/八煞等规则评分，此处只取「聚」（多星）注记，不改评分。
  let shaxingJudao: QizhengLiunianYear["shaxingJudao"] | undefined;
  // B2620：难星临限集提升至函数块域（B2618 聚到与岁君赶杀两注记共用）
  const eycnNatal = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
  const limitPalaceName3 = limit?.palaceName;
  // B2624：限主五行（克方视角基准）——与 buildDayunStep 同源口径（限宫主星五行）
  const limitRulerX = limit ? calculateLimitTiyong(chart, limit).limitRuler : "";
  const limitElementX = starElementOf(limitRulerX); // B3958
  const killers: string[] = [];
  const kexianStars: string[] = [];
  if (limitPalaceName3) {
    for (const [starName, star] of Object.entries(transitChart.transitStars ?? {})) {
      if (star.derivedHouseHit !== limitPalaceName3) continue;
      if (getEycnRole(starName, eycnNatal) === "难") killers.push(starName);
      // B2624 克限之星：流年星五行克限主五行（克方视角，如限主木→金星伤克）——
      // natal 难星集以命度主体为基准（受克方口径），此集以限主为基准补全「克限」全义
      const se = STAR_ELEMENTS_MAP[starName];
      if (limitElementX && se && ELEMENT_OVERCOMES_MAP[se] === limitElementX && !kexianStars.includes(starName)) {
        kexianStars.push(starName);
      }
    }
  }
  {
    if (limitPalaceName3 && killers.length >= 2) {
      // B2626 强度分档（L1096「命限值会更加杀星聚到，其灾必没」）：2 颗=聚档（作党、宜防兴灾之日）；
      // ≥3 颗=其灾必没档（杀星大党）。只记位不改评分。
      const intensity: "聚" | "其灾必没" = killers.length >= 3 ? "其灾必没" : "聚";
      shaxingJudao = {
        stars: killers, palace: limitPalaceName3, intensity,
        note: intensity === "其灾必没"
          ? `${killers.join("、")}流年聚入限度宫${limitPalaceName3}——杀星聚到（难星${killers.length}颗作党），命限值会其灾必没（张果星宗 L1096·其灾必没档）`
          : `${killers.join("、")}流年聚入限度宫${limitPalaceName3}——杀星聚到（难星${killers.length}颗作党），宜防兴灾之日（张果星宗 L1096·聚档）`,
      };
      // B2626 L1096 联动升级：限值黄泉路/鬼门关 + 杀星聚到 → 「其灾必没」（原文「命限值会，更加杀星聚到，其灾必没」）
      if (taisuiChongxian && (taisuiChongxian.level === "限值黄泉路" || taisuiChongxian.level === "限值鬼门关")) {
        taisuiChongxian = {
          ...taisuiChongxian,
          note: `${taisuiChongxian.note.replace("，本年仅记位", "")}，更加杀星聚到（${killers.join("、")}），其灾必没（张果星宗 L1096 联动）`,
        };
      }
    }
  }

  // ── B2624 克限之星临限注记（L1096 同段：「杀星不宜作党……但逢克限之星，便是兴灾之日。
  // 如限主属木，所忌金星伤克」）──
  // 口径：kexianStars（克限主五行）∪ killers（natal 难星）并集≥1 颗临限 → 注记「克限之星临限」；
  // 只记位不改评分（克限单星评分已由洞微忌星/八煞等既有规则承担，与 B2618 同理）。
  let keXianStars: QizhengLiunianYear["keXianStars"] | undefined;
  if (limitPalaceName3 && limitRulerX && limitElementX) {
    const union = [...kexianStars];
    for (const s of killers) if (!union.includes(s)) union.push(s);
    if (union.length >= 1) {
      keXianStars = {
        stars: union, limitRuler: limitRulerX, limitElement: limitElementX, palace: limitPalaceName3,
        note: `${union.join("、")}流年临限度宫${limitPalaceName3}——克限之星（限主${limitRulerX}属${limitElementX}${kexianStars.length > 0 ? `，${kexianStars.join("、")}五行克限主` : "，natal 难星集补入"}），便是兴灾之日（张果星宗 L1096）`,
      };
    }
  }

  // ── B2620 岁君赶杀填命倒限注记（L1096「更看岁君赶杀之有无……岁君赶杀填命，又会限度，
  // 多主倒限，宜分轻重断之」+ L1225 刑冲压逼四式：「运限到卯太岁在子谓之刑；运限到辰
  // 太岁在巳谓之压；运限到巳太岁在辰谓之逼」）──
  // 口径：冲=六冲已由 B2611 太岁冲限注记独立承担，此处取刑/压/逼三式（suijunXianRelation）；
  // 倒限升级=刑/压/逼任一 + 难星≥1 临限（killers，又会限度近似）→ daoxian=true「多主倒限」。
  let suijunGansha: QizhengLiunianYear["suijunGansha"] | undefined;
  {
    const limitPalaceObj4 = limit ? chart.palaces?.[limit.palaceName] : undefined;
    const limitZhi4 = limitPalaceObj4?.branchPalace ?? "";
    const rel = limitZhi4 ? suijunXianRelation(taiSuiBranch, limitZhi4) : null;
    if (rel && rel !== "冲") {
      const daoxian = killers.length >= 1;
      suijunGansha = {
        relation: rel, taiSui: taiSuiBranch, limitBranch: limitZhi4, daoxian,
        note: daoxian
          ? `岁君${taiSuiBranch}${rel}限度${limitZhi4}，又会难星临限（${killers.join("、")}）——赶杀填命，多主倒限，宜分轻重断之（张果星宗 L1096/L1225）`
          : `岁君${taiSuiBranch}${rel}限度${limitZhi4}——${rel}限记位，未会难星暂不断倒限（张果星宗 L1225）`,
      };
    }
  }

  // ── B2706 生杀向背注记（《张果星宗·通元赋》郑希诚注 L1037「生杀向背」段：
  // 「生杀作吉凶之根。大凡诸星，生我者则吉，克我者则凶。向背为贵贱之本。诸吉星在后，
  // 相向我者为贵；或在前，相背者反贱。又诸凶星在后，相向我者反凶；在前相背者乃吉」）──
  // 口径：流年星地支相对身命宫地支的环向方位——从身命支顺行到星支的步数 k：
  // k∈{0,11,10,9}=星在身后（背后相向我）→「在后相向」；k∈{1..5}=星在前方（背我而去）→「在前相背」；
  // k=6=对冲不取（前后交界，诚实不计）。星吉凶以恩用仇难角色分：恩/用/体=吉，仇/难=凶，平不记。
  // 只产注记不改评分（与 B2611/B2624 同例）。
  let xiangbei: QizhengLiunianYear["xiangbei"] | undefined;
  let shengke: QizhengLiunianYear["shengke"] | undefined;
  {
    const mingBranch0 = chart.palaces?.["命宫"]?.branchPalace;
    if (mingBranch0 && BRANCHES.includes(mingBranch0)) {
      const sIdx = BRANCHES.indexOf(mingBranch0);
      const hitsByRole: { star: string; k: number; role: TransitHit["role"]; pal: string }[] = [];
      for (const [starName, pos] of Object.entries(transitChart.transitStars)) {
        const role = getEycnRole(starName, chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler));
        if (role !== "恩" && role !== "用" && role !== "体" && role !== "仇" && role !== "难") continue;
        const dIdx = BRANCHES.indexOf(pos.branchPalace);
        if (dIdx < 0) continue;
        hitsByRole.push({ star: starName, k: (dIdx - sIdx + 12) % 12, role, pal: pos.branchPalace });
      }
      const auspXiang = hitsByRole.filter((h) => h.k >= 9 && (h.role === "恩" || h.role === "用" || h.role === "体"));
      const inauspXiang = hitsByRole.filter((h) => h.k >= 9 && (h.role === "仇" || h.role === "难"));
      const auspBei = hitsByRole.filter((h) => h.k >= 1 && h.k <= 5 && (h.role === "恩" || h.role === "用" || h.role === "体"));
      const inauspBei = hitsByRole.filter((h) => h.k >= 1 && h.k <= 5 && (h.role === "仇" || h.role === "难"));
      const parts: string[] = [];
      if (auspXiang.length) parts.push(`吉星（${auspXiang.map((h) => h.star).join("、")}）在后相向命——主贵`);
      if (inauspXiang.length) parts.push(`凶星（${inauspXiang.map((h) => h.star).join("、")}）在后相向命——反凶`);
      if (auspBei.length) parts.push(`吉星（${auspBei.map((h) => h.star).join("、")}）在前相背命——反贱`);
      if (inauspBei.length) parts.push(`凶星（${inauspBei.map((h) => h.star).join("、")}）在前相背命——乃吉`);
      if (parts.length) {
        xiangbei = {
          xiangStars: auspXiang.map((h) => h.star),
          beiStars: [...auspBei.map((h) => h.star), ...inauspXiang.map((h) => h.star)],
          jiBeiStars: inauspBei.map((h) => h.star),
          mingBranch: mingBranch0,
          note: `${parts.join("；")}——向背为贵贱之本（张果星宗·通元赋 L1037 生杀向背段）`,
        };
      }

      // ── B2748 生克义单列（同段「大凡诸星，生我者则吉，克我者则凶」）：
      // 「我」=命度主五行；流年诸星五行相对度主五行：生我=吉（父母恩）、克我=凶（官鬼煞）。
      // 与向背分列：向背论宫位前后（贵贱），生克论五行作用（吉凶之根），同段两层语义各自成注。
      // 只产注记不改评分（B2626 政策）。
      {
        const KE_WX48: Record<string, string> = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };
        const mingduEl48 = starElementOf(chart.mingDuRuler); // B3958
        const shengWo: string[] = []; // 生度主者（度主五行之所自生）
        const keWo: string[] = []; // 克度主者
        const SHENG_WO_SRC: Record<string, string> = {}; // 生我者元素：x 生 mingduEl ⇔ SHENG[x]=mingduEl
        const SHENG_MAP48: Record<string, string> = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
        for (const [x, y] of Object.entries(SHENG_MAP48)) SHENG_WO_SRC[y] = x;
        const shengWoEl = SHENG_WO_SRC[mingduEl48];
        const keWoEl = Object.entries(KE_WX48).find(([, v]) => v === mingduEl48)?.[0];
        for (const [starName, pos] of Object.entries(transitChart.transitStars)) {
          const el = STAR_ELEMENTS_MAP[starName];
          if (!el) continue;
          if (el === shengWoEl) shengWo.push(starName);
          if (el === keWoEl) keWo.push(starName);
        }
        if (shengWo.length || keWo.length) {
          const noteParts: string[] = [];
          if (shengWo.length) noteParts.push(`生我者（${shengWo.join("、")}，${shengWoEl}）——则吉`);
          if (keWo.length) noteParts.push(`克我者（${keWo.join("、")}，${keWoEl}）——则凶`);
          shengke = {
            shengWoStars: shengWo,
            keWoStars: keWo,
            mingduRuler: chart.mingDuRuler ?? "",
            mingduElement: mingduEl48,
            note: `${noteParts.join("；")}——生杀作吉凶之根（张果星宗·通元赋 L1037）`,
          };
        }
      }
    }
  }

  // ── B2707 衰旺注记（《张果星宗·通元赋》郑希诚注 L1038 衰旺段：
  // 「衰旺者，如春木、秋金、季土、夏火、冬水为旺，凡长生、冠带、临官、帝旺之位亦为旺。
  // 如春土、夏金、秋木、冬火为衰，凡衰、病、死、绝、墓、胎、养之位亦为衰。
  // 如身命主及得用之星，宜旺不宜衰，须是升殿居垣方不以衰论也」）──
  // 口径：①对象=本命命度主+身度主二星（「得用之星」扩展未做，诚实登记）；
  // ②流年宫支十二长生（五行寄生：木亥/火寅/金巳/水申/土寅=火土同宫，果老通例）——
  //   {长生,冠带,临官,帝旺}=旺位、{衰,病,死,绝,墓,胎,养}=衰位（原文七位）、沐浴原文未列不记；
  // ③时令五分：原文「旺」=getSeasonalStrength 旺（当令）；原文「衰」=通行「死」态
  //   （春土/夏金/秋木/冬火恰为当令所克）；相休囚不记（原文无此档，诚实登记差异）；
  // ④升殿居垣免衰：垣宫表（木寅亥/火卯戌/土子丑/金辰酉/水巳申，十一曜定格原文，与
  //   processor_natal L185 同源）——衰星躔垣宫免衰（殿宿需宿度框架解析，流年盘
  //   mansionName 为流年宿，可用——躔殿宿同免衰，同源表 DIAN_MANSION 自持）。纯注记不改评分。
  let shengwang: QizhengLiunianYear["shengwang"] | undefined;
  {
    const HENG_PALACE_B2707: Record<string, string[]> = {
      "木星": ["寅", "亥"], "火星": ["卯", "戌"], "土星": ["子", "丑"],
      "金星": ["辰", "酉"], "水星": ["巳", "申"],
    };
    const DIAN_MANSION_B2707: Record<string, string[]> = {
      "木星": ["角", "斗", "奎", "井"], "火星": ["尾", "室", "觜", "翼"],
      "土星": ["女", "胃", "柳", "氐"], "金星": ["亢", "牛", "娄", "鬼"],
      "水星": ["箕", "壁", "参", "轸"],
    };
    // 五行寄生十二长生起点（阳行顺行通例，火土同宫）
    const EL_CHANGSHENG_START: Record<string, string> = { "木": "亥", "火": "寅", "金": "巳", "水": "申", "土": "寅" };
    const STAGES = ["长生", "沐浴", "冠带", "临官", "帝旺", "衰", "病", "死", "墓", "绝", "胎", "养"];
    const WANG_STAGES = new Set(["长生", "冠带", "临官", "帝旺"]);
    const SHUAI_STAGES = new Set(["衰", "病", "死", "绝", "墓", "胎", "养"]);
    const starEntries: NonNullable<QizhengLiunianYear["shengwang"]>["stars"] = [];
    // B2756：「得用之星」纳入（B2707 差距①闭环）——原文「如身命主及得用之星，宜旺不宜衰」；
    // 「得用」=恩用仇难体系中的用星（用神之曜，getEycnRole role==='用'），同法判衰旺。
    const eycnSw = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
    const deYongStars = (["太阳", "太阴", "木星", "火星", "土星", "金星", "水星", "气星", "孛星", "罗星", "计星"] as const)
      .filter((s) => getEycnRole(s, eycnSw) === "用");
    // 去重：身命主若兼得用星，以身命主角色为准（不重复记）
    const seenSw = new Set([chart.mingDuRuler, chart.shenDuRuler].filter(Boolean));
    const swTargets: (readonly [string, string])[] = [
      ["命度主", chart.mingDuRuler], ["身度主", chart.shenDuRuler],
      ...deYongStars.filter((s) => !seenSw.has(s)).map((s) => ["得用之星", s] as const),
    ];
    for (const [role, starName] of swTargets) {
      if (!starName) continue;
      const pos = transitChart.transitStars[starName];
      if (!pos || !pos.branchPalace) continue;
      const el = STAR_ELEMENTS_MAP[starName];
      if (!el) continue;
      const startIdx = BRANCHES.indexOf(EL_CHANGSHENG_START[el]);
      const curIdx = BRANCHES.indexOf(pos.branchPalace);
      const stage = startIdx >= 0 && curIdx >= 0 ? STAGES[(curIdx - startIdx + 12) % 12] : "";
      const seasonal = getSeasonalStrength(pos.branchPalace, starName); // 旺相休囚死
      let verdict: NonNullable<QizhengLiunianYear["shengwang"]>["stars"][number]["verdict"];
      const isWang = WANG_STAGES.has(stage) || seasonal === "旺";
      const isShuai = SHUAI_STAGES.has(stage) || seasonal === "死";
      const dianHeng = (HENG_PALACE_B2707[starName]?.includes(pos.branchPalace) ?? false)
        || (DIAN_MANSION_B2707[starName]?.includes(pos.mansionName) ?? false);
      if (isShuai && dianHeng) verdict = "免衰（升殿居垣）";
      else if (isWang) verdict = "旺";
      else if (isShuai) verdict = "衰";
      else verdict = "不记（沐浴）"; // 沐浴原文未列；若长生与季节同判两档冲突以衰优先（原文「宜旺不宜衰」防过）
      starEntries.push({ star: `${role}${starName}`, branch: pos.branchPalace, stage, seasonal, verdict });
    }
    const parts = starEntries.map((e) => `${e.star}流年躔${e.branch}（${e.stage}${e.stage ? "、" : ""}${e.seasonal === "死" ? "时令衰" : e.seasonal === "旺" ? "时令旺" : "时令" + e.seasonal}）→${e.verdict}`);
    if (starEntries.length) {
      shengwang = {
        stars: starEntries,
        note: `${parts.join("；")}——身命主宜旺不宜衰，升殿居垣方不以衰论（张果星宗·通元赋 L1038 衰旺段）`,
      };
    }
  }

  // ── B2708 掩蚀冲制注记（《张果星宗·通元赋》郑希诚注 L1038 掩蚀冲制段：
  // 「罗计拦截即掩也，日月遇朔朢则蚀，凡正朔之时刻，忌坐命四日度正望之时刻，忌坐命四月度，
  // 虽无恶曜相关，亦恐损寿。若日月前后三日度内，引从夹辅，及三方对宫有吉星扶助者，反主富贵，
  // 不可概以蚀论为不祥也。凡对宫有克星曰冲，如木在丑，金在未，对克之类。凡克本命及身度主
  // 之星曰制，如金为命，罗火制之；月为身，土计伤之之类。若仇害之星，得此冲制反吉。」）──
  // 口径：①掩=流年罗计入命宫（罗计拦截近似——原文掩于命宫语境）；
  // ②蚀=流年日月黄经差 <3°（朔）或 >177°（朢）且日躔命宫日度（命宫躔宿属日）/月躔命宫月度
  //   （宿度日月经由 mansionName 太阳/太阴属性近似——诚实登记：原文「日度/月度」指宿的日宿月宿
  //   分类，此处以流年宿名∈太阳七宿/太阴七宿近似）；三日内引从夹辅反主富贵的救应未实装（需
  //   度级几何，诚实登记）；③冲=流年星 A 在宫 X，克星 B 在对宫（如木丑金未）；只记忌难仇星被冲；
  // ④制=克命度主/身度主五行的流年星临身命宫（如金命罗火制之）；仇难星得冲制反吉升级注。
  //   纯注记不改评分。
  let yanchichongzhi: QizhengLiunianYear["yanchichongzhi"] | undefined;
  {
    const mingBranch8 = chart.palaces?.["命宫"]?.branchPalace;
    const DUI_CHONG8: Record<string, string> = { "子": "午", "午": "子", "丑": "未", "未": "丑", "寅": "申", "申": "寅", "卯": "酉", "酉": "卯", "辰": "戌", "戌": "辰", "巳": "亥", "亥": "巳" };
    const eycn8 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler); // B2752 上提（蚀中救应需角色判定）
    // ① 掩：罗/计入命宫
    const luoJiRuMing = (["罗睺", "计都"] as const).filter((s) => transitChart.transitStars[s]?.derivedHouseHit === "命宫");
    // ② 蚀：流年日月黄经差朔朢窗 + 日/月躔命宫 + B2753 宿级门控
    //   （原文「忌坐命四日度/四月度」=二十八宿日月经的宿分类：日宿=房虚昴星、月宿=心危毕张
    //   ——与 B2225 fandian_shangsu MOON/SUN_MANSIONS 同源。旧实现仅宫级判定未校宿，
    //   朔蚀命中日宿命度/朢蚀命中月宿命度才成立，不合宿则蚀不立）
    const SUN_MANSIONS_8 = ["房", "虚", "昴", "星"];
    const MOON_MANSIONS_8 = ["心", "危", "毕", "张"];
    const sunPos8 = transitChart.transitStars["太阳"];
    const moonPos8 = transitChart.transitStars["太阴"];
    let shiNote = "";
    let shi = false;
    if (sunPos8 && moonPos8 && mingBranch8) {
      const elu8 = ((moonPos8.longitude - sunPos8.longitude) % 360 + 360) % 360;
      const isShuo8 = elu8 < 3;
      const isWang8 = elu8 > 177;
      const mingDuSu = chart.mingDuName?.[0] || "";
      if (isShuo8 && sunPos8.branchPalace === mingBranch8) {
        if (SUN_MANSIONS_8.includes(mingDuSu)) {
          shi = true;
          shiNote = `流年日月会朔（黄经差 ${elu8.toFixed(1)}°）而太阳躔命宫${mingBranch8}，命度${chart.mingDuName}属日宿——正朔忌坐命日度，虽无恶曜相关亦恐损寿`;
        } else if (mingDuSu) {
          shiNote = `流年日月会朔而太阳躔命宫${mingBranch8}，然命度${chart.mingDuName}非日宿（日宿=房虚昴星），蚀不立`;
        }
      } else if (isWang8 && moonPos8.branchPalace === mingBranch8) {
        if (MOON_MANSIONS_8.includes(mingDuSu)) {
          shi = true;
          shiNote = `流年日月对朢（黄经差 ${elu8.toFixed(1)}°）而太阴躔命宫${mingBranch8}，命度${chart.mingDuName}属月宿——正朢忌坐命月度，虽无恶曜相关亦恐损寿`;
        } else if (mingDuSu) {
          shiNote = `流年日月对朢而太阴躔命宫${mingBranch8}，然命度${chart.mingDuName}非月宿（月宿=心危毕张），蚀不立`;
        }
      }
      // B2752 蚀中救应（同段「若日月前后三日度内，引从夹辅，及三方对宫有吉星扶助者，
      // 反主富贵，不可概以蚀论为不祥也」）：蚀成立时查三方对宫（本宫+三合+对冲）恩/用/体
      // 吉星扶助——宫级近似（原文「三日度内引从夹辅」为度级几何，登记差异）；有救应则
      // 蚀注反转为「不可概以蚀论」反主富贵句。
      if (shi) {
        const eShiPalace = isShuo8 ? sunPos8.branchPalace : moonPos8.branchPalace;
        const eIdx8 = BRANCHES.indexOf(eShiPalace);
        const rescueZones = new Set([eIdx8, (eIdx8 + 4) % 12, (eIdx8 + 8) % 12, (eIdx8 + 6) % 12]);
        const rescuers: string[] = [];
        for (const [sName, sPos] of Object.entries(transitChart.transitStars)) {
          if (sName === "太阳" || sName === "太阴") continue;
          const role8 = getEycnRole(sName, eycn8);
          if (role8 !== "恩" && role8 !== "用" && role8 !== "体") continue;
          const dIdx8 = BRANCHES.indexOf(sPos.branchPalace);
          if (dIdx8 >= 0 && rescueZones.has(dIdx8)) rescuers.push(sName);
        }
        if (rescuers.length) {
          shiNote += `；然${rescuers.join("、")}（${isShuo8 ? "日" : "月"}宫三方对宫）吉星扶助，反主富贵，不可概以蚀论为不祥（救应注）`;
        }
      }
    }
    // ③ 冲：仇/难流年星在对宫被克星对冲（克星=五行克它的流年星）
    const hostile8 = new Set([...eycn8.chouStars, ...eycn8.nanStars]);
    const chongStars: string[] = [];
    for (const [sName, pos] of Object.entries(transitChart.transitStars)) {
      if (!hostile8.has(sName)) continue;
      const el8 = STAR_ELEMENTS_MAP[sName];
      if (!el8) continue;
      const oppo = DUI_CHONG8[pos.branchPalace];
      if (!oppo) continue;
      for (const [kName, kPos] of Object.entries(transitChart.transitStars)) {
        const kEl = STAR_ELEMENTS_MAP[kName];
        if (kEl && ELEMENT_OVERCOMES_MAP[kEl] === el8 && kPos.branchPalace === oppo) {
          chongStars.push(`${sName}（${kName}对宫${oppo}克冲）`);
          break;
        }
      }
    }
    // ④ 制：克命度主/身度主五行的流年星躔身宫/命宫
    const zhiStars: string[] = [];
    const bodyPalace8 = chart.palaces?.["身宫"]?.branchPalace;
    for (const rulerStar of [chart.mingDuRuler, chart.shenDuRuler]) {
      const rEl = STAR_ELEMENTS_MAP[rulerStar];
      if (!rEl) continue;
      for (const [sName, pos] of Object.entries(transitChart.transitStars)) {
        const sEl = STAR_ELEMENTS_MAP[sName];
        if (sEl && ELEMENT_OVERCOMES_MAP[sEl] === rEl && (pos.derivedHouseHit === "命宫" || (bodyPalace8 && pos.branchPalace === bodyPalace8))) {
          const tag8 = `${sName}（克${rulerStar}，躔${pos.derivedHouseHit === "命宫" ? "命宫" : "身宫"}）`;
          if (!zhiStars.includes(tag8)) zhiStars.push(tag8);
        }
      }
    }
    if (luoJiRuMing.length || shi || shiNote || chongStars.length || zhiStars.length) {
      const parts8: string[] = [];
      if (luoJiRuMing.length) parts8.push(`掩：${luoJiRuMing.join("、")}拦截入命宫`);
      // B2753：shiNote 非空即入注——蚀立（宿合）与蚀不立（宿不合诚实化说明）均保留
      if (shiNote) parts8.push(`蚀：${shiNote}`);
      if (chongStars.length) parts8.push(`冲：${chongStars.join("、")}`);
      if (zhiStars.length) parts8.push(`制：${zhiStars.join("、")}`);
      const jie = [...chongStars, ...zhiStars].length > 0 ? "；仇害之星得冲制反吉" : "";
      yanchichongzhi = {
        shi,
        shiNote: shi ? shiNote : "",
        chongStars,
        zhiStars,
        note: `${parts8.join("；")}${jie}——罗计拦截即掩、日月遇朔朢则蚀、对宫有克星曰冲、克本命及身度主之星曰制（张果星宗·通元赋 L1038 掩蚀冲制段）`,
      };
    }
  }

  // ── B2709 朝拱夹辅分会引从对守十二字注记（《张果星宗·通元赋》郑希诚注 L1038：
  // 「次看朝拱、夹辅、分会、引从、截漏、守岐。此论十二字字字要详察。向曰朝合曰拱，对身命曰朝，
  // 三方位曰拱，近两旁曰夹，近前后曰辅，罗计拦截诸星于两路曰分，诸星聚一处曰会，在前曰引，
  // 在后曰从……在第七宫曰对……身命所住之位为守，十二宫交界之地为岐」）──
  // 宫级可判十字：朝/守（恩用体流年星入命宫）、拱（恩用体在三方位=命支三合）、夹辅（恩用体
  // 居命宫两侧=财帛+相貌两宫，宫级不可分合并记）、会（任意流年星同宫≥3）、分（罗计异宫同现）、
  // 引/从（吉星在命前 k=1..5 曰引/命后 k=9..11 曰从，复用 B2706 k 环向口径）、对（流年星躔第七宫）。
  // 截/漏/岐为度级/结构性判定，宫级不可判——诚实登记未实装。纯注记不改评分。
  let chaogongShierzi: QizhengLiunianYear["chaogongShierzi"] | undefined;
  {
    const mingBranch9 = chart.palaces?.["命宫"]?.branchPalace;
    const caiBoZhi9 = chart.palaces?.["财帛"]?.branchPalace;
    const xiangMaoZhi9 = chart.palaces?.["相貌"]?.branchPalace;
    const qiGongZhi9 = chart.palaces?.["夫妻"]?.branchPalace; // 第七宫
    if (mingBranch9) {
      const eycn9 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
      const ausp9 = new Set([...eycn9.enStars, ...eycn9.yongStars, eycn9.tiStar]);
      const sIdx9 = BRANCHES.indexOf(mingBranch9);
      const chars9: string[] = [];
      const details9: string[] = [];
      const auspByBranch: Record<string, string[]> = {};
      for (const [sName, pos] of Object.entries(transitChart.transitStars)) {
        if (!ausp9.has(sName) || !pos.branchPalace) continue;
        (auspByBranch[pos.branchPalace] ||= []).push(sName);
      }
      // 朝/守：吉星入命宫（或身宫）
      const bodyZhi9 = chart.palaces?.["身宫"]?.branchPalace;
      const chaoStars9 = [...(auspByBranch[mingBranch9] || []), ...(bodyZhi9 ? auspByBranch[bodyZhi9] || [] : [])];
      if (chaoStars9.length) { chars9.push("朝", "守"); details9.push(`朝守：${[...new Set(chaoStars9)].join("、")}入身命之位`); }
      // 拱：吉星在三方位（命支三合 +4/+8）
      const sanHe9 = [BRANCHES[(sIdx9 + 4) % 12], BRANCHES[(sIdx9 + 8) % 12]];
      const gongStars9 = sanHe9.flatMap((z) => auspByBranch[z] || []);
      if (gongStars9.length) { chars9.push("拱"); details9.push(`拱：${gongStars9.join("、")}在三方位（${sanHe9.join("/")}）`); }
      // 夹辅：吉星同居命宫两侧（财帛+相貌）
      const jiaStars9 = [...(caiBoZhi9 ? auspByBranch[caiBoZhi9] || [] : []), ...(xiangMaoZhi9 ? auspByBranch[xiangMaoZhi9] || [] : [])];
      if (jiaStars9.length >= 2 || (caiBoZhi9 && xiangMaoZhi9 && (auspByBranch[caiBoZhi9]?.length || 0) > 0 && (auspByBranch[xiangMaoZhi9]?.length || 0) > 0)) { chars9.push("夹辅"); details9.push(`夹辅：${jiaStars9.join("、")}居命宫两旁（${caiBoZhi9}/${xiangMaoZhi9}）`); }
      // 会：诸星聚一处（任意流年星同宫≥3）
      const cntByBranch: Record<string, string[]> = {};
      for (const [sName, pos] of Object.entries(transitChart.transitStars)) {
        if (pos.branchPalace) (cntByBranch[pos.branchPalace] ||= []).push(sName);
      }
      for (const [z, arr] of Object.entries(cntByBranch)) {
        if (arr.length >= 3) { chars9.push("会"); details9.push(`会：${arr.join("、")}聚${z}宫`); break; }
      }
      // 分：罗计异宫同现（拦截诸星于两路宫级近似）
      const luoZhi9 = transitChart.transitStars["罗睺"]?.branchPalace;
      const jiZhi9 = transitChart.transitStars["计都"]?.branchPalace;
      if (luoZhi9 && jiZhi9 && luoZhi9 !== jiZhi9) { chars9.push("分"); details9.push(`分：罗${luoZhi9}/计${jiZhi9}分截两路`); }
      // 引/从：吉星在命前（k=1..5）/命后（k=9..11），复用 B2706 k 环向
      const yin9: string[] = [], cong9: string[] = [];
      for (const z of Object.keys(auspByBranch)) {
        const k9 = (BRANCHES.indexOf(z) - sIdx9 + 12) % 12;
        if (k9 >= 1 && k9 <= 5) yin9.push(...auspByBranch[z]);
        else if (k9 >= 9) cong9.push(...auspByBranch[z]);
      }
      if (yin9.length) { chars9.push("引"); details9.push(`引：${yin9.join("、")}在命前`); }
      if (cong9.length) { chars9.push("从"); details9.push(`从：${cong9.join("、")}在命后`); }
      // 对：流年星躔第七宫
      const duiStars9 = qiGongZhi9 ? Object.entries(transitChart.transitStars).filter(([, p]) => p.branchPalace === qiGongZhi9).map(([n]) => n) : [];
      if (duiStars9.length) { chars9.push("对"); details9.push(`对：${duiStars9.join("、")}在第七宫（${qiGongZhi9}）`); }
      if (chars9.length) {
        chaogongShierzi = {
          chars: [...new Set(chars9)],
          detail: details9.join("；"),
          note: `朝拱夹辅分会引从对守 ${[...new Set(chars9)].join("、")} 命中——十二字字字要详察，方以格局考评贵贱；截/漏/岐（度级）未实装（张果星宗·通元赋 L1038）`,
        };
      }
    }
  }

  // ── B2711 四元注记（《张果星宗·通元赋》郑希诚注 L1037 四元段：
  // 「四元者，乃仁元、寿元、禄元、马元。经云：马元为贵禄，为禄仁元干配的无疑，寿元惟向
  // 纳音取要，在强宫与限随。时乃令星，命乃命主是也。」）──
  // 四元取法（果老 L716-720 十干化曜星例直录）：①禄元=年干禄星（L718 行序：甲木/乙火/丙水/
  // 丁太阳/戊水/己太阳/庚水/辛金/壬木/癸土）——与变曜天禄（甲火乙孛…）异表，果老原文双轨
  // 照录；②马元=驿马宫主星（L719「驿马宫主是又曰贵元」；驿马=年支三合冲位，与
  // guanxing_mifa 同表）；③仁元=年干五行本家星（L720「木木火火土土金金水水」=甲乙木丙丁火
  // 戊己土庚辛金壬癸水——「仁元干配」兼容）；④寿元=年柱纳音五行同类星（「寿元惟向纳音取」）。
  // 注记判定：四元星流年落在强宫（命宫/官禄/田宅/妻妾/男女/福德/财帛，《张果星宗》强宫论）
  // 即记「在强宫与限随」。贵人星（化贵）属郑注「马元为贵禄」贵义，诚实登记未并入。纯注记不改评分。
  let siyuanLiunian: QizhengLiunianYear["siyuanLiunian"] | undefined;
  {
    const yearGan11 = chart.bazi?.year?.gan;
    const yearZhi11 = chart.bazi?.year?.zhi;
    if (yearGan11 && yearZhi11) {
      const LU_YUAN11: Record<string, string> = { "甲": "木星", "乙": "火星", "丙": "水星", "丁": "太阳", "戊": "水星", "己": "太阳", "庚": "水星", "辛": "金星", "壬": "木星", "癸": "土星" };
      const GAN_ELEMENT11: Record<string, "木" | "火" | "土" | "金" | "水"> = { "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土", "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水" };
      const ELEM_STAR11: Record<string, string> = { "木": "木星", "火": "火星", "土": "土星", "金": "金星", "水": "水星" };
      const YIMA11: Record<string, string> = { "申": "寅", "子": "寅", "辰": "寅", "寅": "申", "午": "申", "戌": "申", "巳": "亥", "酉": "亥", "丑": "亥", "亥": "巳", "卯": "巳", "未": "巳" };
      const QIANG_PALACES11 = ["命宫", "官禄", "田宅", "夫妻", "男女", "福德", "财帛"];
      const ganEl11 = GAN_ELEMENT11[yearGan11];
      const nayin11 = chart.bazi?.year?.nayin || "";
      const nayinEl11 = nayin11.includes("金") ? "金" : nayin11.includes("木") ? "木" : nayin11.includes("水") ? "水" : nayin11.includes("火") ? "火" : nayin11.includes("土") ? "土" : "";
      const maZhi11 = YIMA11[yearZhi11];
      const maGong11 = maZhi11 ? Object.values(chart.palaces || {}).find((p) => p.branchPalace === maZhi11)?.name : undefined;
      const maStar11 = maGong11 ? chart.palaces?.[maGong11]?.rulerStar : undefined;
      const yuanDefs: { yuan: "仁元" | "寿元" | "禄元" | "马元"; star?: string }[] = [
        { yuan: "禄元", star: LU_YUAN11[yearGan11] },
        { yuan: "马元", star: maStar11 },
        { yuan: "仁元", star: ganEl11 ? ELEM_STAR11[ganEl11] : undefined },
        { yuan: "寿元", star: nayinEl11 ? ELEM_STAR11[nayinEl11] : undefined },
      ];
      const hits11: { yuan: "仁元" | "寿元" | "禄元" | "马元"; star: string; pos: string }[] = [];
      for (const def of yuanDefs) {
        if (!def.star) continue;
        const p11 = transitChart.transitStars[def.star];
        const palaceName11 = p11?.branchPalace ? Object.values(chart.palaces || {}).find((pp) => pp.branchPalace === p11.branchPalace)?.name : undefined;
        if (!p11 || !palaceName11) continue;
        if (QIANG_PALACES11.includes(palaceName11)) hits11.push({ yuan: def.yuan, star: def.star, pos: `${palaceName11}（${p11.branchPalace}）` });
      }
      if (hits11.length) {
        siyuanLiunian = {
          stars: hits11,
          note: `${hits11.map((h) => `${h.yuan}（${h.star}）在${h.pos}`).join("、")}——四元在强宫与限随：马元为贵禄，仁元干配，寿元向纳音取（张果星宗·通元赋 L1037 四元段）`,
        };
      }
    }
  }

  // ── B2712 罗计四格流年注记（《张果星宗·通元赋》郑希诚注 L1038-1039 罗计四格段）──
  // ①「罗计居子午，中分五五，可论日东月西」（罗计分踞子午中分诸曜，日在卯月酉曰日东月西）；
  // ②「罗计在巳亥为乾坤定位，平分诸曜拱天庭」（亥名天庭，安命亥+亥无星+诸曜分立拱之）；
  // ③「罗计在寅申，乃阴阳两关包裹众星朝帝阙」（午为帝阙，安命午+七政东南四余西北）；
  // ④「罗计在辰、戌、丑、未名为首尾横天，居子、午、卯、酉号曰阴阳居正」（日月坐四正）。
  // 流年注记只记格名与罗计宫位结构；安命加成条件（命亥/命午/日卯月酉/日月四正）同记。
  // 原文「但要四星得地各坐强宫而于命主为有助」的得地细判未实装（诚实登记）。纯注记不改评分。
  let luojiSige: QizhengLiunianYear["luojiSige"] | undefined;
  {
    const luoZhi12 = transitChart.transitStars["罗睺"]?.branchPalace;
    const jiZhi12 = transitChart.transitStars["计都"]?.branchPalace;
    const mingBranch12 = chart.palaces?.["命宫"]?.branchPalace;
    if (luoZhi12 && jiZhi12 && luoZhi12 !== jiZhi12 && mingBranch12) {
      const pair12 = [luoZhi12, jiZhi12].sort((a, b) => BRANCHES.indexOf(a) - BRANCHES.indexOf(b)).join("");
      const ge12: string[] = [];
      const det12: string[] = [];
      const sunZhi12 = transitChart.transitStars["太阳"]?.branchPalace;
      const moonZhi12 = transitChart.transitStars["太阴"]?.branchPalace;
      if (pair12 === "子午") {
        ge12.push("罗计子午中分五五");
        det12.push(`罗${luoZhi12}/计${jiZhi12}中分诸曜（左五宫右五宫）`);
        if (sunZhi12 === "卯" && moonZhi12 === "酉") det12.push("日东月西（日卯月酉）");
      } else if (pair12 === "巳亥") {
        ge12.push("乾坤定位拱天庭");
        det12.push(`罗${luoZhi12}/计${jiZhi12}平分诸曜（巳乾亥坤）`);
        if (mingBranch12 === "亥") det12.push("安命亥天庭" + (transitChart.transitStars["木星"]?.branchPalace !== "亥" && transitChart.transitStars["太阳"]?.branchPalace !== "亥" && !Object.values(transitChart.transitStars).some((p) => p.branchPalace === "亥") ? "、亥宫无星诸曜拱之" : "、亥宫有星"));
      } else if (pair12 === "寅申") {
        ge12.push("阴阳两关包裹众星");
        det12.push(`罗${luoZhi12}/计${jiZhi12}两关包裹（寅阳关申阴关）`);
        if (mingBranch12 === "午") det12.push("安命午朝帝阙");
      } else if (["辰", "戌", "丑", "未"].includes(luoZhi12) && ["辰", "戌", "丑", "未"].includes(jiZhi12)) {
        ge12.push("首尾横天");
        det12.push(`罗${luoZhi12}/计${jiZhi12}居四维首尾横天`);
        const SI_ZHENG12 = ["子", "午", "卯", "酉"];
        if (sunZhi12 && moonZhi12 && SI_ZHENG12.includes(sunZhi12) && SI_ZHENG12.includes(moonZhi12)) det12.push(`阴阳居正（日${sunZhi12}月${moonZhi12}）`);
      }
      if (ge12.length) {
        luojiSige = {
          ge: ge12,
          detail: det12.join("；"),
          note: `${ge12.join("、")}：${det12.join("；")}——罗计在子午则中分横截、在寅申巳亥则出干入坤、在辰戌丑未则首尾横天（张果星宗·通元赋 L1038-1039 罗计四格段）`,
        };
      }
    }
  }

  // ── B2713 日月坎离+两班向背注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「日月体君后之象，升入于坎离之中」：日为君象喜宰南离、月为后母喜升入坎离子午之位；
  //   「朝子午，暮卯酉，看垣殿之正偏。正殿者如日居午，月居未，偏垣如日居虚、房、昴、星四度，
  //   月躔危、毕、张、心四度」。→ 流年日躔午/月躔未=正殿；日躔子/月躔子=坎位升；偏垣=度级
  //   mansionName∈{虚,房,昴,星}/{危,毕,张,心}。
  // ②「分两班朝帝阙，辨阴阳之向背」：昼生太阳为重+金水引从；夜生太阴为重+火罗侍卫；
  //   日月守命/照命/拱命/夹命谓之向，不守不照不拱不夹谓之背；「火罗不宜并与月同宫」。
  let riyueKanli: QizhengLiunianYear["riyueKanli"] | undefined;
  {
    const sun13 = transitChart.transitStars["太阳"];
    const moon13 = transitChart.transitStars["太阴"];
    const mingBranch13 = chart.palaces?.["命宫"]?.branchPalace;
    if (sun13 && moon13 && mingBranch13) {
      const kanli13: string[] = [];
      // 坎离正殿/偏垣
      if (sun13.branchPalace === "午") kanli13.push("日居午正殿");
      else if (["虚", "房", "昴", "星"].includes(sun13.mansionName)) kanli13.push(`日躔${sun13.mansionName}偏垣`);
      else if (sun13.branchPalace === "子") kanli13.push("日升坎位");
      if (moon13.branchPalace === "未") kanli13.push("月居未正殿");
      else if (["危", "毕", "张", "心"].includes(moon13.mansionName)) kanli13.push(`月躔${moon13.mansionName}偏垣`);
      else if (moon13.branchPalace === "子") kanli13.push("月升坎位");
      // 两班向背：日月与命宫关系（守=同宫/照=对宫/拱=三合/夹=两邻）
      const sIdx13 = BRANCHES.indexOf(mingBranch13);
      const sanHe13 = [BRANCHES[(sIdx13 + 4) % 12], BRANCHES[(sIdx13 + 8) % 12]];
      const rels13: string[] = [];
      for (const [nm, pos] of [["日", sun13], ["月", moon13]] as const) {
        if (pos.branchPalace === mingBranch13) rels13.push(`${nm}守命`);
        else if (pos.branchPalace === BRANCHES[(sIdx13 + 6) % 12]) rels13.push(`${nm}照命`);
        else if (sanHe13.includes(pos.branchPalace)) rels13.push(`${nm}拱命`);
        else if (pos.branchPalace === BRANCHES[(sIdx13 + 1) % 12] || pos.branchPalace === BRANCHES[(sIdx13 + 11) % 12]) rels13.push(`${nm}夹命`);
      }
      const isDay13 = chart.isDaytime !== false;
      const zhong13 = isDay13 ? "太阳" : "太阴";
      const fu13 = isDay13 ? ["金星", "水星"] : ["火星", "罗睺"];
      const fuPos13 = fu13.map((s) => transitChart.transitStars[s]?.branchPalace).filter(Boolean) as string[];
      const fuMing13 = fuPos13.some((z) => z === mingBranch13 || sanHe13.includes(z) || z === BRANCHES[(sIdx13 + 6) % 12]);
      const huoLuoYue13 = !isDay13 && ["火星", "罗睺"].some((s) => transitChart.transitStars[s]?.branchPalace === moon13.branchPalace);
      const xiangbei13 = rels13.length ? `向（${rels13.join("、")}）` : "背（日月不守不照不拱不夹）";
      {
        const parts13 = [`${zhong13}为重（${isDay13 ? "昼生" : "夜生"}）`, xiangbei13];
        if (fuMing13) parts13.push(`${isDay13 ? "金水引从" : "火罗侍卫"}环照三方四正`);
        if (huoLuoYue13) parts13.push("火罗与月同宫（原文戒之）");
        riyueKanli = {
          kanli: kanli13,
          xiangbei: xiangbei13,
          note: `${parts13.join("；")}——日月体君后之象升入坎离，昼日金水辅从夜月火罗侍卫，向明得之为贵（张果星宗·通元赋 L1039 日月坎离/分两班朝帝阙段）`,
        };
      }
    }
  }

  // ── B2714 五曜连珠+二星合壁注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「五曜连珠」：五星（木火土金水）连续居相邻宫序次一边，各居垣大贵；又如金水木火土
  //   顺行各宫次第相生辅阳拱命。→ 流年五星躔宫构成连续地支段（≥5 连续支区间）记「五曜
  //   连珠」；五星五行顺次相生链 ≥3 连加注「次第相生」。
  // ②「二星合壁」：日月同宫在壁度谓之合壁（壁乃文章之府），月在日先者亦为贵局。→ 流年
  //   日月同宫记「日月同宫」；同宫且日/月 mansionName='壁'记「二星合壁」；月黄经在日前
  //   （同宫内）加注「月在日先」。
  // ③戴天履地/出干入巽格（命亥木室壁+火戌金酉水申等）组合复杂——诚实登记未实装。
  let lianzhuHebi: QizhengLiunianYear["lianzhuHebi"] | undefined;
  {
    const W5 = ["木星", "火星", "土星", "金星", "水星"];
    const EL5: Record<string, string> = { "木星": "木", "火星": "火", "土星": "土", "金星": "金", "水星": "水" };
    const GEN11: Record<string, string> = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
    const w5pos = W5.map((s) => ({ s, z: transitChart.transitStars[s]?.branchPalace }));
    if (w5pos.every((x) => x.z)) {
      const idxs = w5pos.map((x) => BRANCHES.indexOf(x.z!)).sort((a, b) => a - b);
      // 连续支段（允许跨子午不取——原文序次一边）：idxs 连续递增 1
      let isRun = true;
      for (let i = 1; i < 5; i++) if (idxs[i] - idxs[i - 1] !== 1) { isRun = false; break; }
      const ge14: string[] = [];
      const det14: string[] = [];
      if (isRun) {
        ge14.push("五曜连珠");
        det14.push(`五星序次一边（${w5pos.map((x) => `${x.s}${x.z}`).join("、")}）`);
        // 顺次相生链：按支序五星五行相邻相生 ≥3 连
        const byOrder = w5pos.slice().sort((a, b) => BRANCHES.indexOf(a.z!) - BRANCHES.indexOf(b.z!));
        let chain = 1, maxChain = 1;
        for (let i = 1; i < byOrder.length; i++) {
          if (GEN11[EL5[byOrder[i - 1].s]] === EL5[byOrder[i].s]) { chain++; maxChain = Math.max(maxChain, chain); } else chain = 1;
        }
        if (maxChain >= 3) det14.push(`顺次相生 ${maxChain} 连`);
      }
      const sun14 = transitChart.transitStars["太阳"];
      const moon14 = transitChart.transitStars["太阴"];
      if (sun14 && moon14 && sun14.branchPalace === moon14.branchPalace) {
        const isBi14 = sun14.mansionName === "壁" || moon14.mansionName === "壁";
        ge14.push(isBi14 ? "二星合壁" : "日月同宫");
        det14.push(`日月同躔${sun14.branchPalace}宫${isBi14 ? `（${sun14.mansionName === "壁" ? "日" : "月"}躔壁宿文章之府）` : ""}`);
        if (((moon14.longitude - sun14.longitude + 360) % 360) < 180) det14.push("月在日先（贵局）");
      }
      if (ge14.length) {
        lianzhuHebi = {
          ge: ge14,
          detail: det14.join("；"),
          note: `${ge14.join("、")}：${det14.join("；")}——五曜连珠世不多见贵格须限步遇之乃吉，日月同宫在壁度谓之合壁（张果星宗·通元赋 L1039 五曜连珠/二星合壁段）`,
        };
      }
    }
  }

  // ── B2715 文武两班+君臣庆会注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「文武两班」：罗计拦截分出四余，五星在东南曰文、四余在西北曰武，分列两班以朝帝阙；
  //   日月同在午宫（日守星宿月守张宿）亦是；五星四余相生相顺为合格，相克相刑不取。→
  //   流年盘：东南（寅卯辰巳午未）五星+西北（申酉戌亥子丑）四余各自成班记「文武两班」；
  //   日月同午加注；相生顺/相克刑以五星邻支五行相生链判定。
  // ②「君臣庆会」：日居午垣月居未垣，吾命其中；众星辅佐同行胥于一宫一宿最贵（星聚东井）。→
  //   流年日午+月未记「君臣庆会」；命在午/未加注「命立帝阙」；众星同宫≥3 加注「星聚」。
  let wenwuJunchen: QizhengLiunianYear["wenwuJunchen"] | undefined;
  {
    const SE15 = ["寅", "卯", "辰", "巳", "午", "未"];
    const NW15 = ["申", "酉", "戌", "亥", "子", "丑"];
    const W5_15 = ["木星", "火星", "土星", "金星", "水星"];
    const SY15 = ["紫气", "月孛", "罗睺", "计都"];
    const ge15: string[] = [];
    const det15: string[] = [];
    const wZhi15 = W5_15.map((s) => transitChart.transitStars[s]?.branchPalace);
    const yZhi15 = SY15.map((s) => transitChart.transitStars[s]?.branchPalace);
    if (wZhi15.every(Boolean) && yZhi15.every(Boolean)) {
      const wAllSE15 = wZhi15.every((z) => SE15.includes(z!));
      const yAllNW15 = yZhi15.every((z) => NW15.includes(z!));
      const wAllNW15 = wZhi15.every((z) => NW15.includes(z!));
      const yAllSE15 = yZhi15.every((z) => SE15.includes(z!));
      if ((wAllSE15 && yAllNW15) || (wAllNW15 && yAllSE15)) {
        ge15.push("文武两班");
        det15.push(`五星${wAllSE15 ? "东南" : "西北"}曰${wAllSE15 ? "文" : "武"}、四余${yAllNW15 ? "西北" : "东南"}曰${yAllNW15 ? "武" : "文"}，分列两班`);
      }
    }
    const sun15 = transitChart.transitStars["太阳"];
    const moon15 = transitChart.transitStars["太阴"];
    const mingBranch15 = chart.palaces?.["命宫"]?.branchPalace;
    if (sun15 && moon15) {
      if (sun15.branchPalace === "午" && moon15.branchPalace === "未") {
        ge15.push("君臣庆会");
        det15.push("日居午垣月居未垣");
        if (mingBranch15 === "午" || mingBranch15 === "未") det15.push(`命立帝阙（命${mingBranch15}）`);
      } else {
        // 分项诚实注：流年盘年中取象太阳恒未宫（B2713 发现），日午结构性不可达——分项可达时单独记
        if (moon15.branchPalace === "未" && !ge15.includes("君臣庆会")) det15.push(`月居未垣（${"流年取象分项；日居午垣须日午月未全合方成格"}）`);
      }
      if (sun15.branchPalace === "午" && moon15.branchPalace === "午") det15.push("日月同在午宫（日守星宿月守张宿亦是）");
    }
    if (ge15.length || det15.length) {
      // 星聚加注（任意宫 ≥3 流年星）
      const cnt15: Record<string, number> = {};
      for (const p of Object.values(transitChart.transitStars)) if (p.branchPalace) cnt15[p.branchPalace] = (cnt15[p.branchPalace] || 0) + 1;
      const ju15 = Object.entries(cnt15).find(([, c]) => c >= 3);
      if (ju15) det15.push(`星聚${ju15[0]}宫（${ju15[1]}曜，如星聚东井尤加奇伟）`);
      wenwuJunchen = { ge: ge15, detail: det15.join("；"), note: `${ge15.length ? ge15.join("、") + "：" : ""}${det15.join("；")}——文武两班以朝帝阙、君臣庆会而吾命其中（张果星宗·通元赋 L1039 文武两班/君臣庆会段）` };
    }
  }

  // ── B2716 守一空一+居三隔三注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「守一空一」：十一曜排列于十一宫各守其一，惟一宫无星辰而命居之（众星环遶命位）。
  //   → 流年盘：11 曜躔宫互不相同（分跱 11 宫）且命宫无星。天文注记：日月黄经差任意，
  //   同宫时结构性不可能（占宫≤10）——诚实登记。
  // ②「居三隔三」：子丑寅有星/卯辰巳无星/午未申有星/酉戌亥无星（三三分段交替，段首任意
  //   旋转）；星辰得地相顺相生为吉，背命非贵。→ 流年盘：恰 6 宫有星且构成两段各三连宫、
  //   两段间各隔三连空宫（旋转 12 起点含方向）。
  let shouyiJusan: QizhengLiunianYear["shouyiJusan"] | undefined;
  {
    const ALL16 = ["太阳", "太阴", "木星", "火星", "土星", "金星", "水星", "紫气", "月孛", "罗睺", "计都"];
    const mingBranch16 = chart.palaces?.["命宫"]?.branchPalace;
    const pos16 = ALL16.map((s) => transitChart.transitStars[s]?.branchPalace).filter(Boolean) as string[];
    if (mingBranch16 && pos16.length === 11) {
      const ge16: string[] = [];
      const det16: string[] = [];
      const uniq16 = new Set(pos16);
      // 守一空一：11 曜分跱 11 宫互不相同 + 命宫无星
      if (uniq16.size === 11 && !pos16.includes(mingBranch16)) {
        ge16.push("守一空一");
        det16.push("十一曜分跱十一宫各守其一，命宫独守空位众星环遶");
      }
      // 居三隔三：恰 6 宫有星构成两段各三连宫、间隔三连空宫（12 旋转起点）
      const occ16 = BRANCHES.map((b) => pos16.includes(b));
      const occCount16 = occ16.filter(Boolean).length;
      if (occCount16 === 6) {
        for (let st = 0; st < 12; st++) {
          const pat = (off: number) => occ16[(st + off) % 12];
          const seg = (off: number) => pat(off) && pat(off + 1) && pat(off + 2);
          const gap = (off: number) => !pat(off) && !pat(off + 1) && !pat(off + 2);
          if (seg(0) && gap(3) && seg(6) && gap(9)) {
            ge16.push("居三隔三");
            det16.push(`${BRANCHES[st]}${BRANCHES[(st + 1) % 12]}${BRANCHES[(st + 2) % 12]}与${BRANCHES[(st + 6) % 12]}${BRANCHES[(st + 7) % 12]}${BRANCHES[(st + 8) % 12]}有星，其间各隔三宫`);
            break;
          }
        }
      }
      if (ge16.length) {
        const beiMing16 = ge16.includes("居三隔三") && !pos16.includes(mingBranch16);
        if (beiMing16) det16.push("星辰不背命（得地相顺相生为吉，背命则非贵）");
        shouyiJusan = { ge: ge16, detail: det16.join("；"), note: `${ge16.join("、")}：${det16.join("；")}——守一空一格/居三隔三格（张果星宗·通元赋 L1039 守一空一/居三隔三段）` };
      }
    }
  }

  // ── B2718 四余变格注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「太乙抱蟾于酉未……与月同躔合格」：流年月孛与太阴同宫（酉/未加注孛乐之地）。
  // ②「计都朝斗于丑牛。斗牛亦文章之府，计临反吉」：流年计都躔丑。
  // ③「计罗火孛聚丑亥……聚在丑宫为拱斗，聚在亥宫为朝天」：计罗火孛四曜同聚一宫（丑/亥）。
  // ④「背君朝主」：安命巳+月水同躔巳（自月言过其君遇其主）；水入未为一星伴月。
  //   注记级宫位判定；度级（斗宿/牛宿）未并入。原文「化贱为贵」解释性断语不实装。
  let siyuBianGe: QizhengLiunianYear["siyuBianGe"] | undefined;
  {
    const ge18: string[] = [];
    const det18: string[] = [];
    const bei18 = transitChart.transitStars["月孛"];
    const moon18 = transitChart.transitStars["太阴"];
    const ji18 = transitChart.transitStars["计都"];
    const luo18 = transitChart.transitStars["罗睺"];
    const huo18 = transitChart.transitStars["火星"];
    if (bei18 && moon18 && bei18.branchPalace === moon18.branchPalace) {
      ge18.push("太乙抱蟾");
      det18.push(`月孛与太阴同躔${moon18.branchPalace}宫${["酉", "未"].includes(moon18.branchPalace) ? "（酉未孛乐之地最合格）" : ""}`);
    }
    if (ji18?.branchPalace === "丑") {
      ge18.push("计都朝斗");
      det18.push("计都躔丑（斗牛文章之府计临反吉）");
    }
    const four18 = [ji18, luo18, huo18, bei18].map((x) => x?.branchPalace);
    if (four18.every(Boolean)) {
      const first18 = four18[0]!;
      if (four18.every((z) => z === first18) && ["丑", "亥"].includes(first18)) {
        ge18.push(first18 === "丑" ? "朝天拱斗（拱斗）" : "朝天拱斗（朝天）");
        det18.push(`计罗火孛四曜同聚${first18}宫${first18 === "丑" ? "为拱斗" : "为朝天"}（凶曜向尊反为贵格）`);
      }
    }
    const mingBranch18 = chart.palaces?.["命宫"]?.branchPalace;
    const shui18 = transitChart.transitStars["水星"];
    if (mingBranch18 === "巳" && moon18 && shui18 && moon18.branchPalace === "巳" && shui18.branchPalace === "巳") {
      ge18.push("背君朝主");
      det18.push("命巳月水同躔巳（自月言过其君遇其主）");
    } else if (moon18?.branchPalace === "未" && shui18?.branchPalace === "未" && mingBranch18 === "巳") {
      det18.push("水入未为一星伴月（命巳）");
    }
    if (ge18.length || det18.length) {
      siyuBianGe = { ge: ge18, detail: det18.join("；"), note: `${ge18.length ? ge18.join("、") + "：" : ""}${det18.join("；")}——四余变格凶曜向尊反为贵（张果星宗·通元赋 L1039 太乙抱蟾计都朝斗段）` };
    }
  }

  // ── B2719 天地清宁+日月丽正注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「天地清宁」：日月居午未（清于上）+金水各奠其垣+土居子丑（宁于下）+木火各奠其垣；
  //   安命午未极贵。「奠垣」宫级简化口径：金水躔巳午未申酉（金水垣域——金垣申酉水垣巳亥
  //   宫位近域）且木火躔寅卯辰巳午未（木火东 南垣域）；土居子/丑。「或干为天门木居之，巽为
  //   地户水居之」变通格：木躔亥（干为天门）+水躔辰巳（巽为地户）。
  // ②「日月丽正」：日午月未（或日躔卯房月躔酉毕——度级诚实未实装）+五星引从朝拱（复用
  //   B2709 宫级口径：引=命前从=命后朝=拱=三合）乃大贵。
  // 注记级；「着明之象」「大贵格」断语不实装。度级（卯房/酉毕）未实装诚实登记。
  let tiandiQingning: QizhengLiunianYear["tiandiQingning"] | undefined;
  {
    const ge19: string[] = [];
    const det19: string[] = [];
    const sun19 = transitChart.transitStars["太阳"];
    const moon19 = transitChart.transitStars["太阴"];
    const jin19 = transitChart.transitStars["金星"];
    const shui19 = transitChart.transitStars["水星"];
    const tu19 = transitChart.transitStars["土星"];
    const mu19 = transitChart.transitStars["木星"];
    const huo19 = transitChart.transitStars["火星"];
    const mingBranch19 = chart.palaces?.["命宫"]?.branchPalace;
    if (sun19 && moon19 && jin19 && shui19 && tu19 && mu19 && huo19) {
      // 天地清宁：日月午未（或日午月未分项）+金水奠垣+土子丑+木火奠垣
      const riYueWuWei19 = sun19.branchPalace === "午" && moon19.branchPalace === "未";
      const jinShuiDian19 = ["巳", "午", "未", "申", "酉"].includes(jin19.branchPalace) && ["辰", "巳", "亥", "子", "申"].includes(shui19.branchPalace);
      const tuZiChou19 = ["子", "丑"].includes(tu19.branchPalace);
      const muHuoDian19 = ["寅", "卯", "辰", "巳", "午", "未"].includes(mu19.branchPalace) && ["寅", "卯", "辰", "巳", "午", "未"].includes(huo19.branchPalace);
      if (riYueWuWei19 && jinShuiDian19 && tuZiChou19 && muHuoDian19) {
        ge19.push("天地清宁");
        det19.push(`日月居午未清于上，金水各奠其垣，土居${tu19.branchPalace}宁于下，木火各奠其垣${mingBranch19 === "午" || mingBranch19 === "未" ? "，安命午未极贵" : ""}`);
      } else {
        // 变通格：干为天门木居之+巽为地户水居之
        if (mu19.branchPalace === "亥" && ["辰", "巳"].includes(shui19.branchPalace)) {
          ge19.push("天地清宁（变通）");
          det19.push("干为天门木居之，巽为地户水居之（原文变通格）");
        }
      }
      // 日月丽正：日午月未+五星引从朝拱命
      if (riYueWuWei19 && mingBranch19) {
        const sIdx19 = BRANCHES.indexOf(mingBranch19);
        const yin19 = BRANCHES[(sIdx19 + 1) % 12]; // 命前
        const cong19 = BRANCHES[(sIdx19 + 11) % 12]; // 命后
        const gong19 = [BRANCHES[(sIdx19 + 4) % 12], BRANCHES[(sIdx19 + 8) % 12]];
        const w5Zhi19 = [jin19, shui19, tu19, mu19, huo19].map((x) => x.branchPalace);
        const yinCong19 = w5Zhi19.some((z) => z === yin19) && w5Zhi19.some((z) => z === cong19);
        const chaoGong19 = w5Zhi19.some((z) => z === mingBranch19) || w5Zhi19.some((z) => gong19.includes(z));
        if (yinCong19 || chaoGong19) {
          ge19.push("日月丽正");
          det19.push(`日午月未着明之象，五星${yinCong19 ? "引从（命前后各一）" : ""}${yinCong19 && chaoGong19 ? "、" : ""}${chaoGong19 ? "朝拱（守/三合拱命）" : ""}`);
        }
      }
    }
    if (ge19.length) {
      tiandiQingning = { ge: ge19, detail: det19.join("；"), note: `${ge19.join("、")}：${det19.join("；")}——天地清宁日月丽正（张果星宗·通元赋 L1039 天地清宁/日月丽正段）` };
    }
  }

  // ── B2720 群星朝北+众曜拱南注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「群星朝北：亥子乃天门，北阙之上，众星环遶而归向之，所谓天上星辰皆拱北」→ 流年盘
  //   ≥5 曜躔亥/子二宫（环遶北阙）。
  // ②「众曜拱南：或众曜趋拱南离巳午，少微紫微二垣身命相关。行限相遇顺吉逆凶」→ 流年盘
  //   ≥5 曜躔巳/午二宫（趋拱南离）+命/身在巳午加「身命相关」注；命不在则 det 注「行限相遇」。
  //   口径：11 曜中 ≥5 聚亥子（拱北）或巳午（拱南）。四余计入（原文「众星/众曜」）。
  let qunbeiZhongnan: QizhengLiunianYear["qunbeiZhongnan"] | undefined;
  {
    const ALL20 = ["太阳", "太阴", "木星", "火星", "土星", "金星", "水星", "紫气", "月孛", "罗睺", "计都"];
    const ge20: string[] = [];
    const det20: string[] = [];
    const zhi20 = ALL20.map((s) => ({ s, z: transitChart.transitStars[s]?.branchPalace })).filter((x) => x.z);
    const mingBranch20 = chart.palaces?.["命宫"]?.branchPalace;
    const shenBranch20 = chart.palaces?.["身宫"]?.branchPalace;
    if (zhi20.length >= 5) {
      const beiCnt20 = zhi20.filter((x) => ["亥", "子"].includes(x.z!));
      const nanCnt20 = zhi20.filter((x) => ["巳", "午"].includes(x.z!));
      if (beiCnt20.length >= 5) {
        ge20.push("群星朝北");
        det20.push(`${beiCnt20.length}曜躔亥子环遶北阙（${beiCnt20.slice(0, 6).map((x) => x.s).join("、")}${beiCnt20.length > 6 ? "等" : ""}）——天上星辰皆拱北`);
      }
      if (nanCnt20.length >= 5) {
        ge20.push("众曜拱南");
        const sm20 = (mingBranch20 && ["巳", "午"].includes(mingBranch20)) || (shenBranch20 && ["巳", "午"].includes(shenBranch20));
        det20.push(`${nanCnt20.length}曜趋拱南离巳午（${nanCnt20.slice(0, 6).map((x) => x.s).join("、")}${nanCnt20.length > 6 ? "等" : ""}）${sm20 ? "，少微紫微二垣与身命相关（命/身在巳午）" : "，行限相遇则顺吉反是逆凶"}`);
      }
    }
    if (ge20.length) {
      qunbeiZhongnan = { ge: ge20, detail: det20.join("；"), note: `${ge20.join("、")}：${det20.join("；")}——群星朝北众曜拱南（张果星宗·通元赋 L1039 群星朝北/众曜拱南段）` };
    }
  }

  // ── B2721 八卦合格/失格注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // 合格四：①天地开明=水居申+木居亥（命安申/亥加注）+罗计在子午拦截（罗计在辰戌中拦为破）；
  // ②山泽通气=木居艮（寅丑宫位——艮为寅丑之间，宫级取寅）+金居兑（酉）；③水火既济=火午+水子
  //   （或水居火位火居水位即相射对偶，既济取火午水子正位）；④风雷鼓舞=水居巽巳+火居震卯
  //   （原文「水火二星各守本宫」——震卯雷门/巽巳风府；命在辰取左右奋迅）。
  // 失格四：⑤乾坤否塞=金罗同躔亥+土计同躔申（天地混沌）；⑥风雷相薄=水临卯+火在巳；
  // ⑦水火相射=水在午+火在子（或水居火位/火居水位——宫级对偶即记）；⑧山泽沉埋=金入寅+水在酉。
  // 注：③与⑦共享火午水子结构——原文既济=火旺午水清子正位，相射=水午火子交冲（互位）。
  //   宫级二星互位判定：既济记「火午水子」，相射记「水午火子」——按星宫对归一区分。
  let baguaGe: QizhengLiunianYear["baguaGe"] | undefined;
  {
    const z21 = (s: string) => transitChart.transitStars[s]?.branchPalace;
    const ge21: string[] = [];
    const det21: string[] = [];
    const shui21 = z21("水星"); const mu21 = z21("木星"); const jin21 = z21("金星");
    const huo21 = z21("火星"); const tu21 = z21("土星");
    const luo21 = z21("罗睺"); const ji21 = z21("计都");
    const mingBranch21 = chart.palaces?.["命宫"]?.branchPalace;
    if (shui21 && mu21 && jin21 && huo21 && tu21 && luo21 && ji21) {
      // ① 天地开明（合格）+罗计拦截/破格判定
      if (shui21 === "申" && mu21 === "亥") {
        const lanjie21 = (luo21 === "子" && ji21 === "午") || (luo21 === "午" && ji21 === "子");
        const po21 = (luo21 === "辰" && ji21 === "戌") || (luo21 === "戌" && ji21 === "辰");
        if (lanjie21 && !po21) {
          ge21.push("天地开明");
          det21.push(`水居申木居亥+罗计子午拦截${mingBranch21 === "申" || mingBranch21 === "亥" ? "，命安申/亥开明之义" : ""}`);
        } else if (po21) {
          det21.push("天地开明破格（罗计辰戌中拦）");
        }
      }
      // ② 山泽通气：木居艮（寅）+金居兑（酉）
      if (mu21 === "寅" && jin21 === "酉") {
        ge21.push("山泽通气");
        det21.push("木居艮（寅）金居兑（酉）二星得所");
      }
      // ③ 水火既济：火午+水子（正位）
      if (huo21 === "午" && shui21 === "子") {
        ge21.push("水火既济");
        det21.push("火旺南离午位水清宝瓶子宫，火炎上水润下有既济之功");
      }
      // ④ 风雷鼓舞：水居巽（巳）+火居震（卯）
      if (shui21 === "巳" && huo21 === "卯") {
        ge21.push("风雷鼓舞");
        det21.push(`水居巽巳风府火居震卯雷门各守本宫${mingBranch21 === "辰" ? "，命在辰取左右奋迅" : ""}`);
      }
      // ⑤ 乾坤否塞：金罗同躔亥+土计同躔申
      if (jin21 === "亥" && luo21 === "亥" && tu21 === "申" && ji21 === "申") {
        ge21.push("乾坤否塞");
        det21.push("亥宫金罗交制申宫土计混淆，天地混沌之象");
      }
      // ⑥ 风雷相薄：水临卯+火在巳
      if (shui21 === "卯" && huo21 === "巳") {
        ge21.push("风雷相薄");
        det21.push("水临卯伤火火至巳受制相薄（主人伤残——注记不展开断语）");
      }
      // ⑦ 水火相射：水在午+火在子（互位交冲）
      if (shui21 === "午" && huo21 === "子") {
        ge21.push("水火相射");
        det21.push("水在午火在子交相冲战（水居火位火居水位）");
      }
      // ⑧ 山泽沉埋：金入寅+水在酉
      if (jin21 === "寅" && shui21 === "酉") {
        ge21.push("山泽沉埋");
        det21.push("金入寅体绝水至酉受伤沉埋之象");
      }
    }
    if (ge21.length || det21.length) {
      baguaGe = { ge: ge21, detail: det21.join("；"), note: `${ge21.length ? "八卦格【" + ge21.join("、") + "】：" : ""}${det21.join("；")}——八卦合格/失格虚拱总义：皆与三方四正无干，须日月关命得位，罗计在外拦截不可混入（张果星宗·通元赋 L1039 八卦八段）` };
    }
  }

  // ── B2722 贵无伤富无耗+格高星困+官福刃雄注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // 流年盘宫级口径（命主/身主非流年盘概念，以下以流年四吉星临命义近似）——
  // ①贵无伤：官禄/福德吉星（日木土火）临命且不受克制（命宫不逢克命五行之星）——
  //   「福禄二星取贵不受制而逢生」；②富无耗：田财义以土（田宅义）金星（财帛义）临命不逢克。
  // ③身主弱命主羸：命宫无吉星而凶曜（罗计/计都/紫气逆四时）临——流年盘简化为：罗睺或计都
  //   临命且命宫无日木土火金水（偃蹇注）；④命临杀位：白虎天雄宫（驾前第 9 宫）有凶曜临。
  // ⑤格高星困：土泄气（土躔土垣辰戌丑未——泄气义）或金困（金躔木垣寅卯）或火逼金龙
  //   （火金同宫）——「苗不秀秀不实多学少成」注；⑥官福刃雄：官禄义星（日/木）躔宫与
  //   地雄宫（驾前白虎天雄支）同——「地雌天雄守之惹是招非」注（地雌=丧门同宫支）。
  let guiFuWuShang: QizhengLiunianYear["guiFuWuShang"] | undefined;
  {
    // 局部五行表：宫支五行 + 五行相克（克者→受克者）
    const ZHI_WUXING_LOCAL: Record<string, string> = { "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金", "戌": "土", "亥": "水" };
    const KE_WX: Record<string, string> = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };
    const z22 = (s: string) => transitChart.transitStars[s]?.branchPalace;
    const ge22: string[] = [];
    const det22: string[] = [];
    const EL22: Record<string, string> = { "太阳": "火", "太阴": "水", "木星": "木", "火星": "火", "土星": "土", "金星": "金", "水星": "水", "罗睺": "火", "计都": "土", "紫气": "木", "月孛": "水" };
    const AUSP22 = ["太阳", "木星", "土星", "火星"];
    const mingBranch22 = chart.palaces?.["命宫"]?.branchPalace;
    const mingIdx22 = mingBranch22 ? BRANCHES.indexOf(mingBranch22) : -1;
    const mingWx22 = mingIdx22 >= 0 ? ZHI_WUXING_LOCAL[mingBranch22!] : undefined;
    const starsInMing22 = Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === mingBranch22);
    if (mingIdx22 >= 0) {
      const gui22 = starsInMing22.filter(([s]) => AUSP22.includes(s) || s === "金星");
      const keMing22 = starsInMing22.filter(([s]) => mingWx22 && EL22[s] && KE_WX[EL22[s]] === mingWx22);
      // ①贵无伤：官福义星（日木土火）临命且无克命五行之星同宫
      if (gui22.some(([s]) => AUSP22.includes(s)) && keMing22.length === 0) {
        ge22.push("贵无伤");
        det22.push(`官福义星（${gui22.filter(([s]) => AUSP22.includes(s)).map(([s]) => s).join("、")}）临命不受制而逢生`);
      }
      // ②富无耗：财田义星（金/土）临命不逢克
      if (gui22.some(([s]) => s === "金星" || s === "土星") && keMing22.length === 0) {
        ge22.push("富无耗");
        det22.push(`财田义星（${gui22.filter(([s]) => s === "金星" || s === "土星").map(([s]) => s).join("、")}）临命不逢克而遇生`);
      }
      // ③身主弱命主羸：罗计临命且命宫无七政吉星
      if (starsInMing22.some(([s]) => s === "罗睺" || s === "计都") && !starsInMing22.some(([s]) => AUSP22.includes(s) || s === "金星" || s === "水星")) {
        ge22.push("身主弱命主羸");
        det22.push("罗/计临命而七政吉星不临（始终偃蹇之象——注记）");
      }
      // ④命临杀位：白虎天雄宫（驾前第 9 位）有凶曜临+弱宫注
      const baiHuZhi22 = BRANCHES[(mingIdx22 >= 0 ? (BRANCHES.indexOf(taiSuiBranch) + 9) % 12 : 0)];
      if (mingBranch22 === baiHuZhi22 && starsInMing22.some(([s]) => s === "罗睺" || s === "计都" || s === "月孛")) {
        det22.push("命临白虎天雄杀位而凶曜守之（决主困厄——注记）");
      }
    }
    // ⑤格高星困：土居土垣泄气（辰戌丑未）/金困木垣（寅卯）/火逼金龙（火金同宫）
    {
      const kun22: string[] = [];
      if (["辰", "戌", "丑", "未"].includes(z22("土星") ?? "")) kun22.push("土居垣而泄气");
      if (["寅", "卯"].includes(z22("金星") ?? "")) kun22.push("金困木垣");
      if (z22("火星") && z22("火星") === z22("金星")) kun22.push("火逼金龙（火金同宫）");
      if (kun22.length) {
        ge22.push("格高星困");
        det22.push(`${kun22.join("、")}（苗不秀秀不实多学少成——注记）`);
      }
    }
    // ⑥官福刃雄：官福义星（日/木）躔宫与白虎天雄宫（驾前第 9 位支）同
    {
      const xiongZhi22 = BRANCHES[(BRANCHES.indexOf(taiSuiBranch) + 9) % 12];
      const daoXiong22 = ["太阳", "木星"].filter((s) => z22(s) === xiongZhi22);
      if (daoXiong22.length) {
        ge22.push("官福刃雄");
        det22.push(`${daoXiong22.join("、")}躔白虎天雄之宫（地雄守官福惹是招非——注记）`);
      }
    }
    if (ge22.length || det22.length) {
      guiFuWuShang = { ge: ge22, detail: det22.join("；"), note: `${ge22.length ? "【" + ge22.join("、") + "】：" : ""}${det22.join("；")}——贵无伤富无耗世代敷荣/格高星困苗不秀（张果星宗·通元赋 L1039 贵无伤段/格高星困段/官福刃雄段）` };
    }
  }

  // ── B2723 会三元+月扶斗柄+天经地纬防斗柄注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「身命官福，最喜三元。身命官福更会三元，则当全美」：B2711 四元星（禄/马/仁/寿元）
  //   流年躔身宫/命宫/官禄宫三义宫任一 → 记「会三元」（全美注）。
  // ②「月扶斗柄」（L997 同文格）：「凡月建所在，则是斗柄魁星之所指也……若太阴在月建之位者，
  //   乃合此格」——流年太阴躔本命月建支（本命月支）。「太阴与吉星同宫则为吉，若使土孛罗计
  //   侵之，则又为凶」分注。
  // ③「左经右纬，须防斗柄。天经地纬二星最忌斗柄，指破反失格矣，若引从者吉」：天经星=年干
  //   五虎遁至命宫所得干之干主五行星（dunGanOf 同源）、地纬星=命宫支神五行星——二星躔月建
  //   支（指破）或躔月建前后支（引从吉）分注。
  // ④「挈提者凶，则内喜乎善」：引从位（月建±1 支）有凶曜则注「宜见吉星以救之」。
  // 诚实登记：斗标戌时加月建顺数至生时取法（L450）与月建支序不合（辰时生人得丑为地支回退）
  //   ——本轮采用 L997 月扶斗柄口径（太阴在月建位），斗标宫位法未实装。
  let sanyuanDouBing: QizhengLiunianYear["sanyuanDouBing"] | undefined;
  {
    const ge23: string[] = [];
    const det23: string[] = [];
    const moonZhi23 = transitChart.transitStars["太阴"]?.branchPalace;
    const yueJian23 = chart.bazi?.month?.zhi; // 本命月建
    const mingBranch23 = chart.palaces?.["命宫"]?.branchPalace;
    if (yueJian23) {
      // ② 月扶斗柄
      if (moonZhi23 === yueJian23) {
        const sameGong23 = Object.entries(transitChart.transitStars).filter(([s, st]) => s !== "太阴" && st?.branchPalace === moonZhi23);
        const ji23 = sameGong23.filter(([s]) => ["太阳", "木星", "火星", "土星", "金星", "水星", "紫气"].includes(s));
        const xiong23 = sameGong23.filter(([s]) => ["土星", "月孛", "罗睺", "计都"].includes(s));
        ge23.push("月扶斗柄");
        det23.push(`太阴躔月建${yueJian23}（斗柄所指）${xiong23.length ? `，${xiong23.map(([s]) => s).join("、")}侵之则凶（不可执一概而论）` : ji23.length ? `，与${ji23.map(([s]) => s).join("、")}吉星同宫则吉` : ""}`);
      }
      // ③ 天经地纬防斗柄
      const yearGan23 = chart.bazi?.year?.gan;
      if (yearGan23 && mingBranch23) {
        const jingGan23 = dunGanOf(yearGan23, mingBranch23);
        const GAN_WX23: Record<string, string> = { "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土", "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水" };
        const jingStar23 = jingGan23 ? { "木": "木星", "火": "火星", "土": "土星", "金": "金星", "水": "水星" }[GAN_WX23[jingGan23]] : undefined;
        const WEI_WX23: Record<string, string> = { "寅": "木", "卯": "木", "巳": "火", "午": "火", "申": "金", "酉": "金", "亥": "水", "子": "水", "辰": "土", "戌": "土", "丑": "土", "未": "土" };
        const weiStar23 = { "木": "木星", "火": "火星", "土": "土星", "金": "金星", "水": "水星" }[WEI_WX23[mingBranch23]];
        const yueIdx23 = BRANCHES.indexOf(yueJian23);
        const qian23 = BRANCHES[(yueIdx23 + 11) % 12];
        const hou23 = BRANCHES[(yueIdx23 + 1) % 12];
        for (const [nm, st] of [["天经", jingStar23], ["地纬", weiStar23]] as const) {
          if (!st) continue;
          const pz = transitChart.transitStars[st]?.branchPalace;
          if (pz === yueJian23) {
            det23.push(`${nm}星${st}躔月建${yueJian23}——斗柄指破反失格（须防）`);
          } else if (pz === qian23 || pz === hou23) {
            det23.push(`${nm}星${st}躔月建${pz === qian23 ? "前" : "后"}支${pz}——引从者吉`);
          }
        }
      }
      // ④ 挈提凶救注：引从位有凶曜且太阴不在月建
      if (moonZhi23 && moonZhi23 !== yueJian23) {
        const yIdx23 = BRANCHES.indexOf(moonZhi23);
        const q23 = BRANCHES[(yIdx23 + 11) % 12];
        const h23 = BRANCHES[(yIdx23 + 1) % 12];
        const xiongYin23 = Object.entries(transitChart.transitStars).filter(([s, st]) => ["罗睺", "计都", "月孛"].includes(s) && (st?.branchPalace === q23 || st?.branchPalace === h23));
        const jiNei23 = Object.entries(transitChart.transitStars).filter(([s, st]) => ["太阳", "木星", "金星", "紫气"].includes(s) && st?.branchPalace === moonZhi23);
        if (xiongYin23.length && jiNei23.length) {
          det23.push(`引从位${xiongYin23.map(([s]) => s).join("、")}凶而中间得${jiNei23.map(([s]) => s).join("、")}吉星以救（挈提者凶内喜乎善）`);
        }
      }
    }
    // ① 会三元（B2711 四元星躔身命官福三义宫）
    {
      const yearGan23b = chart.bazi?.year?.gan;
      if (yearGan23b && mingBranch23) {
        const LU23: Record<string, string> = { "甲": "木星", "乙": "火星", "丙": "水星", "丁": "太阳", "戊": "水星", "己": "太阳", "庚": "水星", "辛": "金星", "壬": "木星", "癸": "土星" };
        const GAN_EL23: Record<string, string> = { "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土", "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水" };
        const ES23: Record<string, string> = { "木": "木星", "火": "火星", "土": "土星", "金": "金星", "水": "水星" };
        const YIMA23: Record<string, string> = { "申": "寅", "子": "寅", "辰": "寅", "寅": "申", "午": "申", "戌": "申", "巳": "亥", "酉": "亥", "丑": "亥", "亥": "巳", "卯": "巳", "未": "巳" };
        const maStar23 = chart.palaces?.[Object.values(chart.palaces || {}).find((p) => p.branchPalace === YIMA23[chart.bazi?.year?.zhi ?? ""])?.name ?? ""]?.rulerStar;
        // B4003：纳音五行的三元链尾部**不能兜「土」** —— 纳音缺失/不在五行内时按土会让 ES23["土"] 有值，
        // 元星多一颗 ⇒ 「会三元」误判（同 B3957「三元判断链的 else 分支也是兜底」；同文件 nayinEl11 早已是空串口径）
        const nayin23 = chart.bazi?.year?.nayin || "";
        const nayinEl23 = nayin23.includes("金") ? "金" : nayin23.includes("木") ? "木" : nayin23.includes("水") ? "水" : nayin23.includes("火") ? "火" : nayin23.includes("土") ? "土" : "";
        const yuanStars23 = [LU23[yearGan23b], maStar23, ES23[GAN_EL23[yearGan23b]], ES23[nayinEl23]].filter(Boolean) as string[];
        const shenBranch23 = chart.shenGongName;
        const targetZhis23 = [mingBranch23, shenBranch23, Object.values(chart.palaces || {}).find((p) => p.name === "官禄")?.branchPalace].filter(Boolean) as string[];
        const hui23 = yuanStars23.filter((st) => targetZhis23.includes(transitChart.transitStars[st]?.branchPalace ?? ""));
        if (hui23.length) {
          ge23.push("会三元");
          det23.push(`四元星${hui23.join("、")}流年躔身命官福（更会三元当全美）`);
        }
      }
    }
    if (ge23.length || det23.length) {
      sanyuanDouBing = { ge: ge23, detail: det23.join("；"), note: `${ge23.length ? "【" + ge23.join("、") + "】：" : ""}${det23.join("；")}——身命官福最喜三元/左经右纬须防斗柄（张果星宗·通元赋 L1039 三元斗柄段）` };
    }
  }

  // ── B2724 夹吉拱凶+官魁夹命注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「夹者吉而拱者凶，主多荣而少辱……以近为重，故主终荣而始辱」：命左右（财帛/相貌）吉星
  //   夹辅+三方凶星拱照 → 记「夹吉拱凶·近重」（终荣始辱注）。
  // ②「拱者吉而夹者凶……以远为轻，故难免先成而后败」：三方吉星拱照+左右凶星夹辅 → 记
  //   「拱吉夹凶·远轻」（先成后败注）。吉星集=B2709 同源（体星+恩用），凶曜=罗/计/孛。
  // ③「官魁夹命带龙虎，则廊庙良材」：官星/魁星（体星化官魁——流年盘无化曜，以体星+恩星
  //   近似并标注）居命两侧归垣 → 记「官魁夹命」（龙虎庆会风云注）。
  // ④「禄马拱身会三元，乃朝廷宰辅」：禄元星+马元星在三方位拱身宫且 B2723 会三元同现 →
  //   记「禄马拱身」（与 sanyuanDouBing 联动——若同流年两格齐现）。
  // 诚实登记：「朱雀元武青龙白虎四神+经纬驿马」贵为天子格（度级庙度+四神方位）未实装；
  // 「的宫隔宿三迁未定」（破碎/隔角宫）未实装；「木金化官魁在寅辰归垣」化曜未实装以体恩近似。
  let jiaJiGongXiong: QizhengLiunianYear["jiaJiGongXiong"] | undefined;
  {
    const mingBranch24 = chart.palaces?.["命宫"]?.branchPalace;
    if (mingBranch24) {
      const sIdx24 = BRANCHES.indexOf(mingBranch24);
      const caiZhi24 = chart.palaces?.["财帛"]?.branchPalace;
      const xiangZhi24 = chart.palaces?.["相貌"]?.branchPalace;
      const sanHe24 = [BRANCHES[(sIdx24 + 4) % 12], BRANCHES[(sIdx24 + 8) % 12]];
      const eycn24 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
      const ausp24 = new Set([...eycn24.enStars, ...eycn24.yongStars, eycn24.tiStar]);
      const XIONG24 = new Set(["罗睺", "计都", "月孛"]);
      const in24 = (z: string, set: Set<string>) => Object.entries(transitChart.transitStars).filter(([s, st]) => set.has(s) && st?.branchPalace === z).map(([s]) => s);
      const ge24: string[] = [];
      const det24: string[] = [];
      const jiaJi24 = [...(caiZhi24 ? in24(caiZhi24, ausp24) : []), ...(xiangZhi24 ? in24(xiangZhi24, ausp24) : [])];
      const gongXiong24 = sanHe24.flatMap((z) => in24(z, XIONG24));
      const gongJi24 = sanHe24.flatMap((z) => in24(z, ausp24));
      const jiaXiong24 = [...(caiZhi24 ? in24(caiZhi24, XIONG24) : []), ...(xiangZhi24 ? in24(xiangZhi24, XIONG24) : [])];
      if (jiaJi24.length && gongXiong24.length) {
        ge24.push("夹吉拱凶");
        det24.push(`左右${jiaJi24.join("、")}吉夹而三方${gongXiong24.join("、")}凶拱——以近为重，主多荣而少辱（终荣始辱）`);
      }
      if (gongJi24.length && jiaXiong24.length) {
        ge24.push("拱吉夹凶");
        det24.push(`三方${gongJi24.join("、")}吉拱而左右${jiaXiong24.join("、")}凶夹——以远为轻，一成一败（先成后败）`);
      }
      // ③ 官魁夹命：体星/恩星居命两侧（流年盘无化曜，体恩近似并标注）
      const kui24 = [...(caiZhi24 ? in24(caiZhi24, new Set([eycn24.tiStar, ...eycn24.enStars])) : []), ...(xiangZhi24 ? in24(xiangZhi24, new Set([eycn24.tiStar, ...eycn24.enStars])) : [])];
      if (kui24.length >= 2) {
        ge24.push("官魁夹命");
        det24.push(`${kui24.join("、")}居命两侧夹命（体恩星代官魁——化曜未实装）——廊庙良材龙虎庆会风云`);
      }
      // ④ 禄马拱身：禄元+马元星在三方位+身宫三合位
      const yearGan24 = chart.bazi?.year?.gan;
      const shenZhi24 = chart.shenGongName;
      if (yearGan24 && shenZhi24) {
        const LU24: Record<string, string> = { "甲": "木星", "乙": "火星", "丙": "水星", "丁": "太阳", "戊": "水星", "己": "太阳", "庚": "水星", "辛": "金星", "壬": "木星", "癸": "土星" };
        const luStar24 = LU24[yearGan24];
        const maStar24 = chart.palaces?.[Object.values(chart.palaces || {}).find((p) => p.branchPalace === { "申": "寅", "子": "寅", "辰": "寅", "寅": "申", "午": "申", "戌": "申", "巳": "亥", "酉": "亥", "丑": "亥", "亥": "巳", "卯": "巳", "未": "巳" }[chart.bazi?.year?.zhi ?? ""])?.name ?? ""]?.rulerStar;
        const shenIdx24 = BRANCHES.indexOf(shenZhi24);
        const shenHe24 = [shenZhi24, BRANCHES[(shenIdx24 + 4) % 12], BRANCHES[(shenIdx24 + 8) % 12]];
        const luZai24 = luStar24 ? shenHe24.includes(transitChart.transitStars[luStar24]?.branchPalace ?? "") : false;
        const maZai24 = maStar24 ? shenHe24.includes(transitChart.transitStars[maStar24]?.branchPalace ?? "") : false;
        if (luZai24 && maZai24) {
          ge24.push("禄马拱身");
          det24.push(`禄元${luStar24}+马元${maStar24}拱身宫三合（${shenHe24.join("/")}）——会三元则朝廷宰辅（B2723 联动）`);
        }
      }
      if (ge24.length) {
        jiaJiGongXiong = { ge: ge24, detail: det24.join("；"), note: `${ge24.join("、")}：${det24.join("；")}——夹吉拱凶近远论/官魁夹命带龙虎（张果星宗·通元赋 L1039 夹吉拱凶段/官魁夹命段）` };
      }
    }
  }

  // ── B2725 日蚀朔月蚀朢+火逼金龙注记（《张果星宗·通元赋》郑希诚注 L1039）──
  // ①「日生于初一，逢罗则蚀」：流年日罗同宫（朔日义——初一日月同度，罗近则蚀）。
  // ②「月生于十五，逢计则蚀」：流年月计同宫（朢月义——十五月望，计近则蚀）。
  // ③「气遇罗……乃孤寡之宿，水孛为淫滥之星」：紫气+罗睺同宫（孤寡释教流注）/水星+月孛
  //   同宫（淫滥注）。「缁黄娼妓」断语不实装（解释性）。
  // ④「火逼金龙：角受生，亢为遭毒。火入辰宫，躔角木，火有生意；躔亢度，不利则为受克」：
  //   流年火入辰宫按 mansionName 度级分注——躔角宿（角属木）生意/躔亢宿（亢属金）受克/
  //   余宿（轸翼）诚实注「非角亢，原文未论」。B2628 差距①（火逼金龙段）本轮补齐。
  // ⑤「水渰玉犬：娄没溺胃不受伤。娄乃火殿，水入此度有水泛白羊之忌，胃属土能制伏其水无危」：
  //   流年水入戌宫度级分注——躔娄（火殿水泛有忌但胃土制无危——娄/胃皆戌宫邻宿义）/
  //   躔奎（无原文论，诚实注）。天文登记：流年盘 7/1 取象水星恒近日（大距 28°），1990 盘
  //   57 年水入戌 0 次——结构活但不可达，判定不放宽。
  let shiEJiXiong: QizhengLiunianYear["shiEJiXiong"] | undefined;
  {
    const z25 = (s: string) => transitChart.transitStars[s]?.branchPalace;
    const m25 = (s: string) => transitChart.transitStars[s]?.mansionName;
    const ge25: string[] = [];
    const det25: string[] = [];
    if (z25("太阳") && z25("太阳") === z25("罗睺")) {
      ge25.push("日蚀朔");
      det25.push(`日罗同躔${z25("太阳")}宫——朔日逢罗则蚀（难为父母自身丧患——注记不展开）`);
    }
    if (z25("太阴") && z25("太阴") === z25("计都")) {
      ge25.push("月蚀朢");
      det25.push(`月计同躔${z25("太阴")}宫——朢月逢计则蚀（同上注记）`);
    }
    if (z25("紫气") && z25("紫气") === z25("罗睺")) {
      ge25.push("气罗孤寡");
      det25.push("紫气遇罗同宫——气罗乃孤寡之宿（男为释教之流——注记）");
    }
    if (z25("水星") && z25("水星") === z25("月孛")) {
      ge25.push("水孛淫滥");
      det25.push("水星遇孛同宫——水孛为淫滥之星（注记不展开断语）");
    }
    if (z25("火星") === "辰") {
      const mn25 = m25("火星");
      if (mn25 === "角") {
        ge25.push("火逼金龙（角受生）");
        det25.push("火入辰宫躔角木宿——火有生意（角受生）");
      } else if (mn25 === "亢") {
        ge25.push("火逼金龙（亢遭毒）");
        det25.push("火入辰宫躔亢金宿——受克不利（亢为遭毒）");
      } else if (mn25) {
        det25.push(`火入辰宫躔${mn25}宿——非角亢原文未论（诚实注）`);
      }
    }
    if (z25("水星") === "戌") {
      const mn25b = m25("水星");
      if (mn25b === "娄") {
        ge25.push("水渰玉犬（娄有忌无危）");
        det25.push("水入戌宫躔娄火殿——有水泛白羊之忌，胃属土能制伏其水无危");
      } else if (mn25b === "奎") {
        det25.push("水入戌宫躔奎木宿——原文未论（诚实注）");
      } else if (mn25b) {
        det25.push(`水入戌宫躔${mn25b}宿——原文未论（诚实注）`);
      }
    }
    if (ge25.length || det25.length) {
      shiEJiXiong = { ge: ge25, detail: det25.join("；"), note: `${ge25.length ? "【" + ge25.join("、") + "】：" : ""}${det25.join("；")}——日蚀朔月蚀朢/火逼金龙水渰玉犬/此论诸杀总格（张果星宗·通元赋 L1039 日月蚀段/火逼金龙段）` };
    }
  }

  // ── B2726 勾绞会凶+剑锋四凶注记（《张果星宗·通元赋》郑希诚注 L1039，本段皆主身命限而言）──
  // 神煞取法：勾绞=驾前第 4 位支（L1428 驾前序「四勾神」）；剑锋=太岁宫同宫（B93「太岁剑锋
  // 伏尸」同宫口径）；劫煞/亡神=年支三合局宫（B1885 zhusha_daoxian SHA_PALACES 同源）；
  // 的杀=巳酉丑；咸池=年支三合沐浴位；血刃/浮沉=驾后神煞戌起子年逆数（L748-749 同源）；
  // 飞廉=宫位表缺（B1885 诚实登记），本轮以驾前第 5 位官符宫「带刀兵官非」义近似并标注。
  // 六形：①勾绞劫亡会命 ②剑锋会四凶（火罗计孛）③血刃会金孛 ④浮沉逢土计 ⑤飞廉遇金罗
  // ⑥的杀咸池双宫。生克轻重（相生顺轻/相克刑重）诚实未并入判定。
  let shaHuiXiong: QizhengLiunianYear["shaHuiXiong"] | undefined;
  {
    const mingBranch26 = chart.palaces?.["命宫"]?.branchPalace;
    const yearZhi26 = chart.bazi?.year?.zhi;
    if (mingBranch26 && yearZhi26) {
      const taiIdx26 = BRANCHES.indexOf(taiSuiBranch);
      const JIE_WANG26: Record<string, [string, string]> = { "寅": ["亥", "申"], "午": ["申", "亥"], "戌": ["申", "亥"], "申": ["巳", "寅"], "子": ["巳", "寅"], "辰": ["巳", "寅"], "巳": ["寅", "亥"], "酉": ["寅", "亥"], "丑": ["寅", "亥"], "亥": ["申", "巳"], "卯": ["申", "巳"], "未": ["申", "巳"] };
      const ge26: string[] = [];
      const det26: string[] = [];
      const gouZhi26 = BRANCHES[(taiIdx26 + 3) % 12];
      const guanFuZhi26 = BRANCHES[(taiIdx26 + 4) % 12];
      const [jieSha26, wangShen26] = JIE_WANG26[yearZhi26] ?? ["", ""];
      const XIANCHI26: Record<string, string> = { "寅": "卯", "午": "卯", "戌": "卯", "申": "酉", "子": "酉", "辰": "酉", "巳": "午", "酉": "午", "丑": "午", "亥": "子", "卯": "子", "未": "子" };
      const starsIn26 = (z: string) => Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === z).map(([s]) => s);
      const SI_XIONG26 = ["火星", "罗睺", "计都", "月孛"];
      // ① 勾绞劫亡会命：驾前第 4 支+劫煞支+亡神支中 ≥2 与命宫同（严格义；单支独会走分项
      // 诚实注——劫煞/亡神支恒由年支决定，本盘命卯年午下双支同命结构性不可达，判定不放宽）
      {
        const huiZhis26 = [gouZhi26, jieSha26, wangShen26].filter((z) => z && z === mingBranch26);
        const huiStars26 = huiZhis26.flatMap((z) => starsIn26(z));
        if (huiZhis26.length >= 2) {
          ge26.push("勾绞劫亡会命");
          det26.push(`勾绞（${gouZhi26}）劫煞（${jieSha26 || "无"}）亡神（${wangShen26 || "无"}）中 ${huiZhis26.length} 宫同命宫${huiStars26.length ? `，有${huiStars26.join("、")}值限更加凶` : "（值限更加凶星则刑宪罪责）"}——遭刑宪罪责注`);
        } else if (huiZhis26.length === 1) {
          det26.push(`勾绞劫亡会命分项：${huiZhis26[0] === gouZhi26 ? "勾绞" : huiZhis26[0] === jieSha26 ? "劫煞" : "亡神"}（${huiZhis26[0]}）独会命宫（四星会命严格义本盘结构性不可达，分项诚实注）`);
        }
      }
      // ② 剑锋会四凶：火罗计孛在太岁宫（剑锋同宫 B93 口径）
      {
        const jf26 = starsIn26(taiSuiBranch).filter((s) => SI_XIONG26.includes(s));
        if (jf26.length) {
          ge26.push("剑锋会四凶");
          det26.push(`剑锋宫（太岁${taiSuiBranch}）有${jf26.join("、")}——遇冲伤必犯恶血`);
        }
      }
      // ③ 血刃会金孛：驾后戌起子年逆数位有星且金/孛同宫
      {
        const xueZhi26 = BRANCHES[(BRANCHES.indexOf("戌") - BRANCHES.indexOf(yearZhi26) + 24) % 12];
        const xs26 = starsIn26(xueZhi26);
        const jb26 = xs26.filter((s) => s === "金星" || s === "月孛");
        if (xs26.length && jb26.length) {
          ge26.push("血刃会金孛");
          det26.push(`血刃宫（驾后${xueZhi26}）有${xs26.join("、")}更会${jb26.join("、")}——血光之灾愈甚`);
        }
      }
      // ④ 浮沉逢土计：同驾后位有土/计
      {
        const fcZhi26 = BRANCHES[(BRANCHES.indexOf("戌") - BRANCHES.indexOf(yearZhi26) + 24) % 12];
        const fs26 = starsIn26(fcZhi26).filter((s) => s === "土星" || s === "计都");
        if (fs26.length) {
          ge26.push("浮沉逢土计");
          det26.push(`浮沉宫（驾后${fcZhi26}）有${fs26.join("、")}——水厄非溺必犯诬（注记不展开）`);
        }
      }
      // ⑤ 飞廉遇金罗（官符位近似——飞廉宫位表缺 B1885 诚实登记）
      {
        const fl26 = starsIn26(guanFuZhi26).filter((s) => s === "金星" || s === "罗睺");
        if (fl26.length) {
          ge26.push("飞廉遇金罗");
          det26.push(`官符宫（${guanFuZhi26}，飞廉义近似位）有${fl26.join("、")}——杀气辉腾防刀兵（宫位表缺诚实近似）`);
        }
      }
      // ⑥ 的杀咸池双宫：的杀支宫与咸池支宫俱有流年星
      {
        const ds26 = ["巳", "酉", "丑"].includes(yearZhi26) ? ({ "巳": "酉", "酉": "丑", "丑": "巳" } as Record<string, string>)[yearZhi26] : undefined;
        const xc26 = XIANCHI26[yearZhi26];
        if (ds26 && xc26 && starsIn26(ds26).length && starsIn26(xc26).length) {
          det26.push(`的杀（${ds26}）宫有星会咸池（${xc26}）宫有星——伤寿损禄（双宫义注）`);
        }
      }
      if (ge26.length || det26.length) {
        shaHuiXiong = { ge: ge26, detail: det26.join("；"), note: `${ge26.length ? "【" + ge26.join("、") + "】：" : ""}${det26.join("；")}——勾绞会凶劫亡并杀/剑锋四凶皆主身命限而言（张果星宗·通元赋 L1039 勾绞段/剑锋段）` };
      }
    }
  }

  // ── B2727 天狗华盖+孤辰寡宿+德星崇勋爵禄岁驾+刃劫宫注记（《张果星宗·通元赋》郑注 L1039）──
  // 取法：天狗=吊客同宫支（驾前第 11 位，B93 驾前表副煞注）；华盖=年支三合墓库支；
  // 孤辰/寡宿=getGuchenGuasu（helpers 同源）；崇勋=年干禄支（甲禄寅…古法禄位）；
  // 爵星=地元爵星（年支五行主星——bage_fu「子土丑水之类」口径）；岁驾=流年太岁宫；
  // 天雄=白虎同宫支（驾前第 9 位）/地雌=丧门同宫支（驾前第 3 位）；天耗/地耗=
  // getZhangguoYueshen（B451 月建六神同源）。
  // 八形：①天狗华盖守男女宫或子星坐之——绝嗣注；②孤辰寡宿守身命妻宫——刑妻注；
  // ③德星坐崇勋（吉星在年禄支）——魁刑权重；④爵禄居岁驾（爵星+禄主会太岁宫）——伏杀官高；
  // ⑤杀金为刃（金星在辰酉）——休逢注；⑥劫木为灾（木星在寅亥）——难避注；
  // ⑦天雄地雌居官禄宫——剥官丧职注；⑧天耗地耗居财帛宫——伤财破业注。
  let tiangouHuagai: QizhengLiunianYear["tiangouHuagai"] | undefined;
  {
    const mingBranch27 = chart.palaces?.["命宫"]?.branchPalace;
    const yearZhi27 = chart.bazi?.year?.zhi;
    const yearGan27 = chart.bazi?.year?.gan;
    if (mingBranch27 && yearZhi27 && yearGan27) {
      const taiIdx27 = BRANCHES.indexOf(taiSuiBranch);
      const ge27: string[] = [];
      const det27: string[] = [];
      const starsIn27 = (z: string) => Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === z).map(([s]) => s);
      const nanZhi27 = chart.palaces?.["男女"]?.branchPalace;
      const qiZhi27 = chart.palaces?.["夫妻"]?.branchPalace;
      const shenZhi27 = chart.shenGongName;
      const guanLuZhi27 = chart.palaces?.["官禄"]?.branchPalace;
      const caiBoZhi27 = chart.palaces?.["财帛"]?.branchPalace;
      const eycn27 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
      const ji27 = new Set([...eycn27.enStars, ...eycn27.yongStars, eycn27.tiStar]);
      // ① 天狗华盖：天狗=驾前第 11 支（吊客同宫）；华盖=三合墓库
      {
        const tianGou27 = BRANCHES[(taiIdx27 + 10) % 12];
        const HUAGAI27: Record<string, string> = { "寅": "戌", "午": "戌", "戌": "戌", "申": "辰", "子": "辰", "辰": "辰", "巳": "丑", "酉": "丑", "丑": "丑", "亥": "未", "卯": "未", "未": "未" };
        const huaGai27 = HUAGAI27[yearZhi27];
        const tgStars27 = [...starsIn27(tianGou27), ...starsIn27(huaGai27)];
        if (nanZhi27 && (nanZhi27 === tianGou27 || nanZhi27 === huaGai27)) {
          ge27.push("天狗华盖守男女");
          det27.push(`天狗（${tianGou27}）/华盖（${huaGai27}）守男女宫（${nanZhi27}）——主绝嗣（多主无子注）`);
        } else {
          const ziStar27 = nanZhi27 ? Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === tianGou27 || st?.branchPalace === huaGai27).map(([s]) => s) : [];
          if (nanZhi27 && ziStar27.length && tgStars27.length) {
            det27.push(`男女宫主星义子星坐天狗华盖宫位星（${ziStar27.join("、")}在 ${tianGou27}/${huaGai27}）——同此断（注记）`);
          }
        }
      }
      // ② 孤辰寡宿守身命妻宫
      {
        const { guchen: gc27, guasu: gs27 } = getGuchenGuasu(chart.bazi?.year?.zhi ?? yearZhi27);
        const hit27 = [gc27, gs27].filter((z) => z === mingBranch27 || (shenZhi27 && z === shenZhi27) || z === qiZhi27);
        if (hit27.length) {
          ge27.push("孤辰寡宿刑妻");
          det27.push(`孤辰（${gc27}）/寡宿（${gs27}）中 ${[...new Set(hit27)].join("/")} 守${hit27.some((z) => z === qiZhi27) ? "妻妾宫" : hit27.some((z) => shenZhi27 && z === shenZhi27) ? "身宫" : "命宫"}——孤克刑妻（妻主坐孤寡之乡同此推）`);
        }
      }
      // ③ 德星坐崇勋：吉星在年干禄支
      {
        const LU_ZHI27: Record<string, string> = { "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳", "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子" };
        const chongXun27 = LU_ZHI27[yearGan27];
        const dx27 = starsIn27(chongXun27).filter((s) => ji27.has(s));
        if (dx27.length) {
          ge27.push("德星坐崇勋");
          det27.push(`${dx27.join("、")}会崇勋之地（年禄${chongXun27}）——魁刑权重爵禄丰隆`);
        }
      }
      // ④ 爵禄居岁驾：爵星（年支五行主星）+禄主星（年干禄支五行主星）会太岁宫
      {
        const ZHI_WX27: Record<string, string> = { "子": "土星", "丑": "土星", "寅": "木星", "卯": "木星", "辰": "土星", "巳": "火星", "午": "火星", "未": "土星", "申": "金星", "酉": "金星", "戌": "土星", "亥": "水星" };
        const jueStar27 = ZHI_WX27[yearZhi27];
        const inTai27 = starsIn27(taiSuiBranch);
        const jueHit27 = jueStar27 && inTai27.includes(jueStar27);
        if (jueHit27) {
          ge27.push("爵禄居岁驾");
          det27.push(`爵星${jueStar27}（地元爵星）居岁驾宫（流年${taiSuiBranch}）${inTai27.filter((s) => ji27.has(s)).length ? `，吉星${inTai27.filter((s) => ji27.has(s)).join("、")}同会` : ""}——诸杀潜伏名扬姓显（伏杀官高注）`);
        }
      }
      // ⑤ 杀金为刃：金星在辰酉（刃星宫）
      {
        const jinZai27 = transitChart.transitStars["金星"]?.branchPalace;
        if (jinZai27 === "辰" || jinZai27 === "酉") {
          ge27.push("杀金为刃");
          det27.push(`金星居${jinZai27}（刃星之位）掌刃为杀愈烈——休逢（阳刃乃刀刃注）`);
        }
      }
      // ⑥ 劫木为灾：木星在寅亥（犯劫）
      {
        const muZai27 = transitChart.transitStars["木星"]?.branchPalace;
        if (muZai27 === "寅" || muZai27 === "亥") {
          ge27.push("劫木为灾");
          det27.push(`木星居${muZai27}（掌劫之位）如梃杖害人命限切忌逢之——灾难避注`);
        }
      }
      // ⑦ 天雄地雌居官禄宫：天雄=驾前第 9 支（白虎同宫）、地雌=驾前第 3 支（丧门同宫）
      {
        const tianXiong27 = BRANCHES[(taiIdx27 + 8) % 12];
        const diCi27 = BRANCHES[(taiIdx27 + 2) % 12];
        if (guanLuZhi27 && (guanLuZhi27 === tianXiong27 || guanLuZhi27 === diCi27)) {
          ge27.push("天雄地雌居禄位");
          det27.push(`官禄宫（${guanLuZhi27}）值${guanLuZhi27 === tianXiong27 ? "天雄" : "地雌"}位（驾前${guanLuZhi27 === tianXiong27 ? "白虎" : "丧门"}同宫支）——剥官丧职注`);
        }
      }
      // ⑧ 天耗地耗居财帛宫：B451 月建六神同源
      {
        const mZhi27 = chart.bazi?.month?.zhi ?? "";
      const hao27 = getZhangguoYueshen(mZhi27).filter((ys) => ys.name === "天耗" || ys.name === "地耗").map((ys) => ys.branch);
        if (caiBoZhi27 && hao27.includes(caiBoZhi27)) {
          ge27.push("天耗地耗居财乡");
          det27.push(`财帛宫（${caiBoZhi27}）值月建${(hao27.includes(caiBoZhi27) && getZhangguoYueshen(mZhi27).find((ys) => ys.branch === caiBoZhi27)?.name) || "耗"}位——伤财破业注`);
        }
      }
      if (ge27.length) {
        tiangouHuagai = { ge: ge27, detail: det27.join("；"), note: `${ge27.join("、")}——天狗华盖主绝嗣/孤辰寡宿必刑妻/德星坐崇勋爵禄岁驾伏杀官高/杀金为刃劫木为灾/天雄地雌怕居禄位天耗地耗切忌财乡（张果星宗·通元赋 L1039 天狗华盖段/德星崇勋段）` };
      }
    }
  }

  // ── B2728 杀重总断+华盖紫气天乙荫星+四角无星注记（《张果星宗·通元赋》郑注 L1039）──
  // 取法：华盖=年支三合墓库支（B2727 同源）；紫气=流年紫气星；天乙=天乙贵人位（年干——
  // guanxing_mifa GAN_GUI 同口径甲戊庚丑未/乙己子申/丙丁亥酉/壬癸巳卯/辛午）；荫星=注受
  // （B451 月建六神同源）；三方=命宫 +4/+8 宫；四角=命宫/夫妻/迁移/男女四宫。
  // 五形：①华盖紫气（紫气在华盖宫）——好善慈祥出家乐道注；②天乙荫星坐命安身（贵人位/注
  // 受位与命/身宫同）——化凶为吉注；③三方有曜（命主三方宫有吉星）——必须参详有吉有凶注；
  // ④四角无星（四角宫无吉星临照）——未可便为凶论注（以身命主起况参）；⑤杀重总断承上诸杀
  // 段（凶多吉定凶）——det 级总结注（无独立 ge）。
  let shaZhongSijiao: QizhengLiunianYear["shaZhongSijiao"] | undefined;
  {
    const mingBranch28 = chart.palaces?.["命宫"]?.branchPalace;
    const yearZhi28 = chart.bazi?.year?.zhi;
    const yearGan28 = chart.bazi?.year?.gan;
    if (mingBranch28 && yearZhi28 && yearGan28) {
      const ge28: string[] = [];
      const det28: string[] = [];
      const starsIn28 = (z: string) => Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === z).map(([s]) => s);
      const eycn28 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
      const ji28 = new Set([...eycn28.enStars, ...eycn28.yongStars, eycn28.tiStar]);
      const HUAGAI28: Record<string, string> = { "寅": "戌", "午": "戌", "戌": "戌", "申": "辰", "子": "辰", "辰": "辰", "巳": "丑", "酉": "丑", "丑": "丑", "亥": "未", "卯": "未", "未": "未" };
      const huaGai28 = HUAGAI28[yearZhi28];
      // ① 华盖紫气
      {
        const qiZai28 = transitChart.transitStars["紫气"]?.branchPalace;
        if (qiZai28 && qiZai28 === huaGai28) {
          ge28.push("华盖紫气");
          det28.push(`紫气居华盖宫（${huaGai28}）——华紫二星为善星好善慈祥（出家乐道注）`);
        }
      }
      // ② 天乙荫星坐命安身
      {
        const GAN_GUI28: Record<string, string[]> = { "甲": ["丑", "未"], "戊": ["丑", "未"], "庚": ["丑", "未"], "乙": ["子", "申"], "己": ["子", "申"], "丙": ["亥", "酉"], "丁": ["亥", "酉"], "壬": ["巳", "卯"], "癸": ["巳", "卯"], "辛": ["午"] };
        const guiZhis28 = GAN_GUI28[yearGan28] ?? [];
        const zhuShouZhi28 = getZhangguoYueshen(chart.bazi?.month?.zhi ?? "").find((ys) => ys.name === "注受")?.branch;
        const shenZhi28 = chart.shenGongName;
        const guiHit28 = guiZhis28.filter((z) => z === mingBranch28 || z === shenZhi28);
        const yinHit28 = zhuShouZhi28 && (zhuShouZhi28 === mingBranch28 || zhuShouZhi28 === shenZhi28);
        if (guiHit28.length || yinHit28) {
          ge28.push("天乙荫星坐命安身");
          det28.push(`天乙贵人（${guiZhis28.join("/")}${guiHit28.length ? `，${guiHit28.join("/")}同${guiHit28.includes(mingBranch28) ? "命" : "身"}宫` : ""}）${yinHit28 ? `+荫星注受（${zhuShouZhi28}）坐${zhuShouZhi28 === mingBranch28 ? "命" : "身"}宫` : ""}——定能化凶为吉`);
        }
      }
      // ③ 三方有曜必须参详
      {
        const sIdx28 = BRANCHES.indexOf(mingBranch28);
        const sanFang28 = [BRANCHES[(sIdx28 + 4) % 12], BRANCHES[(sIdx28 + 8) % 12]];
        const sfStars28 = sanFang28.flatMap((z) => starsIn28(z).filter((s) => ji28.has(s)));
        if (sfStars28.length) {
          det28.push(`三方有曜（${sfStars28.join("、")}在 ${sanFang28.join("/")}）——必须参详有吉有凶（吉凶互参细断注）`);
        }
      }
      // ④ 四角无星未为凶断
      {
        const siJiao28 = [mingBranch28, chart.palaces?.["夫妻"]?.branchPalace, chart.palaces?.["迁移"]?.branchPalace, chart.palaces?.["男女"]?.branchPalace].filter(Boolean) as string[];
        const wuXing28 = siJiao28.filter((z) => !starsIn28(z).some((s) => ji28.has(s)));
        if (wuXing28.length === siJiao28.length) {
          ge28.push("四角无星");
          det28.push(`四角（命${siJiao28[0]}/妻${siJiao28[1] ?? "?"}/迁${siJiao28[2] ?? "?"}/男女${siJiao28[3] ?? "?"}）无吉星临照——未可便为凶论（以身命主起况参详）`);
        }
      }
      if (ge28.length || det28.length) {
        const sijiaoNote28 = ge28.includes("四角无星") || det28.some((d) => d.includes("未可便为凶论")) ? "如凶多吉定凶断不可作吉言（杀重总断承上）；" : "如凶多吉定为凶断不可作吉言也（杀重总断承上诸杀段）；";
        shaZhongSijiao = { ge: ge28, detail: det28.join("；"), note: `${sijiaoNote28}${ge28.length ? ge28.join("、") + "——" : ""}华盖紫气是良辰/天乙荫星为善曜/三方有曜必须参详/四角无星未为凶断（张果星宗·通元赋 L1039 杀重段/华盖紫气段/四角无星段）` };
      }
    }
  }

  // ── B2729 妇人纲领+金水桃花注记（《张果星宗·通元赋》郑注 L1039，仅女命 chart.gender==='女'）──
  // 取法：身福=身宫+福德（妇人以身福二主为重总义 det）；贵人=年干天乙（B2728 同源）；
  // 淫星=金/水/孛（原文「金水孛淫星」）；桃花=年支咸池支（B2726 XIANCHI 同源）；
  // 四败=子午卯酉（四败之地）；驿马=年支三合马位（B2711 YIMA11 同源）；凶星=火罗计孛。
  // 形：①身命坐贵（贵人位同命/身宫）——只宜坐贵不宜冲注；②冲贵（贵人位冲命/身宫±6）；
  // ③淫星守命（金水孛守命宫）；④金水桃花临四败（金/水在咸池支或四败宫）；
  // ⑤金孛咸池骑四马（金/孛在驿马宫）；⑥凶星入夫宫 det。「娼妓痨瘵」断语不实装（解释性）。
  let fuRenGangLing: QizhengLiunianYear["fuRenGangLing"] | undefined;
  if (chart.gender === "女") {
    const mingBranch29 = chart.palaces?.["命宫"]?.branchPalace;
    const yearZhi29 = chart.bazi?.year?.zhi;
    const yearGan29 = chart.bazi?.year?.gan;
    if (mingBranch29 && yearZhi29 && yearGan29) {
      const ge29: string[] = [];
      const det29: string[] = [];
      const starsIn29 = (z: string) => Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === z).map(([s]) => s);
      const shenZhi29 = chart.shenGongName;
      const YIMA29: Record<string, string> = { "申": "寅", "子": "寅", "辰": "寅", "寅": "申", "午": "申", "戌": "申", "巳": "亥", "酉": "亥", "丑": "亥", "亥": "巳", "卯": "巳", "未": "巳" };
      const XIANCHI29: Record<string, string> = { "寅": "卯", "午": "卯", "戌": "卯", "申": "酉", "子": "酉", "辰": "酉", "巳": "午", "酉": "午", "丑": "午", "亥": "子", "卯": "子", "未": "子" };
      det29.push("妇人身福为重——官星可作夫元（身福二主为重总义）");
      {
        const GAN_GUI29: Record<string, string[]> = { "甲": ["丑", "未"], "戊": ["丑", "未"], "庚": ["丑", "未"], "乙": ["子", "申"], "己": ["子", "申"], "丙": ["亥", "酉"], "丁": ["亥", "酉"], "壬": ["巳", "卯"], "癸": ["巳", "卯"], "辛": ["午"] };
        const guiZhis29 = GAN_GUI29[yearGan29] ?? [];
        const sIdx29 = BRANCHES.indexOf(mingBranch29);
        const zuoGui29 = guiZhis29.filter((z) => z === mingBranch29 || z === shenZhi29);
        const chongGui29 = guiZhis29.filter((z) => BRANCHES.indexOf(z) === (sIdx29 + 6) % 12 || (shenZhi29 && BRANCHES.indexOf(z) === (BRANCHES.indexOf(shenZhi29) + 6) % 12));
        if (zuoGui29.length) {
          ge29.push("身命坐贵");
          det29.push(`天乙贵人位（${guiZhis29.join("/")}）同${zuoGui29.includes(mingBranch29) ? "命" : "身"}宫——只宜坐贵`);
        }
        if (chongGui29.length) {
          ge29.push("冲贵");
          det29.push(`天乙贵人位（${chongGui29.join("/")}）冲命${shenZhi29 ? "身" : ""}宫——不宜冲贵人之位（注）`);
        }
      }
      {
        const yinStars29 = starsIn29(mingBranch29).filter((s) => s === "金星" || s === "水星" || s === "月孛");
        if (yinStars29.length) {
          ge29.push("淫星守命");
          det29.push(`${yinStars29.join("、")}守命宫——不宜金水孛淫星守命（并合淫星注）`);
        }
      }
      {
        const xc29 = XIANCHI29[yearZhi29];
        const SB29 = ["子", "午", "卯", "酉"];
        const jinZ29 = transitChart.transitStars["金星"]?.branchPalace;
        const shuiZ29 = transitChart.transitStars["水星"]?.branchPalace;
        const hit29 = [jinZ29, shuiZ29].filter((z) => z && (z === xc29 || SB29.includes(z)));
        if (hit29.length) {
          ge29.push("金水桃花临四败");
          det29.push(`${[...new Set(hit29)].join("/")}（金${jinZ29 ?? "-"}/水${shuiZ29 ?? "-"}）临${hit29.some((z) => z === xc29) ? `咸池（${xc29}）` : "四败之地"}——天上咸池义（断语不展开）`);
        }
      }
      {
        const ma29 = YIMA29[yearZhi29];
        const jinZ29b = transitChart.transitStars["金星"]?.branchPalace;
        const beiZ29 = transitChart.transitStars["月孛"]?.branchPalace;
        const hit29b = [jinZ29b, beiZ29].filter((z) => z && z === ma29);
        if (hit29b.length) {
          ge29.push("金孛咸池骑四马");
          det29.push(`${[jinZ29b, beiZ29].filter((z) => z === ma29).includes(jinZ29b) ? "金" : ""}${[jinZ29b, beiZ29].filter((z) => z === ma29).includes(beiZ29) ? "孛" : ""}居驿马宫（${ma29}）——咸池骑四马义（冠带临官之上，断语不展开）`);
        }
      }
      {
        const qiZhi29 = chart.palaces?.["夫妻"]?.branchPalace;
        const xiong29 = qiZhi29 ? starsIn29(qiZhi29).filter((s) => ["火星", "罗睺", "计都", "月孛"].includes(s)) : [];
        if (xiong29.length) {
          det29.push(`凶星${xiong29.join("、")}入夫妻宫（${qiZhi29}）——不宜凶星入夫宫（注）`);
        }
      }
      if (ge29.length || det29.length > 1) {
        fuRenGangLing = { ge: ge29, detail: det29.join("；"), note: `${ge29.length ? ge29.join("、") + "——" : ""}妇人以身福为重官星可作夫元/只宜坐贵不宜冲/惟忌见淫尤见合/金水桃花临四败金孛咸池骑四马（张果星宗·通元赋 L1039 妇人纲领段/金水桃花段；女命限适用，娼妓痨瘵断语不实装）` };
      }
    }
  }

  // ── B2730 天元玉册总束收尾注（《张果星宗·通元赋》末段 L1039）──
  // 原文：「此则举其纲领，更探隐而索微，要知造化元机，细察天时得失，天元玉册，历象无差；
  // 细辨盈虚，贵贱定矣。」——通元赋全文收束句，无独立格义。盘面实义=「细辨盈虚」：
  // 恒注统计本流年已发动的通元赋注记 ge 总数（B2706-B2729 二十片诸格），「举其纲领」承上。
  let tianyuanZongshu: QizhengLiunianYear["tianyuanZongshu"] | undefined;
  {
    const geBlocks30 = [
      luojiSige, lianzhuHebi, wenwuJunchen, shouyiJusan,
      siyuBianGe, tiandiQingning, qunbeiZhongnan, baguaGe, guiFuWuShang,
      sanyuanDouBing, jiaJiGongXiong, shiEJiXiong,
      tiangouHuagai, shaZhongSijiao, fuRenGangLing,
    ] as Array<{ ge?: string[] } | undefined>;
    const geNames30 = geBlocks30.flatMap((blk) => blk?.ge ?? []);
    tianyuanZongshu = {
      fired: geNames30.length,
      total: 22,
      geNames: geNames30,
      detail: geNames30.length
        ? `本年通元赋注记发动 ${geNames30.length} 格（${geNames30.join("、")}）——细辨盈虚`
        : "本年通元赋注记无格发动——盈虚平和",
      note: "此则举其纲领，更探隐而索微，要知造化元机，细察天时得失，天元玉册，历象无差；细辨盈虚，贵贱定矣（张果星宗·通元赋末段 L1039 总束——恒注承上二十二段诸格）",
    };
  }

  let sihaoQinling: QizhengLiunianYear["sihaoQinling"] | undefined;
  // ── B2778 四耗侵凌注记（《张果星宗·通元赋》郑希诚注「福禄相随」段 L1036——
  // 「若值四耗侵凌，八座空陷，必主破祖亡家，没齿贫穷……四耗者大小、天地、四耗守于
  // 田财二宫，又官福身命等星并皆空陷，必主破祖、亡家、伤财、劫盗、奔忙、劳碌」；
  // 通元赋另一段 L1039「小耗大耗值天地，耗忌守田财……大小天地四耗，若临二四之宫
  // （田宅第四/财帛第二），难免伤财之祸」同源）。
  // 取法：大耗=驾前第 7 位（B93 岁破大耗同宫支）、小耗=驾前第 6 位（死符小耗同宫支）——
  // B93 驾前表「死符小耗月德」「岁破大耗阑干」副煞注同源；天耗/地耗=getZhangguoYueshen
  // （B451 月建六神）。四耗支落**流年盘田宅宫或财帛宫**（chart.palaces 田/财 branchPalace）
  // ≥2 个不同耗星支命中 → 四耗侵凌注；身命宫支均落空亡（isKongwangLimit 八字旬空同源）
  // → 加强「八座空陷」破祖亡家句。纯注记不改评分。
  {
    const mingZhi78 = chart.palaces?.["命宫"]?.branchPalace;
    const yearGan78 = chart.bazi?.year?.gan;
    const yearZhi78 = chart.bazi?.year?.zhi;
    if (mingZhi78 && yearGan78 && yearZhi78) {
      const taiIdx78 = BRANCHES.indexOf(taiSuiBranch);
      const tianZhi78 = chart.palaces?.["田宅"]?.branchPalace;
      const caiZhi78 = chart.palaces?.["财帛"]?.branchPalace;
      const mZhi78 = chart.bazi?.month?.zhi ?? "";
      const targets = new Set([tianZhi78, caiZhi78].filter(Boolean) as string[]);
      const hit78: string[] = [];
      const det78: string[] = [];
      if (targets.size > 0) {
        const daHao = BRANCHES[(taiIdx78 + 6) % 12];
        const xiaoHao = BRANCHES[(taiIdx78 + 5) % 12];
        for (const [nm, zhi] of [["大耗", daHao], ["小耗", xiaoHao]] as const) {
          if (targets.has(zhi)) hit78.push(nm);
        }
        for (const ys of getZhangguoYueshen(mZhi78)) {
          if ((ys.name === "天耗" || ys.name === "地耗") && targets.has(ys.branch)) hit78.push(ys.name);
        }
        if (hit78.length >= 1) {
          det78.push(`${hit78.join("、")}守田宅/财帛宫（田${tianZhi78 ?? "?"}财${caiZhi78 ?? "?"}）`);
          const shenZhi78 = chart.shenGongName ?? "";
          const kongHit = [mingZhi78, shenZhi78].filter((z) => z && isKongwangLimit(z, yearGan78, yearZhi78));
          if (hit78.length >= 2 && kongHit.length > 0) {
            det78.push(`命身宫支（${kongHit.join("、")}）落空亡——八座空陷`);
            sihaoQinling = {
              ge: ["四耗侵凌", "八座空陷"],
              detail: det78.join("；"),
              note: `${det78.join("；")}——四耗侵凌八座空陷，必主破祖亡家、伤财劫盗、奔忙劳碌、没齿贫穷（张果星宗·通元赋 L1036 福禄相随段/L1039 耗忌守田财段）`,
            };
          } else if (hit78.length >= 2) {
            sihaoQinling = {
              ge: ["四耗侵凌"],
              detail: det78.join("；"),
              note: `${det78.join("；")}——四耗守田财难免伤财之祸，须防破财损耗（张果星宗·通元赋 L1039：大小天地四耗若临二四之宫难免伤财之祸）`,
            };
          } else {
            sihaoQinling = {
              ge: [`${hit78[0]}临田财`],
              detail: det78.join("；"),
              note: `${det78.join("；")}——耗忌守田财，难免伤财之祸，须防破财损耗（张果星宗·通元赋 L1039：小耗大耗值天地耗忌守田财）`,
            };
          }
        }
      }
    }
  }

  // ── B2780 火罗计孛守四强注记（《张果星宗·通元赋》郑希诚注 L1042：四强=命宫/田宅/夫妻/官禄，
  // 火罗计孛守此数宫居庙乐/生恩/化吉曜为合格；惟宜独行怕混处，顺吉逆凶；独立至贵，混处灾害；
  // 罗孛交战、计孛夹身必夭折遭刑宪）──
  // 操作化口径（诚实登记）：庙乐=transit brightness 明/旺；化吉曜=流年干化曜未逐星展开，以 brightness+独行近似；
  // 夹身=计/孛分列身宫支两侧（支相邻）；交战=罗孛同宫。
  let huoLuoJiBeiSiQiang: QizhengLiunianYear["huoLuoJiBeiSiQiang"] | undefined;
  {
    const SIYU80 = ["火星", "罗睺", "计都", "月孛"] as const;
    const ZHENG80 = ["太阳", "太阴", "金星", "木星", "水星", "土星", "紫气"] as const;
    const qiangPalaces: Array<[string, string | undefined]> = [
      ["命", chart.palaces?.["命宫"]?.branchPalace],
      ["田", chart.palaces?.["田宅"]?.branchPalace],
      ["妻", chart.palaces?.["夫妻"]?.branchPalace],
      ["官", chart.palaces?.["官禄"]?.branchPalace],
    ];
    const qiangZhi80 = new Set(qiangPalaces.map(([, z]) => z).filter(Boolean) as string[]);
    if (qiangZhi80.size >= 2) {
      const det80: string[] = [];
      const ge80: string[] = [];
      // 逐强宫统计四余/七政
      const palaceHits: Array<{ pal: string; zhi: string; siyu: string[]; zheng: string[] }> = [];
      for (const [pal, zhi] of qiangPalaces) {
        if (!zhi) continue;
        const siyu = SIYU80.filter((st) => transitChart.transitStars[st]?.branchPalace === zhi);
        const zheng = ZHENG80.filter((st) => transitChart.transitStars[st]?.branchPalace === zhi);
        if (siyu.length > 0) palaceHits.push({ pal, zhi, siyu, zheng });
      }
      const eycn80 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
      // 「或居庙乐，或为生恩，或化吉曜」操作化：恩/用角色=生恩口径；B2782 化吉曜=本命年干
      // 十干变曜（qizheng_bianyao 同源）——四余星化名∈吉化{禄福荫贵印权}→化吉曜；
      // ∈凶化{暗耗刑囚}→化凶减损。brightness 属 natal 侧不适用流年盘，庙乐以恩用近似。
      const enYong80 = (st: string) => {
        const role = getEycnRole(st, eycn80);
        return role === "恩" || role === "用" || role === "体";
      };
      const JI_HUA80 = new Set<BianYaoName>(["禄", "福", "荫", "贵", "印", "权"]);
      const XIONG_HUA80 = new Set<BianYaoName>(["暗", "耗", "刑", "囚"]);
      // B3920：年干缺失 ⇒ 空串（`getBianYaoTable` 对空串返回全「未判定」，不会再按甲年四化判吉凶）
      const yearGan82 = chart.bazi?.year?.gan ?? "";
      const biao82 = getBianYaoTable(yearGan82);
      const huaName80 = (st: string): BianYaoName | undefined =>
        (Object.keys(biao82) as BianYaoName[]).find((k) => biao82[k] === st);
      const huaJi80 = (st: string) => {
        const h = huaName80(st);
        return h !== undefined && JI_HUA80.has(h);
      };
      const huaXiong80 = (st: string) => {
        const h = huaName80(st);
        return h !== undefined && XIONG_HUA80.has(h);
      };
      // 罗孛交战（同宫）
      const luoZhi80 = transitChart.transitStars["罗睺"]?.branchPalace;
      const beiZhi80 = transitChart.transitStars["月孛"]?.branchPalace;
      if (luoZhi80 && beiZhi80 && luoZhi80 === beiZhi80) {
        ge80.push("罗孛交战");
        det80.push(`罗睺月孛同踞${luoZhi80}宫交战`);
      }
      // 计孛夹身（身宫支两侧）
      const shenZhi80 = chart.shenGongName ?? "";
      const jiZhi80 = transitChart.transitStars["计都"]?.branchPalace;
      if (shenZhi80 && jiZhi80 && beiZhi80) {
        const si = BRANCHES.indexOf(shenZhi80);
        const jiI = BRANCHES.indexOf(jiZhi80);
        const beiI = BRANCHES.indexOf(beiZhi80);
        if (si >= 0 && ((jiI === (si + 11) % 12 && beiI === (si + 1) % 12) || (beiI === (si + 11) % 12 && jiI === (si + 1) % 12))) {
          ge80.push("计孛夹身");
          det80.push(`计${jiZhi80}/孛${beiZhi80}前后夹身宫（身${shenZhi80}）`);
        }
      }
      if (palaceHits.length > 0) {
        for (const h of palaceHits) {
          const mixTag = h.zheng.length > 0 ? `（与${h.zheng.join("、")}混处）` : "（独行）";
          const huaTags80 = h.siyu
            .map((st) => {
              const h80 = huaName80(st);
              if (h80 && JI_HUA80.has(h80)) return `${st}化${h80}吉`;
              if (h80 && XIONG_HUA80.has(h80)) return `${st}化${h80}凶`;
              return null;
            })
            .filter(Boolean) as string[];
          det80.push(
            `${h.siyu.join("、")}守${h.pal}宫（${h.zhi}）${mixTag}${h.siyu.some(enYong80) ? "·生恩得地" : ""}${huaTags80.length ? `·${huaTags80.join("、")}` : ""}`
          );
        }
        const solo = palaceHits.filter((h) => h.zheng.length === 0);
        const mixed = palaceHits.filter((h) => h.zheng.length > 0);
        const soloBright = solo.filter((h) => h.siyu.some(enYong80) || h.siyu.some(huaJi80));
        if (solo.length === 1 && soloBright.length === 1 && palaceHits.length === 1 && !solo[0].zheng.length) {
          ge80.push("独立至贵");
          det80.push("四余独立强宫生恩/化吉曜得地——必主藩方帅府威震边庭之贵");
        } else if (solo.length > 0 && mixed.length === 0) {
          ge80.push("火罗计孛守四强");
          det80.push("四余独行强宫，顺之乃吉");
        }
        const huaXiongHits = palaceHits.flatMap((h) => h.siyu).filter(huaXiong80);
        if (mixed.length > 0) {
          ge80.push("混处为灾");
          det80.push("四余与七政混处强宫——怕相混杂逆之为凶");
        } else if (huaXiongHits.length > 0 && ge80.filter((g) => g === "火罗计孛守四强" || g === "独立至贵").length === 0) {
          ge80.push("化凶减损");
          det80.push(`${huaXiongHits.join("、")}化凶曜守强宫——吉中带损，发中藏耗`);
        }
      }
      if (ge80.length) {
        huoLuoJiBeiSiQiang = {
          ge: ge80,
          detail: det80.join("；"),
          note: `${det80.join("；")}——命宫田宅夫妻官禄谓之四强，火罗计孛守此数宫居庙乐为合格，惟宜独行怕混处，罗孛交战计孛夹身必夭折遭刑宪（张果星宗·通元赋 L1042 四强段）`,
        };
      }
    }
  }

  // ── B2785 通元赋后段六格注记（郑注 L1072-1074）──
  // ①官令同于岁驾：令星（年干五行得春木夏火秋金冬水时令）+官禄主星驻生年干支岁驾宫（流年太岁宫近似）；
  // ②日月夹于命垣：命宫支两侧日月分列；命坐玉堂（唐符国印=禄前八/九位）主登岁殿；
  // ③君临帝座身处崇勋：太阳居午（帝座）+太阴坐年干禄位（崇勋）；
  // ④命主得局而朝元：命主星居三合局支（亥卯未等）为入局，躔四同五行为朝元；
  // ⑤太阳引远而从近：太阳前引后从（吉星），忌火土计孛罗同行同宫；
  // ⑥计罗截断漏出何星：罗计分踞对宫（子午/卯酉类）拦截，漏出（拦截半区外）吉化星→贵格注；田财不可漏（诚实登记：漏官福命贵恩杀七类全展开需度级分野，本批宫级近似）。
  let houduan6: QizhengLiunianYear["houduan6"] | undefined;
  {
    const det85: string[] = [];
    const ge85: string[] = [];
    const yearZhi85 = chart.bazi?.year?.zhi ?? "子";
    const yearGan85 = chart.bazi?.year?.gan ?? ""; // B3920：同上
    const taiSuiZhi85 = taiSuiBranch;
    const starsIn85 = (z: string) => Object.entries(transitChart.transitStars).filter(([, st]) => st?.branchPalace === z).map(([sn]) => sn);
    const eycn85 = chart.ennYongChouNan || calculateEnnYongChouNan(chart.mingDuRuler);
    const jiSet85 = new Set([...eycn85.enStars, ...eycn85.yongStars, eycn85.tiStar]);
    const mingZhi85 = chart.palaces?.["命宫"]?.branchPalace;
    const LU85: Record<string, string> = { "甲": "寅", "乙": "卯", "丙": "巳", "丁": "午", "戊": "巳", "己": "午", "庚": "申", "辛": "酉", "壬": "亥", "癸": "子" };
    // ① 官令同于岁驾（令星=年干五行得时令：春木夏火秋金冬水+四季土）
    {
      const GAN_WX85: Record<string, string> = { "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土", "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水" };
      const WX_STAR85: Record<string, string> = { "木": "木星", "火": "火星", "土": "土星", "金": "金星", "水": "水星" };
      const lingStar85 = WX_STAR85[GAN_WX85[yearGan85]];
      const inSui85 = starsIn85(taiSuiZhi85);
      // 操作化（诚实登记）：令星驻岁驾+同宫有恩/用星（官禄主度级判定未展开，以恩用近似「官星得时」）
      const guanFu85 = inSui85.filter((x) => jiSet85.has(x));
      if (lingStar85 && inSui85.includes(lingStar85) && guanFu85.length > 0) {
        ge85.push("官令同于岁驾");
        det85.push(`令星${lingStar85}驻岁驾${taiSuiZhi85}宫与${guanFu85.join("、")}同宫——官星得时令极妙`);
      }
    }
    // ② 日月夹于命垣+玉堂岁殿
    if (mingZhi85) {
      const mIdx85 = BRANCHES.indexOf(mingZhi85);
      const prev85 = BRANCHES[(mIdx85 + 11) % 12];
      const next85 = BRANCHES[(mIdx85 + 1) % 12];
      const sunB85 = transitChart.transitStars["太阳"]?.branchPalace;
      const moonB85 = transitChart.transitStars["太阴"]?.branchPalace;
      if ((sunB85 === prev85 && moonB85 === next85) || (sunB85 === next85 && moonB85 === prev85)) {
        ge85.push("日月夹于命垣");
        det85.push(`日居${sunB85}月居${moonB85}两傍夹命（命${mingZhi85}）——又值玉堂禄勋之位为妙${mingZhi85 === "午" ? "，午宫命得此尤妙" : ""}`);
      }
    }
    // ③ 君临帝座+身处崇勋（诚实登记：本 annual transit 口径下流年太阳躔宫恒定（立春生盘实测恒未宫），
    //    「太阳居午」在 36 年窗内难以触发——逻辑保留待真黄经逐日 transit 接入后自然生效）
    {
      const sunB85 = transitChart.transitStars["太阳"]?.branchPalace;
      const moonB85 = transitChart.transitStars["太阴"]?.branchPalace;
      const chongXun85 = LU85[yearGan85];
      if (sunB85 === "午") {
        ge85.push("君临帝座");
        det85.push("太阳居午帝座——君象当位");
      }
      if (moonB85 === chongXun85) {
        ge85.push("身处崇勋");
        det85.push(`太阴坐${yearGan85}年禄位（${chongXun85}）崇勋——身坐禄勋为美`);
      }
    }
    // ④ 命主得局而朝元
    if (mingZhi85) {
      const SANHE85: Record<string, string[]> = { "亥": ["亥", "卯", "未"], "卯": ["亥", "卯", "未"], "未": ["亥", "卯", "未"], "寅": ["寅", "午", "戌"], "午": ["寅", "午", "戌"], "戌": ["寅", "午", "戌"], "巳": ["巳", "酉", "丑"], "酉": ["巳", "酉", "丑"], "丑": ["巳", "酉", "丑"], "申": ["申", "子", "辰"], "子": ["申", "子", "辰"], "辰": ["申", "子", "辰"] };
      const MINGZHU85: Record<string, string> = { "子": "土星", "丑": "土星", "寅": "木星", "卯": "火星", "辰": "金星", "巳": "水星", "午": "太阳", "未": "太阴", "申": "金星", "酉": "金星", "戌": "火星", "亥": "木星" };
      const mzStar85 = MINGZHU85[mingZhi85];
      const sanhe85 = SANHE85[mingZhi85];
      const mzB85 = transitChart.transitStars[mzStar85]?.branchPalace;
      if (mzStar85 && mzB85 && sanhe85?.includes(mzB85)) {
        ge85.push("命主得局");
        det85.push(`命主${mzStar85}居${mzB85}（${mingZhi85}命三合局支）——得局，躔同五行度则为朝元（度级诚实登记未展开）`);
      }
    }
    // ⑤ 太阳引远而从近
    {
      const sunB85 = transitChart.transitStars["太阳"]?.branchPalace;
      if (sunB85) {
        const sIdx85 = BRANCHES.indexOf(sunB85);
        const qian85 = BRANCHES[(sIdx85 + 1) % 12];
        const hou85 = BRANCHES[(sIdx85 + 11) % 12];
        const qianStars85 = starsIn85(qian85);
        const houStars85 = starsIn85(hou85);
        const yin85 = qianStars85.filter((x) => jiSet85.has(x));
        const cong85 = houStars85.filter((x) => jiSet85.has(x));
        const E85 = ["火星", "土星", "计都", "月孛", "罗睺"];
        const eTong85 = qianStars85.filter((x) => E85.includes(x)).concat(houStars85.filter((x) => E85.includes(x)));
        if (yin85.length || cong85.length) {
          ge85.push("太阳引从");
          det85.push(`太阳${yin85.length ? `前引（${qian85}宫${yin85.join("、")}）` : ""}${cong85.length ? `后从（${hou85}宫${cong85.join("、")}）` : ""}——引宜远从宜近`);
          if (eTong85.length) det85.push(`忌${eTong85.join("、")}同行（原文不宜火土计孛罗）`);
        }
      }
    }
    // ⑥ 计罗截断漏出何星（宫级近似：罗计对宫截断，视命宫所在半区，漏出半区外吉星）
    {
      const luoB85 = transitChart.transitStars["罗睺"]?.branchPalace;
      const jiB85 = transitChart.transitStars["计都"]?.branchPalace;
      if (luoB85 && jiB85 && luoB85 === BRANCHES[(BRANCHES.indexOf(jiB85) + 6) % 12] && mingZhi85) {
        const liIdx85 = BRANCHES.indexOf(jiB85);
        const lIdx85 = BRANCHES.indexOf(luoB85);
        const halfA85 = [liIdx85, (liIdx85 + 1) % 12, (liIdx85 + 2) % 12, (liIdx85 + 3) % 12, (liIdx85 + 4) % 12];
        const halfB85 = [lIdx85, (lIdx85 + 1) % 12, (lIdx85 + 2) % 12, (lIdx85 + 3) % 12, (lIdx85 + 4) % 12];
        const mingIdx85 = BRANCHES.indexOf(mingZhi85);
        const ourHalf85 = halfA85.includes(mingIdx85) ? halfA85 : halfB85;
        const outside85 = ourHalf85.map((i) => BRANCHES[i]).filter((z) => z !== luoB85 && z !== jiB85);
        const lou85 = outside85.flatMap((z) => starsIn85(z));
        const louJi85 = lou85.filter((x) => jiSet85.has(x));
        const louXiong85 = lou85.filter((x) => !jiSet85.has(x) && ["火星", "土星", "计都", "月孛", "罗睺"].includes(x));
        if (louJi85.length) {
          ge85.push("计罗截断漏吉");
          det85.push(`罗计截断（罗${luoB85}计${jiB85}对宫拦截），命宫半区漏出${louJi85.join("、")}——漏吉化星为贵（化名度级诚实登记未展开）`);
        }
        if (louXiong85.length) {
          ge85.push("计罗截断漏凶");
          det85.push(`漏出${louXiong85.join("、")}凶曜——漏杀有制无危，田财不可漏`);
        }
      }
    }
    if (ge85.length) {
      houduan6 = {
        ge: ge85,
        detail: det85.join("；"),
        note: `${det85.join("；")}——官令同岁驾/日月夹垣登岁殿/君临帝座身处崇勋/命主得局朝元/太阳引远从近/计罗截断观漏星（张果星宗·通元赋 L1072-1074 后段）`,
      };
    }
  }

  return {
    year,
    age,
    xiaoxianBranch,
    ganZhi: gz,
    taiSuiBranch,
    limitPalace: limit?.palaceName || "未知",
    direction,
    score,
    /** B303：评分依据明细透出（旧实现计算后丢弃，前端无从显示判凶依据） */
    reasons,
    transitStarSummary: summary,
    hits: hits.sort((a, b) => {
      const order = { auspicious: 0, neutral: 1, inauspicious: 2 };
      return order[a.effect] - order[b.effect];
    }),
    shensha,
    mingduTransitHouse,
    shenshaDetailed: buildShenshaDetailed(shensha),
    starComparison: computeStarComparison(chart, transitChart),
    eventPredictions: computeEventPredictions(chart, transitChart),
    taisuiChongxian: taisuiChongxian?.level !== "无" ? taisuiChongxian : undefined,
    yunuFandu,
    shaxingJudao,
    keXianStars,
    suijunGansha,
    xiangbei,
    shengke,
    shengwang,
    yanchichongzhi,
    chaogongShierzi,
    siyuanLiunian,
    luojiSige,
    riyueKanli,
    lianzhuHebi,
    wenwuJunchen,
    shouyiJusan,
    siyuBianGe,
    tiandiQingning,
    qunbeiZhongnan,
    baguaGe,
    guiFuWuShang,
    sanyuanDouBing,
    jiaJiGongXiong,
    shiEJiXiong,
    shaHuiXiong,
    tiangouHuagai,
    sihaoQinling,
    huoLuoJiBeiSiQiang,
    houduan6,
    shaZhongSijiao,
    fuRenGangLing,
    tianyuanZongshu,
    classic: pickQuote(quoteKey, year),
  };
}

// ── 主入口 ──

export function generateQizhengLiunianReport(
  chart: AstroChart,
  options: QizhengLiunianOptions = {}
): QizhengLiunianReport {
  const birthYear = parseInt(chart.birthTime.split("-")[0]) || new Date().getFullYear();
  const startYear = options.startYear ?? birthYear;
  const endYear = options.endYear ?? birthYear + 99;
  const config = options.config;

  const timeline = options.timeline ?? calculateBaziLimitTimeline(chart);

  // 计算大限步骤
  const dayunSteps: QizhengDayunStep[] = timeline.map((period) =>
    buildDayunStep(chart, period, birthYear)
  );

  // 逐年计算
  const yearly: QizhengLiunianYear[] = [];
  for (let year = startYear; year <= endYear; year++) {
    const age = year - birthYear + 1;
    const limit = timeline.find((t) => age >= t.startAge && age < t.endAge + 1);
    let transitChart: AnnualTransitChart | null = null;
    try {
      transitChart = calculateAnnualTransitChart(year, chart, config);
    } catch (err) {
      console.warn(`[qizheng_liunian_engine] 流年星盘计算失败: ${year}`, err);
      continue;
    }
    if (!transitChart) continue;
    yearly.push(analyzeLiunianYear(chart, year, limit, transitChart));
  }

  const overallScore = yearly.length
    ? Math.round(yearly.reduce((s, y) => s + y.score, 0) / yearly.length)
    : 50;

  const best = yearly.reduce((a, b) => (a.score > b.score ? a : b), yearly[0]);
  const worst = yearly.reduce((a, b) => (a.score < b.score ? a : b), yearly[0]);

  const summary =
    `七政四余百年运程综合评分 ${overallScore} 分。` +
    (best && worst
      ? `最佳年份：${best.year}年（${best.score}分，${best.transitStarSummary}）；最需留意：${worst.year}年（${worst.score}分，${worst.transitStarSummary}）。`
      : "");

  const sources: ClassicCitation[] = [
    {
      book: "《果老星宗》",
      chapter: "统论限说",
      quote: "大凡洞微所急者，限主星也；所贵者，禄星也；所重者，诸曜顺行也。",
      sourceVerification: "verified_original",
    },
    {
      book: "《天步真原》",
      chapter: "岁星篇",
      quote: "七政之行，各依黄道；流年躔度，吉凶由宫。",
      sourceVerification: "paraphrased",
    },
    {
      book: "《星命总括》",
      chapter: "卷上·论倒限",
      quote: "太岁为众煞之主，统众煞行于黑道中，所以为灾不违时候。",
      sourceVerification: "verified_original",
    },
  ];

  return {
    mingduRuler: chart.mingDuRuler,
    mingduElement: starElementOf(chart.mingDuRuler), // B3958
    birthYear,
    startYear,
    endYear,
    dayunSteps,
    yearly,
    overallScore,
    summary,
    sources,
  };
}

// 便捷函数：仅返回单年分析
export function analyzeQizhengLiunianYear(
  chart: AstroChart,
  year: number,
  config?: SystemVersionConfig
): QizhengLiunianYear | null {
  const timeline = calculateBaziLimitTimeline(chart);
  const age = year - (parseInt(chart.birthTime.split("-")[0]) || year) + 1;
  const limit = timeline.find((t) => age >= t.startAge && age < t.endAge + 1);
  try {
    const transitChart = calculateAnnualTransitChart(year, chart, config);
    return analyzeLiunianYear(chart, year, limit, transitChart);
  } catch (err) {
    console.warn(`[qizheng_liunian_engine] 单年分析失败: ${year}`, err);
    return null;
  }
}
