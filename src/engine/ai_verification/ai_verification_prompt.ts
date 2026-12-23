/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI验证Prompt模板 (AI Verification Prompt Builder)
 *
 * 为Gemini AI生成结构化验证提示词，用于：
 *   1. 综合验证 — 检查各系统自洽性与系统间一致性
 *   2. 诊断分析 — 针对冲突进行根因诊断
 *   3. 时辰反推 — 基于已知事件反推出生时辰
 *
 * 重要约束：
 *   - AI不得编造任何数据，只能基于提供的计算结果进行逻辑分析
 *   - 每个判断必须标注依据来源
 *   - 对不确定的结论标注置信度
 */

import type { FullXMSYReport } from "../types.ts";
import type { CrossCheckResult, ConflictItem, LifeEvent } from "./verification_engine.ts";
/** B4495：诊断分统一 0–100；`null` = 未测，禁止把 null 写成 0 或省略 */
const fmtScore = (v: number | null | undefined): string => (typeof v === 'number' && Number.isFinite(v) ? `${Math.round(v)}` : '未测（无数据）');

// ============================================================
// 一、系统提示词常量
// ============================================================

const SYSTEM_ROLE_PROMPT = `你是命理验证专家。以下是本地引擎的计算结果，请你：
1. 检查各系统内部逻辑是否自洽（排盘数据→结论 推导是否正确）
2. 找出各系统之间的矛盾点，按严重程度排序
3. 基于命理学原理判断哪个系统的结论更可信
4. 如果发现时辰可能有误，给出反推建议和依据
5. 综合所有系统给出最终判断的置信度(0-100)

重要约束：
- 你不得编造任何数据
- 只能基于提供的计算结果进行逻辑分析
- 每个判断必须标注依据来源
- 对不确定的结论标注置信度
- **禁止复述具体分数/数字**（如"综合 80 分""大运 93 分"）：数值可能有多个口径，复述即制造矛盾。
  需要引用时只写**字段名 + 结论**（例："八字总分字段 scoring.score 为甲档"），数字由界面呈现。`;

// ============================================================
// 二、报告数据序列化辅助函数
// ============================================================

/** 序列化八字系统数据 */
/**
 * B4460 —— **半截报告不许把整条请求打崩**。
 *
 * 实测（2026-11-16 `server_errors`，30 条全来自 `/api/verify` + `/api/diagnose`）：
 * `report = { baziScoring: { ok: 1 } }`（结构上"有八字体系"、内容空）⇒
 * `TypeError: Cannot read properties of undefined (reading 'join')` @ `serializeBazi`。
 * B4403 已给交叉验证加 `safeCheck`、B4404 已把空 report 拦成 400，但**"有键、内部缺数组"**
 * 这条中间地带没有兜住 —— 而它正是"只跑了部分体系"的正常形态。
 *
 * 口径：序列化只负责"把拿到的写出来"；**缺的写"无"，不许抛**。
 */
function joinList(v: unknown, sep = "、"): string {
  return Array.isArray(v) ? v.join(sep) : "";
}

function serializeBazi(report: FullXMSYReport): string {
  const bazi = report.baziScoring as (FullXMSYReport['baziScoring'] & { xiElements?: unknown; jiElements?: unknown }) | undefined;
  if (!bazi) return "【八字系统】数据缺失";

  return `【八字系统】
  - 旺衰等级: ${bazi.wangshuaiLevel} (旺衰分: ${bazi.wangshuaiScore})
  - 格局: ${bazi.geJuName} (格局分: ${bazi.geJuScore})
  - 喜用神五行: ${joinList(bazi.xiElements) || "无（中和局）"}
  - 忌神五行: ${joinList(bazi.jiElements) || "无（中和局）"}
  - 五维评分: 月令${bazi.yuelingScore}/根气${bazi.genqiScore}/透干${bazi.touganbangfuScore}/合冲${bazi.hechongxinghaiScore}/调候${bazi.tiaohouScore}
  - 大运数量: ${bazi.dayunScores?.length ?? 0}柱
  - 总评分: ${bazi.score}`;
}

