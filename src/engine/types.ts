/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * 星命易学平台核心类型声明文件
 */

import { ReportGates } from "./report_gate_engine.ts";
import type { BaziChart } from "./bazi/bazi_engine.ts";
import type { QizhengChildrenGuanResult } from "./qizheng/qizheng_children_guan.ts";
import type { BaziScoring } from "./bazi/bazi_scoring.ts";
import type { KongwangResult, KongwangEffect, PillarKongwang } from "./bazi/bazi_kongwang.ts";
import type { TaiGongResult, TaiGongAnalysis, GongData } from "./bazi/bazi_taigong.ts";
import type { AdvancedHehua } from "./bazi/bazi_hehua.ts";
import type { BingYaoResult } from "./bazi/bazi_bingyao.ts";
import type { NayinDetailedImage, SanyuanAnalysis } from "./bazi/bazi_nayin.ts";
import type { Wangshuai4D, WangshuaiLevel, Wangshuai4DDimension } from "./bazi/bazi_wangshuai_4d.ts";
import type { HezhangResult, HezhangCategory } from "./bazi/bazi_readings.ts";
import type { YearMonthlyBreakdown } from "./monthly_trigger_engine.ts";
import type { DetailedReadingSection } from "./detailed_reading_engine.ts";
import type { RectificationReport } from "./rectification_engine.ts";
import type { ConflictAuditLog } from "./conflict_resolution_engine.ts";
import type { ZiweiChart } from "./ziwei/index.ts";
import type {
  DetectedPattern, JiazhaoAnalysis, ZiHuaResult, PalaceInteraction,
  FlyingStarLayer, PalaceTransformResult, TaiweiReadingResult, GusuiReading,
} from "./ziwei/index.ts";
import type { NumingAnalysis } from "./bazi/bazi_numing.ts";
import type { HourSensitivityResult } from "./bazi/bazi_hour_sensitivity.ts";
import type { FemaleDestinyResult } from "./bazi/bazi_female_analysis.ts";
import type { AnnualReadingResult } from "./bazi/bazi_annual_reading.ts";
import type { LiuqinDeepResult } from "./bazi/bazi_liuqin_deep.ts";
import type { ZiweiRelativesResult } from "./ziwei/ziwei_relatives.ts";
import type { FengshuiRunnerResult } from "./runners/fengshui_runner.ts";
import type { QimenRunnerResult } from "./runners/qimen_runner.ts";
import type { TiebanResult } from "./tieban/index.ts";
import type { ShaoziResult } from "./shaozi/index.ts";
import type { HuangjiResult } from "./huangji/index.ts";
import type { LifecycleReport } from "./lifecycle_engine.ts";
import type { ZiweiMode } from "./ziwei/ziwei_mode_config.ts";
export type { BaziChart, BaziScoring, YearMonthlyBreakdown, DetailedReadingSection, RectificationReport, ConflictAuditLog, LifecycleReport, ZiweiMode };
export type { ComprehensiveBaziReport } from "./bazi/bazi_comprehensive_report.ts";
export type { KongwangResult, KongwangEffect, PillarKongwang, TaiGongResult, TaiGongAnalysis, GongData, AdvancedHehua, BingYaoResult, NayinDetailedImage, SanyuanAnalysis, Wangshuai4D, WangshuaiLevel, Wangshuai4DDimension, HezhangResult, HezhangCategory };
export type ZiweiChartResult = ZiweiChart;
export type { TiebanResult, ShaoziResult, HuangjiResult };
export type { DetectedPattern, JiazhaoAnalysis, ZiHuaResult, PalaceInteraction, FlyingStarLayer, PalaceTransformResult, TaiweiReadingResult, GusuiReading, NumingAnalysis, HourSensitivityResult };

export type SourceEditionVal = "XMSY_V1_GUJI";

/** 条文来源可信度分层标记 */
export type SourceConfidence = 'verified' | 'paraphrased' | 'generated' | 'synthetic' | 'traditional';
// verified: 确认来自真实古籍原文
// paraphrased: 基于古籍概念的改写，非逐字引用
// generated: 程序化模板拼接生成
// synthetic: AI编造，无古籍依据
export type SiyuAlgorithmVal = "CONSTANT_DRIVE" | "PULSATING_EPHEMERIS" | "GEOCENTRIC_CORRECTED";
export type MansionSystemVal = "CLASSICAL_LIMIT" | "MODERN_ECLIPTIC" | "CHINESE_EQUATORIAL";

export interface SystemVersionConfig {
  sourceEdition: SourceEditionVal;     // 版本及校勘管理
  siyuAlgorithm: SiyuAlgorithmVal;     // 四余算法版本
  mansionSystem: MansionSystemVal;     // 二十八宿多版本配置
  dayNightPrecision: boolean;          // 是否开启晨昏及微光精密判定
  ziqiAlgorithm?: SiyuAlgorithmVal;
  yueboAlgorithm?: SiyuAlgorithmVal;
  rahuAlgorithm?: SiyuAlgorithmVal;
  ketuAlgorithm?: SiyuAlgorithmVal;
  useTrueSolarTime?: boolean;          // 是否启用真太阳时排盘（false则使用北京时间/地方标准时）
  isRectifiedRebuild?: boolean;        // 标识是否为生时自校正的递归重算
  limitMode?: "DONGWEI_DEGREE" | "DONGWEI_PALACE";
  /** 紫微斗数排盘模式（飞星/三合/四化） */
  ziweiMode?: ZiweiMode;
}

export type RuleVerificationStatus = "verified_original" | "traditional" | "modern_interpretation";

/** 可参与评分的 sourceVerification 标签集合 */
export const SCORABLE_VERIFICATIONS = new Set([
  'verified_original',      // 古籍逐字原文（未来可能添加）
  'verified_paraphrase',    // 已验证的释义
  'paraphrased',            // 基于古籍概念的改写
  'inferred',               // 基于命理逻辑的推演
  'traditional',            // 传统条文（邵子/铁板等真实文献来源）
]);
// 注意：'systematic_extrapolation' 和 'developer_note' 不参与评分

export interface EvidenceNode {
  ruleId: string;
  layer: "natal" | "limit" | "annual" | "monthly" | "reality";
  computedFacts: string[];
  usable: boolean;
  scoreDelta: number;
  confidence: number;
  domain?: string;
  sourceVerification?: "verified_original" | "verified_paraphrase" | "developer_note" | "unverified" | "paraphrased" | "inferred" | "systematic_extrapolation" | "ai_generated" | "modern_composition" | "traditional";
  verificationStatus?: RuleVerificationStatus;
  canScore?: boolean;
}

export interface TenGanHuaYao {
  禄: string;
  贵: string;
  印: string;
  刑: string;
  囚: string;
  权: string;
  科: string;
  衰: string;
  福: string;
  败: string;
}

export interface AspectRelation69 {
  starA: string;
  starB: string;
  angle: number;
  aspectType: string;
  elementRel: string;
  relationType: string;
  description: string;
}

// ── 星曜交会系统化类型 ──

export type ConjunctionType = '合' | '冲' | '刑' | '拱' | '六合' | '三合';
export type ConjunctionEffect = 'auspicious' | 'inauspicious' | 'neutral';

export interface Conjunction {
  star1: string;
  star2: string;
  angle: number;            // 黄经差（度）
  type: ConjunctionType;
  exactness: number;        // 精确度 0-1（1=完全精确）
  effect: ConjunctionEffect;
  description: string;
}

// ── 果老格局类型 ──

export type GuolaoCategory = '贵格' | '富格' | '寿格' | '贱格' | '凶格';

export interface GuolaoCondition {
  type: 'star_in_palace' | 'star_brightness' | 'star_conjunction' | 'star_element' |
        'en_yong_chou_nan' | 'palace_has_star' | 'no_star_in_palace' |
        'star_retrograde' | 'seasonal_strength' | 'day_night';
  star?: string;
  palace?: string;
  value?: string | string[];
  negate?: boolean;
}

