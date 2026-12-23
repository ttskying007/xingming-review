/**
 * CitationDetail.tsx — 古籍引用详情展示组件
 *
 * 展示结构化古籍引用列表，支持：
 * - 来源验证标签（颜色区分）
 * - 点击展开查看完整原文和释义
 * - 搜索过滤
 * - 分批加载（"查看全部"按钮）
 */

import React, { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Search, BookOpen } from 'lucide-react';
import type { StructuredCitation, FengshuiSourceVerification } from '../../engine/fengshui/types.ts';

interface CitationDetailProps {
  citations: StructuredCitation[];
  maxInitialShow?: number;
}

const VERIFICATION_CONFIG: Record<
  FengshuiSourceVerification,
  { label: string; color: string; bg: string; border: string }
> = {
  verified_original: {
    label: '原文核实',
    color: 'text-green-300',
    bg: 'bg-green-900/40',
    border: 'border-green-500/30',
  },
  paraphrased: {
    label: '转述',
    color: 'text-yellow-300',
    bg: 'bg-yellow-900/40',
    border: 'border-yellow-500/30',
  },
  inferred: {
    label: '推断',
    color: 'text-orange-300',
    bg: 'bg-orange-900/40',
    border: 'border-orange-500/30',
  },
  modern_composition: {
    label: '现代编撰',
    color: 'text-red-300',
    bg: 'bg-red-900/40',
    border: 'border-red-500/30',
  },
  systematic_extrapolation: {
    label: '系统推演',
    color: 'text-purple-300',
    bg: 'bg-purple-900/40',
    border: 'border-purple-500/30',
  },
};

function CitationCard({ citation }: { citation: StructuredCitation }) {
  const [expanded, setExpanded] = useState(false);
  const config = VERIFICATION_CONFIG[citation.sourceVerification] || VERIFICATION_CONFIG.inferred;
  const summary = citation.originalText.length > 60
    ? citation.originalText.slice(0, 60) + '...'
    : citation.originalText;

  return (
    <div
      className="rounded-lg border border-[#2a2a4e] bg-[#0f172a]/60 overflow-hidden transition-colors hover:border-[#3a3a6e]"
    >
      {/* 标题行 */}
      <div
        className="flex items-start gap-2 p-2 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        {/* 来源验证标签 */}
        <span
          className={`shrink-0 mt-0.5 px-1.5 py-0.5 rounded text-[11px] font-medium border ${config.bg} ${config.color} ${config.border}`}
        >
          {config.label}
        </span>

        <div className="flex-1 min-w-0">
          {/* 书名 · 章节 */}
          <div className="flex items-center gap-1 text-[11px] text-slate-200 font-medium">
            <BookOpen className="w-3 h-3 shrink-0 text-amber-400/70" />
            <span className="truncate">
              {citation.sourceBook}
              {citation.chapter ? <span className="text-slate-500"> · {citation.chapter}</span> : null}
            </span>
          </div>

          {/* 摘要行 */}
          {!expanded && (
            <p
              className="mt-0.5 text-[10px] text-slate-400 leading-relaxed"
              style={{ fontFamily: 'serif' }}
            >
              {summary}
            </p>
          )}

          {/* 关联说明 */}
          <p className="mt-0.5 text-[11px] text-slate-600 leading-tight">
            {citation.relevanceReason}
          </p>
        </div>

        {/* 展开/收起图标 */}
        <button className="shrink-0 mt-0.5 text-slate-500 hover:text-slate-300 transition-colors">
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* 展开内容 */}
      {expanded && (
        <div className="px-3 pb-2.5 pt-1 border-t border-[#1e1e3a] space-y-2">
          {/* 完整原文 */}
          <div>
            <div className="text-[11px] text-amber-400/60 font-medium mb-0.5">原文</div>
            <p
              className="text-[14px] text-slate-200 leading-relaxed whitespace-pre-wrap"
              style={{ fontFamily: '"Noto Serif SC", "SimSun", serif' }}
            >
              {citation.originalText}
            </p>
          </div>

          {/* 现代释义 */}
          {citation.modernExplanation && (
            <div>
              <div className="text-[11px] text-emerald-400/60 font-medium mb-0.5">现代释义</div>
              <p className="text-[12px] text-slate-400 leading-relaxed" style={{ fontFamily: 'sans-serif' }}>
                {citation.modernExplanation}
              </p>
            </div>
          )}

          {/* 来源说明 */}
          <div className="flex items-center gap-1.5 pt-1 border-t border-[#1a1a2e]">
            <span className={`px-1 py-0.5 rounded text-[11px] ${config.bg} ${config.color}`}>
              {config.label}
            </span>
            <span className="text-[11px] text-slate-600">
              出处：{citation.sourceBook}{citation.chapter ? ` · ${citation.chapter}` : ''}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CitationDetail({
  citations,
  maxInitialShow = 5,
}: CitationDetailProps) {
  const [showAll, setShowAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCitations = useMemo(() => {
    if (!searchQuery.trim()) return citations;
    const query = searchQuery.trim().toLowerCase();
    return citations.filter(
      (c) =>
        c.sourceBook.toLowerCase().includes(query) ||
        c.originalText.toLowerCase().includes(query) ||
        (c.chapter && c.chapter.toLowerCase().includes(query)) ||
        c.relevanceReason.toLowerCase().includes(query)
    );
  }, [citations, searchQuery]);

  const displayedCitations = showAll
    ? filteredCitations
    : filteredCitations.slice(0, maxInitialShow);

  const hasMore = filteredCitations.length > maxInitialShow;

  if (!citations || citations.length === 0) {
    return (
      <div className="text-[11px] text-slate-600 italic px-2 py-1">
        暂无古籍引用数据
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {/* 搜索框 */}
      {citations.length > 3 && (
        <div className="relative mb-1.5">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-600" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowAll(true);
            }}
            placeholder="搜索书名或原文..."
            className="w-full bg-[#0f172a] border border-[#2a2a4e] rounded-lg pl-7 pr-2 py-1 text-[10px] text-slate-200 focus:border-amber-500/40 outline-none placeholder:text-slate-700"
          />
        </div>
      )}

      {/* 引用列表 */}
      <div className="space-y-1.5">
        {displayedCitations.map((citation, index) => (
          <CitationCard key={`${citation.sourceBook}-${index}`} citation={citation} />
        ))}
      </div>

      {/* 搜索无结果 */}
      {filteredCitations.length === 0 && searchQuery && (
        <div className="text-[11px] text-slate-600 italic px-2 py-1">
          未找到匹配的古籍引用
        </div>
      )}

      {/* 查看全部按钮 */}
      {hasMore && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="w-full text-center py-1.5 text-[11px] text-amber-400 hover:text-amber-300 border border-amber-500/20 hover:border-amber-500/40 rounded-lg transition-colors cursor-pointer"
        >
          查看全部 ({filteredCitations.length}条) ▼
        </button>
      )}

      {/* 收起按钮 */}
      {showAll && hasMore && !searchQuery && (
        <button
          onClick={() => setShowAll(false)}
          className="w-full text-center py-1.5 text-[11px] text-slate-500 hover:text-slate-400 border border-[#2a2a4e] rounded-lg transition-colors cursor-pointer"
        >
          收起 ▲
        </button>
      )}

      {/* 统计信息 */}
      <div className="text-[11px] text-slate-700 text-right pt-0.5">
        共 {filteredCitations.length} 条引用
      </div>
    </div>
  );
}
