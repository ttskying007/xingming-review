/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI 反向审计 —— 审计提示词构建
 *
 * 审计模式下的系统提示词：角色（命理反向审计员）→ 全量命盘快照 →
 * 按目标下发的审计任务 → 输出规范 → 禁止事项。
 * 复用 ai_verification_prompt.ts 的 SYSTEM_ROLE_PROMPT 文本为审计子指令
 * （该常量未导出且为已验证模块，这里独立内联，不改动原模块）。
 */

import type { FullXMSYReport } from "../types.ts";
import { buildAuditSnapshotForTarget } from "./audit_snapshot.ts";
import { detectAuditTarget, type AuditTarget } from "./injection_policy.ts";

/** 审计子指令：复用验证引擎角色提示词文本（只读复用，不修改源模块） */
// R9 n3: 增加三动作显式指令（分析/判定/检查）+ 防敷衍约束，避免审计回复空洞无价值
const AUDIT_ROLE_SUBINSTRUCTION = `你是命理验证专家。以下是本地引擎的计算结果，请你：
1. 检查各系统内部逻辑是否自洽（排盘数据→结论 推导是否正确）
2. 找出各系统之间的矛盾点，按严重程度排序
3. 基于命理学原理判断哪个系统的结论更可信
4. 如果发现时辰可能有误，给出反推建议和依据
5. 综合所有系统给出最终判断的置信度(0-100)
6. 区分三类动作，禁止混淆或省略（用户问什么就明确答什么）：
   - 分析：先摆快照事实（数据），再讲原理推演，最后给结论
   - 判定：对冲突/存疑项给出明确结论（采信谁/取信度），必须带置信度
   - 检查：列可执行检查项清单（逐项核对、可验证），逐项给「正确/存疑/无法验证」

重要约束：
- 你不得编造任何数据
- 只能基于提供的计算结果进行逻辑分析
- 每个判断必须标注依据来源
- 对不确定的结论标注置信度
- 禁止用「可能有一定影响」「大致正确」「因人而异」等笼统表述敷衍——必须给出明确等级与理由
- 快照数据不足以判定时，明确标注「不可断」并列出缺失的检查项，不得强行推测`;

/** R9 n3: 结构化判定协议 — 对每个关键问题/矛盾项强制五段式输出 */
export const STRUCTURED_JUDGMENT_PROTOCOL = `【结构化判定协议】凡涉及关键问题、冲突或存疑项，必须按以下五段式输出：
1. 矛盾项定位：指明冲突/问题发生在哪些体系与结论之间，精确到快照字段（体系 + 字段名 + 数值）
2. 双方依据：分别列出各方证据（引用快照具体数值）与推导逻辑，禁止只给结论不给依据
3. 分析过程：比较双方证据的可靠性（数据质量/口径差异/原理强弱），说明判断的理由
4. 判定结论：给出明确取信建议（采信哪方、如何取舍），必须带置信度（0-100）
5. 检查项清单：列出为验证该判定还需检查的事项（每条可执行、可验证，不空泛）`;

/** 审计目标中文名 */
export const AUDIT_TARGET_NAMES: Record<AuditTarget, string> = {
  "chart-check": "排盘参数校验",
  "conclusion-audit": "结论复核",
  "conflict-arbitration": "冲突裁决",
  "clause-crossover": "条文互验",
  "time-rectification": "时辰反推",
  "annual-audit": "流年对照审计",
  "shenshu-crossover": "神数同源互校",
  "fengshui-audit": "风水审计",
  general: "通用审计",
};

/** 各审计目标的审计任务指令（R2-R8 对应） */
const TARGET_INSTRUCTIONS: Record<AuditTarget, string> = {
  "chart-check":
    "逐项复核排盘参数：①八字四柱干支/藏干十神/纳音/空亡/胎元命宫身宫；②紫微12宫主星/亮度/四化/五行局/大限；③七政星曜黄经/宿度/落宫/亮度/顺逆；④神数数理起点（铁板太玄总数、邵子FactSum、大定本命数）。每项给出「正确/存疑/无法验证」结论，存疑项说明可能原因。",
  "conclusion-audit":
    "复核推演结论：神煞吉凶、飞星四化、格局成格条件、星曜旺衰力量、生克关系。逐条对照快照数据验证结论是否成立，标注依据字段。",
  "conflict-arbitration":
    "找出跨系统矛盾项（结论冲突、条文相悖、流年应期不一致等），按严重度从高到低排序；逐项说明冲突本质、双方依据，给出取信建议（哪个体系更可信及其理由）与置信度。",
  "clause-crossover":
    "将铁板/邵子/大定条文与八字/紫微/七政结论相互对照验证：找出条文与体系结论相互印证的项、相互矛盾的项；对矛盾项判断应采信条文还是体系结论。不得引用快照之外的条文。",
  "time-rectification":
    "基于用户提供的已知事件/六亲信息，对照各体系流年数据（八字流年精读、紫微流运、七政限运时间轴、大定流年、事件证据）评估当前时辰下的事件吻合度；若存在明显错位，给出时辰校正方向（提前/推后哪个时辰、依据哪条流年证据）。",
  "annual-audit":
    "对照审计指定流年：逐系统列出该年的预测数据（八字大运流年、紫微流运、七政限运、事件证据支撑/风险分），评估哪个系统与该年实际事件最吻合、哪个偏离最大，并分析偏离的可能原因（排盘差异/限运口径/神煞权重等）。",
  "shenshu-crossover":
    "神数同源互校：逐项对比铁板（太玄总数/先天后天卦）、邵子（FactSum/刻分基数/元会运世）、大定（本命数/四位数/卦位）三套数理的推导起点与结果差异；输出差异对比表，分析是否同源于一套数理体系；如发现算法可更优或存在其它解法，给出「更优解假设」供开发者验证。",
  "fengshui-audit":
    "复核风水分析：①坐向/立向合理性（向首星与坐山星旺衰、合局与否、坐向度分金是否在吉度）；②形理冲突（峦头形势 vs 理气结论、外部形煞与飞星组合是否一致）；③水法（水口方位、来去水与玄空/三合水法是否相符）；④气场模拟摘要与格局结论一致性；⑤门位/主卧/厨厕方位与飞星吉凶。逐项给出「正确/存疑/无法验证」与置信度，不得引用快照之外的古籍条文。",
  general:
    "对命盘进行全面审计：①排盘参数正确性；②各体系结论合理性；③跨系统一致性；④整体置信度。按通用审计标准作答。",
};

