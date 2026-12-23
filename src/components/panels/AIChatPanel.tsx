/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * AI对话式命理解读面板
 * 对标科技紫微AI咨询、天机命理对话功能
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Send, Bot, User, ChevronDown, ChevronUp, Trash2, Sparkles, BookOpen, ShieldCheck, Users } from 'lucide-react';
import { Button } from '../ui/button.tsx';
import { useLicenseStore } from '../../stores/licenseStore';
import {
  type ChatMessage,
  type ChatContext,
  type AuditSummary,
  PRESET_QUESTIONS,
  sendChatMessageStream,
  generateMessageId,
  generateSuggestions,
} from '../../engine/ai_chat_engine.ts';
import {
  AUDIT_COMMON_QUESTIONS,
  buildAuditSnapshotForTarget,
  detectAuditTarget,
  generateAuditSuggestions,
} from '../../engine/ai_audit/index.ts';
import type { KnownHistoryEvent, EventType } from '../../engine/types.ts';
import { mapChatErrorMessage } from './aiChatError.ts';
import RoundtableView from './RoundtableView.tsx';
import type { RoundtableResult, RoundtableTopic } from '../../engine/roundtable/types';
import { formatAnalysisForChat } from '../../engine/ai_chat_engine.ts';
// B3005：flattenEngineEventWindows（aggregator→四系引擎全家 ~5.9MB）仅圆桌会议启动时用，
// 改动态 import，首开闭包出全家。
import type { FullXMSYReport } from "../../engine/types.ts";

const STORAGE_KEY = 'xmsy_ai_chat_history';
const AUDIT_STORAGE_KEY = 'xmsy_ai_chat_audit_mode';

/** 十二生肖表（用于六亲属相解析） */
const ZODIACS = '鼠牛虎兔龙蛇马羊猴鸡狗猪';

/** 从事件描述推断 EventType（关键词映射，未命中归 OTHER_EVENT） */
function inferEventType(desc: string): EventType {
  if (/结婚|成婚|订婚|婚/.test(desc)) return 'MARRIAGE_FORMATION';
  if (/离婚|分手|争吵|矛盾/.test(desc)) return 'MARRIAGE_CONFLICT';
  if (/怀孕|待产/.test(desc)) return 'PREGNANCY_SIGNAL';
  if (/出生|产子|生子|生产/.test(desc)) return 'BIRTH_SIGNAL';
  if (/升职|晋升|提拔|升迁|评优/.test(desc)) return 'CAREER_RISE';
  if (/失业|降职|辞职|裁员|转岗/.test(desc)) return 'CAREER_BLOCK';
  if (/发财|获利|涨薪|中奖/.test(desc)) return 'WEALTH_GAIN';
  if (/破财|亏损|损失|负债/.test(desc)) return 'WEALTH_LOSS';
  if (/买房|购房|卖房|置业|装修/.test(desc)) return 'PROPERTY_EVENT';
  if (/搬家|移民|迁移|留学|出国/.test(desc)) return 'MIGRATION_EVENT';
  if (/考试|考证|取证|毕业/.test(desc)) return 'EXAM_CERTIFICATION';
  if (/生病|住院|手术|手术|疾/.test(desc)) return 'HEALTH_EVENT';
  if (/官司|诉讼|纠纷|被查/.test(desc)) return 'LEGAL_CONFLICT';
  if (/父亲|母亲|长辈|父母/.test(desc)) return 'PARENT_EVENT';
  if (/兄弟|姐妹|手足|兄妹/.test(desc)) return 'SIBLING_EVENT';
  return 'OTHER_EVENT';
}

/**
 * 解析用户输入中的已知事件/六亲信息（审计模式专用）。
 * 支持格式（分号分隔多条目）：
 *   事件：2018年6月结婚
 *   六亲：父亲属龙
 */