export interface GuolaoPattern {
  name: string;
  category: GuolaoCategory;
  conditions: GuolaoCondition[];
  description: string;
  source: string;
}

export interface DetectedGuolaoPattern {
  pattern: GuolaoPattern;
  matched: boolean;
  matchedConditions: string[];
  confidence: number;
  scoreModifier: number;
}

// ── 星曜力量量化类型 ──

export interface StarPower {
  starName: string;
  totalPower: number;       // 0-100
  brightnessScore: number;
  dayNightModifier: number;
  seasonalModifier: number;
  palaceModifier: number;
  breakdown: string;
}

export interface EnnYongChouNan {
  tiStar: string;
  tiElement: string;
  enStars: string[];
  yongStars: string[];
  xieStars: string[];
  chouStars: string[];
  nanStars: string[];
  /**
   * B4515 —— **每颗星的角色依据**（用户反馈"七政论证不够"）：
   * 角色原先只有名单位置，没有"凭什么"。这里逐星给出五行 + 生克关系 + 一句话，
   * 纯派生（`STAR_ELEMENTS_MAP` + 生克表），**不参与任何评分**。
   */
  basis?: Array<{ star: string; element: string; role: '体' | '恩' | '用' | '泄' | '仇' | '难'; reason: string }>;
}

export interface AnnualEvidence {
  year: number;
  eventType: string;
  domain: string;
  natalEvidence: EvidenceNode[];
  limitEvidence: EvidenceNode[];
  annualEvidence: EvidenceNode[];
  monthlyEvidence: EvidenceNode[];
  supportScore: number;
  riskScore: number;
  finalDirection: "吉" | "凶" | "动而不稳" | "不可断";
  confidence: number;
  // 新增流年八字与大运流年四限/月限/日宿高阶星命参数
  annualTenDeity?: string;
  annualTwelveChangsheng?: string;
  annualShensha?: string[];
  annualHuaYao?: TenGanHuaYao;
  fourLimits?: string[];
  monthlyLimitPalace?: string;
  dailyMansion?: string;
}

export interface ConditionSchemaObject {
  type?: string;
  checks?: string[];
  star?: string;
  starA?: string;
  starB?: string;
  isDaytime?: boolean;
  minBrightness?: string;
  isRetrograde?: boolean;
  inPalace?: string;
  inPhysicalPalaces?: string[];
  inRulerPalace?: boolean | string[];
  pattern?: string;
  target?: string;
  stars?: string[];
  domain?: string;
  check?: string;
  shensha?: string[] | string;
  hua?: string;
  aspect?: string;
  [key: string]: unknown;
}

export interface RuleDefinition {
  ruleId: string;
  name?: string;                        // 规则名称
  chapter: string;                     // 引用具体章节
  originalText: string;               // 原文摘录
  normalizedText?: string;            // 规范化文本
  modernExplanation: string;          // 现代中文解释映射
  conditionSchema: ConditionSchemaObject | string;  // 触发条件描述 (New format)
  effectSchema: {
    scoreDelta?: number;                // 权重分数增量
    confidenceBase?: number;            // 基础置信度
    aspect?: string;                    // 对应现代领域
    forbidHighConfidence?: boolean;
    confidencePenalty?: number;
  };
  conflictRules?: string[];             // 互斥关系、冲突规则列表
  overrideRules?: string[];             // 优先覆盖的规则列表
  sourceVerification: "verified_original" | "verified_paraphrase" | "developer_note" | "unverified" | "paraphrased" | "inferred" | "systematic_extrapolation" | "ai_generated" | "modern_composition";
  sourceUrl?: string;
  sourceLine?: string;
  canScore: boolean;
  domain?: string[] | string;          // 对应现代领域 (New format, may be single string or array)
  originalTextVerified?: boolean;
  verificationNote?: string;
}

export interface StarPosition {
  name: string;                        // 星曜名称 (七政: 太阳、太阴、火星、水星、木星、金星、土星; 四余: 罗睺、计都、紫气、月孛)
  longitude: number;                   // 星体黄经 (0 - 360)
  speed: number;                       // 速度 (度/天, 为负则为逆行)
  isRetrograde: boolean;               // 是否逆行
  palaceIndex: number;                 // 归属十二宫索引 (0 - 11)
  palaceName: string;                  // 归属地支宫（如 "子"、"丑"）
  mansionName: string;                 // 归属二十八宿名称 (如 轸、角)
  mansionDegree: number;               // 处于该星宿的度数
  mansionDegreeIn宿: number;           // 宿内第几度
  brightness: "明" | "暗" | "半";      // 明暗判定 (由昼夜与落宫决定)
  branchPalace?: string;               // 地支宫名称（如 "子"）
  derivedHouse?: string;               // 事项十二宫名（如 "命宫"、"夫妻"等）
  lifePalaceName?: string;             // 事项十二宫名（兼容用）
}

export interface PalacePosition {
  name: string;                         // 宫名 (命宫, 财帛, 兄弟, 田宅, 男女, 奴仆, 夫妻, 疾厄, 迁移, 官禄, 福德, 相貌)
  index: number;                        // 宫位索引 (0 - 11)
  startLongitude: number;               // 宫位黄经起点
  endLongitude: number;                 // 宫位黄经终点
  rulerStar: string;                    // 宫主星 (由该宫所占的主曜守护守护)
  branchPalace?: string;               // 对应地支
}

