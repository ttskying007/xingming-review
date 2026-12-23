/**
 * 多 Agent 命理圆桌会议 — 编排器
 *
 * 流程：
 * 1. 主持人开场（1 次 LLM，注入目标+规则）
 * 2. 专家独立分析（并行 N 次 LLM，每人输出 ExpertVerdict JSON）
 * 3. 深度模式：质询轮（主持人收集分歧 → 相关专家回应）
 * 4. 主持人裁决（1 次 LLM，综合全部观点 → 逐主题结论）
 *
 * 设计约束：
 * - 并行专家调用带并发限制（3），防 LLM 限流
 * - 专家缺席不阻塞（单个失败标记 absent 继续）
 * - 所有输出 JSON 用 extractJsonObject 提取+清洗
 */

import { chatLLM } from '../../../server/llm_client.ts';
import { EVENT_TYPE_LABELS } from '../cross_system/event_fusion.ts';
import { ROUNDTABLE_EXPERTS, getExpert } from './expert_registry';
import { buildHostSystemPrompt, buildChallengePrompt } from './host_prompt';
import { extractJsonObject, strField, numField, arrField, boolField } from './extract_json';
import type {
  RoundtableRequest, RoundtableResult, RoundtableTopic,
  RoundtableTurn, RoundtableConclusion, ExpertVerdict,
} from './types';

/** 最大并发数（防 LLM 限流） */
const MAX_CONCURRENCY = 3;

/** 引擎应期注入上限（行数/字段截断，防 prompt 膨胀） */
const ENGINE_EVENT_MAX_LINES = 60;

/**
 * 引擎多体系应期事件窗 → 注入块（§9 P2.12：AI 批命事件窗口上下文）
 * 诚实化：明示为启发式概率估计、非必然断语，仅供专家独立判断交叉对照
 */
export function buildEngineEventBlock(
  windows?: RoundtableRequest['engineEventWindows'],
): string {
  if (!windows?.length) return '';
  // 副本降序排序：任意入参顺序下 slice 保留的都是最高概率条目，尾注「低概率已省略」才成立
  const sorted = [...windows].sort((a, b) => b.probability - a.probability);
  const lines: string[] = [];
  for (const w of sorted.slice(0, ENGINE_EVENT_MAX_LINES)) {
    const monthPart = w.month ? `-${String(w.month).padStart(2, '0')}` : '';
    // Object.hasOwn 判定防原型链查找绕过 ?? 回退（如 eventType='toString'）
    const label = Object.hasOwn(EVENT_TYPE_LABELS, w.eventType) ? EVENT_TYPE_LABELS[w.eventType as keyof typeof EVENT_TYPE_LABELS] : w.eventType;
    // condition slice(0,80)：最终生效截断（flatten 120 → 路由 120 → 此处 80）
    // B1114：长驻流年星标注（B1111 recurringStar）——AI 上下文须辨析「流年驻宫月度采样」
    // 与「独立月度引动」，避免把长驻星逐月窗解读为多次独立凶兆（B1110 案）
    const recurringTag = w.recurringStar ? '〔长驻流年星〕' : '';
    lines.push(`${recurringTag}[${w.year}${monthPart}] ${w.system}·${label} 概率${Math.round(w.probability * 100)}% 条件：${(w.condition || '（无）').slice(0, 80)}`);
  }
  const omitted = windows.length - lines.length;
  const tail = omitted > 0 ? `
（其余 ${omitted} 条低概率窗口已省略）` : '';
  return `\n\n【引擎应期参考】（各体系引擎计算的启发式应期窗口，概率为估计值、非必然断语；请与你的体系独立判断交叉对照，不要照抄）\n${lines.join('\n')}${tail}`;
}

