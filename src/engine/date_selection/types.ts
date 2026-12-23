/**
 * 择日11流派 — 核心类型定义
 *
 * 架构位置：src/engine/date_selection/types.ts
 */

/** 天干 */
export const TIAN_GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'] as const;
/** 地支 */
export const DI_ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'] as const;
/** 五行 */
export const WU_XING = ['金', '木', '水', '火', '土'] as const;
/** 二十四山 */
export const MOUNTAINS_24 = [
  '壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳',
  '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥',
] as const;

export type TianGan = typeof TIAN_GAN[number];
export type DiZhi = typeof DI_ZHI[number];
export type WuXing = typeof WU_XING[number];
export type Mountain24 = typeof MOUNTAINS_24[number];

/** 事由类型 */
export type EventType = '开业' | '嫁娶' | '安葬' | '动土' | '搬迁' | '入宅' | '出行';

/** 日柱（四柱之一） */
export interface Pillar {
  stem: TianGan;
  branch: DiZhi;
}

/** 命主八字 */
export interface Bazi {
  year: Pillar;
  month: Pillar;
  day: Pillar;
  hour: Pillar;
}

/** 择日上下文 */
export interface DateSelectionContext {
  /** 命主八字 */
  ownerBazi: Bazi;
  /** 坐山 */
  sitting: Mountain24;
  /** 朝向 */
  facing: Mountain24;
  /** 事由 */
  eventType: EventType;
  /** 年份范围 [start, end] */
  yearRange: [number, number];
  /** 月份范围 [start, end] (1-12) */
  monthRange: [number, number];
  /** 喜用五行 */
  favorableElements?: WuXing[];
  /**
   * B4504 —— **多家庭成员**（用户要求：择日/风水支持家人的八字或属相）。
   * 仅产出 `familyFit` 提示，**不参与任何流派评分**（权重与裁决需产品裁定）。
   */
  familyMembers?: Array<{ label?: string; birthDateTime?: string; zodiac?: string; gender?: 'male' | 'female' | '男' | '女' }>;
  /** 当年太岁支（可选；给了才判值/冲太岁） */
  taiSuiZhi?: string;
}

/** 单个择日候选 */
export interface DateCandidate {
  /** 日期（公历） */
  date: string;
  /** 农历日期 */
  lunarDate: string;
  /** 日柱 */
  dayPillar: Pillar;
  /** 时柱 */
  hourPillar: Pillar;
  /** 分值 0-100 */
  score: number;
  /** B4504：全家属相/年支冲煞提示（advisory，**不算进 score**） */
  familyFit?: import('../family_members.ts').FamilyDayFit;
  /** 吉利因素 */
  auspiciousFactors: string[];
  /** 不利因素 */
  inauspiciousFactors: string[];
  /** 条文引用 */
  clauses: string[];
  /** 推荐时辰 */
  recommendedHours: { hour: string; branch: string; timeRange: string; score: number; reason?: string }[];
  /** 综合分析 */
  overallAnalysis: string;
  /** 命中该候选日的择日流派名列表（仅综合推荐聚合时填充） */
  methods?: string[];
  /** Phase C：古籍条文调整后的参考分（avgScore + 限幅±3 调整；排序仍按 avgScore） */
  adjustedScore?: number;
}

/** 流派评分结果 */
export interface MethodResult {
  /** 流派id */
  methodId: string;
  /** 流派名称 */
  methodName: string;
  /** 候选日列表（按评分降序；**已截断为前 10**，总数见 `totalCandidates`） */
  candidates: DateCandidate[];
  /**
   * B5591 —— 该流派在范围内评过的**总天数**（= 候选日的真实数量）。
   * 此前只返回 `slice(0,10)`，面板又用"截断后的长度 > 10"判断要不要写「共 N 个」——
   * 条件永远不成立 ⇒ 注释成了死代码，用户也看不到真实数量。
   */
  totalCandidates?: number;
  /**
   * B5593 —— **该流派的全部候选日**（未截断，按分数降序）。
   * 导出"完整报告"需要逐流派全量；`candidates` 仍是前 10（面板用）。
   */
  allCandidates?: DateCandidate[];
  /** 总体评分 0-100 */
  overallScore: number;
  /** 流派说明 */
  description: string;
}

/** 综合推荐结果 */
export interface ComprehensiveResult {
  /** 综合排序后的候选日（**已截断为前 15**，总天数见 `totalDays`） */
  candidates: DateCandidate[];
  /**
   * B5593 —— **全部**候选日（按综合分降序，未截断）。
   * 为什么需要：用户要"导出 PDF/WORD 必须包含所有内容"，而 `candidates` 只有前 15；
   * 导出层不能靠"再算一遍"（引擎的 enriched 字段：familyFit / adjustedScore 只在这一处生成）。
   * 31 天级别，内存可忽略。
   */
  allCandidates?: DateCandidate[];
  /** B5591：范围内参与综合排序的总天数（面板写「共 N 日，列前 15」用） */
  totalDays?: number;
  /** 各流派结果 */
  methodResults: MethodResult[];
  /** 冲突裁决信息 */
  conflicts: { date: string; methods: { id: string; score: number }[]; reason: string }[];
  /** 综合评分 0-100 */
  overallScore: number;
}

/**
 * 择日流派接口
 * 11个流派各自实现此接口
 */
export interface DateSelectionMethod {
  /** 流派id */
  id: string;
  /** 流派名称 */
  name: string;
  /** 流派描述 */
  description: string;
  /** 支持的导向五行 */
  favorableElements?: WuXing[];
  /**
   * 对指定日期进行评分
   * @param ctx 择日上下文
   * @param year 年份
   * @param month 月份
   * @param day 日期
   * @returns 评分结果
   */
  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate;
}