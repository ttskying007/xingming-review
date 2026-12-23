/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 分级注入策略
 *
 * 按审计目标（R2-R8）映射注入级别（L1/L2/L3）与所需序列化器集合，
 * 避免每次请求全量注入导致 token 超限。token 预算为经验估算：
 *   L1 基础盘   ~2-3k tokens（日常咨询增强）
 *   L2 结论审计 ~5-8k tokens（含神煞/飞星/格局明细 + 神数条文摘要 + 交叉摘要）
 *   L3 全量审计 ~10-15k tokens（L2 + 皇极/大定 + 联合分析 + 流年事件对照）
 */

/** 审计目标（对应需求 R2-R8 + 通用兜底） */
export type AuditTarget =
  | "chart-check" // R2 排盘参数校验（四柱/紫微宫位/七政星曜黄经宿度/神数数理起点）
  | "conclusion-audit" // R3 神煞/飞星/星曜/格局/生克结论复核
  | "conflict-arbitration" // R4 冲突识别与取信裁决
  | "clause-crossover" // R5 条文输出解读与相互验证
  | "time-rectification" // R6 事件/六亲输入 → 时辰反推
  | "annual-audit" // R7 三大体系流年对照审计
  | "shenshu-crossover" // R8 神数同源互校（大定/铁板/邵子数理起点对比）
  | "fengshui-audit" // C2 风水审计（坐向/水口/门位/飞星/气场模拟摘要复核）
  | "general"; // 通用审计兜底

/** 注入级别 */
export type InjectionLevel = "L1" | "L2" | "L3";

/** 序列化器键（对应 audit_serializers.ts 各函数） */
export type SerializerKey =
  | "bazi" // serializeBaziFull
  | "ziwei" // serializeZiweiFull
  | "qizheng" // serializeQizhengFull
  | "tieban" // serializeTiebanFull
  | "shaozi" // serializeShaoziFull
  | "huangji" // serializeHuangjiFull
  | "dading" // serializeDadingFull
  | "cross" // serializeCrossResults
  | "events" // serializeEventsForAudit
  | "fengshui"; // serializeFengshuiFull

export interface InjectionPolicy {
  target: AuditTarget;
  level: InjectionLevel;
  /** 人类可读 token 预算描述 */
  tokenBudget: string;
  /** 需要注入的序列化器集合（有序） */
  serializers: SerializerKey[];
  description: string;
}

/** 各级别默认序列化器集合与预算 */
export const INJECTION_LEVELS: Record<
  InjectionLevel,
  { tokenBudget: string; serializers: SerializerKey[]; description: string }
> = {
  L1: {
    tokenBudget: "~2-3k tokens",
    serializers: ["bazi", "ziwei", "qizheng"],
    description: "基础盘注入：八字 + 紫微 + 七政星曜简表，用于日常咨询增强",
  },
  L2: {
    tokenBudget: "~5-8k tokens",
    serializers: ["bazi", "ziwei", "qizheng", "tieban", "shaozi", "cross"],
    description:
      "结论审计注入：L1 基础盘 + 神煞/飞星/格局明细 + 铁板/邵子条文摘要 + 跨系统交叉验证摘要",
  },
  L3: {
    tokenBudget: "~10-15k tokens",
    serializers: [
      "bazi",
      "ziwei",
      "qizheng",
      "tieban",
      "shaozi",
      "huangji",
      "dading",
      "cross",
      "events",
    ],
    description:
      "全量审计注入：L2 + 皇极经世 + 大定神数 + 联合分析/冲突制化 + 流年事件对照",
  },
};