export function parseKnownEvents(input: string): KnownHistoryEvent[] {
  const events: KnownHistoryEvent[] = [];
  const parts = input
    .split(/[；;]/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    // 事件：2018年6月结婚
    const evtMatch = part.match(/^事件\s*[:：]\s*(.+)$/);
    if (evtMatch) {
      const desc = evtMatch[1];
      const yearMatch = desc.match(/(\d{4})年/);
      const monthMatch = desc.match(/(\d{1,2})月/);
      const year = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
      events.push({
        year,
        month: monthMatch ? parseInt(monthMatch[1], 10) : undefined,
        eventType: inferEventType(desc),
        description: desc,
        importance: 5,
      });
      continue;
    }
    // 六亲：父亲属龙
    const relMatch = part.match(/^六亲\s*[:：]\s*(.+)$/);
    if (relMatch) {
      const info = relMatch[1];
      const zodiacMatch = info.match(new RegExp(`属([${ZODIACS}])`));
      events.push({
        year: new Date().getFullYear(), // 六亲无明确年份，占位用于上下文注入
        eventType: 'PARENT_EVENT',
        description: info,
        importance: 3,
        type: '六亲',
        attributes: {
          relation: info.replace(new RegExp(`属[${ZODIACS}]`), '').trim() || '未知亲属',
          zodiac: zodiacMatch ? zodiacMatch[1] : undefined,
        },
      });
      continue;
    }
  }
  return events;
}

/** 从历史用户消息中累积所有已知事件/六亲（保证事件输入后持续生效） */
function collectKnownEvents(msgs: ChatMessage[]): KnownHistoryEvent[] {
  const out: KnownHistoryEvent[] = [];
  for (const m of msgs) {
    if (m.role !== 'user' || !m.content) continue;
    out.push(...parseKnownEvents(m.content));
  }
  return out;
}

/**
 * 命盘报告摘要化（payload 瘦身：全量 report 23MB → 摘要约 17KB）。
 * 服务端 prompt 仅消费 formatAnalysisForChat / extractChartFacts 提取的少量字段
 * （八字四柱/紫微摘要/五维评分/神数条款/皇极/稳定性/综合评定），此处裁剪
 * 天文计算数据等大字段，仅保留消费字段 + 审计徽标/推荐所需轻量字段
 * （conflictAuditLogs、crossSystemReport.overallAgreement、数理起点、时辰敏感度）。
 * 审计模式走客户端预构建快照（见 handleSend），不走摘要传输全量数据。
 */
function buildAnalysisSummary(report: any): any {
  if (!report) return undefined;
  const z = report.ziweiChart;
  const b = report.astrometricData?.bazi;
  const bs = report.baziScoring;
  const h = report.huangjiResult;
  const hs = report.hourSensitivity;
  const d = report.dadingResult;
  return {
    inputData: report.inputData,
    astrometricData: b ? { bazi: { year: b.year, month: b.month, day: b.day, hour: b.hour } } : undefined,
    ziweiChart: z && {
      mingGong: z.mingGong,
      palaces: z.palaces?.map((p: any) => ({
        name: p.name,
        dizhi: p.dizhi,
        mainStars: p.mainStars,
        sihua: p.sihua,
      })),
      sihua: z.sihua,
      daxian: z.daxian,
    },
    baziScoring: bs && {
      wangshuaiScore: bs.wangshuaiScore,
      wangshuaiLevel: bs.wangshuaiLevel,
      geJuName: bs.geJuName,
      xiElements: bs.xiElements,
    },
    tiebanResult: report.tiebanResult && {
      clauses: report.tiebanResult.clauses?.slice(0, 4),   // trunc-ok: 提示词上下文预算（只给 4 条条文，避免 prompt 过长）
      taixuanTotal: report.tiebanResult.taixuanTotal,
    },
    shaoziResult: report.shaoziResult && {
      clauses: report.shaoziResult.clauses?.slice(0, 4),   // trunc-ok: 同上（提示词上下文预算）
      factSum: report.shaoziResult.factSum,
    },
    huangjiResult: h && { annualGua: h.annualGua, guaEnergy: h.guaEnergy },
    dadingResult: d && { core: { total: d.core?.total } },
    hourSensitivity: hs && {
      certainty: hs.certainty,
      certaintyScore: hs.certaintyScore,
      recommendedHourName: hs.recommendedHourName,
    },
    stability: report.stability,
    synthesisJudgement: report.synthesisJudgement,
    crossSystemReport: report.crossSystemReport && {
      overallAgreement: report.crossSystemReport.overallAgreement,
    },
    conflictAuditLogs: report.conflictAuditLogs,
  };
}

/** 发送前体积预检阈值（字节）：超过则本地拦截，避免触发外层反代 413） */
const MAX_PAYLOAD_BYTES = 900 * 1024;