export interface AstroChart {
  birthTime: string;                    // 标准输入ISO
  solarTime: string;                    // 真太阳时
  jd: number;                           // 儒略日
  latitude: number;                     // 纬度
  longitude: number;                    // 经度
  isDaytime: boolean;                   // 昼夜判定
  twilightStatus: string;               // 晨昏微光判定细节
  stars: Record<string, StarPosition>;
  /**
   * B5673（复审 §03 七政）—— **时标/框架/历元/来源**必须随盘输出，读者不必猜。
   * 这是"声明"，不是新算法：值来自 `generateAstroChart` 实际选用的路径。
   */
  ephemerisMeta?: {
    /** 输入时间 → JD：UTC，星历内部转 TT（ΔT 修正） */
    timeScale: 'UTC->JD, internal TT (deltaT)';
    /** 参考框架：地心视黄道（回归黄经） */
    frame: 'geocentric apparent ecliptic (tropical)';
    /** 历元：J2000（历表口径） */
    epoch: 'J2000';
    /** 单位与范围 */
    longitudeUnit: 'degrees [0,360)';
    /** 星历来源（内置解析历表；回退路径另行标注） */
    source: string;
    /** 标称精度（度；七曜锚点实测口径，不覆盖四余定义） */
    toleranceDeg: number;
    /** 本次四余算法 / 宿度体系 / 昼夜判据 */
    siyuAlgorithm?: string;
    mansionSystem?: string;
    dayNightPrecision?: boolean;
  };
  palaces: Record<string, PalacePosition>;
  ascendantLongitude: number;           // 命宫界限/起点黄经
  moonIndex: number;                    // 身宫/太阴所在
  mingGongName: string;                 // 命宫所在的地支 (子丑寅卯等)
  mingDuName: string;                   // 命度对应的宿度
  shenGongName: string;                 // 身宫所在的地支
  shenDuName: string;                   // 身度对应的宿度
  mingDuRuler: string;                  // 命度主
  shenDuRuler: string;                  // 身度主
  mingGongRuler: string;                // 命宫主
  shenGongRuler: string;                // 身宫主
  gender?: string;                      // 性别
  timeZone?: string;                    // 时区
  bazi?: BaziChart;                     // Bazi Chart details
  fertility?: FertilityEvaluationResult; // Pregnancy & Fertility scorecard
  mansionSystem?: MansionSystemVal;     // 当前计算选用的星宿配置系统
  /** B951：本次计算实际选用的**四余算法版本**（与 mansionSystem 同律记录，供流年/大运等
   *  下游路径与本命保持同一算法口径；缺省时下游按 config → 全局默认回退） */
  siyuAlgorithm?: SiyuAlgorithmVal;
  /** B964：本次大限采用**限法**（洞微度限 / 百六宫分限）——随盘记录，供界面与导出件标注口径
   *  （`calculateSimulatedTimeline` 依此分支；缺省视作 'DONGWEI_DEGREE' 一岁一度行限） */
  limitMode?: "DONGWEI_DEGREE" | "DONGWEI_PALACE";
  // 新增七政四余高阶学术参数
  ennYongChouNan?: EnnYongChouNan;
  seasonalStrength?: Record<string, string>;
  yunuRelations?: string[];
  aspects69?: AspectRelation69[];
  conjunctions?: Conjunction[];
  guolaoPatterns?: DetectedGuolaoPattern[];
  starPowers?: Record<string, StarPower>;
  huaYao?: TenGanHuaYao;
  /** B1300：七政域小儿关（命海卷二或問体，安命宫+季节忌宫；与八字 28 关不同源） */
  qizhengChildrenGuan?: QizhengChildrenGuanResult;
  /** B1879：观星要诀二十四秘法注记（张果星宗语证，本命盘八线） */
  qizhengMifaNotes?: import("./qizheng/qizheng_guanxing_mifa.ts").MifaNote[];
  /** B3223 星曜躔宿歌断首片（命海卷二房宿11+氐宿10） */
  qizhengChanSuNotes?: import("./qizheng/qizheng_chanxu_ge.ts").ChanSuVerdict[];
  /** B1881：元妙经解四十二详论注记（本命盘十一线；限运类诚实不实装） */
  qizhengYuanmiaoNotes?: import("./qizheng/qizheng_yuanmiao_42.ts").YuanmiaoNote[];
  /** B1885：诸煞秘要赋注记（煞宫/灾期/组合判语；限运类诚实不实装） */
  qizhengZhushaNotes?: import("./qizheng/qizheng_zhusha_miyao.ts").ZhushaNote[];
  /** B1889：诸煞倒限十忌+歌断注记（身命临煞/日月吉断/的煞三组/相貌刃/空亡凶减） */
  qizhengDaoxianNotes?: import("./qizheng/qizheng_zhusha_daoxian.ts").DaoxianNote[];
  /** B1893：神煞位补全注记（天经地纬/注受/天乙玉堂/文昌） */
  qizhengShenshaNotes?: import("./qizheng/qizheng_shensha_wei.ts").ShenshaNote[];
  qizhengWangdouNotes?: import("./qizheng/qizheng_wangdou_shangpian.ts").WangdouNote[]
  qizhengWangdouZhongxiaNotes?: import("./qizheng/qizheng_wangdou_zhongxia.ts").WangdouZhongxiaNote[] // B2185 望斗经中下篇
  qizhengWangduNotes?: import("./qizheng/qizheng_miao_table.ts").MinghaiWangduNote[] // B2189 度级旺度
  qizhengQiaomiaoNotes?: import("./qizheng/qizheng_miao_table.ts").MinghaiQiaomiaoNote[] // B2191 喬庙宿位
  /** B2215：星学大成得令线四季判据注记（L644；注记级不评分） */
  qizhengDelingNotes?: import("./qizheng/qizheng_deling.ts").DelingNote[];
  /** B2219：星学大成犯殿伤宿注记（L1715；注记级不评分） */
  qizhengFandianNotes?: import("./qizheng/qizheng_fandian_shangsu.ts").FandianNote[];
  /** B2221：星学大成太阴让殿注记（L1717；注记级不评分） */
  qizhengRangdianNotes?: import("./qizheng/qizheng_fandian_shangsu.ts").FandianNote[];
  /** B2223：星学大成太阴出垣入垣注记（L1719；注记级不评分） */
  qizhengChuyuanNotes?: import("./qizheng/qizheng_fandian_shangsu.ts").FandianNote[];
  qizhengErbaiNotes?: import("./qizheng/qizheng_erbai_zhenjing.ts").ErbaiNote[]; // B2227 二百字真经首批
  qizhengButianNotes?: import("./qizheng/qizheng_butian_jingju.ts").ButianNote[]; // B2237 步天经警句十二宫喜忌
  qizhengButianYulunNotes?: import("./qizheng/qizheng_butian_jingju.ts").ButianNote[]; // B2239
  qizhengButianGuijianNotes?: import("./qizheng/qizheng_butian_jingju.ts").ButianNote[]; // B2241 步天经富贵篇 步天经余论
  qizhengAnmingLeijiNotes?: import("./qizheng/qizheng_anming_leiji.ts").AnmingLeijiNote[]; // B2251 十二宫安命论乐忌曜
  chenDuxianAnmingNotes?: import("./qizheng/qizheng_chenduxian_anming_xingxue.ts").ChenDuxianAnmingNote[] // B2193 安命十二宫论; // B2181 望斗经上篇八线
}

export interface MoonDetailedStatus {
  longitude: number;
  mansion: string;
  degree_in_mansion: number;
  palace: string;
  distance_to_next_mansion_boundary: number;
  distance_to_next_palace_boundary: number;
  is_near_mansion_boundary: boolean;
  is_near_palace_boundary: boolean;
  confidence_penalty: number;
}

export interface FertilityEvaluationResult {
  /**
   * B5676（复审 §03 八字）—— 这三个是**术数语境子息象意指数**（0–100），
   * 不是受孕率/妊娠率/流产率；界面与导出必须按此措辞（禁止写成医学概率）。
   */
  conceptionSignal: number;         // 术数象意指数 10–100（非受孕率）
  pregnancyStability: number;       // 术数象意指数 10–100（非妊娠率）
  miscarriageRiskSignal: number;    // 术数象意指数 5–100（非流产率）
  /** 语义标注：术数象意，不是医学概率/建议 */
  scoreMeaning?: 'astrological-symbolic-not-medical';
  bestWindows: string[];            // Recommended periods
  clinicalAdvice: string;           // Pure academic astrological advice & required medical disclaimer
  evidenceChain: string[];          // Evidence items
  natalConceptionSignal?: number;
  natalPregnancyStability?: number;
  natalMiscarriageRiskSignal?: number;
  realityCalibration?: {
    historyLossCount: number;
    riskDelta: number;
    stabilityDelta: number;
    conceptionDelta: number;
  };
}

export interface SensitivityStatus {
  isMoonNearBoundary: boolean;          // 太阴交宫敏感性
  moonDistanceToBoundary: number;       // 与宫限界度数距离
  affectedPalaces: string[];            // 潜在受影响宫位
  boundaryAnalysis: string;             // 敏感期分析报告
  moon?: MoonDetailedStatus;            // 细化的太阴度数计算细节
}

export interface PatternMatch {
  ruleId: string;
  ruleName: string;
  isPure: boolean;                      // 格局真伪判定 (根据 requiredConditions 与 disqualifiers 过滤)
  matchedExcerpt: string;               // 对应原文摘录
  confidence: number;                   // 格局匹配置信度 (0 - 1)
  scoreDelta: number;                   // 分数贡献
  evidence: string;                     // 格局触发具体环境
  disqualifiedBy?: string;              // 使格局破格/伪格的星曜或干支
}

export interface AuditTraceNode {
  ruleId: string;
  sourceChapter: string;
  sourceExcerpt: string;
  computedFacts: string;                // 计算事实详情
  scoreDelta: number;
  confidence: number;
  domain: string;                       // 分类领域 (财运, 健康, 婚姻...)
}