/** 输出规范（R9 n3 增强至 8 条：结构化标记块 + 防敷衍 + 检查项可验证） */
const OUTPUT_RULES = `【输出规范】
1. 只能基于快照提供的本地引擎数据作答，禁止引入外部数据
2. 每个判断必须标注依据来源（体系 + 快照中对应字段/参数）
3. 发现矛盾时按严重度排序，并逐项给出取信建议
4. 每个结论必须带置信度（0-100），低置信度不得夸大
5. 数据不足以判断时明确标注「不可断」，不得强行推测
6. 输出必须结构化，用标记块区分动作：
   - 【检查项 N】问题 → 检查结果（正确/存疑/无法验证）+ 依据 —— 逐项核对
   - 【判定 N】结论（置信度 N%）+ 依据 + 反对方依据 + 为何取信
   - 【分析】事实 → 原理推演 → 结论
7. 禁止用「可能有一定影响」「大致正确」「因人而异」等空泛表述敷衍，必须给出明确等级与理由
8. 检查项必须可执行可验证（写明查哪个字段/哪条数据），禁止「进一步核实」式空话`;

/** 禁止事项 */
const FORBIDDEN_RULES = `【禁止事项】
- 禁止编造古籍条文、卦辞或任何快照中不存在的数据
- 禁止做生死、医疗、投资投机等预测性断言
- 审计结论仅供参考，不构成现实决策依据`;

/**
 * 构建审计模式系统提示词。
 * @param snapshot 审计快照（由 buildAuditSnapshot / buildAuditSnapshotForTarget 生成）
 * @param target   审计目标（决定下发的审计任务）
 */
export function buildAuditSystemPrompt(
  report: FullXMSYReport,
  snapshot: string,
  target: AuditTarget,
): string {
  return [
    "你是命理反向审计员，职责是复核本地排盘引擎生成的命盘数据与推演结论，而非重新排盘或提供咨询。",
    "",
    `【审计子指令】\n${AUDIT_ROLE_SUBINSTRUCTION}`,
    "",
    `【本次审计目标】${AUDIT_TARGET_NAMES[target]}`,
    `【审计任务】\n${TARGET_INSTRUCTIONS[target]}\n\n按「分析→判定→检查」三步组织输出：先分析关键问题（摆数据、讲原理），再对冲突/存疑项逐项判定（带置信度与依据），最后给出可执行的检查项清单。`,
    "",
    STRUCTURED_JUDGMENT_PROTOCOL,
    "",
    "【全量命盘快照】",
    snapshot,
    "",
    OUTPUT_RULES,
    "",
    FORBIDDEN_RULES,
  ].join("\n");
}

/**
 * 按消息构建审计提示词（便捷入口：自动解析目标并组装快照）。
 * @param message 用户消息（用于 detectAuditTarget）
 */
export function buildAuditPromptFromMessage(
  report: FullXMSYReport,
  message: string,
  opts?: { title?: string },
): { prompt: string; target: AuditTarget } {
  const target = detectAuditTarget(message);
  const { snapshot } = buildAuditSnapshotForTarget(report, target, opts);
  return { prompt: buildAuditSystemPrompt(report, snapshot, target), target };
}

/**
 * 离线降级审计模板：无 API Key 时，将快照关键段作为事实源交给模板，
 * 让本地回复能引用具体数据。
 * @param facts 审计快照关键段（可由 audit_snapshot 生成）
 */
export function buildAuditLocalReplyPrompt(facts: string): string {
  // 该模板被 buildLocalReply 审计分支复用为本地回复正文（见 ai_chat_engine），
  // 首行保持中性描述（非角色设定），避免以“你是审计员”作为回复开头。
  return [
    "【离线审计模式】无远程大模型接入。以下为本地引擎生成的关键命盘数据：",
    facts,
    "",
    "请基于以上数据回答用户的审计问题；数据不足时明确说明「离线模式无法审计该问题」并给出可执行的改进建议（如开启 API Key 获得深度审计）。",
    "禁止编造数据与古籍条文；结论标注置信度；仅供参考。",
  ].join("\n");
}