/** 序列化紫微系统数据 */
function serializeZiwei(report: FullXMSYReport): string {
  const ziwei = report.ziweiChart;
  if (!ziwei) return "【紫微系统】数据缺失";

  const mingPalace = ziwei.palaces?.[ziwei.mingGong];
  const careerPalace = ziwei.palaces?.find((p) => p.name === "官禄");
  const wealthPalace = ziwei.palaces?.find((p) => p.name === "财帛");
  const spousePalace = ziwei.palaces?.find((p) => p.name === "夫妻");

  return `【紫微系统】
  - 命宫: 第${ziwei.mingGong + 1}宫(${mingPalace?.dizhi ?? "?"})
  - 命宫主星: ${joinList(mingPalace?.mainStars) || "空宫"} (亮度: ${mingPalace?.brightness ?? "?"})
  - 官禄宫: ${joinList(careerPalace?.mainStars) || "空宫"} (${careerPalace?.brightness ?? "?"})
  - 财帛宫: ${joinList(wealthPalace?.mainStars) || "空宫"} (${wealthPalace?.brightness ?? "?"})
  - 夫妻宫: ${joinList(spousePalace?.mainStars) || "空宫"} (${spousePalace?.brightness ?? "?"})
  - 四化: 化禄(${ziwei.sihua?.lu ?? "?"}) 化权(${ziwei.sihua?.quan ?? "?"}) 化科(${ziwei.sihua?.ke ?? "?"}) 化忌(${ziwei.sihua?.ji ?? "?"})
  - 五行局: ${ziwei.wuxingJu}局 纳音: ${ziwei.nayin}
  - 大限数量: ${ziwei.daxian?.length ?? 0}段
  - 总评分: ${ziwei.score}`;
}

/** 序列化铁板神数数据 */
function serializeTieban(report: FullXMSYReport): string {
  const tieban = report.tiebanResult;
  if (!tieban) return "【铁板神数】数据缺失";

  const kinshipClauses = tieban.clauses?.filter((c) =>
    ["father", "mother", "spouse", "children", "sibling"].includes(c.domain)
  ) ?? [];

  return `【铁板神数】
  - 太玄总数: ${tieban.taixuanTotal}
  - 先天卦: ${tieban.xiantianGua} → 后天卦: ${tieban.houtianGua} (变爻: ${tieban.bianYao})
  - 条文总数: ${tieban.clauses?.length ?? 0}条
  - 六亲条文: ${kinshipClauses.length}条
  - 六亲条文摘要:
${kinshipClauses.slice(0, 8).map((c) => `    [${c.domain}] ${c.clause}`).join("\n")}
  - 总评分: ${tieban.score}`;
}

/** 序列化邵子神数数据 */
function serializeShaozi(report: FullXMSYReport): string {
  const shaozi = report.shaoziResult;
  if (!shaozi) return "【邵子神数】数据缺失";

  const kinshipClauses = shaozi.clauses?.filter((c) =>
    ["father", "mother", "spouse", "children", "sibling"].includes(c.category)
  ) ?? [];

  return `【邵子神数】
  - FactSum总数: ${shaozi.factSum}
  - 刻分基数: ${shaozi.minuteBase}
  - 元会运世: 元${shaozi.yuanHuiYunShi?.yuan ?? "?"} 会${shaozi.yuanHuiYunShi?.hui ?? "?"} 运${shaozi.yuanHuiYunShi?.yun ?? "?"} 世${shaozi.yuanHuiYunShi?.shi ?? "?"}
  - 邵子Base: ${shaozi.shaoziBase}
  - 条文总数: ${shaozi.clauses?.length ?? 0}条
  - 六亲条文: ${kinshipClauses.length}条
  - 六亲条文摘要:
${kinshipClauses.slice(0, 8).map((c) => `    [${c.category}] ${c.clause}`).join("\n")}
  - 总评分: ${shaozi.score}`;
}

/** 序列化皇极经世数据 */
function serializeHuangji(report: FullXMSYReport): string {
  const huangji = report.huangjiResult;
  if (!huangji) return "【皇极经世】数据缺失";

  const recentYears = huangji.yearlyScores?.slice(0, 5) ?? [];

  return `【皇极经世】
  - 本命卦: ${huangji.natalGua}
  - 值年卦: ${huangji.annualGua} (卦序: ${huangji.guaSequence})
  - 上下卦: ${huangji.upperTrigram}/${huangji.lowerTrigram} (变爻: ${huangji.bianYao})
  - 卦气分: ${huangji.guaEnergy} 变爻修正: ${huangji.bianYaoEffect}
  - 方位: ${huangji.direction}
  - 最终分值: ${huangji.finalScore}
  - 近年分值:
${recentYears.map((y) => `    ${y.year}: ${y.gua} (${y.finalScore})`).join("\n")}
  - 总评分: ${huangji.score}`;
}