export interface DomainAnalysis {
  /** B4496：0–100；`null` = 该域无任何规则证据（此前给中性基线 60，读者会当成 60 分结论） */
  score: number | null;
  level: "大吉" | "小吉" | "平" | "初凶后吉" | "带疾" | "凶" | "大凶" | "证据不足";
  classicQuotes: string[];              // 汇集涉及原文
  modernInterpretation: string;         // 现代中文解释映射
  evidenceChain: AuditTraceNode[];      // 证据链路
  modernTitle?: string;                 // 现代标准化领域名
}

export interface TimingPeriod {
  startAge: number;
  endAge: number;
  palaceName: string;                   // 大限行度某宫
  mansionName: string;                  // 大限行度某宿
  ruleTriggers: string[];               // 该限年触发的星曜格局或生克断语
  description: string;                  // 限路吉凶阐释 (体用对比：命为体、限为用)
  timing_trigger?: {
    natal_theme: string;
    timing_support: string;
    direction: string;
    score_delta: number;
    confidence: number;
  };
  timelineType?: "SIMULATED_PLACEHOLDER" | "EVIDENTIARY_REAL" | "XMSY_LIMIT_V1_EXPERIMENTAL" | "XMSY_LIMIT_V2_CALIBRATED"; // 限运真实程度标志
  usableForHighConfidencePrediction?: boolean; // 是否可用作高置信度断事标志
  // 新增大限八字神煞、十神、长生以及大限逐年宿度具体经度明细
  limitTenDeity?: string;
  limitTwelveChangsheng?: string;
  limitShensha?: string[];
  annualLimitDetails?: {
    year: number;
    age: number;
    longitude: number;
    palaceName: string;
    mansionName: string;
    mansionDegree: number;
    /** B158：洞微飞限详説本岁所飞宫（原文古名+引擎宫名），超出 1-100 岁为 null */
    feixian?: { palace: string; enginePalace: string; group: string; flag?: string } | null;
  }[];
  limitStarPositions?: Record<string, { longitude: number; palaceName: string; mansionName: string }>;
  periodSummary?: LimitPeriodSummary;
}

export interface CompatibilityAnalysis {
  stabilityScore: number;               // 命盘稳定性评分 (在正负15分钟偏差内，身命官度或格局不发生改变的置信百分比)
  instabilityFactors: string[];          // 不稳定性因素说明
}

export type DiagnosticStatus =
    | "NOT_EVALUABLE"
    | "BIRTH_TIME_UNCERTAIN"
    | "CHART_ALGORITHM_WEAK"
    | "RULE_COVERAGE_LOW"
    | "RULE_CATALOG_LOW"
    | "EVIDENCE_ACTIVATION_LOW"
    | "EVENT_MAPPING_WEAK"
    | "TIMING_ENGINE_WEAK"
    | "PARTIAL_MATCH"
    | "HIGH_MATCH"
    | "LIKELY_WRONG_BIRTH_TIME";

export interface DiagnosticScores {
  /** B4495：0–100；`null` = 未测（此前 `?? 80` 会凭空给 80） */
  birth_time_confidence: number | null;
  /** B4495：0–100；`null` = 未测 */
  chart_stability: number | null;
  /** B4495：`null` = 未接入算法级置信度评估（此前硬编码 90，是假指标） */
  algorithm_confidence: number | null;
  rule_coverage: number;
  /** B4495：0–100；`null` = 无回测样本（此前给 50 占位） */
  event_mapping_quality: number | null;
  historical_fit_score: number | null;
  ruleCatalogCoverage?: number;
  chartEvidenceCoverage?: number;
}

export interface MismatchDiagnosis {
  status: DiagnosticStatus;
  mainReason: string;
  secondaryReasons: string[];
  recommendedAction: string[];
  allowedOutput: string[];
  forbiddenOutput: string[];
  scores: DiagnosticScores;
  domainCoverage?: Record<string, RuleCoverageByDomain>;
}

export interface CannotConcludeInfo {
  canConclude: boolean;
  reason: string;
  allowedOutput?: string[];
  scorePenalty?: number;
}

export interface SiyuAlgComparisonItem {
  starName: string;
  CONSTANT_DRIVE: { longitude: number; palaceName: string; mansionName: string; mansionDegreeIn宿: number };
  PULSATING_EPHEMERIS: { longitude: number; palaceName: string; mansionName: string; mansionDegreeIn宿: number };
  GEOCENTRIC_CORRECTED: { longitude: number; palaceName: string; mansionName: string; mansionDegreeIn宿: number };
}

export interface DomainDetail {
  domain: string;
  baseCondition: string;
  keyStars: string[];
  maleficFactors: string[];
  beneficFactors: string[];
  limitStatus: { usable: boolean; reason?: string };
  limitTriggers: string[];
  annualTriggers: string[];
  historicalEventFit: string[];
  judgement: string;
  confidence: number;
}

export interface EventInferenceResult {
  year: number;
  age: number;
  eventType: EventType;
  title: string;
  probability: number;
  confidence: number;
  natalBasis: string[];
  limitBasis: string[];
  annualBasis: string[];
  monthlyBasis: string[];
  supportingRules: string[];
  opposingRules: string[];
  isBlockedByReality: boolean;
  blockReason?: string;
  explanation: string;
  /** 力量合成模型：净力量值（=probability，语义为强度而非发生频率） */
  strength?: number;
  /** 档位：关键（大运流年同向加持强显现）/ 引动（中等显现） */
  tier?: "key" | "manifestation";
  /** 吉凶方向 */
  direction?: "auspicious" | "malefic" | "neutral";
  /** 机制链：为什么此年显现——格局→大运→流年逐层归因（供 UI 展开「为什么」） */
  mechanism?: EventMechanism;
}

/** 力量合成模型三层归因机制（各层含分量得分 + 人话版原因） */
export interface EventMechanism {
  /** 事项宫（如「夫妻」）与地支 */
  palace: string;
  palaceBranch?: string;
  /** 第一层：本命格局（潜力从哪来） */
  natal: { score: number; palaceStars: string[]; natalRuleCount: number; rulerClashFree: boolean; summary: string };
  /** 第二层：大运激活（如何放大） */
  limit: { palace?: string; amplifier: number; positiveHits: number; negativeHits: number; summary: string };
  /** 第三层：流年引动（加什么力） */
  annual: { polarity: number; benStars: string[]; malStars: string[]; taiSui: boolean; ruleCount: number; summary: string };
  /** 合成公式与分档结论（人话版） */
  verdict: string;
}

// ═══════════════════════════════════════════════
// 事件时间窗（P0 新增：大运→流年→流月→流日 统一契约）
// ═══════════════════════════════════════════════

