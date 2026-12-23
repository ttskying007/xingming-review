/**
 * 多 Agent 命理圆桌会议 — 服务端路由
 *
 * POST /api/roundtable
 *   body: { birthInfo, analysisSummary, knownEvents, mode, topics?, experts? }
 *   服务端编排（主持人开场 → 专家并行分析 → 深度模式质询 → 主持人裁决）
 *   返回 RoundtableResult（完整讨论记录 + 逐主题结论）
 *
 * 鉴权：createAuthGuard（命理子模块 bazi/ziwei/qizheng/shenshu，与 /api/analyze 一致）；
 * 限流 RATE_LIMITS.roundtable（6 次/分钟，独立限流防刷）
 */

import { Router, type Request, type Response } from 'express';
import { createAuthGuard } from '../middleware/authGuard.ts';
import { runRoundtable } from '../../src/engine/roundtable/orchestrator.ts';
import { ROUNDTABLE_TOPIC_LABELS } from '../../src/engine/roundtable/types.ts';
import { classifyLlmFailure } from '../ai_failure.ts';
import type { RoundtableTopic } from '../../src/engine/roundtable/types.ts';

export const roundtableRouter = Router();

const VALID_TOPICS = Object.keys(ROUNDTABLE_TOPIC_LABELS);

interface RoundtableBody {
  analysisSummary?: unknown;
  mode?: unknown;
  topics?: unknown;
  experts?: unknown;
  knownEvents?: unknown;
  engineEventWindows?: unknown;
  birthInfo?: unknown;
}

roundtableRouter.post(
  '/api/roundtable',
  // F7 鉴权：命理特性，展开命理子模块（持任一 bazi/ziwei/qizheng/shenshu 授权即可，与 /api/analyze 一致）
  createAuthGuard(['bazi', 'ziwei', 'qizheng', 'shenshu']),
  async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as RoundtableBody;
    const analysisSummary = typeof body.analysisSummary === 'string' ? body.analysisSummary : '';
    const mode = body.mode === 'deep' ? 'deep' as const : 'quick' as const;

    if (!analysisSummary || analysisSummary.length < 20) {
      return res.status(400).json({ error: '缺少有效的命盘摘要（请先完成分析）' });
    }
    if (analysisSummary.length > 200_000) {
      return res.status(400).json({ error: '命盘摘要过大（≤200KB）' });
    }

    // 主题校验（合法项过滤，空则全部）
    let topics: RoundtableTopic[] | undefined;
    if (Array.isArray(body.topics) && body.topics.length > 0) {
      topics = body.topics.filter((t): t is RoundtableTopic =>
        typeof t === 'string' && VALID_TOPICS.includes(t));
      if (topics.length === 0) topics = undefined;
    }

    // 专家过滤（合法 id 过滤；空则全部注册专家）
    let experts: string[] | undefined;
    if (Array.isArray(body.experts) && body.experts.length > 0) {
      experts = body.experts.filter((e): e is string => typeof e === 'string');
    }

    // 已知事件清洗：description 截断 200 字、month 1-12、eventType 限字符串（防 prompt 注入/超大）
    const knownEvents = Array.isArray(body.knownEvents)
      ? body.knownEvents
          .filter((e): e is { year: number; month?: number; eventType: string; description: string } =>
            typeof e === 'object' && e !== null &&
            typeof e.year === 'number' && e.year >= 1900 && e.year <= 2100 &&
            typeof e.description === 'string' &&
            (e.month === undefined || (typeof e.month === 'number' && e.month >= 1 && e.month <= 12)) &&
            (e.eventType === undefined || typeof e.eventType === 'string'))
          .map(e => ({
            year: e.year,
            ...(typeof e.month === 'number' ? { month: e.month } : {}),
            eventType: typeof e.eventType === 'string' ? e.eventType : 'OTHER_EVENT',
            description: e.description.slice(0, 200),
          }))
          .slice(0, 50)
      : [];

    // 引擎应期事件窗清洗：≤200 条、year 1900-2100、month 1-12、概率/置信 [0,1]、
    // system/eventType/condition 字符串限长（防 prompt 注入/膨胀；缺失字段丢弃）
    const engineEventWindows = Array.isArray(body.engineEventWindows)
      ? body.engineEventWindows
          .filter((w): w is { system: string; eventType: string; year: number; probability: number; confidence: number; condition: string; month?: number } =>
            typeof w === 'object' && w !== null &&
            typeof w.system === 'string' && w.system.length > 0 &&
            typeof w.eventType === 'string' && w.eventType.length > 0 &&
            typeof w.year === 'number' && w.year >= 1900 && w.year <= 2100 &&
            typeof w.probability === 'number' && w.probability >= 0 && w.probability <= 1 &&
            typeof w.confidence === 'number' && w.confidence >= 0 && w.confidence <= 1 &&
            typeof w.condition === 'string' &&
            (w.month === undefined || (typeof w.month === 'number' && w.month >= 1 && w.month <= 12)))
          .map(w => ({
            // strip 控制字符防块内伪造行/伪指令（仅新面，不动既有 knownEvents 清洗）
            system: w.system.replace(/[\r\n\x00-\x1f]/g, ' ').slice(0, 16),
            eventType: w.eventType.replace(/[\r\n\x00-\x1f]/g, ' ').slice(0, 32),
            year: Math.round(w.year),
            ...(typeof w.month === 'number' ? { month: Math.round(w.month) } : {}),
            probability: w.probability,
            confidence: w.confidence,
            condition: w.condition.replace(/[\r\n\x00-\x1f]/g, ' ').slice(0, 120),
          }))
          .slice(0, 200)
      : undefined;

    const birthInfo = typeof body.birthInfo === 'object' && body.birthInfo !== null ? body.birthInfo : {};

    // F6 总 deadline：quick 90s / deep 240s（防 15 专家超时拖死）
    const DEADLINE_MS = mode === 'deep' ? 240_000 : 90_000;
    const deadline = new Promise<never>((_, reject) => {
      const t = setTimeout(() => reject(new Error('圆桌会议超时，请稍后重试')), DEADLINE_MS);
      (t as unknown as { unref?: () => void }).unref?.();
    });
    try {
      const result = await Promise.race([
        runRoundtable({
          birthInfo,
          analysisSummary,
          knownEvents,
          engineEventWindows,
          mode,
          topics,
          experts,
        }),
        deadline,
      ]);
      // B3736：**全员缺席不该回 200**（用户会以为圆桌真的开完，实际只有主持人自言自语）。
      // 这属于上游不可用，按 B3695 词表回 503 + retryable；部分缺席则 200 + degraded 徽标。
      if (result.allExpertsFailed) {
        return res.status(503).json({
          error: '圆桌会议暂时无法给出专家结论：所有专家模型均未返回结果（上游不可用或额度问题），请稍后重试。',
          kind: 'upstream_unavailable',
          retryable: true,
          degraded: true,
          absentExperts: result.absentExperts,
          expertsUsed: result.expertsUsed,
        });
      }
      return res.json(result);
    } catch (err) {
      // B3708：**别把所有失败都说成 502**。上游账号侧未就绪（402 免费模型需签到）、限流（429）、
      // 上游 5xx、网络故障，处理方式完全不同；笼统 502 会让运维去查"网络"，而实际该去签到。
      // 统一走 B3695 的词表（与 interpret/verify/diagnose/chat 同一套），保留 `degraded` 语义。
      const mapped = classifyLlmFailure(err, '圆桌会议');
      return res.status(mapped.status).json({
        ...mapped.body,
        error: `圆桌会议失败：${mapped.body.error}`,
        degraded: true,
      });
    }
  },
);