/** 序列化出生数据 */
function serializeBirthData(report: FullXMSYReport): string {
  // B3695：**旧报告/精简体可能没有 inputData** —— 10-23 真实日志里 5 条
  // `Diagnosis Error: TypeError: Cannot read properties of undefined (reading 'birthDateTime')`
  // 就是这里崩的（用户拿到 500，而我们其实只是缺一个字段）。缺就如实写"未提供"，不许崩。
  const input = report?.inputData as Partial<NonNullable<FullXMSYReport["inputData"]>> | undefined;
  if (!input || typeof input !== "object") {
    return `【出生数据】
  - 未提供（请求体缺少 inputData；本段仅作占位，请勿据此推断时辰）`;
  }
  return `【出生数据】
  - 出生日期时间: ${input.birthDateTime ?? "未提供"}
  - 经度: ${input.longitude ?? "未提供"} 纬度: ${input.latitude ?? "未提供"}
  - 原始输入: ${input.originalBirthDateTime ?? "无"}`;
}

/** 序列化诊断信息 */
function serializeDiagnosis(report: FullXMSYReport): string {
  const diag = report.diagnosis;
  if (!diag) return "【诊断信息】无";

  return `【诊断信息】
  - 状态: ${diag.status}
  - 主要原因: ${diag.mainReason}
  - 出生时间置信度: ${fmtScore(diag.scores.birth_time_confidence)}
  - 命盘稳定性: ${fmtScore(diag.scores.chart_stability)}
  - 算法置信度: ${fmtScore(diag.scores.algorithm_confidence)}
  - 规则覆盖率: ${fmtScore(diag.scores.rule_coverage)}
  - 事件映射质量: ${fmtScore(diag.scores.event_mapping_quality)}
  - 历史拟合度: ${diag.scores.historical_fit_score ?? "N/A"}`;
}

/** 序列化交叉验证结果 */
function serializeCrossResults(crossResults: CrossCheckResult[]): string {
  if (crossResults.length === 0) return "【交叉验证】无结果";

  const lines = crossResults.map((r, i) => {
    const status = r.consistent ? "✓一致" : "✗矛盾";
    return `  ${i + 1}. [${r.systemA} vs ${r.systemB}] ${r.aspect}: ${status} (置信度${(r.confidence * 100).toFixed(0)}%)
     详情: ${r.detail}`;
  });

  return `【交叉验证结果】\n${lines.join("\n")}`;
}

/** 序列化已知事件 */
function serializeEvents(events: LifeEvent[]): string {
  if (events.length === 0) return "【已知人生事件】无";

  const lines = events.map((e, i) =>
    `  ${i + 1}. ${e.year}年(${e.age}岁) [${e.type}]: ${e.description}`
  );

  return `【已知人生事件】\n${lines.join("\n")}`;
}

/** 序列化冲突信息 */
function serializeConflicts(conflicts: ConflictItem[]): string {
  if (conflicts.length === 0) return "【冲突列表】无冲突";

  const lines = conflicts.map((c, i) => {
    return `  ${i + 1}. [${String(c.severity ?? '').toUpperCase()}] ${joinList(c.systems, " vs ")} — ${c.aspect ?? ''}
     描述: ${joinList(c.descriptions, "; ")}
     可能原因: ${c.possibleCause}`;
  });

  return `【冲突列表】\n${lines.join("\n")}`;
}

// ============================================================
// 三、Prompt构建函数
// ============================================================

/**
 * 构建综合验证Prompt
 *
 * 将本地引擎计算结果与交叉验证结果整合为Gemini可分析的提示词，
 * 要求AI进行系统自洽性检查、矛盾识别与置信度评估。
 *
 * @param report 本地完整计算报告
 * @param crossResults 交叉验证结果列表
 * @returns 结构化验证提示词
 */
export function buildVerificationPrompt(
  report: FullXMSYReport,
  crossResults: CrossCheckResult[],
): string {
  const crossSummary = crossResults.length > 0
    ? `\n${serializeCrossResults(crossResults)}`
    : "";

  const passCount = crossResults.filter((r) => r.consistent).length;
  const failCount = crossResults.length - passCount;

  return `${SYSTEM_ROLE_PROMPT}

请基于以下本地引擎计算结果进行综合验证分析。

${serializeBirthData(report)}

${serializeBazi(report)}

${serializeZiwei(report)}

${serializeTieban(report)}

${serializeShaozi(report)}

${serializeHuangji(report)}

${serializeDiagnosis(report)}
${crossSummary}

交叉验证汇总：${crossResults.length}项检查中，${passCount}项一致，${failCount}项存在矛盾。

请按以下格式输出验证报告：

## 一、系统内部自洽性检查
（逐系统检查排盘数据→结论的推导是否正确，标注【依据来源】）

## 二、系统间矛盾分析
（按严重程度排序：高/中/低，标注矛盾所在系统与具体方面）

## 三、可信度判断
（基于命理学原理判断哪个系统结论更可信，标注【命理学依据】）

## 四、时辰反推建议
（如发现时辰可能有误，给出反推建议和依据；如无异常则标注"时辰无异常"）

## 五、综合置信度
（0-100，并说明扣分项与加分项）

## 六、改进建议
（针对当前引擎计算的改进方向）`;
}