/** 事件时间窗口（年/月/日窗三级粒度） */
export interface EventWindow {
  /** 事件类型 */
  eventType: EventType;
  /** 推测年份 */
  year: number;
  /** 推测月份（1-12，可选） */
  month?: number;
  /** 日窗（±dayWindow 区间，如 dayWindow=3 表示 某日±3 天） */
  monthDay?: number;
  dayWindow?: number;
  /** 概率（0-1） */
  probability: number;
  /** 置信度（0-1） */
  confidence: number;
  /** 推定年龄 */
  age: number;
  /** 触发条件说明 */
  condition: string;
  /** 证据明细 */
  evidence: string[];
  /** 触发该事件的体系 */
  sourceSystems: Array<'bazi' | 'ziwei' | 'qizheng' | 'tieban' | 'shaozi' | 'huangji' | 'dading'>;
  /** 各体系详细信息 */
  systemDetails: EventSystemDetail[];
  /** 显现档位：关键（大运流年同向加持强显现）/ 引动（中等显现）；无值按引动处理 */
  tier?: 'key' | 'manifestation';
  /** 证据质量：authored=本盘推演或真实条文命中（八字/紫微/七政主系窗口；铁板/邵子 exact 条文）；derived=关键词/模板打标文本（人工映射补齐前不得作为升格关键档的证据） */
  sourceQuality?: 'authored' | 'derived';
  /** B963：本窗所属体系的**闰月策略**（仅紫微农历月窗有意义）——随窗携带，
   *  供融合层 monthIntervalOf 按策略切分闰月段（缺省时按 'split'，保持存量行为） */
  leapStrategy?: 'split' | 'next' | 'solar_term';
  /**
   * B1111：长驻星月层重复标注；B1142 升级为**有据降权**。
   * 慢行星驻宫属流年尺度（果老星宗「镇星大约二十八月一宫」、星学大成
   * 「土星大约一年一宿二十八年一周天」）；同年同（星,宫,事件型）月窗
   * 数 ≥10 视为流年驻宫的月度重复采样。降权口径：《星学大成》卷八
   * 流年流月诀（流年判原守聚照、月限移宫判流曜；「火头孛尾……木炁土计
   * 祸福稍迟却耐久」星速分级）——方向保持带内缩放（×0.85，不跨 0.5
   * 边界），evidence 附 B1142 语证；案例 B 实测零触发（B1129 已收窄）。
   */
  recurringStar?: boolean;
  /**
   * B1145：月限主位标注（《星学大成》卷八「小限宫中起生月名为月限诀」）。
   * 月限(生月)=小限宫（B642 果老行年小限口径），此后逐月逆移一宫；
   * 「行一宫遇吉凶断之」——窗落宫支 === 当月月限宫 → 本窗为该月主应位。
   * 标注诚实化：不改概率/判定/排序，供融合层/AI 辨析应期强度。
   * 对拍（B1145 报告，B1146 多命例扩展修正）：案例 B 2023/2024 现行窗落
   * 当月月限宫 8/24、8/17 系小样本巧合；7 盘×5 年 855 窗总命中率 5.4%
   * （< 随机 8.3%）——月限主位与现行过宫产窗机制无普遍结构相关，
   * 月限诀待以独立窗源路径实装（需月粒度真值语料标定）。
   */
  yueXianHit?: boolean;
}

/** 单体系事件证据 */
export interface EventSystemDetail {
  system: 'bazi' | 'ziwei' | 'qizheng' | 'tieban' | 'shaozi' | 'huangji' | 'dading';
  probability: number;
  confidence: number;
  /** 命理依据（神煞/星曜/宫位/卦象/条文等） */
  basis: string[];
  /** 引用的规则/条文 ID */
  ruleIds?: string[];
  /** 年层锚定触发（B175，紫微专用）：产出本窗的规则中含 flowSihuaInto 年干锚。
   *  false = 仅纯流月规则触发（流月转宫扫盘，年层不携带区分信号，B173/B174 量化），
   *  年层有效性待命例库标定；其他体系不设置本字段 */
  yearAnchoredTrigger?: boolean;
  /** 年回归本底标注（B187，七政专用）：本窗由「快星每年同月回归同宫」型同质复现窗产出
   *  （如太阳每年 1 月回归本命太阳所在宫），年层不携带区分信号（B187 矩阵：MF 22/23 年）。
   *  同质复现降权（0.85^n）作用于概率但不消除年层噪声本底，标注供融合层/用户辨析，
   *  行为过滤待命例库标定；其他体系不设置本字段 */
  annualRecurrenceBackground?: boolean;
  /** 大运带本底标注（B192，八字专用）：本规则判据为纯大运层（yearComposite.dayunGejuLayer，
   *  不随流年变化），同一大运十年内每年成窗（B192 矩阵：career_10 己卯运连续 11 年、
   *  career_11 戊寅运连续 10 年），年层不携带事件年区分信号（大运基调 vs 应期年粒度错配）。
   *  大运方向本身与命例叙事一致（B192 实证），标注供融合层/用户辨析应期年，
   *  行为过滤待命例库标定；其他体系不设置本字段 */
  dayunBandBackground?: boolean;
  /** 已婚语境婚恋发动标注（B216）：本窗为婚姻状态已知情下的「婚恋发动类」MF 窗
   *  （红鸾/天喜/通道年/静态质地等非应期级证据，典据：紫微大限读断「未婚者有喜结
   *  良缘之机，已婚者感情升温」ziwei_dayun_report；咸池「已婚防感情纠葛」
   *  shensha_knowledge x038/m003）。仅在 report.reality.maritalStatus=已婚/再婚
   *  且 year > marriageYear 且 tier≠key 时由聚合层设置；融合层据此不作缔结
   *  互证升格（primary），概率/窗数不变 */
  marriedContextTrigger?: boolean;
  /** 体系内详细说明 */
  detail: string;
}

/** 事件融合结果（多体系综合） */
export interface FusedEventWindow {
  eventWindow: EventWindow;
  /** 综合概率（融合后） */
  fusedProbability: number;
  /** 综合置信度 */
  fusedConfidence: number;
  /** 印证类型（primary=三主系八字/紫微/七政互证，优先级最高；multiple=含神数 derived 窗的多系印证） */
  crossValidation: 'primary' | 'multiple' | 'single' | 'conflict';
  /** 印证说明 */
  validationNote?: string;
}

/** 事件筛选参数 */
export interface EventFilter {
  systems?: EventWindow['sourceSystems'][number][];
  eventTypes?: EventType[];
  yearRange?: [number, number];
  minProbability?: number;
}

export interface BacktestRunResult {
  backtestResults: BacktestMatchNode[];
  overallExplanationAccuracy: number | null;
  calibrationFactor: number;
  feedbackCritique: string;
  canUseForHighConfidencePrediction: boolean;
  timeLockRating?: "极度精准" | "基本拟合" | "存在偏差" | "强烈疑考";
  rectificationCritique?: string;
}

/**
 * B5584 —— **回测节点诊断码（事件层）**：此前是裸 `string`，引擎写 9 种码、
 * 显示层直接 `${bt.diagnosis}` 印英文（`DIRECTION_MISMATCH` 等）。
 * 收紧成闭合 union 后，新增码必须同步 `EVENT_DIAGNOSIS_LABEL`（`satisfies` 会在 tsc 拦）。
 * 与 `DiagnosticStatus`（整盘诊断）**不是同一套**：那边没有 PERFECT/DOMAIN_ONLY，
 * 这边有 RULE_MISSING（那边没有）。
 */
export type EventDiagnosisCode =
  | "PERFECT"
  | "DOMAIN_ONLY"
  | "TIMING_ONLY"
  | "DIRECTION_MISMATCH"
  | "MISMATCH"
  | "EVENT_MAPPING_WEAK"
  | "RULE_MISSING"
  | "TIMING_ENGINE_WEAK"
  | "UNEXPLAINED_NEEDS_RECTIFICATION";

export interface BacktestMatchNode {
  year: number;
  eventType: EventType;
  description: string;
  isExplained: boolean;
  explainedRank: "A" | "B" | "C" | "D" | "F";
  astrologicalBackbone: string[];
  confidenceAdjustFactor: number;
  critique: string;
  domainMatch: boolean;
  timingMatch: boolean;
  directionMatch: boolean;
  domainScore: number;
  timingScore: number;
  directionScore: number;
  diagnosis: EventDiagnosisCode;
  fixHint: string;
}

export interface SynthesisJudgement {
  question: string;
  mainHouse: string;
  supportingHouses: string[];
  bodyLifeStrength: string;
  limitInteraction: string;
  subjectPalaceTheme: string;
  conflictResolution: string;
  /** B4482：无回测样本时为 "未定"（不再用默认值伪造 C 级） */
  verdictGrade: "A" | "B" | "C" | "D" | "E" | "F" | "未定";
  verdict?: string;
  /** B4482：无回测样本时为 null（缺失 ≠ 60%） */
  confidenceScore: number | null;
  canConclude: boolean;
  cannotConcludeReason?: string;
  evidenceChain: string[];
  evidenceSummary?: string;
  suggestedAction?: string;
}