/** 调用 LLM 并提取 JSON（失败返回 null） */
async function callLLMJson(system: string, prompt: string): Promise<Record<string, unknown> | null> {
  try {
    const raw = await chatLLM({ system, prompt, temperature: 0.3 });
    return extractJsonObject(raw) as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

/** 并发执行专家分析（带限流） */
async function runExpertsParallel(
  body: string,
  knownEvents: string,
  topics: RoundtableTopic[],
  experts?: string[],
  engineEventBlock = '',
): Promise<{ expertId: string; verdicts: ExpertVerdict[] }[]> {
  const results: { expertId: string; verdicts: ExpertVerdict[] }[] = [];
  const queue = experts?.length
    ? ROUNDTABLE_EXPERTS.filter(e => experts.includes(e.id))
    : [...ROUNDTABLE_EXPERTS];

  async function runExpert(expert: typeof ROUNDTABLE_EXPERTS[0]): Promise<void> {
    const prompt = `你是一位${expert.title}（${expert.system}·${expert.school}）。\n\n${expert.prompt}\n\n【命盘摘要】\n${body}\n\n【已知事件】\n${knownEvents}${engineEventBlock}\n\n【分析主题】\n${topics.join(', ')}\n\n请按 JSON 格式输出你的分析结论。`;
    const json = await callLLMJson(expert.title, prompt);
    const verdicts: ExpertVerdict[] = [];
    if (json) {
      const rawVerdicts = arrField(json, 'verdicts');
      for (const rv of rawVerdicts) {
        const topic = strField(rv, 'topic') as RoundtableTopic;
        if (!topics.includes(topic) && topic !== 'overall') continue;
        const rawWindows = arrField(rv, 'windows');
        const windows = rawWindows.map(w => ({
          startYear: numField(w, 'startYear', 0, 1900, 2100),
          endYear: numField(w, 'endYear', 0, 1900, 2100),
          confidence: numField(w, 'confidence', 0, 0, 1),
          reason: strField(w, 'reason'),
        })).filter(w => w.startYear > 0);
        verdicts.push({
          expertId: expert.id,
          topic,
          windows,
          stance: strField(rv, 'stance'),
          evidence: strField(rv, 'evidence'),
          conflicts: Array.isArray(rv.conflicts) ? rv.conflicts.filter((c: unknown): c is string => typeof c === 'string') : [],
        });
      }
    }
    results.push({ expertId: expert.id, verdicts });
  }

  // 并发运行（限流 MAX_CONCURRENCY：用 Set 池管理，避免 Promise.race 恒立即 resolve 的 bug）
  const pool = new Set<Promise<void>>();
  for (const expert of queue) {
    const p = runExpert(expert).catch(() => {});
    pool.add(p);
    p.finally(() => pool.delete(p));
    if (pool.size >= MAX_CONCURRENCY) await Promise.race(pool);
  }
  await Promise.allSettled([...pool]);
  return results;
}

/**
 * 运行圆桌会议编排
 */
export async function runRoundtable(req: RoundtableRequest): Promise<RoundtableResult> {
  const startTime = Date.now();
  const topics = req.topics ?? ['marriage', 'career', 'wealth', 'education', 'health', 'migration', 'legal', 'relationship-breakup', 'job-change', 'overall'];
  const knownEvents = req.knownEvents?.length
    ? req.knownEvents.map(e => `[${e.year}${e.month ? '-' + e.month : ''}] ${e.description}（${e.eventType}）`).join('\n')
    : '（无已录入事件）';

  // 引擎应期上下文（多体系 EventWindow 扁平化，专家独立判断交叉对照用）
  const engineEventBlock = buildEngineEventBlock(req.engineEventWindows);

  const turns: RoundtableTurn[] = [];
  let absentExperts: string[] = [];

  // 1) 主持人开场（用 LLM 生成开场白+目标声明）
  const hostSystem = buildHostSystemPrompt({ topics, knownEventsCount: req.knownEvents?.length ?? 0, mode: req.mode });
  const hostJson = await callLLMJson('命理学会主席', hostSystem);
  const opening = hostJson ? strField(hostJson, 'opening', '发现命理之美，今日圆桌会议开始。') : '圆桌会议开始。';
  turns.push({ speaker: 'host', title: '主持人开场', content: opening, kind: 'opening' });

  // 2) 专家独立分析（并行）
  const expertResults = await runExpertsParallel(req.analysisSummary, knownEvents, topics, req.experts, engineEventBlock);
  // B3736：**真正出结论的专家**要在这里数——`expertResults` 里可能有"跑了但零结论"的专家
  // （实测：`expertsUsed:["ziwei-sanhe"]` 与 `absentExperts:["ziwei-sanhe"]` 同时出现，纯属口径错误）。
  const expertsWithVerdicts: string[] = [];
  for (const er of expertResults) {
    const expert = getExpert(er.expertId);
    if (!expert || er.verdicts.length === 0) {
      absentExperts.push(er.expertId); // LLM 失败/无结论 → 标记缺席（修复原恒空 bug）
      continue;
    }
    const content = er.verdicts.map(v =>
      `【${v.topic}】立场：${v.stance}\n依据：${v.evidence}\n时间窗口：${v.windows.map(w => `${w.startYear}-${w.endYear}年（${Math.round(w.confidence * 100)}%）: ${w.reason}`).join('；')}\n${v.conflicts?.length ? `冲突：${v.conflicts.join('；')}` : ''}`
    ).join('\n\n');
    expertsWithVerdicts.push(expert.id);
    turns.push({
      speaker: expert.id,
      title: `${expert.title}（${expert.system}·${expert.school}）`,
      content,
      kind: 'analysis',
    });
  }

  // 3) 深度模式：质询轮
  if (req.mode === 'deep' && expertResults.length >= 2) {
    // 收集跨专家分歧点（最多 3 个最尖锐的）
    const allConflicts: string[] = [];
    for (const er of expertResults) {
      for (const v of er.verdicts) {
        if (v.conflicts?.length) allConflicts.push(...v.conflicts);
      }
    }
    const uniqueConflicts = [...new Set(allConflicts)].slice(0, 3);
    if (uniqueConflicts.length > 0) {
      turns.push({ speaker: 'host', title: '主持人质询', content: `以下分歧点需要各位专家进一步阐述：\n${uniqueConflicts.map((c, i) => `${i + 1}. ${c}`).join('\n')}`, kind: 'challenge' });
      // 只质询在 verdicts 中提及该冲突的专家（避免 45 次串行爆炸）；最多 6 次；并发限流
      const challengeQueue: { expert: typeof ROUNDTABLE_EXPERTS[0]; conflict: string }[] = [];
      for (const conflict of uniqueConflicts) {
        for (const er of expertResults) {
          const expert = getExpert(er.expertId);
          if (!expert) continue;
          if (!er.verdicts.some(v => v.conflicts?.includes(conflict))) continue;
          if (challengeQueue.length >= 6) break; // 上限保护
          challengeQueue.push({ expert, conflict });
        }
      }
      const rebuttalPool = new Set<Promise<void>>();
      for (const { expert, conflict } of challengeQueue) {
        const challengePrompt = buildChallengePrompt({
          expert: { id: expert.id, title: expert.title },
          challenges: [{ from: '其他专家', to: expert.id, point: conflict }],
        });
        const p = callLLMJson(expert.title, challengePrompt).then((json) => {
          if (!json) return;
          const responses = arrField(json, 'responses');
          for (const r of responses) {
            turns.push({
              speaker: expert.id,
              title: `${expert.title}回应`,
              content: `针对「${strField(r, 'point', conflict)}」：${strField(r, 'stance', '说明')}。论据：${strField(r, 'argument', '')}${strField(r, 'remainingDisagreement', '') ? `\n仍坚持分歧：${strField(r, 'remainingDisagreement', '')}` : ''}`,
              kind: 'rebuttal',
            });
          }
        }).catch(() => {});
        rebuttalPool.add(p);
        p.finally(() => rebuttalPool.delete(p));
        if (rebuttalPool.size >= MAX_CONCURRENCY) await Promise.race(rebuttalPool);
      }
      await Promise.allSettled([...rebuttalPool]);
    }
  }

  // 4) 主持人裁决（综合输出）
  const verdictPrompt = `以下是圆桌讨论的全部记录。请基于以上所有专家观点，给出逐主题的最终裁决。

${turns.map(t => `【${t.title}】\n${t.content}`).join('\n\n')}

${buildHostSystemPrompt({ topics, knownEventsCount: req.knownEvents?.length ?? 0, mode: req.mode })}${engineEventBlock}`;
  const finalJson = await callLLMJson('命理学会主席', verdictPrompt);
  const conclusions: RoundtableConclusion[] = [];
  if (finalJson) {
    const rawConclusions = arrField(finalJson, 'conclusions');
    for (const rc of rawConclusions) {
      const topic = strField(rc, 'topic') as RoundtableTopic;
      const confidence = numField(rc, 'confidence', 0, 0, 1);
      conclusions.push({
        topic,
        consensus: strField(rc, 'consensus'),
        disagreement: strField(rc, 'disagreement'),
        verdict: strField(rc, 'verdict'),
        confidence,
        highlighted: confidence >= 0.7 || boolField(rc, 'highlighted'),
      });
    }
  }
  const closing = finalJson ? strField(finalJson, 'closing', '圆桌会议结束，以上结论仅供参考。') : '讨论结束。';
  turns.push({ speaker: 'host', title: '主持人总结', content: closing, kind: 'conclusion' });

  const expertsUsed = expertsWithVerdicts;   // 只算**真的产出结论**的专家
  const requested = (req.experts && req.experts.length > 0) ? req.experts.length : undefined;
  // B3736：全员缺席要能被上层识别（路由据此 503）；部分缺席给 degraded 徽标。
  const allExpertsFailed = expertsUsed.length === 0;
  return {
    turns,
    conclusions,
    mode: req.mode,
    expertsUsed,
    absentExperts,
    degraded: absentExperts.length > 0 && expertsUsed.length > 0,
    allExpertsFailed,
    durationMs: Date.now() - startTime,
  };
}