/**
 * 构建诊断分析Prompt
 *
 * 针对已检测到的冲突，要求AI进行根因诊断并给出修复方向。
 *
 * @param report 本地完整计算报告
 * @param conflicts 已检测到的冲突列表
 * @returns 诊断分析提示词
 */
export function buildDiagnosisPrompt(
  report: FullXMSYReport,
  conflicts: ConflictItem[],
): string {
  const highConflicts = conflicts.filter((c) => c.severity === "high");
  const mediumConflicts = conflicts.filter((c) => c.severity === "medium");
  const lowConflicts = conflicts.filter((c) => c.severity === "low");

  return `${SYSTEM_ROLE_PROMPT}

以下命盘在交叉验证中检测到冲突，请进行根因诊断。

${serializeBirthData(report)}

${serializeBazi(report)}

${serializeZiwei(report)}

${serializeTieban(report)}

${serializeShaozi(report)}

${serializeHuangji(report)}

${serializeConflicts(conflicts)}

冲突统计：高严重度${highConflicts.length}项，中严重度${mediumConflicts.length}项，低严重度${lowConflicts.length}项。

请按以下格式输出诊断报告：

## 一、根因分析
（逐条分析每个冲突的根本原因，区分"算法口径差异"与"排盘数据错误"两类根因）

## 二、影响评估
（每个冲突对最终命理结论的影响程度：致命/显著/轻微）

## 三、修复优先级
（按修复紧迫性排序，标注建议的修复方式）

## 四、系统可信度排序
（在当前冲突背景下，对各系统的可信度进行排序并说明理由）

## 五、临时处理建议
（在冲突未修复前，如何在报告中向用户呈现这些分歧）`;
}

/**
 * 构建时辰反推Prompt
 *
 * 基于已知人生事件，要求AI判断当前出生时辰是否可能有误，并给出反推建议。
 *
 * @param report 本地完整计算报告
 * @param events 已知人生事件列表
 * @returns 时辰反推提示词
 */
export function buildRectificationPrompt(
  report: FullXMSYReport,
  events: LifeEvent[],
): string {
  const birthStr = report.inputData.birthDateTime;
  const birthDate = new Date(birthStr);
  const currentHour = Math.floor(((birthDate.getHours() + 1) % 24) / 2);
  const hourNames = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

  const sensitivity = report.sensitivity;
  const stability = report.stability;

  return `${SYSTEM_ROLE_PROMPT}

以下命盘可能存在时辰偏差，请基于已知事件进行时辰反推分析。

${serializeBirthData(report)}

当前排定时辰: ${hourNames[currentHour]}时 (索引${currentHour}，对应${birthDate.getHours()}:${String(birthDate.getMinutes()).padStart(2, "0")})

【命盘稳定性】
  - 稳定性评分: ${stability?.stabilityScore ?? "N/A"}%
  - 不稳定因素: ${stability?.instabilityFactors?.join("；") ?? "无"}
  - 太阴交宫敏感性: ${sensitivity?.isMoonNearBoundary ? "是" : "否"}
  - 太阴距宫限边界: ${sensitivity?.moon?.distance_to_next_palace_boundary?.toFixed(2) ?? "N/A"}度

${serializeBazi(report)}

${serializeZiwei(report)}

${serializeTieban(report)}

${serializeShaozi(report)}

${serializeHuangji(report)}

${serializeEvents(events)}

请按以下格式输出时辰反推报告：

## 一、时辰偏差可能性评估
（基于命盘稳定性、太阴交宫敏感性、已知事件命中率，判断时辰偏差的可能性：高/中/低）

## 二、各时辰事件匹配度分析
（对当前时辰及前后各一个时辰，分别评估已知事件的命中率，以表格形式呈现）

## 三、最佳时辰推荐
（综合事件匹配度、六亲信息一致性、性格特征吻合度，推荐最可能的出生时辰）

## 四、反推依据
（列出支持推荐时辰的命理学依据，每条标注【依据来源】）

## 五、置信度
（推荐时辰的置信度 0-100，并说明不确定性来源）

## 六、注意事项
（时辰反推的局限性说明，以及对用户收集更多信息的建议）`;
}