export interface RealityContext {
  maritalStatus: "未婚" | "已婚" | "离异" | "再婚";
  marriageYear?: number;
  spouseHasChild?: boolean;
  spouseStatus?: "初婚" | "二婚";
  kidsCount: number;
  pregnancyLossRisk?: boolean;
  priorLossYears?: number[];
  biochemicalYears?: number[];
  careerSector?: string;
  propertyEvents?: string[];
  parentHealthAlert?: boolean;
  age?: number;
  isContraceptive?: boolean;
  gender?: string;
  knownEvents?: KnownHistoryEvent[];
}

export interface FullXMSYReport {
  /**
   * B4586 —— 七政**限运神煞**摘要（22 条判据的"报告级"出口）。
   * 面板早有（`QizhengLiunianPanel` 逐年算），但报告模式与 PDF 一直没有 ⇒ 导出看不到。
   * 只列有值的大限注记（每大限最多 6 条，`total` 是真实条数）。
   */
  qizhengXianShensha?: import('./qizheng/qizheng_xianlun_report').XianlunSummary;
  /** B4632：七政**近 10 年**流年摘要（导出侧此前完全没有） */
  qizhengRecentYears?: import('./qizheng/qizheng_xianlun_report').RecentYearRow[];

  /**
   * B3999 — **未参与本次推演的模块 + 原因**（可空）。
   *
   * 启用场景：农历表只覆盖 1857-01-26 ~ 2100，越界时紫微/邵子/六爻会跳过；
   * 旧行为只写日志 ⇒ 报告里只剩“板块缺失”，用户与排查者都不知道为什么（B3557 同族）。
   * UI 必须在概览区显示该清单，且**不得**把它当成普通说明而不显示。
   */
  moduleSkips?: { module: string; reason: string }[];

  meta: {
    systemVersion: SystemVersionConfig;
    generatedTime: string;
    securityDisclaimer: string;         // 安全声明
    sourceEditionText?: string;          // 溯源源本文献版本说明
  };
  inputData: {
    birthDateTime: string;
    longitude: number;
    latitude: number;
    isLeapMonth?: boolean;
    originalBirthDateTime?: string;
  };
  astrometricData: AstroChart;          // 高精度星曜原始数据
  natalEvidence: EvidenceNode[];       // 新增：本命证据层
  annualEvidence: AnnualEvidence[];    // 新增：流年/流月证据层
  sensitivity: SensitivityStatus;       // 太阴交宫敏感性/边界测试
  stability: CompatibilityAnalysis;     // 命盘稳定性分析 (+-15分钟)
  activePatterns: PatternMatch[];       // 激活的格局 (真伪过滤后)
  domainReports: Record<string, DomainAnalysis>; // 各维度现代映射报告
  timeline: TimingPeriod[];             // 大限/小限/流年分析
  parallelTimeline?: TimingPeriod[];    // 新增：并轨大限辅助（方案B）
  auditTrace: AuditTraceNode[];         // 证据全链路
  conflictAuditLogs?: ConflictAuditLog[];  // 冲突及制化计算日志
  stabilityDetails?: {                  // 稳定性敏感边界测试细节
    detailShifts: string[];
    nearestPalaceBoundaryMinutes: number;
    nearestMansionBoundaryMinutes: number;
  };
  rawScoreSummary: {
    baseScore: number;
    totalDelta: number;
    finalScore: number;
  };
  backtest?: BacktestRunResult;
  monthlyTriggers?: Record<number, YearMonthlyBreakdown>;
  eventInference?: EventInferenceResult[];
  synthesisJudgement?: SynthesisJudgement;
  cannotConclude?: CannotConcludeInfo;
  domainDetailsMap?: Record<string, DomainDetail>;
  siyuAlgsComparison?: SiyuAlgComparisonItem[];
  diagnosis?: MismatchDiagnosis;
  reportGates?: ReportGates;
  detailedReading?: DetailedReadingSection[];
  periodReading?: FullPeriodReading[];
  rectificationReport?: RectificationReport;
  /** 现实条件上下文（B216）：婚姻状态/婚年等知情条件，供聚合层婚域方向调制 */
  reality?: RealityContext;
  /** C3：客户资料参考（手机号 TXT 资料库六亲/属相/地址，作命理校验关键事件参考） */
  customerProfileRef?: {
    phone: string;
    found: boolean;
    referenceText?: string;
    matchedKinship?: string[];
  };
  ennYongChouNan?: EnnYongChouNan;
  conjunctions?: Conjunction[];
  guolaoPatterns?: DetectedGuolaoPattern[];
  starPowers?: Record<string, StarPower>;

  // 新增：限运体用分析
  limitTiyong?: import("./limit_tiyong.ts").LimitTiyong[];
  // 新增：综合格局报告
  patternReport?: import("./pattern_report.ts").PatternReport;

  // 新增：多引擎综合结果
  ziweiChart?: ZiweiChartResult;
  ziweiDayunReports?: import("./ziwei/ziwei_dayun_report.ts").ZiweiDayunReport[];
  tiebanResult?: TiebanResult;
  shaoziResult?: ShaoziResult;
  huangjiResult?: HuangjiResult;
    dadingResult?: import("./runners/dading_runner.ts").DadingResult;
      /** 大定引擎失败原因（与"未排盘"区分） */
      dadingError?: string;
  huangjiBaziIntegration?: import("./huangji/huangji_bazi_integration.ts").HuangjiBaziIntegration;
  baziScoring?: BaziScoring;
  synthesisScore?: number;
  lifecycleReport?: LifecycleReport;

  // 新增：八字原始排盘数据与综合报告
  baziChart?: BaziChart;
  comprehensiveBaziReport?: import("./bazi/bazi_comprehensive_report.ts").ComprehensiveBaziReport;

  // 新增：跨系统交叉验证报告（七政×八字×紫微×铁板×邵子）
  crossSystemReport?: import("./cross_system_integration.ts").FullCrossSystemReport;
  // 新增：多引擎联合分析结果（五系统协同推理）
  jointAnalysisResults?: Record<string, import("./cross_system/joint_analysis.ts").JointAnalysisResult>;

  // 紫微格局检测结果
  ziweiPatterns?: DetectedPattern[];
  // 夹照分析
  ziweiJiazhao?: JiazhaoAnalysis[];
  // 自化判定
  ziweiZihua?: ZiHuaResult[];
  // 飞化互涉
  ziweiPalaceFlying?: PalaceInteraction[];
  // 本命飞星
  ziweiFlyingStar?: FlyingStarLayer | null;
  // 女命分析
  numingResult?: NumingAnalysis | null;
  // 时辰敏感性
  hourSensitivity?: HourSensitivityResult | null;
  // 宫位转换法
  palaceTransforms?: PalaceTransformResult[];
  // 太微赋断语
  taiweiReadings?: TaiweiReadingResult[];