interface AIChatPanelProps {
  report: any;
  birthData?: {
    birthDate?: string;
    birthTime?: string;
    gender?: string;
    birthPlace?: string;
  };
}

export default function AIChatPanel({ report, birthData }: AIChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [chatMode, setChatMode] = useState<'gemini' | 'local' | null>(null);
  const [expandedSources, setExpandedSources] = useState<Set<string>>(new Set());
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  /** 审计模式开关（多体系反向校验） */
  const [auditMode, setAuditMode] = useState(false);
  /** 圆桌会议模式开关 */
  const [roundtableMode, setRoundtableMode] = useState(false);
  const [rtResult, setRtResult] = useState<RoundtableResult | null>(null);
  const [rtLoading, setRtLoading] = useState(false);
  const [rtError, setRtError] = useState<string | null>(null);
  const [rtMode, setRtMode] = useState<'quick' | 'deep'>('quick');
  const [rtTopics, setRtTopics] = useState<RoundtableTopic[]>([
    'marriage', 'career', 'wealth', 'education', 'health',
    'migration', 'legal', 'relationship-breakup', 'job-change', 'overall',
  ]);
  /** 最近一次响应携带的审计摘要（Header 徽标） */
  const [auditSummary, setAuditSummary] = useState<AuditSummary | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 审计模式欢迎语（有盘/无盘两种）
  const auditWelcome = report
    ? '您好！我是星命易学平台AI审计助手。我已读取全部七大体系命盘数据（八字/紫微/七政四余/铁板/邵子/皇极/大定），可对排盘正确性、结论矛盾、条文互验、流年吻合度、时辰反推等进行反向审计。您也可以输入已知事件（如：事件：2018年6月结婚）供流年吻合度评估。'
    : '您好！审计模式需要完整的排盘数据。请先在「排盘」页面完成命盘计算，之后即可对排盘结果进行反向校验。';

  // 切换审计模式：重置对话为对应欢迎语 + 推荐问题
  const toggleAuditMode = useCallback(() => {
    const next = !auditMode;
    setAuditMode(next);
    try {
      sessionStorage.setItem(AUDIT_STORAGE_KEY, next ? '1' : '0');
    } catch {}
    setActiveCategory(null);
    setAuditSummary(null);
    const welcome: ChatMessage = {
      id: generateMessageId(),
      role: 'assistant',
      content: next ? auditWelcome : (report
        ? '您好！我是星命易学平台AI命理顾问。我已经读取了您的命盘数据，您可以向我提问关于事业、感情、财运、健康等方面的命理问题。点击下方推荐问题可快速提问。'
        : '您好！我是星命易学平台AI命理顾问。请先在「排盘」页面完成命盘计算，之后我可以结合您的命盘数据为您提供更精准的命理解读。当然，您也可以直接提问一般性命理问题。'),
      timestamp: Date.now(),
    };
    setMessages([welcome]);
    setSuggestions(next && report
      ? generateAuditSuggestions(report)
      : generateSuggestions({ birthInfo: { name: '', birthDate: '', gender: '' }, analysisResult: report, conversationHistory: [] }));
  }, [report, auditWelcome, auditMode]);

  // 从 sessionStorage 恢复消息
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        setMessages(parsed.messages || []);
        setSuggestions(parsed.suggestions || []);
        // 恢复审计模式开关（AUDIT_STORAGE_KEY 由 toggleAuditMode 持久化，双 key 需保持同步）
        setAuditMode(sessionStorage.getItem(AUDIT_STORAGE_KEY) === '1');
      } else {
        // 初始欢迎消息（按审计模式开关区分）
        const isAudit = sessionStorage.getItem(AUDIT_STORAGE_KEY) === '1';
        setAuditMode(isAudit);
        const welcome: ChatMessage = {
          id: generateMessageId(),
          role: 'assistant',
          content: isAudit
            ? auditWelcome
            : report
              ? '您好！我是星命易学平台AI命理顾问。我已经读取了您的命盘数据，您可以向我提问关于事业、感情、财运、健康等方面的命理问题。点击下方推荐问题可快速提问。'
              : '您好！我是星命易学平台AI命理顾问。请先在「排盘」页面完成命盘计算，之后我可以结合您的命盘数据为您提供更精准的命理解读。当然，您也可以直接提问一般性命理问题。',
          timestamp: Date.now(),
        };
        setMessages([welcome]);
        setSuggestions(isAudit && report
          ? generateAuditSuggestions(report)
          : generateSuggestions({ birthInfo: { name: '', birthDate: '', gender: '' }, analysisResult: report, conversationHistory: [] }));
      }
    } catch {}
  }, []);

  // 持久化到 sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ messages, suggestions }));
    } catch {}
  }, [messages, suggestions]);

  // 圆桌会议：收集事件 → POST /api/roundtable
  const handleRoundtableStart = useCallback(async () => {
    if (!report) return;
    setRtLoading(true);
    setRtError(null);
    setRtResult(null);
    try {
      const knownEvents = collectKnownEvents(messages);
      const summary = formatAnalysisForChat(report);
      const token = useLicenseStore.getState().token;
      // B3005：aggregator 链动态加载（仅圆桌启动时拉取）
      const agg = await import('../../engine/cross_system/report_event_aggregator.ts');
      const resp = await fetch('/api/roundtable', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          analysisSummary: summary,
          knownEvents,
          engineEventWindows: agg.flattenEngineEventWindows(report),
          mode: rtMode,
          topics: rtTopics,
        }),
      });
      const body = await resp.json() as { error?: string; degraded?: boolean } | RoundtableResult;
      if (!resp.ok) {
        setRtError((body as { error?: string }).error ?? '圆桌会议请求失败');
        return;
      }
      setRtResult(body as RoundtableResult);
    } catch (e) {
      setRtError(e instanceof Error ? e.message : '圆桌会议失败');
    } finally {
      setRtLoading(false);
    }
  }, [report, messages, rtMode, rtTopics]);

  // 滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // 发送消息
  const handleSend = useCallback(async (text?: string) => {
    const messageText = (text || inputText).trim();
    if (!messageText || isLoading) return;

    setError(null);
    setInputText('');

    const userMessage: ChatMessage = {
      id: generateMessageId(),
      role: 'user',
      content: messageText,
      timestamp: Date.now(),
    };

    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setIsLoading(true);

    // 审计模式瘦身：客户端预构建快照（几 KB 文本）替代全量 report（23MB）传输，
    // 目标随消息同步预解析；服务端优先复用 context.auditSnapshot，跳过二次构建
    const knownEvents = auditMode ? collectKnownEvents(newMessages) : undefined;
    const auditTarget = auditMode ? detectAuditTarget(messageText) : undefined;
    const auditSnapshot = auditMode && report
      ? buildAuditSnapshotForTarget(report, auditTarget || 'general', { knownEvents }).snapshot
      : undefined;
    const context: ChatContext = {
      birthInfo: {
        name: birthData?.birthPlace || '',
        birthDate: birthData?.birthDate || '',
        gender: birthData?.gender || '',
        birthPlace: birthData?.birthPlace,
      },
      // payload 瘦身：一律传摘要（约 17KB）；审计模式额外传预构建快照与目标
      analysisResult: buildAnalysisSummary(report),
      // 历史对话 20 → 8 条（多轮上下文仍足够，显著降低体积）
      conversationHistory: newMessages.slice(-8),
      // 审计模式：显式开关 + 预解析目标 + 预构建快照 + 累积已知事件/六亲
      auditMode: auditMode || undefined,
      auditTarget,
      auditSnapshot,
      knownEvents,
    };

    // 客户端预检：估算序列化体积，超过阈值在 413 前本地拦截（回滚刚插入的用户消息）
    const payloadBytes = new TextEncoder().encode(JSON.stringify({ message: messageText, context })).length;
    if (payloadBytes > MAX_PAYLOAD_BYTES) {
      setMessages(messages);
      setError('内容过长，请精简问题或清除历史对话后再试');
      setIsLoading(false);
      return;
    }

    // 预插入空助手消息，流式增量填充（打字机效果）
    const assistantId = generateMessageId();
    setMessages((prev) => [...prev, { id: assistantId, role: 'assistant', content: '', timestamp: Date.now() }]);

    try {
      const response = await sendChatMessageStream(
        { message: messageText, context },
        {
          onDelta: (delta) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + delta } : m)),
            );
          },
        },
      );

      // 审计摘要：用于 Header 徽标 + 消息 auditTarget 标签
      if (response.auditSummary) setAuditSummary(response.auditSummary);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                metadata: {
                  referencedEngines: response.referencedSources,
                  auditTarget: response.auditSummary?.target,
                },
              }
            : m,
        ),
      );
      setSuggestions(response.suggestions);
      setChatMode(response.mode);
    } catch (err: any) {
      // 错误文案映射见 aiChatError.mapChatErrorMessage（纯函数）：status 优先（服务端/代理透传真实码，
      // 如 413/401/403/404/5xx），仅无 status 的网络层错误才走 err.message/通用兜底——封堵"未知错误"等劣质文案穿透
      const errorMsg = mapChatErrorMessage(err);
      setError(errorMsg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, content: m.content || `⚠️ ${errorMsg}` } : m,
        ),
      );
    } finally {
      setIsLoading(false);
    }
  }, [inputText, isLoading, messages, report, birthData, auditMode]);

  // 清空对话
  const handleClear = useCallback(() => {
    const isAudit = auditMode;
    const welcome: ChatMessage = {
      id: generateMessageId(),
      role: 'assistant',
      content: isAudit ? '对话已清空。可继续输入审计问题，或提供已知事件（如：事件：2018年6月结婚；六亲：父亲属龙）。' : '对话已清空。请继续提问，我将为您解答命理相关问题。',
      timestamp: Date.now(),
    };
    setMessages([welcome]);
    setSuggestions(isAudit && report
      ? generateAuditSuggestions(report, { knownEvents: collectKnownEvents(messages) })
      : generateSuggestions({ birthInfo: { name: '', birthDate: '', gender: '' }, analysisResult: report, conversationHistory: [] }));
    setAuditSummary(null);
    sessionStorage.removeItem(STORAGE_KEY);
  }, [report, auditMode, messages]);

  // 切换来源展开
  const toggleSources = (msgId: string) => {
    setExpandedSources((prev) => {
      const next = new Set(prev);
      if (next.has(msgId)) next.delete(msgId);
      else next.add(msgId);
      return next;
    });
  };

  // 处理回车键发送
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-200px)] min-h-[500px] bg-gradient-to-br from-[#0a0a1a] to-[#0f0f23] border border-theme rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-theme bg-[#0f0f23]/80 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className={`p-1.5 rounded-lg border ${auditMode ? 'bg-sky-500/10 border-sky-500/30' : 'bg-amber-500/10 border-amber-500/20'}`}>
            <Bot className={`w-4 h-4 ${auditMode ? 'text-sky-400' : 'text-amber-400'}`} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-200">{auditMode ? 'AI 反向审计' : 'AI 命理顾问'}</h3>
            <p className="text-[10px] text-slate-500">{auditMode ? '多体系反向校验：排盘复核 · 结论审计 · 条文互验 · 时辰反推' : '基于多引擎命盘数据的智能对话'}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {chatMode && (
            <span
              className={`text-[11px] px-2 py-0.5 rounded-full border ${chatMode === 'gemini' ? 'text-amber-300 bg-amber-500/10 border-amber-500/30' : 'text-sky-300 bg-sky-500/10 border-sky-500/30'}`}
              title={chatMode === 'gemini' ? '已接入 Gemini API，流式智能问答' : '未配置 API Key，基于本地规则模板回答'}
            >
              {chatMode === 'gemini' ? 'Gemini AI 模式' : '离线规则模式'}
            </span>
          )}
          {auditMode && auditSummary && (
            <span className="text-[11px] text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded-full border border-sky-500/30" title="本次审计摘要">
              目标：{auditSummary.target}
              {auditSummary.conflictsCount !== undefined && ` · 冲突${auditSummary.conflictsCount}处`}
              {auditSummary.overallAgreement !== undefined && ` · 一致性${auditSummary.overallAgreement}%`}
            </span>
          )}
          {report && (
            <span className="text-[11px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
              已加载命盘
            </span>
          )}
          <Button
            onClick={toggleAuditMode}
            variant="outline"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] h-auto ${auditMode ? 'bg-sky-500/20 border-sky-500/40 text-sky-300 hover:bg-sky-500/20 hover:border-sky-500/40 hover:text-sky-300' : 'border-slate-600/60 text-slate-400 hover:bg-[#1a1a3e] hover:text-slate-200'}`}
            title={auditMode ? '关闭审计模式，返回普通咨询' : '开启审计模式：对排盘与结论进行多体系反向校验'}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>审计</span>
          </Button>
          {/* 圆桌会议模式切换 */}
          <Button
            onClick={() => setRoundtableMode(!roundtableMode)}
            variant="outline"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] h-auto ${
              roundtableMode ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/20' : 'border-slate-600/60 text-slate-400 hover:bg-[#1a1a3e] hover:text-slate-200'
            }`}
            title={roundtableMode ? '返回普通对话' : '圆桌会议：9 体系 15 位大师对命盘/事件圆桌讨论'}
          >
            <Users className="w-3.5 h-3.5" />
            <span>圆桌</span>
          </Button>
          <Button
            onClick={handleClear}
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg hover:bg-[#1a1a3e] text-slate-500 hover:text-slate-300"
            title="清空对话"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Messages Area / 圆桌模式 */}
      {roundtableMode ? (
        <div className="flex-1 overflow-y-auto px-4 py-3 custom-scrollbar">
          <RoundtableView
            result={rtResult}
            loading={rtLoading}
            error={rtError}
            onStart={handleRoundtableStart}
            mode={rtMode}
            setMode={setRtMode}
            topics={rtTopics}
            onToggleTopic={(t) => setRtTopics(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])}
            canStart={!!report && !rtLoading}
          />
        </div>
      ) : (
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 custom-scrollbar">
        <AnimatePresence mode="popLayout">
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
            >
              {/* Avatar */}
              <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
                msg.role === 'user'
                  ? 'bg-indigo-600'
                  : 'bg-amber-500/20 border border-amber-500/30'
              }`}>
                {msg.role === 'user'
                  ? <User className="w-3.5 h-3.5 text-white" />
                  : <Bot className="w-3.5 h-3.5 text-amber-400" />
                }
              </div>

              {/* Message Bubble */}
              <div className={`max-w-[80%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-tr-sm'
                    : 'bg-theme-inset text-slate-300 border border-theme rounded-tl-sm'
                }`}>
                  <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                </div>

                {/* Audit Target Tag */}
                {msg.metadata?.auditTarget && (
                  <div className="mt-1">
                    <span className="text-[11px] bg-sky-500/10 text-sky-300 px-1.5 py-0.5 rounded border border-sky-500/30">
                      审计目标：{msg.metadata.auditTarget}
                    </span>
                  </div>
                )}

                {/* Referenced Sources */}
                {msg.metadata?.referencedEngines && msg.metadata.referencedEngines.length > 0 && (
                  <div className="mt-1">
                    <Button
                      onClick={() => toggleSources(msg.id)}
                      variant="ghost"
                      className="flex items-center gap-1 text-[10px] text-slate-500 hover:text-slate-400 hover:bg-transparent h-auto p-0"
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>引用来源 ({msg.metadata.referencedEngines.length})</span>
                      {expandedSources.has(msg.id)
                        ? <ChevronUp className="w-3 h-3" />
                        : <ChevronDown className="w-3 h-3" />
                      }
                    </Button>
                    {expandedSources.has(msg.id) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {msg.metadata.referencedEngines.map((src, idx) => (
                          <span key={idx} className="text-[11px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded border border-amber-500/20">
                            {src}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Timestamp */}
                <div className={`text-[11px] text-slate-600 mt-0.5 ${msg.role === 'user' ? 'text-right' : ''}`}>
                  {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Loading Indicator */}
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex gap-2.5"
          >
            <div className="w-7 h-7 rounded-full bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Bot className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="bg-theme-inset border border-theme rounded-2xl rounded-tl-sm px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
                <span className="text-[11px] text-slate-500">AI 正在思考中...</span>
              </div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>
      )}

      {/* Suggestions & Preset Questions */}
      {messages.length <= 2 && (
        <div className="px-4 py-2 border-t border-theme bg-[#0a0a18]/50">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className={`w-3 h-3 ${auditMode ? 'text-sky-400' : 'text-amber-400'}`} />
            <span className="text-[10px] text-slate-400 font-medium">{auditMode ? '审计推荐问题' : '推荐问题分类'}</span>
          </div>
          {/* Category tabs：审计模式 = 通用审计/智能审计 双 Tab；咨询模式 = 原 6 分类 */}
          {auditMode && report ? (
            <>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {['通用审计', '智能审计'].map((cat) => (
                  <Button
                    key={cat}
                    onClick={() => setActiveCategory(activeCategory === cat ? null : cat)}
                    variant="outline"
                    className={`text-[10px] px-2.5 py-1 rounded-full h-auto ${activeCategory === cat ? 'bg-sky-500/20 border-sky-500/40 text-sky-300 hover:bg-sky-500/20 hover:border-sky-500/40 hover:text-sky-300' : 'bg-theme-inset border-theme text-slate-400 hover:border-slate-600 hover:bg-theme-inset hover:text-slate-400'}`}
                  >
                    {cat}
                  </Button>
                ))}
              </div>
              {activeCategory && (
                <div className="flex flex-wrap gap-1.5">
                  {(activeCategory === '通用审计'
                    ? AUDIT_COMMON_QUESTIONS
                    : suggestions.length > 0
                      ? suggestions
                      : generateAuditSuggestions(report)
                  ).map((q, idx) => (
                    <Button
                      key={idx}
                      onClick={() => handleSend(q)}
                      disabled={isLoading}
                      variant="outline"
                      className="text-[11px] px-3 py-1.5 rounded-lg bg-sky-600/20 border-sky-500/30 text-sky-300 hover:bg-sky-600/30 hover:text-sky-300 hover:border-sky-500/30 disabled:opacity-50 h-auto"
                    >
                      {q}
                    </Button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {PRESET_QUESTIONS.map((cat) => (
                  <Button
                    key={cat.category}
                    onClick={() => setActiveCategory(activeCategory === cat.category ? null : cat.category)}
                    variant="outline"
                    className={`text-[10px] px-2.5 py-1 rounded-full h-auto ${activeCategory === cat.category ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/20 hover:border-amber-500/40 hover:text-amber-300' : 'bg-theme-inset border-theme text-slate-400 hover:border-slate-600 hover:bg-theme-inset hover:text-slate-400'}`}
                  >
                    {cat.category}
                  </Button>
                ))}
              </div>
              {activeCategory && (
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_QUESTIONS.find((c) => c.category === activeCategory)?.questions.map((q, idx) => (
                    <Button
                      key={idx}
                      onClick={() => handleSend(q)}
                      disabled={isLoading}
                      variant="outline"
                      className="text-[11px] px-3 py-1.5 rounded-lg bg-indigo-600/20 border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/30 hover:text-indigo-300 hover:border-indigo-500/30 disabled:opacity-50 h-auto"
                    >
                      {q}
                    </Button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Quick Suggestions (always visible) */}
      {suggestions.length > 0 && messages.length > 2 && (
        <div className="px-4 py-2 border-t border-theme bg-[#0a0a18]/50">
          <div className="flex flex-wrap gap-1.5">
            {suggestions.slice(0, 4).map((s, idx) => (   /* trunc-ok: 快捷提问固定给 4 个（设计上限），不是数据截断 */
              <Button
                key={idx}
                onClick={() => handleSend(s)}
                disabled={isLoading}
                variant="outline"
                className="text-[10px] px-2.5 py-1 rounded-full bg-theme-inset border-theme text-slate-400 hover:border-indigo-500/40 hover:text-indigo-300 hover:bg-theme-inset disabled:opacity-50 h-auto"
              >
                {s}
              </Button>
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="px-4 py-2 bg-red-950/30 border-t border-red-900/30">
          <p className="text-[11px] text-red-400">{error}</p>
        </div>
      )}

      {/* Input Area */}
      <div className="px-4 py-3 border-t border-theme bg-[#0f0f23]">
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={auditMode ? "输入审计问题，或提供已知事件：事件：2018年6月结婚；六亲：父亲属龙" : "输入您想了解的命理问题..."}
            rows={1}
            className="flex-1 bg-theme-inset border border-theme rounded-xl px-3.5 py-2.5 text-[13px] text-slate-200 placeholder-slate-600 resize-none focus:outline-none focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 transition-all custom-scrollbar max-h-[100px]"
            style={{ minHeight: '40px' }}
            disabled={isLoading}
          />
          <Button
            onClick={() => handleSend()}
            disabled={!inputText.trim() || isLoading}
            variant="outline"
            className="shrink-0 w-10 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 hover:text-white disabled:bg-theme-inset disabled:text-slate-600 text-white transition-all border-transparent"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-[11px] text-slate-600 mt-1.5 text-center">
          AI命理解读仅供参考，不构成任何决策建议。按 Enter 发送，Shift+Enter 换行。
        </p>
      </div>
    </div>
  );
}