/** 各审计目标映射：级别 + 定制序列化器集合 */
const TARGET_POLICIES: Record<Exclude<AuditTarget, "general">, Omit<InjectionPolicy, "target">> = {
  // 排盘校验需校验神数数理起点，但不必全量条文/流年 → L2 定制
  "chart-check": {
    level: "L2",
    tokenBudget: "~4-6k tokens",
    serializers: ["bazi", "ziwei", "qizheng", "tieban", "shaozi", "dading"],
    description: "校验四柱干支/紫微宫位/七政星曜黄经宿度/神数数理起点（太玄总数、FactSum、大定本命数）",
  },
  "conclusion-audit": {
    level: "L2",
    tokenBudget: "~5-8k tokens",
    serializers: ["bazi", "ziwei", "qizheng", "tieban", "shaozi", "cross"],
    description: "复核神煞/飞星/格局/生克结论，附三神数条文摘要与交叉验证摘要",
  },
  "conflict-arbitration": {
    level: "L3",
    tokenBudget: "~10-15k tokens",
    serializers: ["bazi", "ziwei", "qizheng", "tieban", "shaozi", "huangji", "dading", "cross", "events"],
    description: "全量注入以定位跨系统矛盾项，输出严重度排序与取信建议",
  },
  "clause-crossover": {
    level: "L3",
    tokenBudget: "~8-12k tokens",
    serializers: ["tieban", "shaozi", "dading", "bazi", "ziwei", "qizheng", "cross"],
    description: "条文级互验：铁板/邵子/大定条文对照八字/紫微/七政结论",
  },
  "time-rectification": {
    level: "L3",
    tokenBudget: "~8-12k tokens",
    serializers: ["bazi", "ziwei", "qizheng", "tieban", "shaozi", "dading", "cross", "events"],
    description: "事件/六亲输入 → 各体系流年数据对照 → 时辰反推方向",
  },
  "annual-audit": {
    level: "L3",
    tokenBudget: "~6-10k tokens",
    serializers: ["bazi", "ziwei", "qizheng", "cross", "events"],
    description: "流年对照审计：八字流年精读/紫微流运/七政限运时间轴/事件证据",
  },
  "shenshu-crossover": {
    level: "L3",
    tokenBudget: "~8-12k tokens",
    serializers: ["tieban", "shaozi", "dading", "huangji", "cross"],
    description: "神数同源互校：铁板太玄总数/邵子 FactSum/大定本命数推导路径对比",
  },
  // 风水审计：仅注入风水盘关键字段（坐向/宅况/各学派得分吉凶/条文证据），控制 token（R-C2）
  "fengshui-audit": {
    level: "L2",
    tokenBudget: "~3-5k tokens",
    serializers: ["fengshui"],
    description: "复核坐向/立向合理性、形理冲突、水法、气场模拟摘要与结论一致性",
  },
};

/** 按审计目标解析注入策略 */
export function resolveInjectionLevel(target: AuditTarget): InjectionPolicy {
  if (target === "general") {
    // general 也注入 cross（L2 默认含跨系统交叉验证摘要），保证普通审计问答能看到系统间一致性/冲突信号
    const lv = INJECTION_LEVELS.L2;
    return { target, level: "L2", ...lv };
  }
  return { target, ...TARGET_POLICIES[target] };
}

/** 按注入级别取默认策略（供快照组装直接指定级别） */
export function getInjectionLevel(level: InjectionLevel): InjectionPolicy {
  const lv = INJECTION_LEVELS[level];
  return { target: "general", level, ...lv };
}

/** 按级别取序列化器集合（供 audit_snapshot 校验级别合法用） */
export function serializersOf(level: InjectionLevel): SerializerKey[] {
  return [...INJECTION_LEVELS[level].serializers];
}

// ============================================================
// 审计目标解析（消息关键词 → AuditTarget）
// ============================================================

const TARGET_KEYWORDS: Array<[Exclude<AuditTarget, "general">, string[]]> = [
  // C2 风水审计置顶："坐向/门位/水口"等词须优先归风水，避免被 chart-check（"盘对/排得"）劫持
  [
    "fengshui-audit",
    ["风水", "阳宅", "阴宅", "坐向", "立向", "水口", "门位", "飞星", "峦头", "理气", "形家", "水法", "气场"],
  ],
  [
    "chart-check",
    // 注意："校验/核对/复核" 属高频咨询动词（如“帮我校验 2018 年的流年”应归 annual-audit），
    // 且本表按数组顺序优先匹配，故从排盘校验中移除，避免误分类。
    ["排盘", "四柱", "宫位", "黄经", "宿度", "盘对", "排得", "算得"],
  ],
  [
    "conclusion-audit",
    ["神煞", "飞星", "格局", "生克", "旺衰", "喜用", "忌神", "结论", "亮度"],
  ],
  [
    "conflict-arbitration",
    ["矛盾", "冲突", "仲裁", "裁决", "哪个信", "谁可信", "取哪个", "谁准", "打架", "不一致"],
  ],
  [
    "clause-crossover",
    ["条文", "卦辞", "断语", "签文", "互验", "验证条文", "解读条文"],
  ],
  [
    "time-rectification",
    // 事件/六亲输入优先归入时辰反推：事件描述（如“2018 年结婚”/“父早逝”）是反推时辰的关键锚点，
    // 需置于 annual-audit（流年对照）之前，避免“事件”被后者劫持为普通流年核对。
    ["时辰", "反推", "校正", "矫正", "出生时间", "推时辰", "考刻", "事件", "六亲"],
  ],
  [
    "annual-audit",
    ["流年", "大运", "应期", "哪年", "那年", "结婚那", "流运"],
  ],
  [
    "shenshu-crossover",
    ["同源", "数理", "算法", "大定", "太玄总数", "factsum", "更优", "推导", "起点", "神数"],
  ],
];

/**
 * 从消息关键词解析审计目标；无命中返回 "general"。
 * 与 detectAuditIntent（是否进入审计模式）配合：前者判断模式开关，后者决定聚焦方向。
 */
export function detectAuditTarget(message: string): AuditTarget {
  const msg = message.toLowerCase();
  for (const [target, keywords] of TARGET_KEYWORDS) {
    if (keywords.some((k) => msg.includes(k.toLowerCase()))) return target;
  }
  return "general";
}