  // 多层飞星四化综合（本命+大限+流年+流月）
  multiLevelFlyingStar?: import("./ziwei/ziwei_flying_star.ts").MultiLevelFlyingStar;
  // 流运推算（流年/流月/流日/流时四层宫位+三重叠加）
  ziweiTransit?: import("./ziwei/ziwei_transit.ts").TransitResult;
  // 小限推算序列
  ziweiXiaoxian?: import("./ziwei/ziwei_xiaoxian.ts").XiaoxianResult[];
  // 先天/后天对比分析
  ziweiXiantianHoutian?: import("./ziwei/ziwei_xiantian_houtian.ts").XiantianHoutianComparison;
  // 骨髓赋断语
  ziweiGusuiReadings?: GusuiReading[];
  /** B1875 三奇禄权科诸诀细目（注记级） */
  ziweiSanqiNotes?: import("./ziwei/ziwei_sanqi_luquanke.ts").SanqiNote[];
  /** B1877 职业断诀（商贾/术艺/僧道，注记级） */
  ziweiCareerNotes?: import("./ziwei/ziwei_career_oracle.ts").CareerNote[];
  /** B2999 孤克三看+寿夭/残疾/破相杂断（卷三定命章余段，注记级） */
  ziweiGukeZaboNotes?: import("./ziwei/ziwei_guke_zabo.ts").GukeZaboNote[];
  /** B2447 小失三段（定盘诀注记级） */
  ziweiXiaoshiNotes?: import("./ziwei/ziwei_xiaoshi_sanduan.ts").XiaoShiNote[];
  /** B2451 百字千金诀（韵文注记级） */
  ziweiBaiziNotes?: import("./ziwei/ziwei_baizi_qianjin.ts").BaiziNote[];
  /** B2648 女命骨髓赋（性别=女时挂载，注记级不改评分） */
  ziweiNvmingGusui?: import("./ziwei/ziwei_nvming_gusui.ts").NvmingGusuiResult & { summary: string };
  /** B2672 男命天府吉凶诀（性别=男时挂载，注记级不改评分） */
  ziweiNanmingJue?: import("./ziwei/ziwei_nanming_jue.ts").NanmingJueResult;

  /** 内部标记：时辰反推待处理 */
  _pendingRectification?: boolean;

  // ── Object.assign 动态注入字段（processor.ts 赋值） ──
  /** 风水分析结果 */
  fengshuiResult?: FengshuiRunnerResult;
  /** 奇门遁甲分析结果 */
  qimenResult?: QimenRunnerResult;
  /** 奇门时家盘（出生时刻，供 QimenPanel 直接渲染；失败缺省） */
  qimenChart?: import("./qimen/qimen_engine.ts").QimenChart;
  /** 六爻时间起卦盘（出生时刻自动起卦，供 LiuyaoPanel 引用；失败缺省） */
  liuyaoChart?: import("./liuyao/liuyao_engine.ts").LiuyaoChart;
  /** 女命专用分析结果 */
  femaleDestinyResult?: FemaleDestinyResult | null;
  /** 八字流年逐年详批 */
  baziAnnualReadings?: AnnualReadingResult[] | null;
  /** 六亲深化分析结果 */
  liuqinDeepResult?: LiuqinDeepResult | null;
  /** B1601: 神峰通考·六亲说宫位判据 */
  liuqinShenfengResult?: import("./bazi/bazi_liuqin_shenfeng.ts").LiuqinShenfengResult | null;
  /** B2503: 三命通会·论六亲章注记 */
  liuqinTonghuiNotes?: import("./bazi/bazi_liuqin_tonghui.ts").LiuqinTonghuiNote[] | null;
  /** B1605: 神峰通考·伤官十论喜忌判据 */
  shangguanShilunResult?: import("./bazi/bazi_shangguan_shilun.ts").ShangguanShilunResult | null;
  /** B1608: 神峰通考·身弱论日柱判据 */
  shenruoResult?: import("./bazi/bazi_shenruo_lun.ts").ShenruoResult | null;
  /** B1610: 金不换骨髓歌断顺逆喜忌 */
  jinbuhuanResult?: import("./bazi/bazi_jinbuhuan_gusui.ts").JinbuhuanResult | null;
  /** B1619: 捷驰千里马赋季月透干喜忌 */
  jiechiResult?: import("./bazi/bazi_jiechi_qianlima.ts").JiechiResult | null;
  /** B1620: 络绎赋六亲宫位判据 */
  luoyiResult?: import("./bazi/bazi_luoyi_liuqin.ts").LuoyiResult | null;
  /** B1624: 病源赋疾病域倾向 */
  bingyuanResult?: import("./bazi/bazi_bingyuan_fu.ts").BingyuanResult | null;
  /** B3215: 命海卷六五行所属疾病域倾向（非诊断） */
  juan6JibingResult?: import("./bazi/bazi_juan6_jibing.ts").Juan6JibingResult | null;
  /** B3218: 命海卷六兄弟刑克+墓库积财域倾向 */
  juan6XiongdiResult?: import("./bazi/bazi_xiongdi_xingke.ts").XiongdiResult | null;
  /** B1625: 带疾歌身体特征倾向 */
  daijiResult?: import("./bazi/bazi_daiji_ge.ts").DaijiResult | null;
  xingqiResult?: import("./bazi/bazi_xingqi_ge.ts").XingqiResult | null;
  piaodangResult?: import("./bazi/bazi_piaodang_ge.ts").PiaodangResult | null;
  wuyinResult?: import("./bazi/bazi_wuyin_ge.ts").WuyinResult | null;
  nvmingResult?: import("./bazi/bazi_nvming_ge.ts").NvmingResult | null;
  yuejianResult?: import("./bazi/bazi_yuejian_ge.ts").YuejianResult | null;
  /** B1657: 四宫全格（万尚书琼玑三盘赋） */
  sigongResult?: import("./bazi/bazi_sigong_ge.ts").SigongResult | null;
  /** B1658: 崖泉女命赋婚夫子域（仅女命） */
  yaquanNvResult?: import("./bazi/bazi_yaquan_nv.ts").YaquanNvResult | null;
  /** B1659: 崖泉男命赋妻财子域（仅男命） */
  yaquanNanResult?: import("./bazi/bazi_yaquan_nan.ts").YaquanNanResult | null;
  /** B1660: 讲命捷径赋六则 */
  jiangmingResult?: import("./bazi/bazi_jiangming_jiejing.ts").JiangmingResult | null;
  /** B1661: 四言独步六则 */
  siyanResult?: import("./bazi/bazi_siyan_dubu.ts").SiyanDubuResult | null;
  /** B1662: 四言独步金神与特例格六则 */
  jinshenResult?: import("./bazi/bazi_jinshen_series.ts").JinshenSeriesResult | null;
  /** B1664: 四言独步续批五则 */
  siyan2Result?: import("./bazi/bazi_siyan_dubu2.ts").SiyanDubu2Result | null;
  /** B1665: 四言独步续批二六则 */
  siyan3Result?: import("./bazi/bazi_siyan_dubu3.ts").SiyanDubu3Result | null;
  /** B1667: 身弱论补+弃命从杀格首段五则 */
  congshaResult?: import("./bazi/bazi_congsha_shenruo.ts").CongshaShenruoResult | null;
  /** B1668: 五言独步首段六则 */
  wuyanResult?: import("./bazi/bazi_wuyan_dubu.ts").WuyanDubuResult | null;
  /** B1670: 五言独步尾段+喜忌篇时上格三则 */
  shishangResult?: import("./bazi/bazi_shishang_gui.ts").ShishangGuiResult | null;
  /** B1671: 喜忌篇续两则 */
  xijiPianResult?: import("./bazi/bazi_xiji_pian1.ts").XijiPianResult | null;
  /** B1673: 归禄格（青云得路） */
  guiluResult?: import("./bazi/bazi_guilu_ge.ts").GuiluResult | null;
  /** B1674: 古法富命四库查（gufa_fuming）——此前计算产出零消费，本批接通显示 */
  gufaFumingResult?: import("./bazi/gufa_fuming.ts").GufaFumingResult | null;
  /** B1674: 古法女命神煞查（仅女命） */
  gufaFemaleResult?: import("./bazi/gufa_fuming.ts").GufaFemaleResult | null;
  /** B1674: 大运全报告总评 */
  dayunFullReport?: import("./bazi/bazi_dayun_full_report.ts").BaziDayunFullReport;
  /** 紫微六亲分析结果 */
  ziweiRelatives?: ZiweiRelativesResult;
}

export interface EventMatchNode {
  year: number;
  userInputEvent: string;
  matchedPred: string;
  isExplained: boolean;
  score: number;                   // Match score (0 - 100)
  grade: "A" | "B" | "C" | "D" | "F"; // Dynamic grade
  archivalReasoning: string[];     // Astrological evidence chain
  rectificationAdvice: string;     // Rectification direction
}

export interface CalibrationReport {
  /**
   * B5661（复审 CAL-01）：**这是"规则解释分"，不是准确率**（字段名为历史兼容保留）。
   * 含义 = 已编码事件的证据数量映射均值（0/1/2/≥3 → 25/45/75/95）；不含未发生年份/误报。
   * 新代码请读 `explanationScore` 与 `scoreMeaning`。
   */
  overallAccuracy: number | null;
  /** 规则解释分（0-100）；null = 没有可编码事件（不惩罚、不伪造） */
  explanationScore?: number | null;
  /** 语义标注：`rule-explanation` = 规则解释分，不是预测准确率 */
  scoreMeaning?: 'rule-explanation';
  /** 未能归类（婚/育/病/职/财）的事件数——不参与均分 */
  unencodableCount?: number;
  calibrationFactor: number;       // 校准系数（仍按解释分区间给 0.8-1.1）
  timeLockRating: "极度精准" | "基本拟合" | "存在偏差" | "强烈疑考";
  rectificationCritique: string;   // Analysis report from the engine
  matchNodes: EventMatchNode[];
}

export type EventType =
  | "MARRIAGE_FORMATION"        
  | "MARRIAGE_CONFLICT"         
  | "PREGNANCY_SIGNAL"          
  | "PREGNANCY_STABILITY"       
  | "PREGNANCY_LOSS"
  | "BIOCHEMICAL_PREGNANCY"
  | "BIRTH_SIGNAL"              
  | "CHILD_RISK"                
  | "CAREER_RISE"               
  | "CAREER_BLOCK"              
  | "WEALTH_GAIN"               
  | "WEALTH_LOSS"               
  | "PROPERTY_EVENT"            
  | "PARENT_EVENT"              
  | "SIBLING_EVENT"             
  | "HEALTH_EVENT"              
  | "MIGRATION_EVENT"           
  | "LEGAL_CONFLICT"            
  | "EXAM_CERTIFICATION"        
  | "REPUTATION_EVENT"
  | "OTHER_EVENT";         

export interface KnownHistoryEvent {
  year: number;
  month?: number;
  eventType: EventType;
  description: string;
  importance: number;
  type?: string;
  attributes?: Record<string, unknown>;
}

export interface AnnualTransitChart {
  year: number;
  taiSuiBranch: string;
  transitStars: Record<string, {
    longitude: number;
    branchPalace: string;
    mansionName: string;
    derivedHouseHit?: string;
  }>;
  transitMoon: {
    longitude: number;
    branchPalace: string;
    mansionName: string;
  };
}

export interface RuleCoverageByDomain {
  domain: string;
  verifiedRuleCount: number;
  activatedEvidenceCount: number;
  canJudge: "可断" | "弱断" | "不可断" | boolean;
  missing: string[];
}

export interface SubSignalResult {
  name: string;
  label: string;
  score: number;
  explanation: string;
}

export interface AnnualDomainReading {
  year: number;
  age: number;
  domain: string;
  eventCandidates: EventType[];
  evidenceLayers: {
    natal: EvidenceNode[];
    limit: EvidenceNode[];
    annual: EvidenceNode[];
    monthly: EvidenceNode[];
    reality?: EvidenceNode[];
  };
  judgementLevel: "可断" | "弱断" | "不可断";
  direction: "吉" | "凶" | "动而不稳" | "平" | "不可断";
  explanation: string;
  missingEvidence: string[];
  // P1 Phase A fields
  backtestRelation?: string;
  reasonIfCannotJudge?: string;
  transitStarSummary?: string;
  monthlyHighlights?: string[];
  subSignals?: SubSignalResult[];
  annualLimitDetail?: {
    longitude: number;
    palaceName: string;
    mansionName: string;
    mansionDegree: number;
  };
  annualTenDeity?: string;
  annualTwelveChangsheng?: string;
  annualShensha?: string[];
  annualHuaYao?: TenGanHuaYao;
  fourLimits?: string[];
  monthlyLimitPalace?: string;
  dailyMansion?: string;
}

export interface LimitPeriodSummary {
  palaceLordsStatus: string;           // 大限宫位的星主庙旺/陷落状态说明
  clashHarmRelation: string;           // 大限宫位与本命命宫的六冲、三合、刑害关系论断
  overallDirection: string;            // 大限期间的总体吉凶方向 (体用生克、恩难判定)
  warningYears: string[];              // 重点年份预警及缘由
}

export interface LimitPeriodReading {
  startAge: number;
  endAge: number;
  startYear: number;
  endYear: number;
  activeHouse: string;
  activeMansion: string;
  canJudge: boolean;
  reasonIfCannotJudge?: string;
  summary: string;
  annualReadings: AnnualDomainReading[];
  limitTenDeity?: string;
  limitTwelveChangsheng?: string;
  limitShensha?: string[];
  periodSummary?: LimitPeriodSummary;
}

export interface FullPeriodReading {
  domain: "家庭" | "婚姻" | "爱情" | "财富" | "官运" | "兄弟" | "父母" | "子女" | "健康" | "迁移";
  natalFoundation: EvidenceNode[];
  limitPeriods: LimitPeriodReading[];
}

// ============================================================
// 出生数据与人生事件类型 (Birth Data & Life Events)
// ============================================================

/** 完整出生数据（含地理方位） */
export interface BirthData {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute?: number;
  gender?: string;
  birthPlace?: string;           // 出生地名称（如"北京市朝阳区"）
  birthLongitude?: number;       // 出生地经度
  birthLatitude?: number;        // 出生地纬度
  birthTimezone?: number;        // 出生时时区（UTC偏移小时数）
  solarTimeCorrection?: number;  // 真太阳时修正值（分钟）
  fatherAge?: number;            // 父亲虚岁（邵子三命数用）
  motherAge?: number;            // 母亲虚岁（邵子三命数用）
  lunarMonth?: number;           // 农历月（邵子人命数用）
  lunarDay?: number;             // 农历日（邵子人命数用）
  knownKinship?: import("./tieban/tieban_engine.ts").KnownKinship;  // 六亲信息（铁板考刻法2用）
}

/** 人生大事件 */
export interface SavedLifeEvent {
  id: string;
  year: number;
  month?: number;
  type: "marriage" | "childbirth" | "career_change" | "relocation" | "illness" | "education" | "wealth" | "loss" | "other";
  description: string;
  confidence?: number;           // 事件确定度 (0-1)
  usedForVerification?: boolean; // 是否用于时辰验证
}

/** 六亲信息输入 */
export interface KinshipInput {
  fatherZodiac?: string;    // 父亲属相
  motherZodiac?: string;    // 母亲属相
  spouseZodiac?: string;    // 配偶属相
  spouseBirthYear?: number; // 配偶出生年
  siblingCount?: number;    // 兄弟姐妹数
  childrenCount?: number;   // 子女数
  childrenZodiacs?: string[]; // 子女属相
}

/** 六亲一致性校验结果 */
export interface KinshipConsistencyResult {
  /** 各系统六亲判断明细 */
  systemKinship: {
    system: string;
    fatherZodiacs: string[];
    motherZodiacs: string[];
    spouseZodiacs: string[];
    childrenInfo: string[];
    siblingInfo: string[];
  }[];
  /** 一致性评分 (0-100) */
  consistencyScore: number;
  /** 各六亲维度一致性 */
  dimensionResults: {
    dimension: string;
    consistent: boolean;
    detail: string;
    agreeingSystems: string[];
  }[];
  /** 总结 */
  summary: string;
}

/** 人生大事输入（用于交叉验证与时辰反推） */
export interface LifeEventInput {
  year: number;
  age: number;
  type: string;
  description: string;
}
